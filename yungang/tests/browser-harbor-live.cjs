'use strict';
// Real browser input through all four switchbacks. Read game time to release
// the rope and to sample frame intervals. Never replace the animation clock.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function main(){
 const dir=process.env.GAME_DIR||path.join(__dirname,'..');
 const file=pathToFileURL(path.resolve(dir,'index.html')).href;
 const browser=await chromium.launch({headless:true,args:['--mute-audio'],
  ...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:{channel:'chrome'})});
 try{
  const issues=[];
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>issues.push(e.message));
  page.on('console',m=>{if(m.type()==='error')issues.push(m.text())});
  await page.route(/^https?:/,r=>{issues.push(r.request().url());return r.abort()});
  await page.goto(file);
  page.setDefaultTimeout(9000);
  const press=k=>page.keyboard.press(k);
  const click=s=>page.locator(s).click();
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(key)));
  await click('[data-mode=circuit]');await press('Space');
  await page.waitForFunction(()=>state==='playing');
  assert.equal(await page.locator('#sealRow span').count(),3);
  assert.ok(await page.locator('#deskhelp').isHidden());
  let last=-1,release=-1,second=false,paused=false,watchdog=Date.now()+78000;
  const intervals=[];
  while(Date.now()<watchdog){
   const event=await page.evaluate(({last,release,second,paused})=>new Promise(done=>{
    const start=performance.now(),frames=[];
    let prior=0;
    const send=event=>done({...event,frames});
    function see(t){
     if(prior&&t>prior)frames.push(t-prior);
     prior=t;
     if(state!=='playing')return send({end:state});
     const s=g.m-g.raceBase,q=g.rows[g.row],at=q?.m-g.raceBase;
     if(!paused&&s>6)return send({hold:true});
     if(release<0&&s>=30)return send({attach:g.time});
     if(release>0&&g.time>=release)return send({detach:true});
     if(!second&&s>=397)return send({again:true});
     if(q&&at!==44&&at!==416&&last!==q.m){
      const def=HAZARDS[q.slots[1]];
      if(def&&(q.m-g.m)/Math.max(5,g.speed)<=.545)return send({key:def.jump?'w':'s',gate:q.m});
     }
     if(t-start>3000)return send({});
     requestAnimationFrame(see)
    }
    see(start)
   }),{last,release,second,paused});
   intervals.push(...event.frames);
   if(event.end)break;
   if(event.hold){
    await press('p');paused=true;
    const readPose=()=>page.evaluate(()=>[state,g.m,g.time,g.lift,!!g.hook]);
    const before=await readPose();
    await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
    assert.equal(before[0],'paused');assert.deepEqual(await readPose(),before);
    await click('#actions .red');continue
   }
   if(event.attach){
    await page.keyboard.down('Space');assert.ok(await page.evaluate(()=>!!g.hook));
    release=event.attach+.47;continue
   }
   if(event.detach){await page.keyboard.up('Space');release=0;continue}
   if(event.again){await press('w');second=true;continue}
   if(event.key){await press(event.key);last=event.gate}
  }
  const lap=await page.evaluate(()=>[state,g.lastLap?.ms,g.lastLap?.bumps,g.lastLap?.count]);
  assert.equal(lap[0],'finished');assert.deepEqual(lap.slice(2),[0,3]);
  const archive=await read();
  assert.equal(archive.circuitV1.clears,1);assert.equal(archive.rallyV1.circuit.ms,lap[1]);
  await click('#actions .red');
  await page.waitForFunction(()=>state==='playing'&&g.m>g.raceBase+5);
  assert.equal(await page.evaluate(()=>g.pacer.ms),lap[1]);
  assert.ok(await page.locator('#pacePin.paceGhost').isVisible());
  await press('r');
  assert.ok(await page.evaluate(()=>state==='playing'&&g.time<.3&&!g.hook&&!g.bumps));
  assert.deepEqual(await read(),archive);
  assert.deepEqual(issues,[]);
  intervals.sort((a,b)=>a-b);
  console.log('Live circuit, 3/3 stamps, pause, real hook, double jump, best replay, R retry, 0 bumps. '+lap[1]+' ms');
  console.log('Chrome observed '+intervals.length+' frame intervals, median '+intervals[Math.floor(intervals.length/2)].toFixed(1)+' ms, p95 '+intervals[Math.floor(intervals.length*.95)].toFixed(1)+' ms.');
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
