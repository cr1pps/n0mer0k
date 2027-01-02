import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
test('recent draws retain duplicates and sold plates, isolate players and cap at 100',async()=>{
 const server=await createServer({server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true},appType:'custom'});
 try{
  const {prependDrops,readHistory}=await server.ssrLoadModule('/src/lib/dropHistory.ts');
  const {DropHistory}=await server.ssrLoadModule('/src/components/DropHistory.tsx');
  const row={plate:'А777АА 77',rarity:'legendary',reward:90000,status:'sold'};
  let rows=[];
  for(let i=0;i<11;i++)rows=prependDrops(Array.from({length:10},(_,j)=>({...row,reward:i*10+j})),rows,i);
  assert.equal(rows.length,100);
  assert.equal(rows[0].reward,109);
  assert.equal(rows.at(-1).reward,10);
  globalThis.localStorage={getItem:key=>key==='n0.drops.33'?JSON.stringify(rows):'bad'};
  assert.deepEqual(readHistory(33),rows);
  assert.deepEqual(readHistory(34),[]);
  const html=renderToStaticMarkup(createElement(DropHistory,{rows,saved:true,close(){}}));
  assert.equal(html.match(/<article/g).length,100);
  assert.match(html,/Автопродажа/);
  assert.match(html,/А777АА 77/);
  delete globalThis.localStorage;
  assert.deepEqual(readHistory(33),[]);
 }finally{delete globalThis.localStorage;await server.close();}
});
