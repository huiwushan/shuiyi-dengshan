'use strict';
// Use the actual canvas, including the foreground and the HUD. A reachable
// point must still have a legible hook icon after every layer is drawn.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {skyline,shortcuts}=require('./play-stage.cjs');
const base=process.env.GAME_DIR||path.join(__dirname,'..');
const url=pathToFileURL(path.resolve(base,'index.html')).href;
function inspect({driver,keys}){
 const faults=[],counts={beam:0,pink:0,held:0,dive:0,flash:0,direction:0,unmarked:0};
 const rails=new Set(),rings=new Set(),high=new Set(),dives=new Set();
 function inspectObstacle(row,type,stage){
  refresh();view.draw(g,clock);
  const r=Harbor.lens(view,g),n=lapAt(row.m),[x,y]=r.at(n);
  const b=boxes[type],u=r.u,k=clamp(.59,u/70,1.72),jump=HAZARDS[type].jump,wall=City.bulkhead(n,type);
  const height=(b.top-b.bottom)*u-(jump?1.8*k:0);
  const cy=y+(type==='G'?.19*u:jump?-.47*height:-b.bottom*u-(wall?.53*u:.54*height));
  const size=type==='G'?.214*u:jump?Math.min(.35*height,.219*u):(wall?.235:.173)*u;
  const rad=Math.min(b.half*r.scale*.64,clamp(9.5,size,21));
  const scale=view.c.getTransform().a,R=rad*scale;
  const left=Math.floor(x*scale-1.75*R),top=Math.floor(cy*scale-1.75*R),len=Math.ceil(3.5*R);
  const {data}=view.c.getImageData(left,top,len,len);
  let rim=0,white=0,gold=0,metal=0;
  for(let i=0;i<data.length;i+=4){
   const dx=left+i/4%len+.5-x*scale,dy=top+Math.floor(i/4/len)+.5-cy*scale;
   const d=(dx*dx+dy*dy)/(R*R);
   const red=data[i],green=data[i+1],blue=data[i+2];
   if(d>1.91&&d<2.65&&red>213&&green>213&&blue>201)rim++;
   if(d<.62){
    // The short shutter has an icy #ecffff stripe. Count neutral white
    // arrow paint, not that structural edge, on very short screens.
    if(red>247&&green>247&&blue>247)white++;
    if(red>238&&green>221&&blue>116&&blue<175)gold++
   }
   if(jump?red>218&&green<194&&blue<116:blue>178&&green>79&&red<115)metal++
  }
  // Verify the visible badge itself independently of the aid setting.
  // Each sample is taken at the very same perfect-dodge window.
  const area=R*R;
  if(stage==='flash'){
   if(rim<area*1.15||cy+rad*1.64>view.h||gold<area*.6)faults.push(['white rim',n,rim,gold,Math.round(area)])
  }else{
   if(gold>area*.09||rim>area*.98)faults.push(['timing still visible',stage,n,rim,gold,Math.round(area)]);
   if(stage==='direction'?white<area*.26:white>area*.12)faults.push(['arrow',stage,n,white,Math.round(area)]);
   if(stage==='unmarked'&&type!=='G'&&metal<area*.2)faults.push(['missing obstacle',n,type,metal])
  }
  counts[stage]++
 }
 function sample(socket,kind){
  refresh();view.draw(g,clock);
  const r=Harbor.lens(view,g),n=lapAt(socket.at);
  const x=r.at(n)[0],y=r.y0+(socket.pivot-HAND)*r.u;
  const radius=socket.cut?clamp(10,r.u*.218,23):clamp(10,r.u*.195,20);
  const label=[kind,Math.round(r.s*10)/10,Math.round(x),Math.round(y)].join('/');
  if(x-radius<0||x+radius>view.w||y-radius<0||y+radius>view.h)faults.push([label,'outside']);
  for(const el of document.querySelectorAll('#hud button,#raceBanner,#notice,#lapLive,.runRoute,.runValue,#raceTime')){
   if(el.id==='notice'&&noticeT<=0||parseFloat(getComputedStyle(el).opacity)===0)continue;
   const a=el.getBoundingClientRect();
   if(a.width&&x+radius>a.left&&x-radius<a.right&&y+radius>a.top&&y-radius<a.bottom)faults.push([label,el.id||el.dataset.dir||el.className])
  }
  const scale=view.c.getTransform().a,R=radius*scale;
  const left=Math.floor(x*scale-R*1.1),top=Math.floor(y*scale-R*1.1),len=Math.ceil(R*2.2);
  const {data}=view.c.getImageData(left,top,len,len);
  let white=0,coloured=0,ink=0;
  for(let i=0;i<data.length;i+=4){
   const dx=left+i/4%len-x*scale,dy=top+Math.floor(i/4/len)-y*scale;
   const red=data[i],green=data[i+1],blue=data[i+2];
   if(dx*dx+dy*dy<R*R*.58){
    if(red>206&&green>214&&blue>217)white++;
    if(red<48&&green<60&&blue<86)ink++
   }
   if(kind==='held'?red>222&&green>190&&blue<161:
    socket.cut?red>212&&green<154&&blue>135:red<183&&green>223&&blue>210)coloured++
  }
  const area=R*R;
  if(coloured<area*.61||kind!=='held'&&(white<area*.11||ink<area*.52))faults.push([label,'pixels',white,coloured,ink,Math.round(area)]);
  counts[kind]++
 }
 start('practice',20261227);startRace();
 refresh();
 const pads=Array.from(document.querySelectorAll('#touchpad button'),b=>b.getBoundingClientRect()).filter(b=>b.width);
 function feet(){
  if(!pads.length||faults.length>10)return;
  const r=Harbor.lens(view,g),x=r.px,y=r.floor-r.u*g.lift;
  for(const b of pads)if(y+3>b.top&&y-r.u<b.bottom&&x+r.u*.47>b.left&&x-r.u*.47<b.right){
   faults.push(['touch pad',r.s,x,y,b.top])
  }
 }
 for(const stage of ['flash','direction','unmarked']){
  if(stage!=='flash'){start('practice',20261227);startRace()}
  let last,at=-100,due,button;
  for(let i=0;i<8200&&state==='playing';i++){
   feet();
   const row=g.rows[g.row],type=row?.slots[1],socket=grip();
   if(stage==='flash'&&socket&&(!rails.has(socket.rail)||g.m-at>=5)){
    sample(socket,'beam');rails.add(socket.rail);at=g.m
   }
   if(row&&row!==last&&City.approach(g,row.m,type,boxes[type],DUCK)?.tight){
    last=row;due=i+5;button=HAZARDS[type].jump?'w':'s';inspectObstacle(row,type,stage)
   }
   if(i===due)action(button);
   tick(.01)
  }
  if(g.lastLap?.perfects!==City.gates.length||g.bumps||counts[stage]!==City.gates.length)
   faults.push(['street',stage,g.bumps,g.lastLap?.perfects])
 }
 if(rails.size!==City.rails.length)faults.push(['missing',City.rails.filter(t=>!rails.has(t))]);
 // A clean practice lap must not withdraw hints from a first official start.
 start('circuit',20261227);
 const api={get g(){return g},get state(){return state},startRace,detach,action,tick};
 const go=eval('('+driver+')');
 for(const _ of go(api,keys)){
  feet();
  const socket=grip();
  if(socket?.cut&&!rings.has(socket.rail)){
   sample(socket,'pink');rings.add(socket.rail);
   if(!$('hook').classList.contains('ring'))faults.push(['pad',lapAt(g.m)])
  }
  if(g.hook&&(g.hook.age>=.18||g.hook.cut)&&!high.has(g.hook.rail)){
   sample(g.hook,'held');high.add(g.hook.rail)
  }
  if(canDive(g)&&!dives.has(g.link)){
   refresh();view.draw(g,clock);
   if(!padText.s.parentElement.classList.contains('dive'))faults.push(['slide',lapAt(g.m)]);
   dives.add(g.link);counts.dive++
  }
 }
 refresh();
 const result=g.lastLap;
 if(state!=='finished'||g.bumps||result?.lines.length!==3||counts.pink!==3||counts.dive!==3||counts.held<8)
  faults.push(['upper',state,g.bumps,counts,result]);
 const text=document.querySelector('.moreStats summary')?.textContent;
 if(!text?.includes('近道 3/3')||!text.includes('完美闪避 1'))faults.push(['result',text]);
 if(document.documentElement.scrollWidth>innerWidth+1)faults.push(['overflow']);
 return {counts,faults}
}

(async()=>{
 const browser=await chromium.launch({headless:true,args:['--mute-audio'],
  ...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:{channel:'chrome'})});
 try{
  const failures=[];
  const screens=[
   [1280,720,false],[390,844,true],[844,390,true],[320,568,true],[568,320,true],[1920,800,false],
   [390,844,true,1.5],[375,812,true,3],[844,390,true,2],[820,1180,true,2]
  ];
  for(const [width,height,touch,deviceScaleFactor=1] of screens){
   const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor});
   page.on('pageerror',e=>failures.push(e.message));
   await page.route(/^https?:/,route=>{failures.push(route.request().url());return route.abort()});
   await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
   await page.goto(url);
   await page.waitForFunction(()=>typeof view!=='undefined'&&view.hazards.naturalWidth&&view.bg.naturalWidth,null,{polling:25});
   const {counts,faults}=await page.evaluate(inspect,{driver:skyline.toString(),keys:shortcuts});
   const tag=width+'x'+height+' @'+deviceScaleFactor;
   console.log(tag,JSON.stringify(counts),faults.length+' issues',JSON.stringify(faults.slice(0,6)));
   if(faults.length)failures.push([tag,faults[0]]);
   await page.close()
  }
  assert.deepEqual(failures,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
