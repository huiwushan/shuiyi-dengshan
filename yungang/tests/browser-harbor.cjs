'use strict';
// Real offline page. Only the animation callback is suspended. Progress
// comes from the same input and fixed-step simulation as a manual run.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const {drive,skyline,rooftops}=require('./play-stage.cjs');
const game=process.env.GAME_DIR||path.resolve(__dirname,'..');
const original=process.env.BASELINE_DIR||path.resolve(__dirname,'..','..','yangyang-v2.3');
const url=dir=>pathToFileURL(path.join(dir,'index.html')).href;
function checkLayout(){
 const errors=[],shown=[],pad=[];
 const name=el=>el.dataset.dir||el.id||el.className;
 const visible=el=>!!el.getClientRects().length;
 const isTouch=matchMedia('(pointer:coarse), (max-aspect-ratio:1/1)').matches;
 if(!$('overlay').hidden){
  for(const b of document.querySelectorAll('#actions button')){
   const r=b.getBoundingClientRect();
   if(r.left<0||r.right>innerWidth+.5||r.bottom>innerHeight+.5||b.scrollWidth>b.clientWidth+1)errors.push('clipped '+b.textContent);
   if(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')!==b)errors.push('blocked '+b.textContent);
  }
  return errors
 }
 for(const el of $('hud').querySelectorAll('button,.runValue,.runRoute,#tideLive,#odometer,#raceBanner,#lapLive,#deskhelp,#notice')){
  const r=el.getBoundingClientRect();
  if(!visible(el)||el.id==='notice'&&noticeT<=0)continue;
  if(!r.width||!r.height||r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5)errors.push('bounds '+name(el));
  if(el.tagName==='BUTTON'){
   if(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')!==el)errors.push('blocked '+name(el));
   if(el.matches('#touchpad button,#burstBtn,#pause')&&Math.min(r.height,r.width)<43.8)errors.push('too small '+name(el));
   if(el.closest('#touchpad'))pad.push(name(el));
  }
  for(const [id,b] of shown){
   if(Math.min(r.right,b.right)-Math.max(r.x,b.x)>1&&Math.min(r.bottom,b.bottom)-Math.max(r.y,b.y)>1)errors.push('overlap '+name(el)+' / '+id)
  }
  shown.push([name(el),r])
 }
 const expected=state!=='playing'||!isTouch||g.scene?[]:g.cam>=.5?['a','d','s','w']:g.cam<=.001?['hook','s','w']:['s','w'];
 if(expected.join()!==pad.join())errors.push('pad '+pad+' wanted '+expected);
 if(visible($('deskhelp'))!==(state==='ready'&&!isTouch))errors.push('desktop hint');
 if(visible($('burstBtn'))!==!!(g.dream&&state==='playing'&&g.dream.energy>=100&&!g.dream.burst))errors.push('burst state');
 if(g.cam<.5&&!g.scene&&state==='playing'){
  const r=Harbor.lens(view,g);
  if(r.px<0||r.px>innerWidth||r.floor-r.u*(g.lift+1)<0||r.floor>innerHeight)errors.push('runner out of frame');
  for(const [name,b] of shown){
   if(name!=='runRoute'&&Math.abs(r.px-(b.left+b.right)/2)<b.width*.5+r.u*.34&&r.floor-r.u*g.lift>b.top&&r.floor-r.u*(g.lift+1)<b.bottom)errors.push('covered by '+name)
  }
 }
 return errors
}
async function open(browser,dir,width,height,touch,issues){
 const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:1});
 p.setDefaultTimeout(6000);
 p.on('pageerror',e=>issues.push(e.message));
 p.on('console',m=>{if(m.type()==='error')issues.push(m.text())});
 await p.route(/^https?:/,r=>{issues.push(r.request().url());return r.abort()});
 await p.addInitScript(()=>{
  const frame=window.requestAnimationFrame.bind(window);
  window.afterPaint=()=>new Promise(done=>frame(()=>frame(()=>done())));
  window.requestAnimationFrame=()=>0;
  const Date0=Date;
  window.Date=class extends Date0{constructor(...args){super(...(args.length?args:[2026,11,27,12]))}};
 });
 await p.goto(url(dir));
 await p.waitForFunction(()=>typeof view!=='undefined'&&view.hazards.naturalWidth&&view.forest.naturalWidth&&view.bg.naturalWidth,null,{polling:30});
 await p.evaluate(async()=>{
  const image=new Image();
  image.src=getComputedStyle($('poster')).backgroundImage.slice(5,-2);
  await Promise.all([image.decode(),document.fonts.ready]);
 });
 return p;
}
async function compareMenus(p,ref){
 for(const screen of ['lobby','dream','daily','guide']){
  async function shot(page){
   await page.bringToFront();
   await page.evaluate(s=>{
    home();
    if(s==='dream')showDreamGuide();
    if(s==='daily')showDayGuide(Rally.plan());
    if(s==='guide')showCircuitGuide();
   },screen);
   // The dimmed lobby remains visible behind every guide.
   for(const id of screen==='guide'?['bestLap','eyebrow']:['bestLap']){
    // Verify the intentional new distance independently. Normalize that
    // number in the legacy page only, then compare all four screenshots.
    const label=await page.locator('#'+id).textContent();
    assert.match(label,page===ref?/480 米/:/680 米/);
    if(page===ref)await page.evaluate(key=>{
     $(key).textContent=$(key).textContent.replace('480 米','680 米')
    },id)
   }
   await page.evaluate(()=>afterPaint());
   return page.screenshot({animations:'disabled',caret:'hide'});
  }
  const a=await shot(p),b=await shot(ref);
  if(!a.equals(b)){
   const mismatch=await p.evaluate(async buffers=>{
    const imgs=await Promise.all(buffers.map(data=>createImageBitmap(new Blob([
     Uint8Array.from(atob(data),c=>c.charCodeAt(0))
    ],{type:'image/png'}))));
    const canvas=document.createElement('canvas');
    canvas.width=imgs[0].width;canvas.height=imgs[0].height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const [a,b]=imgs.map(frame=>{
     ctx.drawImage(frame,0,0);frame.close();return ctx.getImageData(0,0,canvas.width,canvas.height).data
    });
    let count=0,left=canvas.width,right=0,top=canvas.height,bottom=0;
    for(let n=0;n<a.length;n+=4){
     if(a[n]===b[n]&&a[n+1]===b[n+1]&&a[n+2]===b[n+2]&&a[n+3]===b[n+3])continue;
     const x=n/4%canvas.width,y=Math.floor(n/4/canvas.width);
     left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);count++
    }
    return {count,left,right,top,bottom}
   },[a.toString('base64'),b.toString('base64')]);
   assert.equal(mismatch.count,0,'V2.3 '+screen+' '+p.viewportSize().width+' changed pixels '+JSON.stringify(mismatch))
  }
 }
 await p.bringToFront();await p.evaluate(()=>home())
}
async function run(browser,width,height,touch,compare){
 const issues=[],p=await open(browser,game,width,height,touch,issues);
 const tag=width+'x'+height+(touch?' touch':' fine');
 try{
  if(compare&&fs.existsSync(path.join(original,'index.html'))){
   const ref=await open(browser,original,width,height,touch,issues);
   try{await compareMenus(p,ref)}finally{await ref.close()}
  }
  await p.evaluate(([doDrive,doCheck])=>{
   const drive=eval('('+doDrive+')'),check=eval('('+doCheck+')');
   const api={get g(){return g},get state(){return state},action,tick,HAZARDS,detach,startRace};
   window.problems=[];
   window.inspectRun=label=>{
    refresh();view.draw(g,clock);
    for(const err of check())problems.push(label+' '+err);
   };
   window.untilM=(m,opts={})=>drive(api,{until:m,...opts});
  },[drive.toString(),checkLayout.toString()]);
  const press=selector=>touch?p.locator(selector).tap():p.locator(selector).click();
  await press('#practice');await p.evaluate(()=>inspectRun('practice'));
  await press('#readyGo');
  await p.evaluate(()=>{untilM(30);inspectRun('at beam')});
  if(touch)await press('[data-dir=w]');else await p.keyboard.press('w');
  assert.equal(await p.evaluate(()=>g.jumps),1,tag);
  await p.keyboard.press('r');
  assert.deepEqual(await p.evaluate(()=>[state,g.time,g.m-g.raceBase,g.jumps,!!g.hook]),['playing',0,0,0,false]);
  await press('#pause');
  assert.equal(await p.evaluate(()=>state),'paused',tag+' pause was accidentally closed by the same press');
  await p.evaluate(()=>inspectRun('paused'));
  await press('#actions .red');
  assert.equal(await p.evaluate(()=>state),'playing');
  const problems=await p.evaluate(([generator,inputs])=>{
   const sky=eval('('+generator+')');
   start('circuit');
   const api={get g(){return g},get state(){return state},action,tick,detach,startRace};
   const checks=[43,55,63,78,87,112,146,180,186,198,214,243,262,272,294,311,330,352,411,422,435,452,481,503,512,527,550,561,570,582,608,612,622,645,670];
   const deck=new Set();
   for(const _ of sky(api,inputs)){
    const s=g.m-g.raceBase,r=Harbor.lens(view,g);
    if(g.onDeck)deck.add(City.spanIndex(s));
    if(r.floor-r.u*(g.lift+1.04)<.115*view.h||r.floor>view.h*.87)
      problems.push('height bounds '+s);
    if(checks.length&&s>=checks[0])inspectRun('sky '+checks.shift())
   }
   if(g.lastLap?.bumps!==0||g.lastLap.count!==3||deck.size!==15)problems.push('incomplete upper route');
   for(const m of [0,14,26,34,49,107,114,134,143,152,185,211,251,300,327,354,385,396,410,418,466,481,504,514,549,580,615,637,669,681]){
    start('circuit');untilM(m,{mixed:true});inspectRun('lap '+m)
   }
   if(g.lastLap.bumps||g.lastLap.count!==3)problems.push('lost stamp');
   retryLap();untilM(122,{mixed:true});inspectRun('best split');
   if($('pacePin').hidden||$('lapLive').hidden)problems.push('best not shown');
   enterDaily(Rally.plan(),true);inspectRun('daily practice');
   enterDream(false,87);
   for(let stage=0;stage<3;stage++){
    if(stage)pickCard(g.dream,stage===1?'guard':'wind');
    inspectRun('stage '+stage+' ready');startRace();
    if(stage===2)action('d');
    inspectRun('stage '+stage+' go');untilM(481,{risk:true});
   }
   inspectRun('dream result');
   if(!g.dream.ended||g.dream.reason!=='clear')problems.push('failed campaign');
   for(const m of [7,246,255,269,508,767,775,783,803,946,967,975,983,1003]){
    start('endless',87);endScene();untilM(m);inspectRun('mountain '+m);
   }
   return problems;
  },[skyline.toString(),rooftops]);
  assert.deepEqual(problems,[],tag);assert.deepEqual(issues,[],tag);
  console.log(tag+' passed'+(compare&&fs.existsSync(path.join(original,'index.html'))?', 4 screens match after distance update':''));
 }finally{await p.close()}
}
async function main(){
 // Keep the strict menu comparison deterministic at tile edges. Real-time
 // and obstacle tests still use the browser’s default rendering path.
 const browser=await chromium.launch({headless:true,args:['--mute-audio','--disable-gpu-rasterization'],
  ...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:{channel:'chrome'})});
 try{
  for(const args of [[1280,720,false,true],[390,844,true,true],[844,390,true,true],[320,568,true],[568,320,true],
    [375,667,true],[667,375,true],[820,1180,true],[1180,820,true],[2560,1080,false],[1440,900,false],[912,512,false]]){
   await run(browser,...args)
  }
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
