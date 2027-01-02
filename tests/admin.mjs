// Local fixtures only. The handler runs with a disposable token, fake Telegram and a count-only database.
import {stripTypeScriptTypes} from 'node:module';
import {createHmac} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const code=stripTypeScriptTypes(readFileSync(new URL('../supabase/functions/game-api/index.ts',import.meta.url),'utf8').replace(/^import .*$/m,''));
let handler,role='member',memberId=123,queries=0;
const token='test-fixture-only';
const Deno={serve:fn=>handler=fn,env:{get:()=>token}};
const query={count:1,error:null,select(column,options){queries++;assert.equal(options.head,true);return this;},gte(){return this;},eq(){return this;},not(){return this;},is(){return this;}};
const telegram=async()=>Response.json({ok:true,result:{status:role,user:{id:memberId,is_bot:false}}});
new Function('Deno','fetch','createClient',code)(Deno,telegram,()=>({from:()=>query}));
const user=JSON.stringify({id:123});
const auth_date=String(Math.floor(Date.now()/1000));
const key=createHmac('sha256','WebAppData').update(token).digest();
const hash=createHmac('sha256',key).update('auth_date='+auth_date+'\nuser='+user).digest('hex');
const data=new URLSearchParams({user,auth_date,hash}).toString();
function call(action,initData=data){
 return handler(new Request('https://test.invalid/',{method:'POST',body:JSON.stringify({action,initData,is_admin:true,status:'creator'})}));
}
test('only current human channel administrators can read aggregate counts',async()=>{
 for(const status of ['member','restricted','left','kicked','unknown']){
  role=status;
  for(const action of ['admin_access','admin_dashboard'])assert.equal((await call(action)).status,403);
 }
 role='creator';memberId=124;
 assert.equal((await call('admin_dashboard')).status,403);
 assert.equal(queries,0);
 memberId=123;
 for(const status of ['creator','administrator']){
  role=status;
  assert.equal((await (await call('admin_access')).json()).allowed,true);
  const r=await call('admin_dashboard');
  assert.equal(r.status,200);
  assert.match(r.headers.get('cache-control'),/no-store/);
  assert.equal((await r.json()).players,1);
 }
 role='member';
 assert.equal((await call('admin_dashboard')).status,403);
 assert.equal(queries,16);
});

test('profile and legacy startup work without a channel lookup, privileged actions fail closed',async()=>{
 let calls=0;
 const db={
  from:()=>({upsert(){return this},select(){return this},single:()=>({data:{id:1}}),
    eq(){return this},order:()=>({data:[]}),data:[]}),
  rpc:()=>({data:{player:{}}})
 };
 new Function('Deno','fetch','createClient',code)(Deno,async()=>{calls++;throw Error('offline')},()=>db);
 assert.equal((await (await call('check_subscription')).json()).subscribed,true);
 const profile=await call('profile');
 assert.equal(profile.status,200);
 assert.equal((await profile.json()).player.id,1);
 assert.equal(calls,0);
 for(const op of ['admin_access','admin_dashboard','promo_create','promo_list','promo_disable','promo_batch']){
  assert.equal((await call(op)).status,403);
 }
 assert.equal(calls,6);
 assert.notEqual((await call('profile','invalid')).status,200);
});
