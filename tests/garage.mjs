import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const bundle=await build({stdin:{contents:"export * from './src/lib/garageDemand';export * from './src/lib/garageFavorites';export * from './src/lib/garageFilters'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false});
const {priceGarage,canSell,readStars,filterGarage,DEFAULT_GARAGE_FILTERS}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const rows=[1,2,3,4,5].map(id=>({id,plate:id===5?'В555ВВ 77':'А777МР 97',rarity:'epic',reward:id*100,isVault:id===3,seasonalEventId:id===4?'holiday':null}));
const stars=new Set([1]);
const visible=filters=>filterGarage(rows,{...DEFAULT_GARAGE_FILTERS,...filters},undefined,stars);
test('filtered sale omits hidden plates, stars, vault and events',()=>{
 const sale=visible({query:'A777MP'}).filter(row=>canSell(row,stars));
 assert.deepEqual(sale.map(r=>r.id),[2]);
 assert.equal(sale.reduce((s,r)=>s+r.reward,0),200);
 assert.equal(canSell({},stars),false);
});
test('stars use inventory ids, including identical plates',()=>{
 assert.deepEqual(visible({scope:'stars'}).map(r=>r.id),[1]);
 assert.equal(visible({scope:'stars',query:'555'}).length,0);
});
test('sorting does not reorder inventory',()=>{
 assert.deepEqual(visible({sort:'price-desc'}).map(r=>r.id),[5,4,3,2,1]);
 assert.equal(rows[0].id,1);
});
test('account isolation and invalid storage',()=>{
 const storage={getItem:key=>({a:'[1]',b:'[2]',c:'[null]',d:'{'}[key]??null)};
 assert.ok(readStars(storage,'a').has(1));
 assert.ok(!readStars(storage,'b').has(1));
 assert.equal(readStars(storage,'empty').size,0);
 for(const key of ['c','d'])assert.throws(()=>readStars(storage,key));
 assert.throws(()=>readStars({getItem(){throw Error()}},'a'));
});
test('demand changes displayed price and sort without modifying the stored plate',()=>{
 const board={day:'2027-01-01',offers:{2:{plate:rows[1].plate,total:260,extra:60,available:true},3:{plate:rows[2].plate,total:330,extra:30,available:false}}};
 const prices=priceGarage(rows,board);
 assert.equal(prices[1].saleDay,board.day);
 assert.equal(prices[1].reward,260);
 assert.equal(prices[1].extra,60);
 assert.equal(prices[2].saleDay,undefined);
 assert.equal(rows[1].reward,200);
 const second=priceGarage(rows,{...board,offers:{...board.offers,5:{plate:rows[4].plate,total:270,extra:0,available:true}}});
 assert.deepEqual(filterGarage(second,{...DEFAULT_GARAGE_FILTERS,sort:'price-desc'}).map(x=>x.id),[4,3,5,2,1]);
});
test('missing or mismatched quotes cannot enable a garage sale',()=>{
 const prices=priceGarage(rows,{day:'2027-01-01',offers:{1:{plate:'obsolete',total:150,extra:50,available:true}}});
 assert.ok(prices.every(row=>!row.saleDay));
 assert.ok(priceGarage(rows,null).every(row=>!row.saleDay));
});
