import {forwardRef,useEffect,useImperativeHandle,useRef} from 'react';

type Ctx=CanvasRenderingContext2D;
type Vec=[number,number,number];
type Kind='dice'|'slots';
export type Motion={start:()=>void;land:(values:number[])=>Promise<void>;cancel:()=>void};
const {sin,cos,PI}=Math;
const mod=(n:number,m:number)=>((n%m)+m)%m;
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const reduced=()=>document.documentElement.classList.contains('n0merok-reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
function gradient(c:Ctx,y:number,h:number,colors:string[]){
 const g=c.createLinearGradient(0,y,0,y+h);
 colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
 return g;
}
function box(c:Ctx,x:number,y:number,w:number,h:number,r:number,fill:string|CanvasGradient){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
}
function dot(c:Ctx,x:number,y:number,r:number,fill:string|CanvasGradient){
 c.beginPath();c.arc(x,y,r,0,PI*2);c.fillStyle=fill;c.fill();
}
const paths=[
 'M0 -44L34 0 0 44 -34 0Z',
 'M0 -44C-8 -29 -39 -14 -39 7C-39 30 -13 30 -5 14Q-5 32 -18 39H18Q5 32 5 14C13 30 39 30 39 7C39 -14 8 -29 0 -44Z',
 'M0 40C-6 30 -42 7 -42 -13C-42 -40 -12 -43 0 -22C12 -43 42 -40 42 -13C42 7 6 30 0 40Z',
 'M0 -45L13 -14 44 -12 20 9 27 41 0 24 -27 41 -20 9 -44 -12 -13 -14Z',
 'M-37 -41H38L34 -25Q6 3 5 41H-22Q-16 0 14 -22H-20L-24 -11H-37Z'
].map(p=>new Path2D(p));
const inks=[['#62d4ff','#1269c3','#0d2964'],['#768698','#202739','#050912'],['#ff7b7e','#dc103c','#85051b'],['#fff078','#ffbb14','#b35e02'],['#ff7260','#ed1d2d','#9a061a']];
function icon(c:Ctx,n:number){
 const p=paths[n];
 c.lineJoin='round';c.lineWidth=9;c.strokeStyle='#522913';c.stroke(p);
 c.lineWidth=5;c.strokeStyle='#ffdc80';c.stroke(p);
 c.fillStyle=gradient(c,-42,84,inks[n]);c.fill(p);
 c.clip(p);c.fillStyle='#ffffff36';c.beginPath();c.ellipse(-9,-30,60,22,-.24,0,PI*2);c.fill();
}
function slots(c:Ctx,pos:number[],moving:boolean){
 const gold=gradient(c,12,276,['#ffec9a','#bc721e','#fff0aa','#a85d13','#fed781']);
 c.shadowBlur=14;c.shadowColor='#000a';c.shadowOffsetY=6;
 box(c,9,12,582,276,36,gold);c.shadowColor='transparent';
 box(c,16,19,568,262,30,gradient(c,16,264,['#772428','#3d0c17','#851e29']));
 box(c,36,36,528,228,17,gold);box(c,40,40,520,220,15,'#231816');
 for(let i=0;i<3;i++){
  const x=51+i*169;
  c.save();box(c,x,49,160,202,10,'#fff7da');c.clip();
  const center=Math.round(pos[i]);
  for(let k=center-2;k<=center+2;k++){
   const rad=(k-pos[i])*.89;
   if(Math.abs(rad)>1.48)continue;
   c.save();c.translate(x+80,150+144*sin(rad));c.scale(1.16,1.16*cos(rad));icon(c,mod(k,5));c.restore();
  }
  c.fillStyle=gradient(c,49,202,['#28160bec','#84633a44','#ffffff00','#ffffff00','#53371855','#1f1008ef']);
  c.fillRect(x,49,160,202);c.restore();
 }
 for(let i=0;i<20;i++){
  for(const y of [28,272])dot(c,53+i*26,y,4.6,(i+(moving?Math.floor(pos[2]):0))%3?'#dc913b':'#fff9c3');
 }
 for(const side of [1,-1]){
  c.save();if(side<0){c.translate(600,0);c.scale(-1,1);}
  c.beginPath();c.moveTo(18,131);c.lineTo(63,150);c.lineTo(18,169);c.closePath();
  c.fillStyle='#ffce4e';c.fill();c.strokeStyle='#fff3bb';c.lineWidth=3;c.stroke();c.restore();
 }
}
const pips=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
// Faces are paired across the three local axes. Opposite faces add to seven.
const faces=[[3,4],[2,5],[1,6]];
const orient=[[0,0],[0,0],[1,0],[0,-1],[0,1],[-1,0],[2,0]];
function die(c:Ctx,x:number,y:number,height:number,rx:number,ry:number,spin:number){
 function project(a:number,b:number,z:number):Vec{
  const u=a*cos(ry)+z*sin(ry),w=z*cos(ry)-a*sin(ry);
  const v=b*cos(rx)-w*sin(rx),depth=b*sin(rx)+w*cos(rx);
  const dx=u*cos(spin)-v*sin(spin),dy=v*cos(spin)+u*sin(spin);
  return [dx,dy*cos(.44)-depth*sin(.44),dy*sin(.44)+depth*cos(.44)];
 }
 const axes=[project(1,0,0),project(0,1,0),project(0,0,1)];
 const scale=1+height/1150;
 c.save();c.translate(x,y+39);c.scale(1,.54);
 const shade=c.createRadialGradient(0,0,12,0,0,107+height*.35);
 shade.addColorStop(0,'rgba(0,0,0,'+(.69-height*.004)+')');shade.addColorStop(1,'#0000');
 dot(c,0,0,155,shade);c.restore();
 c.save();c.translate(x,y-height*.36);c.scale(scale,scale);
 const size=59;
 dot(c,0,0,size,'#caba9a');
 for(let i=0;i<3;i++){
  const normal=axes[i],u=axes[(i+1)%3],v=axes[(i+2)%3];
  if(Math.abs(normal[2])<.0001)continue;
  const dir=Math.sign(normal[2]),value=faces[i][dir>0?0:1];
  const light=dir*(.8*normal[2]-.32*normal[0]-.43*normal[1]);
  c.save();c.transform(u[0],u[1],v[0],v[1],size*dir*normal[0],size*dir*normal[1]);
  box(c,-60,-60,120,120,13,gradient(c,-60,120,['#fffefa','#fffae7','#e9d9bb']));
  c.fillStyle='rgba(81,52,25,'+clamp(.45-light*.46)+')';c.fill();
  c.lineWidth=2.5;c.strokeStyle='#fff9df88';c.stroke();
  for(const p of pips[value]){
   const px=(p%3-1)*34,py=(Math.floor(p/3)-1)*34,r=value===1?14:10;
   dot(c,px,py+1,r+1,'#fff8de');
   dot(c,px,py,r,gradient(c,py-r,r*2,value===1?['#6e0711','#e8132a']:['#00040a','#344056']));
  }
  c.restore();
 }
 c.restore();
}
function dice(c:Ctx,from:number[],to:number[],time:number,waiting=false){
 for(let i=0;i<2;i++){
  const side=i?1:-1;
  const t=waiting?0:clamp((time-i*.09)/(1.67+i*.16));
  const f=1-(1-t)**2.1;
  const arc=(start:number,end:number,h:number)=>{
   const u=clamp((t-start)/(end-start));return 4*h*u*(1-u);
  };
  const h=arc(0,.5,112)+arc(.5,.76,31)+arc(.76,.91,10)+arc(.91,1,3);
  const start=orient[from[i]],end=orient[to[i]];
  const turn=(axis:number,rolls:number)=>(start[axis]+(end[axis]-start[axis]+rolls*4)*f)*PI/2;
  const shake=waiting?sin(time*25+i)*.13:0;
  const x=300+side*(108+43*sin(f*PI))+shake*34;
  const y=155+side*14+sin(f*PI)*18;
  die(c,x,y,h,turn(0,i?2:3)+shake,turn(1,i?-3:2),side*(.24+f*PI*2+shake));
 }
}
export const CasinoMotion=forwardRef<Motion,{game:Kind}>(function CasinoMotion({game},ref){
 const canvas=useRef<HTMLCanvasElement>(null);
 const last=useRef(game==='slots'?[4,2,0]:[3,4]);
 const frame=useRef(0),started=useRef(0),finish=useRef<(()=>void)|null>(null);
 function render(values:number[],time:number,waiting=false,still=false){
  const el=canvas.current,ctx=el?.getContext('2d');if(!ctx||!el)return;
  ctx.setTransform(1.5,0,0,1.5,0,0);ctx.clearRect(0,0,600,300);
  if(game==='dice')dice(ctx,last.current,values,time,waiting);
  else slots(ctx,values,!still);
  if(still)el.dataset.result=values.join(',');
 }
 function reset(){
  cancelAnimationFrame(frame.current);finish.current?.();finish.current=null;
  render(last.current,2,false,true);
 }
 useEffect(()=>{reset();return()=>{cancelAnimationFrame(frame.current);finish.current?.();};},[]);
 useImperativeHandle(ref,()=>({
  cancel:reset,
  start(){
   started.current=performance.now();
   if(reduced())return;
   function loop(now:number){
    const elapsed=Math.max(0,now-started.current)/1000;
    if(game==='slots')render(last.current.map((n,i)=>n-elapsed*(16+i)),elapsed,true);
    else render(last.current,elapsed,true);
    frame.current=requestAnimationFrame(loop);
   }
   frame.current=requestAnimationFrame(loop);
  },
  land(values){
   cancelAnimationFrame(frame.current);
   const begin=performance.now(),elapsed=(begin-started.current)/1000;
   const origins=last.current.map((v,i)=>v-elapsed*(16+i));
   return new Promise<void>(done=>{
    finish.current=done;
    function tick(now:number){
     const t=Math.max(0,now-begin)/1000;
     if(reduced()||t>=(game==='dice'?1.92:2.54)){
      last.current=values;finish.current=null;render(values,2,false,true);done();return;
     }
     if(game==='dice')render(values,t);
     else render(values.map((v,i)=>{
      const duration=1.26+i*.54,u=clamp(t/duration);
      const distance=5*Math.round(((16+i)*duration*.52-origins[i]+v)/5)+origins[i]-v;
      const spring=clamp((t-duration)/.20);
      return origins[i]-distance*(1-(1-u)**((16+i)*duration/distance))-.13*sin(spring*PI*2)*(1-spring);
     }),t);
     frame.current=requestAnimationFrame(tick);
    }
    tick(begin);
   });
  }
 }),[]);
 return <canvas className={'cs-motion cs-'+game} ref={canvas} width={900} height={450} aria-hidden="true"/>;
});
