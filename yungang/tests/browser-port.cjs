'use strict';
// Check actual foreground pixels after drawing the entire scene (including
// token effects, swing lines, stamps and the runner). A cue calculation
// alone will not catch a sign that is clipped or covered by a touch target.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const base=process.env.GAME_DIR||path.join(__dirname,'..');
const url=pathToFileURL(path.resolve(base,'index.html')).href;

function inspect(pace){
 const faults=[],counters={prompts:0,early:0};
 const w=view.w,h=view.h;
 function sample(n,type,b,now){
  const r=Harbor.lens(view,g),wall=City.bulkhead(n,type);
  const [x,y]=r.at(n),jump=HAZARDS[type].jump;
  const body=b.top*r.u,bottom=b.bottom*r.u;
  const center=y+(type==='G'?.19*r.u:jump?-.47*body:-bottom-(wall?.53*r.u:(body-bottom)*.54));
  const half=b.half*r.scale,rad=Math.min(half*.64,clamp(9.5,r.u*(wall?.235:jump?.21:.173),21));
  if(!now&&(x<rad*1.5||x>w-rad*1.5||center<h*.19||center>h*.86))return false;
  refresh();view.draw(g,clock);
  const label=[pace||'normal',n,type,now?'go':'preview'].join('/');
  if(x<rad||x+rad>w||center-rad<0||center+rad>h)faults.push([label,'outside',x,center]);
  for(const el of document.querySelectorAll('#hud button,#raceBanner,#notice,.runRoute')){
   if(el.id==='notice'&&noticeT<=0||parseFloat(getComputedStyle(el).opacity)===0)continue;
   const a=el.getBoundingClientRect();
   if(a.width&&x+rad>a.left&&x-rad<a.right&&center+rad>a.top&&center-rad<a.bottom){
    if(now)faults.push([label,'covered',el.id||el.dataset.dir||el.className])
   }
  }
  // Sample the coloured metal and the light/dark cores separately so
  // a passing coin, the moon or a tunnel lamp cannot pass this check.
  // Read the backing pixels. The game caps the canvas scale for large
  // displays, so the effective scale can differ from devicePixelRatio.
  const scale=view.c.getTransform().a;
  const left=Math.floor((x-half-5)*scale),top=Math.floor((center-1.6*rad)*scale);
  const image=view.c.getImageData(left,top,Math.ceil((2*half+10)*scale),Math.ceil(rad*3.2*scale));
  let ink=0,white=0,gold=0,metal=0;
  for(let i=0;i<image.data.length;i+=4){
   const red=image.data[i],green=image.data[i+1],blue=image.data[i+2];
   const dx=left+(i/4)%image.width-x*scale,dy=top+Math.floor(i/4/image.width)-center*scale;
   if(dx*dx+dy*dy<(rad*scale)**2*.91){
    if(red<36&&green<45&&blue<68)ink++;
    if(red>228&&green>228&&blue>221)white++;
    if(red>213&&green>182&&blue<180)gold++
   }else if(jump?red>215&&green<185&&blue<100:blue>178&&green>89&&red<99)metal++
  }
  const area=(rad*scale)**2;
  if(ink<.26*area||(now?gold:white)<.30*area||metal<4*scale**2){
   faults.push([label,'pixels',Math.round(rad),ink,white,gold,metal])
  }
  if(now)counters.prompts++;else counters.early++;
  return true
 }
 start('circuit');startRace();
 if(pace)action(pace);
 let sign,preview,due,key;
 for(let i=0;i<8000&&state==='playing';i++){
  const row=g.rows[g.row];
  if(row&&row!==sign){
   const type=row.slots[1],box=boxes[type],n=City.lapAt(row.m);
   const cue=City.approach(g,row.m,type,box,DUCK);
   if(cue?.now){
    sign=row;sample(n,type,box,true);
    due=i+15;key=HAZARDS[type].jump?'w':'s'
   }else if(cue&&cue.seconds<.93&&cue.seconds>.73&&preview!==row){
    if(sample(n,type,box,false))preview=row
   }
  }
  if(i===due)action(key);
  tick(.01)
 }
 if(state!=='finished'||g.bumps||counters.prompts!==City.gates.length)faults.push([pace,'run',state,g.bumps,counters]);
 return {faults,counters}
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
   let count=0,early=0,bad=[];
   // Each speed gets a fresh player. Finishing the previous lap now
   // graduates that player out of the timed tutorial.
   for(const pace of [null,'d','a']){
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor});
    page.on('pageerror',e=>failures.push(e.message));
    await page.route(/^https?:/,route=>{failures.push(route.request().url());return route.abort()});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
    await page.goto(url);
    await page.waitForFunction(()=>typeof view!=='undefined'&&view.hazards.naturalWidth&&view.bg.naturalWidth,null,{polling:25});
    const {faults,counters}=await page.evaluate(inspect,pace);
    count+=counters.prompts;early+=counters.early;
    bad.push(...faults);await page.close()
   }
   const tag=width+'x'+height+' @'+deviceScaleFactor;
   console.log(tag,count+' gold prompts',early+' previews',bad.length+' failures',JSON.stringify(bad.slice(0,5)));
   if(bad.length)failures.push([tag,bad[0]]);
   assert.ok(early>=35);
  }
  assert.deepEqual(failures,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
