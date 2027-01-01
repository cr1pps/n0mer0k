import {test} from 'node:test';
import assert from 'node:assert/strict';
import {remaining} from '../src/lib/clubGoals.ts';
const g={tier:3,target:250,personal:20,prize:50000,claimed:false};
test('club, individual and participant thresholds are independent',()=>{
 const progress={today:250,mine:20,active:3};
 assert.deepEqual(remaining(g,progress),[]);
 for(const key of Object.keys(progress)){
  assert.equal(remaining(g,{...progress,[key]:progress[key]-1}).length,1);
 }
 assert.equal(remaining(g,{today:0,mine:0,active:0}).length,3);
});
test('one active member can finish first goal and the label stays clear after claim',()=>{
 const first={tier:1,target:30,personal:5,prize:10000,claimed:false};
 assert.deepEqual(remaining(first,{today:30,active:1,mine:30}),[]);
 assert.deepEqual(remaining({...first,claimed:true},{today:0,mine:0,active:0}),[]);
});
