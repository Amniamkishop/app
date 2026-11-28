/* eslint-disable @typescript-eslint/no-require-imports -- Node test loader. */
require('./register-ts.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {NextRequest} = require('next/server');
const {parseProfile,telegramLanguage} = require('../lib/profile.ts');
const valid = {first_name:' Ana ',last_name:'Test',phone:'+373 (60) 123-456',address:'Chisinau',latitude:null,longitude:null,language:'md'};

test('profile validation: phone format, name limits, coordinates, protected fields',()=>{
  assert.equal(parseProfile(valid).phone,'+37360123456');
  assert.equal(parseProfile(valid).first_name,'Ana');
  for (const patch of [{role:'admin'},{user_id:randomUUID()},{first_name:''},{first_name:'x'.repeat(101)},{phone:'123'},{address:'x'.repeat(501)},{latitude:91,longitude:0},{latitude:NaN,longitude:0},{latitude:10,longitude:null},{language:'xx'}]) assert.throws(()=>parseProfile({...valid,...patch}));
  assert.equal(telegramLanguage('ro-MD'),'md'); assert.equal(telegramLanguage('en_US'),'en'); assert.equal(telegramLanguage('de'),'ru');
});

test('profile API authorizes reads/writes; prevents IDOR, role updates and cross-site writes',async()=>{
  process.env.SESSION_SECRET='test-only-session-secret-at-least-32-characters';
  const {createSession,SESSION_COOKIE}=require('../lib/auth/session.ts');
  const id=randomUUID(); const other=randomUUID();
  const token=await createSession(id);
  let blocked=false; let fail=false; let writes=0; const rows=new Map([[other,{...parseProfile(valid),first_name:'Other'}]]);
  const users=require('../lib/auth/users.ts');
  users.getSessionUser=async requested=>requested===id && !blocked ? {id,first_name:'Telegram',last_name:null,language_code:'en'} : null;
  const supabase=require('../lib/supabase/server.ts');
  supabase.createSupabaseAdminClient=()=>({from(table){assert.equal(table,'user_profiles'); return {
    select(){let selected;return {eq(key,value){assert.equal(key,'user_id');selected=value;return this;},async maybeSingle(){return {data:rows.get(selected)??null,error:fail?{}:null};}};},
    upsert(data){writes++;assert.equal(data.user_id,id);assert.equal(data.role,undefined);rows.set(id,data);return {select(){return {async single(){return {data,error:fail?{}:null};}};}};}
  };}});
  const {GET,PUT}=require('../app/api/profile/route.ts');
  const request=(method='GET',body,authenticated=true,custom=true)=>new NextRequest('https://shop.example/api/profile',{method,headers:{...(authenticated?{cookie:`${SESSION_COOKIE}=${token}`} : {}),...(custom?{'X-Profile-Update':'1'}:{}),'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
  assert.equal((await GET(request('GET',undefined,false))).status,401);
  const initial=await GET(request());assert.equal(initial.headers.get('cache-control'),'no-store');assert.equal((await initial.json()).profile.first_name,'Telegram');
  assert.equal((await PUT(request('PUT',valid,false))).status,401);
  assert.equal((await PUT(request('PUT',valid,true,false))).status,403);
  assert.equal((await PUT(request('PUT',{...valid,user_id:other}))).status,400);
  assert.equal((await PUT(request('PUT',{...valid,role:'admin'}))).status,400);
  assert.equal((await PUT(request('PUT',{...valid,address:'x'.repeat(9000)}))).status,413);
  assert.equal(writes,0);
  assert.equal((await PUT(request('PUT',valid))).status,200);assert.equal(writes,1);
  assert.equal((await (await GET(request())).json()).profile.first_name,'Ana');
  assert.equal(rows.get(other).first_name,'Other');
  blocked=true;assert.equal((await GET(request())).status,401);assert.equal((await PUT(request('PUT',valid))).status,401);assert.equal(writes,1);
  blocked=false;fail=true;assert.equal((await GET(request())).status,503);assert.equal((await PUT(request('PUT',valid))).status,503);
});
