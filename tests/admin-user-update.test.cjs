/* eslint-disable @typescript-eslint/no-require-imports -- Node test loader. */
require('./register-ts.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {NextRequest}=require('next/server');
const {createSession,SESSION_COOKIE}=require('../lib/auth/session.ts');

test('admin updates require current privileges, validate fields and prevent self lockout',async()=>{
  process.env.SESSION_SECRET='test-only-session-secret-at-least-32-characters';
  const actorId=randomUUID(),targetId=randomUUID();
  const token=await createSession(actorId);
  let actor={id:actorId,role:'admin',is_blocked:false};
  let target={id:targetId,role:'user',is_blocked:false};
  let writes=0,fail=false;
  const users=require('../lib/auth/users.ts');
  users.getSessionUser=async id=>id===actorId?actor:null;
  const db=require('../lib/supabase/server.ts');
  db.createSupabaseAdminClient=()=>({from(table){assert.equal(table,'users');return {
    update(patch){writes++;assert.deepEqual(Object.keys(patch).sort(),[Object.hasOwn(patch,'role')?'role':'is_blocked','updated_at'].sort());return {
      eq(key,id){assert.equal(key,'id');assert.equal(id,targetId);if(target&&!fail)target={...target,...patch};return this;},
      select(){return this;},async maybeSingle(){return {data:target,error:fail?{}:null};}
    };}
  };}});
  const {PATCH}=require('../app/api/admin/users/[id]/route.ts');
  const request=(body,auth=true,header=true)=>new NextRequest('https://shop.example/api/admin/users/'+targetId,{method:'PATCH',headers:{'Content-Type':'application/json',...(auth?{cookie:`${SESSION_COOKIE}=${token}`} : {}),...(header?{'X-Admin-Update':'1'}:{})},body:JSON.stringify(body)});
  const call=(body,id=targetId,auth=true,header=true)=>PATCH(request(body,auth,header),{params:Promise.resolve({id})});
  assert.equal((await call({role:'admin'},targetId,false)).status,401);
  assert.equal((await call({role:'admin'},targetId,true,false)).status,403);
  actor.role='user';assert.equal((await call({role:'admin'})).status,403);
  actor.role='admin';actor.is_blocked=true;assert.equal((await call({role:'admin'})).status,403);actor.is_blocked=false;
  for(const data of [{role:'owner'},{is_blocked:'false'},{role:'admin',is_blocked:false},{id:actorId},{first_name:'Changed'},null,[]]) assert.equal((await call(data)).status,400);
  assert.equal((await call({role:'user'},actorId)).status,409);
  assert.equal((await call({is_blocked:true},actorId)).status,409);
  assert.equal((await call({role:'admin'},'bad-id')).status,400);
  assert.equal((await call({role:'x'.repeat(2000)})).status,413);
  assert.equal(writes,0);
  assert.equal((await call({role:'admin'})).status,200);assert.equal(target.role,'admin');
  assert.equal((await call({is_blocked:true})).status,200);assert.equal(target.is_blocked,true);
  assert.equal((await call({is_blocked:false})).status,200);assert.equal(target.is_blocked,false);
  assert.equal((await call({role:'user'})).status,200);assert.equal(target.role,'user');
  fail=true;assert.equal((await call({role:'admin'})).status,503);fail=false;
  target=null;assert.equal((await call({role:'admin'})).status,404);
});
