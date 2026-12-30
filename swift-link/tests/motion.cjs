'use strict';
const {chromium,assert,open,errors}=require('./launch.cjs');
async function viewer(b,width,height){
  const p=await open(b,'compare.html',width,height);
  const stats=await p.evaluate(()=>{
    const root=document.documentElement,range=document.querySelector('#seek');
    const c=document.createElement('canvas');c.width=540;c.height=430;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    const results=Studio.tapes.map((t,i)=>{
      document.querySelector('.tabs').children[i].click();
      range.value='758';range.dispatchEvent(new Event('input'));
      if(document.querySelector('#time b').textContent!=='0.76')throw Error('Scrub');
      function frame(pos,key,stick){
        MotionStage.draw(ctx,t,MotionStage.sample(t,pos),key,stick);
        return ctx.getImageData(0,0,540,430).data
      }
      let changed=0;
      for(const key of ['before','after'])for(const stick of [false,true]){
        const a=frame(0,key,stick),z=frame(t.shot.length,key,stick);
        for(let j=0;j<a.length;j++)if(Math.abs(a[j]-z[j])>20)changed++
      }
      return changed
    });
    return {results,overflow:root.scrollWidth-root.clientWidth}
  });
  assert.equal(stats.overflow,0);assert.deepEqual(stats.results,[0,0,0,0,0,0]);
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.locator('#seek').inputValue(),'770');
  const variant=p.locator('.variant');
  if(width<700)await variant.tap();else await variant.click();
  assert.equal(await variant.getAttribute('aria-pressed'),'true');
  await p.locator('[data-speed="0.25"]').click();
  assert.equal(await p.locator('#toggle').getAttribute('data-on'),'true');
  await p.locator('.playgame').click();await p.waitForLoadState('load');
  assert.equal(await p.evaluate(()=>g.track===2&&state==='playing'),true);
  await p.close()
}
async function geometry(browser){
  const p=await open(browser,'compare.html');
  const report=await p.evaluate(()=>{
    const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    const result={frames:0,upper:0,lower:0,leg:0,shin:0,hand:-999,flex:0,curl:0,flat:0};
    for(const t of Studio.tapes){
      let max=-Infinity,min=Infinity;
      for(let p=0;p<=t.shot.length;p+=.5){
        const f=MotionStage.sample(t,p),after=f.after;
        if(after.form?.open!==1||f.before.form.open)throw Error('Wrong model at '+t.shot.id+' '+p);
        const a=Athlete.geometry(after);
        const deck=t.shot.deck,above=deck&&f.x>=deck[0]&&f.x<=deck[1]&&f.lift>=deck[2];
        const ground=after.hip-169*(f.lift-(above?deck[2]:0));
        for(const leg of after.legs){
          const through=ground+leg.h+Gait.sole(leg.boot);
          if(through>(p%1?.7:.001))throw Error('Sole below ground '+t.shot.id+' at '+p+' by '+through)
        }
        for(const pt of a.spine.concat(a.arms.flat(),a.legs.flat(),[a.skull])){
          if(!pt.every(Number.isFinite))throw Error('Invalid position '+p)
        }
        max=Math.max(max,after.form.curl);min=Math.min(min,after.form.curl);
        const arc=a.spine.slice(1).reduce((n,x,i)=>n+d(x,a.spine[i]),0);
        if(arc<54.3||arc>57.001)throw Error('Spine stretched');
        result.flex=Math.max(result.flex,arc-d(a.spine[0],a.spine[12]));
        for(const [S,E,F] of a.arms){
          result.upper=Math.max(result.upper,Math.abs(d(S,E)-29));
          result.lower=Math.max(result.lower,Math.abs(d(E,F)-25));
          result.hand=Math.max(result.hand,ground+F[1])
        }
        for(const [H,K,A] of a.legs){
          result.leg=Math.max(result.leg,Math.abs(d(H,K)-41));
          result.shin=Math.max(result.shin,Math.abs(d(K,A)-40))
        }
        result.frames++
      }
      result.curl=Math.max(result.curl,max-min);
      if(max-min<.22)result.flat++
    }
    return result
  });
  for(const dim of ['upper','lower','leg','shin'])assert(report[dim]<1e-5,JSON.stringify(report));
  assert(report.hand<-5&&report.flex>.14&&report.flat===0&&report.curl>.40,JSON.stringify(report));
  console.log('Six motions, hip, palm and limb constraints verified at',report.frames,'samples');
  await p.close()
}
async function controls(browser,width,height){
  const p=await open(browser,'index.html',width,height);
  const mobile=width<1000;
  const step=async d=>p.evaluate(x=>{
    for(let i=0;i<800&&lapAt(g.m)<x&&!g.course.retry;i++)tick(.01);
    refresh();view.draw(g,clock);
    if(g.course.retry)throw Error(g.course.retry.reason);
    return {d:lapAt(g.m),form:g.pose?.form?.open===1,ready:g.hook?.ready,hold:!!g.hook}
  },d);
  const tap=async key=>mobile?p.locator('[data-dir='+key+']').tap():p.keyboard.press(key);
  assert((await step(15.9)).form);
  await tap('w');
  assert((await step(22)).form);
  if(!mobile){
    await p.keyboard.press('v');assert(!(await step(24)).form);
    await p.keyboard.press('v');assert((await step(26)).form);
  }
  await step(37.4);await tap('s');await step(42);await step(51.2);await tap('w');await step(69);
  let pointer;
  if(mobile){
    const cd=await p.context().newCDPSession(p),pos=await p.locator('#hook').boundingBox();
    const at={x:pos.x+pos.width/2,y:pos.y+pos.height/2};
    pointer=down=>cd.send('Input.dispatchTouchEvent',{type:down?'touchStart':'touchEnd',touchPoints:down?[at]:[]})
  }else pointer=down=>down?p.keyboard.down('Space'):p.keyboard.up('Space');
  await pointer(true);assert((await step(78)).hold);
  if(!mobile){
    await p.keyboard.press('p');
    assert(await p.evaluate(()=>state==='paused'&&!!g.hook));
    await p.keyboard.press('p');
    assert(await p.evaluate(()=>state==='playing'&&!!g.hook))
  }
  assert((await step(86.3)).ready);
  if(!mobile){
    await p.keyboard.press('p');await pointer(false);
    assert(await p.evaluate(()=>state==='paused'&&g.hook.ready));
    await p.keyboard.press('p')
  }else await pointer(false);
  assert(!(await step(96)).hold);
  await step(106);
  assert(await p.evaluate(()=>g.seals&1));
  if(mobile){
    await p.locator('#teamBar button:nth-child(2)').tap();
    await p.evaluate(()=>{for(let i=0;i<185;i++)tagTick(.01);tick(.01);refresh();view.draw(g,clock)});
    assert(await p.evaluate(()=>g.runner===1&&g.pose.form.open===1))
  }
  await p.close();
  console.log('Passed',width,height,mobile?'touch':'keyboard, pause, V and Space')
}
async function dispatch(browser){
 const p=await open(browser,'index.html#tracks');
 assert(await p.locator('#track2').isVisible());
 await p.locator('#track1').click();
 assert(await p.evaluate(()=>g.track===1&&g.course.map===Tracks[1]));
 const coverage=await p.evaluate(()=>{
   const seen=new Set();
   for(const variant of [false,true]){
     selectedTrack=2;start('practice');
     const c=pilot({upper:variant});
     for(let i=0;i<10200&&state==='playing'&&!g.course.retry;i++){
       c.drive();tick(.01);
       if(i%23===0||g.wall||g.hook&&i%6===0||g.onDeck&&i%4===0){
         if(!g.pose?.form?.open)throw Error('Missing new pose at '+lapAt(g.m));
         refresh();view.draw(g,clock);
         if(g.onDeck)seen.add('deck');
         if(g.wall)seen.add('wall');
         if(g.hook){if(!g.socket)throw Error('Missing pivot');seen.add('hook')}
         if(g.action==='s')seen.add('slide');
       }
     }
     if(state!=='trained')throw Error(JSON.stringify(c.info()))
   }
   start('team');
   if(g.course)throw Error('Trial leaked into team mode');
   return [...seen].sort()
 });
 assert.deepEqual(coverage,['deck','hook','slide','wall']);
 await p.close()
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{
  await geometry(browser);
  for(const [w,h] of [[1280,720],[390,844],[844,390]]){
    await viewer(browser,w,h);await controls(browser,w,h)
  }
  await dispatch(browser);
  assert.deepEqual(errors,[]);
  console.log('Both full routes sampled while rendering, no external requests or runtime errors');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
