'use strict';
// Unmodified offline build, real animation clock and browser input devices.
// No movement, save data or animation state is written from the page harness.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const {rooftops,relay,shortcuts}=require('./play-stage.cjs');

async function main(){
 const dir=path.resolve(process.env.GAME_DIR||path.join(__dirname,'..'));
 const file=pathToFileURL(path.join(dir,'index.html')).href;
 const touch=process.argv.includes('--touch');
 const fly=process.argv.includes('--shortcuts');
 const progress=process.argv.includes('--progress');
 const throughGates=fly||process.argv.includes('--relay');
 const browser=await chromium.launch({headless:true,args:['--mute-audio'],
  ...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:{channel:'chrome'})});
 try{
  const issues=[];
  const page=await browser.newPage({
   viewport:touch?{width:390,height:844}:{width:1280,height:720},
   hasTouch:touch,isMobile:touch,deviceScaleFactor:1
  });
  page.on('pageerror',e=>issues.push(e.message));
  page.on('console',m=>{if(m.type()==='error')issues.push(m.text())});
  await page.route(/^https?:/,r=>{issues.push(r.request().url());return r.abort()});
  const pen=touch?await page.context().newCDPSession(page):null;
  const pads={};
  const click=id=>touch?page.locator(id).tap():page.locator(id).click();
  await page.goto(file);
  if(progress){
   // Complete two official laps with the same inputs. A real reload between
   // starts tests the persisted level without manufacturing save data.
   for(const level of [0,1]){
    await run(level,true);
    assert.match(await page.locator('.lapHint').innerText(),level?/隐藏跳滑箭头/:/只留方向箭头/);
    await page.reload()
   }
  }
  await run(progress?2:0,false);

  async function run(level,official){
   await click(official?'[data-mode=circuit]':'#practice');
   const cues=()=>page.evaluate(()=>activeCues(g));
   assert.equal(await cues(),level);
   if(progress&&!official){
    const toggle=()=>touch?click('#tempoBtn'):page.keyboard.press('f');
    await toggle();assert.equal(await cues(),0);
    await toggle();assert.equal(await cues(),level)
   }
   // The desktop run includes the ready animation. Touch skips it.
   if(touch)await click('#readyGo');
   await page.waitForFunction(()=>state==='playing');
   assert.equal(await cues(),level);
   if(touch)for(const [key,id] of [['hook','#hook'],['w','[data-dir=w]'],['s','[data-dir=s]']]){
    const r=await page.locator(id).boundingBox();
    assert.ok(r,id);
    pads[key]={x:r.x+r.width/2,y:r.y+r.height/2,id:1};
   }
   let holding=false;
   const input=async(k,down)=>{
    if(touch){
     const points=holding?[pads.hook,{...pads[k],id:2}]:[pads[k]];
     await pen.send('Input.dispatchTouchEvent',{type:down?'touchStart':'touchEnd',touchPoints:down?points:[]})
    }else await page.keyboard[down?'down':'up'](k==='hook'?'Space':k)
   };
   await page.evaluate(()=>{
    const visited=new Set(),upper=new Set(),gaps=[];
    let last=0;
    window.measurements={visited,upper,gaps,slow:[]};
    function observe(t){
     if(state!=='playing')return;
     if(last&&t>last){
      gaps.push(t-last);
      if(t-last>24)measurements.slow.push([+(g.m-g.raceBase).toFixed(1),+(t-last).toFixed(1)])
     }
     if(g.onDeck&&g.tier!==3){
      const s=g.m-g.raceBase;
      if(g.tier===2){
       const i=City.roofSpans.findIndex(([a,b])=>a<=s&&s<=b);
       upper.add(i);
       // The upper rail continues beyond the lower rail at the first bend.
       // Use the midpoint to identify which pair of spans was traversed.
       const [a,b]=City.roofSpans[i];
       visited.add(City.spanIndex((a+b)/2))
      }else visited.add(City.spanIndex(s))
     }
     last=t;requestAnimationFrame(observe)
    }
    requestAnimationFrame(observe)
   });
   const events=[];
   for(const [at,k,ticks] of fly?shortcuts:throughGates?relay:rooftops){
    // Aim slightly early to include the cost of dispatching a real event.
    await page.waitForFunction(x=>state!=='playing'||g.m-g.raceBase>=x,at-.08,{timeout:11000});
    await input(k,true);
    const data=await page.evaluate(()=>[g.m-g.raceBase,g.time,!!g.hook,g.bumps,g.hookWait,g.action]);
    events.push([at,+data[0].toFixed(2),data[3]]);
    if(ticks){
     if(throughGates&&[150,220,301,550].includes(at)){
      assert.ok(data[4]>0&&!data[2]&&data[5]==='s','hold under door '+JSON.stringify(events));
      await page.waitForFunction(()=>!!g.hook,null,{timeout:1400})
     }else assert.ok(data[2],'missed rail '+JSON.stringify(events));
     if(fly&&[187,333,642].includes(at)){
      assert.ok(await page.evaluate(()=>g.hook?.cut?.name),'ring '+JSON.stringify(events));
      // Keep the first finger or Space down until the slide takes over.
      holding=true;continue
     }
     await page.waitForFunction(t=>g.time>=t,data[1]+ticks*.01-.005,{timeout:2500})
    }
    await input(k,false);
    if(holding){
     assert.equal(k,'s');
     if(!touch)await input('hook',false);
     holding=false;
     assert.ok(await page.evaluate(()=>g.chute?.name),'slide '+JSON.stringify(events))
    }
   }
   await page.waitForFunction(()=>state==='finished',null,{timeout:9000});
   const out=await page.evaluate(()=>{
    const {visited,upper,gaps}=measurements;
    const a=gaps.sort((a,b)=>a-b);
    const at=f=>+a[Math.floor(f*(a.length-1))].toFixed(1);
    return {lap:g.lastLap.ms,lines:g.lastLap.lines,perfects:g.lastLap.perfects,stamps:g.lastLap.count,bumps:g.lastLap.bumps,
     decks:Array.from(visited),upper:Array.from(upper),slow:measurements.slow.slice(0,5),frames:a.length,median:at(.5),p95:at(.95),max:at(1)}
   });
   console.log(touch?'touch':'keyboard','cues='+level,fly?'shortcuts':throughGates?'relay':'roofs',JSON.stringify(out));
   assert.equal(out.bumps,0,JSON.stringify(events));
   assert.equal(out.stamps,3,JSON.stringify(events));
   const ordinary=Array.from({length:15},(_,i)=>i);
   assert.deepEqual(out.decks,fly?ordinary.filter(i=>i!==3):ordinary,JSON.stringify(events));
   if(fly){
    assert.deepEqual(out.lines,['列车顶','西塔内弯','夜港冲刺']);
    assert.ok(out.perfects>=1,JSON.stringify(events))
   }
   assert.deepEqual(out.upper,throughGates?[0,1,2,3,4]:[],JSON.stringify(events));
   assert.ok(fly?out.lap>32000&&out.lap<35500:out.lap>34000&&out.lap<39000);assert.deepEqual(issues,[]);
  }
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
