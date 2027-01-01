import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clock,availability} from '../src/lib/nightMarket.ts';

test('night market uses server seconds and stops at zero',()=>{
 for(const [seconds,label] of [[57600,'16:00:00'],[7200,'02:00:00'],[61,'00:01:01'],[.5,'00:00:01'],[-1,'00:00:00']])
   assert.equal(clock(seconds),label);
});
test('mine, sold and unavailable take precedence over purchase limit',()=>{
 assert.equal(availability({},false),'');
 assert.equal(availability({},true),'Лимит исчерпан');
 assert.equal(availability({taken:true},true),'Недоступен');
 assert.equal(availability({sold:true,taken:true},true),'Продано');
 assert.equal(availability({mine:true,sold:true,taken:true},true),'Куплено тобой');
});
