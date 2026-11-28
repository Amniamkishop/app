/* eslint-disable @typescript-eslint/no-require-imports -- Node test loader. */
require('./register-ts.cjs');
const test=require('node:test');const assert=require('node:assert/strict');const sharp=require('sharp');
const {NextRequest}=require('next/server');const {randomUUID}=require('node:crypto');

test('gallery upload: administrator only, actual image validation, size limit and WebP re-encoding',async()=>{
 process.env.SESSION_SECRET='test-only-session-secret-at-least-32-characters';
 const {createSession,SESSION_COOKIE}=require('../lib/auth/session.ts');
 const id=randomUUID();const token=await createSession(id);let actor={id,role:'admin',is_blocked:false};
 require('../lib/auth/users.ts').getSessionUser=async()=>actor;
 let writes=0;let failure=false;
 require('../lib/supabase/server.ts').createSupabaseAdminClient=()=>({storage:{from(bucket){assert.equal(bucket,'product-images');return {
  async upload(path,buffer,options){writes++;assert.ok(path.startsWith(id+'/'));assert.ok(path.endsWith('.webp'));assert.equal(options.upsert,false);const meta=await sharp(buffer).metadata();assert.equal(meta.format,'webp');assert.ok(meta.width<=1800);assert.equal(meta.exif,undefined);return {error:failure?{}:null};},
  getPublicUrl(path){return {data:{publicUrl:'https://example.com/storage/'+path}};}
 };}}});
 const {POST}=require('../app/api/admin/products/images/route.ts');
 const png=await sharp({create:{width:2000,height:20,channels:3,background:'#cccccc'}}).png().toBuffer();
 const req=(body,type='image/png',auth=true)=>new NextRequest('https://shop.example/api/admin/products/images',{method:'POST',headers:{'Content-Type':type,'X-Admin-Update':'1',...(auth?{cookie:`${SESSION_COOKIE}=${token}`}:{})},body});
 assert.equal((await POST(req(png,'image/png',false))).status,401);
 actor.role='user';assert.equal((await POST(req(png))).status,403);actor.role='admin';actor.is_blocked=true;assert.equal((await POST(req(png))).status,403);actor.is_blocked=false;
 assert.equal((await POST(req('<svg/>','image/svg+xml'))).status,415);
 assert.equal((await POST(req('not an image'))).status,400);
 assert.equal((await POST(req(Buffer.alloc(10*1024*1024+1)))).status,413);assert.equal(writes,0);
 const success=await POST(req(png));assert.equal(success.status,201);assert.match((await success.json()).url,/\.webp$/);assert.equal(writes,1);
 failure=true;assert.equal((await POST(req(png))).status,503);
});
