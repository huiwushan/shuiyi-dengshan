'use strict';
const {chromium,assert,open,errors}=require('./launch.cjs');
async function routes(page){
  const configs=[];
  for(const id of [0,1,2])for(let runner=0;runner<5;runner++)for(const upper of [false,true]){
    for(const speed of [null,'D','A'])configs.push({id,runner,upper,speed,dt:1/60})
  }
  for(const id of [0,1,2])for(const fps of [30,120])for(const upper of [false,true]){
    configs.push({id,upper,dt:1/fps})
  }
  // Sample catches from the leading and trailing ends of the painted
  // approach, including the last visible 30 Hz frame at full speed.
  for(const id of [0,1,2])for(const speed of [null,'D'])for(const position of [.01,.20,.72,.98]){
    configs.push({id,position,speed,dt:1/30})
  }
  // Keep the same inputs on the ground route but vary their timing.
  // These are deliberate offsets, not a prediction of human difficulty.
  for(const jump of [.34,.40,.46])for(const slide of [.17,.30])
    for(const position of [.20,.59])for(const angle of [.324,.514])
      configs.push({id:2,dt:1/60,jump,slide,position,angle});
  const errors=[];
  for(let i=0;i<configs.length;i+=12){
    const races=await page.evaluate(batch=>batch.map(o=>race(o)),configs.slice(i,i+12));
    for(const [offset,r] of races.entries()){
      const cfg=configs[i+offset];
      if(r.state!=='trained'||r.problem||r.misses!==0||r.grips!==[5,7,7][r.id]||
         r.releases!==r.grips||!r.arrivals.every(a=>a[2])||r.kicks!==3||
         r.decks!==(cfg.upper?[3,2,2][r.id]:0)||r.d<960)
        errors.push([cfg,r])
    }
  }
  assert.deepEqual(errors,[]);
  console.log(configs.length+' clean laps on 3 courses / 5 runners / both routes, slow, cruise and fast');
  assert(await page.evaluate(()=>Object.keys(localStorage).every(k=>k.startsWith('harbor.swift.link.'))));
}
async function mistakes(page){
  const cases=await page.evaluate(()=>{
    const rows=[];
    for(const id of [0,1,2])for(const key of [null,'X','W','S']){
      selectedTrack=id;selectedRunner=4;start('practice');
      const ctl=pilot();if(key)ctl.press(key,true);
      let first=-1,max=0,coins=0,maxGrips=0;
      for(let i=0;i<2000;i++){
        tick(.01);
        max=Math.max(lapAt(g.m),max);
        maxGrips=Math.max(g.course.used.size,maxGrips);
        if(g.course.retry&&first<0){first=lapAt(g.m);coins=g.coins}
      }
      if(key)ctl.press(key,false);
      rows.push({id,key,first,max,coins,total:g.coins,hits:g.hits,grips:maxGrips})
    }
    return rows
  });
  for(const r of cases){
    assert(r.hits>=4&&r.max===r.first&&r.max<[23,21,20][r.id],JSON.stringify(r));
    assert.equal(r.grips,0);
    if(r.key===null||r.key==='X')assert.equal(r.coins,r.total)
  }
  const behavior=await page.evaluate(()=>{
    const errors=[{jump:.76},{jump:.10},{slide:.67},{slide:.01},{angle:-.2},{angle:.01},
      {angle:.95},{angle:Infinity}].map(o=>race(o,108));
    const bonus=race({slide:.12,jump:.238},108);
    for(const options of [{jump:.10},{slide:.67},{angle:.01},{angle:Infinity}]){
      race(options,108);
      const here=lapAt(g.m);
      for(let i=0;i<35;i++){
        tick(.01);
        if(i%4===0){refresh();view.draw(g,clock)}
        if(!g.course.retry||!g.pose.form||lapAt(g.m)!==here||!Number.isFinite(g.pose.hip))
          throw Error('Unexpected movement on impact');
        if(i===21&&g.course.retry.o.type==='gap'&&g.course.retry.fall<.72)
          throw Error('Did not reach water')
      }
      tick(.01);if(g.course.retry)throw Error('Late retry')
    }
    const skip=[.84,.90,.94,.989].map(skipHook=>race({speed:'D',skipHook}));
    const retries=[];
    // Fail exactly once at each ring, then start from the real section
    // entry and drive the same public controls to the next safe bank.
    for(let i=0;i<7;i++){
      const fail=race({angle:r=>r.n===i?Infinity:.42});
      const map=g.course.map,r=map.rings[i];
      const reason=g.course.retry.reason,clock=g.time;
      const ctrl=pilot();ctrl.press('X',false);
      while(g.course.retry&&g.time<clock+2)tick(.01);
      const at=lapAt(g.m),age=g.time-clock;
      const fixed=ctrl.run(16,r.bank+3);
      retries.push({i,at,age,expected:r.spawn,reason,fail:fail.problem[0],ok:!fixed.problem&&
        fixed.d>=r.bank+3&&fixed.misses===1&&fixed.grips>=1})
    }
    return {errors,bonus,retries,skip}
  });
  assert.deepEqual(behavior.errors.map(r=>r.problem?.[0]),['box','box','gate','gate','gap','gap','beam','beam']);
  for(const r of behavior.errors)assert.equal(r.misses,1);
  assert.equal(behavior.errors.at(-1).releases,0);
  for(const r of behavior.skip){
    assert(r.grips===0&&r.problem?.[0]==='gap'&&r.d>300&&r.d<338,JSON.stringify(r))
  }
  assert(behavior.bonus.perfects>=3&&!behavior.bonus.problem);
  for(const r of behavior.retries){
    assert(r.age>=.35&&r.age<.38&&r.at===r.expected&&r.ok,JSON.stringify(r))
  }
  console.log('Verified held keys, early/late jumps, slides, releases, bonus, seven recoveries and coin accounting');
}
async function main(){
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{
  const p=await open(browser,'index.html');
  assert(await p.evaluate(()=>state==='playing'&&g.track===2&&g.course.map===Tracks[2]));
  await mistakes(p);
  await routes(p);
  await p.close();
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
