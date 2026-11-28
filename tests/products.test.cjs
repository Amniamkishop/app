/* eslint-disable @typescript-eslint/no-require-imports -- Node test loader. */
require('./register-ts.cjs');
const test=require('node:test');const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');const {NextRequest}=require('next/server');
const {parseProduct,parsePrice}=require('../lib/products.ts');
const product={name:'Test',description:'Description',images:['https://example.com/photo.jpg'],stock_quantity:5,sort_order:0};
const price={currency_code:'usd',price:'12.50',sale_price:'10.00'};

test('product and price validation: fields, URLs, quantities, decimal precision, discounts',()=>{
 assert.equal(parseProduct(product).name,'Test');assert.equal(parsePrice(price).currency_code,'USD');
 assert.equal(parsePrice({...price,price:'0.00000002',sale_price:'0.00000001'}).sale_price,'0.00000001');
 for(const patch of [{name:''},{stock_quantity:-1},{stock_quantity:1.2},{sort_order:-1},{images:['javascript:alert(1)']},{images:['https://user:password@example.com/a']},{is_visible:true},{id:randomUUID()}])assert.throws(()=>parseProduct({...product,...patch}));
 for(const patch of [{price:'0'},{price:'1e3'},{price:'-1'},{sale_price:'12.50'},{sale_price:'13'},{sale_price:'0'},{price:'0.000000001'},{currency_code:'US D'},{product_id:randomUUID()}])assert.throws(()=>parsePrice({...price,...patch}));
 assert.equal(parsePrice({...price,sale_price:''}).sale_price,null);
});

test('products API: fresh admin access, hidden creation, editing, visibility, price isolation and errors',async()=>{
 process.env.SESSION_SECRET='test-only-session-secret-at-least-32-characters';
 const {createSession,SESSION_COOKIE}=require('../lib/auth/session.ts');
 const actorId=randomUUID();const token=await createSession(actorId);let actor={id:actorId,role:'admin',is_blocked:false};
 const users=require('../lib/auth/users.ts');users.getSessionUser=async()=>actor;
 let writes=0;let failure=null;const tables={products:[],product_prices:[]};
 const db=require('../lib/supabase/server.ts');
 db.createSupabaseAdminClient=()=>({from(table){let mode,payload;const filters={};return {
  insert(data){mode='insert';payload=data;return this;},update(data){mode='update';payload=data;return this;},delete(){mode='delete';return this;},
  eq(k,v){filters[k]=v;return this;},select(){return this;},single(){return this.maybeSingle();},
  async maybeSingle(){writes++;if(failure)return {data:null,error:{code:failure}};
   let row;
   if(mode==='insert'){row={...payload,id:randomUUID(),...(table==='products'?{product_prices:[],created_at:new Date().toISOString(),updated_at:new Date().toISOString()}: {})};tables[table].push(row);}
   else {row=tables[table].find(r=>Object.entries(filters).every(([k,v])=>r[k]===v));if(row&&mode==='update')Object.assign(row,payload);if(row&&mode==='delete')tables[table]=tables[table].filter(r=>r!==row);}
   return {data:row??null,error:null};
  }
 };}});
 const create=require('../app/api/admin/products/route.ts');const edit=require('../app/api/admin/products/[id]/route.ts');const prices=require('../app/api/admin/products/[id]/prices/route.ts');
 const req=(method,body,auth=true,header=true)=>new NextRequest('https://shop.example/api/admin/products',{method,headers:{'Content-Type':'application/json',...(auth?{cookie:`${SESSION_COOKIE}=${token}`} : {}),...(header?{'X-Admin-Update':'1'}:{})},body:JSON.stringify(body)});
 const ctx=id=>({params:Promise.resolve({id})});
 assert.equal((await create.POST(req('POST',product,false))).status,401);assert.equal((await create.POST(req('POST',product,true,false))).status,403);
 actor.role='user';assert.equal((await create.POST(req('POST',product))).status,403);
 actor.role='admin';actor.is_blocked=true;assert.equal((await create.POST(req('POST',product))).status,403);actor.is_blocked=false;
 assert.equal((await create.POST(req('POST',{...product,is_visible:true}))).status,400);assert.equal(writes,0);
 const created=await create.POST(req('POST',product));assert.equal(created.status,201);const p=(await created.json()).product;assert.equal(p.is_visible,false);
 assert.equal((await edit.PATCH(req('PATCH',{...product,name:'Updated'}),ctx(p.id))).status,200);assert.equal(tables.products[0].name,'Updated');
 assert.equal((await edit.PATCH(req('PATCH',{is_visible:true}),ctx(p.id))).status,200);assert.equal(tables.products[0].is_visible,true);
 assert.equal((await edit.PATCH(req('PATCH',{is_visible:false}),ctx(p.id))).status,200);assert.equal(tables.products[0].is_visible,false);
 assert.equal((await edit.PATCH(req('PATCH',{is_visible:'false'}),ctx(p.id))).status,400);
 assert.equal((await edit.PATCH(req('PATCH',product),ctx(randomUUID()))).status,404);
 const priced=await prices.POST(req('POST',price),ctx(p.id));assert.equal(priced.status,201);const pr=(await priced.json()).price;assert.equal(pr.product_id,p.id);
 assert.equal((await prices.PATCH(req('PATCH',{...price,id:pr.id,price:'20',sale_price:null}),ctx(p.id))).status,200);
 assert.equal((await prices.DELETE(req('DELETE',{id:pr.id}),ctx(randomUUID()))).status,404);assert.equal(tables.product_prices.length,1);
 assert.equal((await prices.DELETE(req('DELETE',{id:pr.id}),ctx(p.id))).status,200);assert.equal(tables.product_prices.length,0);
 failure='23505';assert.equal((await prices.POST(req('POST',price),ctx(p.id))).status,409);
 failure='unknown';assert.equal((await create.POST(req('POST',product))).status,503);
 actor.role='user';const before=writes;assert.equal((await edit.PATCH(req('PATCH',{is_visible:true}),ctx(p.id))).status,403);assert.equal(writes,before);
});
