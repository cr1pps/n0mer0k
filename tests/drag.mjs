// Run with node --experimental-strip-types --test tests/drag.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advance,boost,canBoost,classPower,estimate,green,press,race,standard} from '../src/lib/drag.ts';

for(const [tier,original] of Object.entries({common:1393,rare:1298,epic:1221,legendary:1152})){
 test(tier+' keeps stock timing and each upgrade improves the estimate',()=>{
  const power=classPower(tier);
  assert.equal(estimate(power,standard),original);
  for(const part of Object.keys(standard)){
   let previous=original;
   for(let level=1;level<=3;level++){
    const time=estimate(power,{...standard,[part]:level});
    assert.ok(time>0&&time<previous,part+' '+level);
    previous=time;
   }
  }
 });
}
test('nitro is single use from third gear and does not affect the rival',()=>{
 const setup={engine:3,turbo:3,gearbox:3,nitro:3};
 const r=race(1,250,setup);
 advance(r,275);
 press(r);
 for(let gear=0;gear<2;gear++){
  boost(r);
  assert.equal(r.boostEnd,0);
  while(!green(r.you)&&!r.result)advance(r,r.tick+1);
  press(r);
 }
 assert.ok(canBoost(r));
 boost(r);
 const end=r.tick+300;
 assert.equal(r.boostEnd,end);
 advance(r,end+1);
 boost(r);
 assert.equal(r.boostEnd,end);
 assert.ok(!canBoost(r));
 const stock=race(1,250);
 advance(stock,r.tick);
 assert.deepEqual(r.cpu,stock.cpu);
 assert.equal(race(1,250,setup).boostEnd,0);
});
