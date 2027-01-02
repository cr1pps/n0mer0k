import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
const source=readFileSync(new URL('../src/lib/newWin.ts',import.meta.url),'utf8');
const {newWin}=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(source)).toString('base64'));
const now=Date.now();
const row={id:6,category:'plate',nickname:'Иван',label:'А777АА 77',amount:4000000,happened:new Date(now).toISOString()};
test('ignore sales, small prizes, stale events and repeats',()=>{
 const records=[{...row,id:9,category:'auction'},{...row,id:8,amount:3000000},{...row,id:7,happened:new Date(now-65000).toISOString()},row];
 assert.deepEqual(newWin(records,6,now),{cursor:9,message:''});
});
test('one notice for the largest fresh win and no container price for a car',()=>{
 const upgrade={...row,id:7,category:'upgrade',amount:5000000};
 assert.match(newWin([row,upgrade],4,now).message,/апгрейд/);
 assert.match(newWin([row],4,now).message,/А777АА/);
 const car={...row,category:'car',label:'gt_1',rarity:'legendary'};
 assert.equal(newWin([car],0,now).message,'Иван · Легендарная машина · GT 1');
 assert.equal(newWin([{...car,rarity:'rare'}],0,now).message,'');
});
