import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {plateSeries,seriesExample,seriesName} from '../src/lib/plateSeries.ts';
const sql=readFileSync(new URL('../supabase/migrations/20261227200000_plate_series.sql',import.meta.url),'utf8');
for(const [kind,groups] of Object.entries(plateSeries)){
 test(kind,()=>{
  const pool=sql.split('\n').find(s=>s.includes("when '"+kind+"' then (array"));
  assert.ok(pool);
  assert.equal(groups.length,4);
  const values=new Set();
  for(const [,ls,ds] of groups){
   for(const set of [ls,ds])assert.ok(pool.includes("'"+set.join(' ')+"'"));
   assert.ok(ls.every(l=>kind==='diplomatic'?/^\d$/.test(l):/^[АВЕКМНОРСТУХ]+$/.test(l)));
  }
  for(let i=0;i<256;i++){
   const {plate,name}=seriesExample(kind,i,'197');
   const body=plate.replace(/ 197$/,'');
   assert.equal(seriesName(kind,body),name);
   assert.equal(plate.endsWith(' 197'),!['scooter','courier'].includes(kind));
   values.add(plate);
  }
  assert.equal(values.size,256);
 });
}
