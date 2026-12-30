'use strict';
// Run against the unpacked pair of HTML files. No sibling project folders,
// pilots, web fonts or audio files should be needed at runtime.
const {chromium,assert}=require('./launch.cjs');
const {pathToFileURL}=require('node:url'),path=require('node:path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..','offline'));
const entry=pathToFileURL(path.join(root,'index.html')).href;
const lab=pathToFileURL(path.join(root,'compare.html')).href;
(async()=>{
  const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  const problems=[];
  try{
    for(const [width,height] of [[1280,720],[390,844],[844,390]]){
      const touch=width<1000;
      const p=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,offline:true});
      p.setDefaultTimeout(10000);
      p.on('pageerror',e=>problems.push(e.message));
      p.on('console',m=>{if(m.type()==='error')problems.push(m.text().slice(0,100))});
      p.on('requestfailed',r=>problems.push(r.url().slice(0,120)));
      p.on('request',r=>{
        if(![lab,entry].includes(r.url())&&!/^(data|blob):/.test(r.url()))problems.push(r.url().slice(0,120))
      });
      await p.addInitScript(()=>{window.requestAnimationFrame=()=>0});
      await p.goto(lab);
      await p.locator('[data-speed="0.25"]').dispatchEvent('click');
      await p.locator('.playgame').click();await p.waitForURL(entry);
      await p.waitForFunction(()=>g?.pose?.form?.open&&view.skyline.naturalWidth&&view.hazards.naturalWidth,
        null,{polling:40});
      if(!touch){
        const loaded=await p.evaluate(async()=>{
          const urls=[lounge.src,...recordings.map(a=>localTracks[a[0]])];
          if(!urls.includes(scoreTrack.src))throw Error('Missing active track');
          const meta=src=>new Promise((resolve,reject)=>{
            const element=new Audio();
            const timer=setTimeout(()=>reject(Error('Metadata timeout')),5000);
            element.onloadedmetadata=()=>{clearTimeout(timer);resolve(Number.isFinite(element.duration)&&element.duration>0)};
            element.onerror=()=>{clearTimeout(timer);reject(Error('Audio unavailable'))};
            element.preload='metadata';element.src=src;
          });
          return Promise.all(urls.map(meta))
        });
        assert.deepEqual(loaded,[true,true,true,true]);
        console.log('All four project audio references resolve offline')
      }
      const step=async to=>p.evaluate(to=>{
        for(let i=0;i<800&&lapAt(g.m)<to&&!g.course.retry;i++)tick(.01);
        refresh();view.draw(g,clock);
        if(g.course.retry||state!=='playing'||g.track!==2||lapAt(g.m)<to)throw Error('Interrupted practice');
        return {version:g.pose.form.open,action:g.action,height:g.lift}
      },to);
      const tap=key=>touch?p.locator('[data-dir='+key+']').tap():p.keyboard.press(key);
      await step(15.9);await tap('w');assert((await step(20.4)).height>.7);
      if(!touch){
        await tap('v');assert.equal((await step(22)).version,0);await tap('v')
      }
      const landing=await step(30);assert.equal(landing.version,1);assert.equal(landing.height,0);
      await step(37.4);await tap('s');assert.equal((await step(39.4)).action,'s');
      await step(48);await p.close();
      assert.deepEqual(problems,[]);
      console.log('Offline lab, launch, jump, landing and slide',width,height)
    }
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
