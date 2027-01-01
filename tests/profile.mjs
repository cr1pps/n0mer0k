import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

test('collector profile distinguishes personal stats from public showcase',async()=>{
 const server=await createServer({server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true},appType:'custom'});
 try{
  const {CollectorShowcase}=await server.ssrLoadModule('/src/components/CollectorShowcase.tsx');
  const render=data=>renderToStaticMarkup(createElement(CollectorShowcase,{data,level:3,save:async()=>{}}));
  const base={label:'На старте',title:'start',car:'onyx_gt',featured:[{kind:'civilian',plate:'А777МР 97'}]};
  const visitor=render(base);
  assert.match(visitor,/Onyx GT/);
  assert.doesNotMatch(visitor,/Настроить|Оценка коллекции|В сейфе|₽/);
  const own={...base,plates:['А777МР 97','Е777КХ 77','М123ОО 77','А600АА 99'].map((plate,i)=>({id:i+1,plate,kind:'civilian',reward:100-i})),featured:[],visible:false,opened:50,xp:220,plateSum:394,carSum:12000000,vaultCount:0,cars:[{model:'onyx_gt',count:1}],titles:[]};
  const html=render(own);
  assert.match(html,/Настроить/);
  assert.match(html,/Самые дорогие/);
  assert.equal(html.match(/class="cs-row"/g).length,3);
  assert.match(html.replace(/\s/g,''),/12000394₽/);
  assert.match(render({...own,plates:[],cars:[],car:null}),/После открытия контейнера/);
 }finally{await server.close();}
});
