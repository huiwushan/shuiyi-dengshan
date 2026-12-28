'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {runtime}=require('./runtime.cjs');
const {drive,rooftops,relay,shortcuts,skyline}=require('./play-stage.cjs');
const Stride=require('../src/stride.js');
const City=require('../src/city.js');

function trial(position){
 const api=runtime();
 api.start('circuit');drive(api,{until:position});
 return api
}
test('Independent elevations keep all fifteen decks above a complete street route',()=>{
 assert.equal(City.spans.length,15);
 assert.ok(Math.max(...City.beams)>=3);
 for(const [a,b] of City.spans){
  let min=Infinity,max=0;
  for(let i=a*10;i<=b*10;i++){
   const x=i/10,h=City.bridgeAt(x);
   min=Math.min(min,h);max=Math.max(max,h);
   if(i>a*10)assert.ok(Math.abs(h-City.bridgeAt(x-.1))<.031);
   assert.ok(Math.abs(City.bridge(City.ENTRY+x)-h)<1e-9)
  }
  assert.ok(min>City.takeoff(0)**2/(2*City.gravity));
  assert.ok(max-min>.23)
 }
 for(const rail of City.rails){
  const [a,b]=rail;
  for(let i=a;i<=b;i++){
   const height=City.points[i][1]-City.beamY.get(rail);
   assert.ok(height>=2.95&&height-City.beams[i]>1.30);
  }
 }
});

test('Fast reversals between a second jump, swing and slide keep hands and feet continuous',()=>{
 // Input can arrive between two physics samples. Include staggered taps
 // as well as longer holds, even after missed gates and running off a roof.
 const hz=240,commands=['w','w','s','s','hook','hook','release','w','release','a','d'];
 for(const seed of [0,8,18,38,41,53,66,69,133,155,175,238]){
  const a=runtime();a.start('practice');a.startRace();
  let random=(seed+1)*1475731,next=2,previous,speeds;
  const pick=()=>{
   random=(Math.imul(random,1664525)+1013904223)>>>0;
   return random/4294967296
  };
  for(let frame=1;frame<85*hz&&a.state==='playing';frame++){
   if(frame>=next){
    const key=commands[Math.floor(pick()*commands.length)];
    if(key==='release')a.releaseHookInput();else a.action(key);
    next=frame+1+Math.floor(111*pick()*pick())
   }
   a.advanceTime(1/hz);
   if(a.state!=='playing')break;
   const p=a.displayPose(),joints=chain(Stride.sample(p));
   const label='seed '+seed+' frame '+frame;
   for(const i of [6,8])assert.ok(joints[i][1]+7<=p.lift*169+.01,'wrist below street, '+label);
   if(p.cast>.82&&p.cord>.99){
    const head=joints[0],hand=joints[8];
    assert.ok(Math.hypot(head[0]-hand[0],head[1]-hand[1])>23,'hidden wrist, '+label)
   }
   if(previous){
    const nextSpeeds=joints.map(([x,y],j)=>[(x-previous[j][0])*hz,(y-previous[j][1])*hz]);
    for(let i=0;i<nextSpeeds.length;i++){
     const [x,y]=nextSpeeds[i];
     assert.ok(Math.hypot(x,y)<2500,'joint '+i+' snap, '+label);
     if(speeds)assert.ok(Math.hypot(x-speeds[i][0],y-speeds[i][1])<1100,'joint '+i+' reversal, '+label)
    }
    speeds=nextSpeeds
   }
   previous=joints
  }
  assert.equal(a.state,'finished')
 }
});
test('Fifteen consecutive rooftop landings are possible without warps or damage',()=>{
 const api=trial(681),main=api.g.lastLap;
 assert.equal(main.bumps,0);
 for(const shift of [-.35,0,.35]){
  api.start('circuit');
  const g=api.g,seen=new Set();
  let last=g.m,peak=0;
  const inputs=rooftops.map(([at,k,t])=>[at+shift,k,t]);
  for(const _ of skyline(api,inputs)){
   assert.ok(g.m>last&&g.m-last<.34);
   last=g.m;peak=Math.max(peak,g.lift);
   if(g.onDeck){
    assert.equal(g.lift,City.bridge(g.m));
    seen.add(City.spanIndex(City.lapAt(g.m)))
   }
  }
  assert.deepEqual([...seen],City.spans.map((_,i)=>i));
  assert.equal(api.state,'finished');assert.ok(peak>3.5);
  assert.equal(g.lastLap.bumps,0);assert.equal(g.lastLap.count,3);
  assert.ok(g.lastLap.ms<main.ms-2000);
 }
});
test('Catching, releasing and a late catch retain horizontal velocity',()=>{
 for(const m of [27,30,32])for(const hold of [36,47,56]){
  const api=trial(m),g=api.g;
  api.action('hook');assert.ok(g.hook);
  for(let i=0;i<hold;i++){
   const speed=g.speed;
   api.advanceTime(.01);
   assert.ok(Math.abs(g.speed-speed)<1.31);
  }
  const speed=g.speed;
  api.releaseHookInput();api.advanceTime(.01);
  assert.ok(Math.abs(speed-g.speed)<.5);
  assert.ok(g.cord>0&&g.cord<1);
  api.advanceTime(.1);assert.equal(g.cord,0);
  while(City.lapAt(g.m)<59)api.tick(.01);
  assert.ok(g.onDeck);assert.equal(g.bumps,0);
  assert.equal(g.lap.stamps[0],'got')
 }
});
test('A quick second tap, buffered roof dive and gate exit do not swallow a jump',()=>{
 const a=trial(5),g=a.g;
 a.action('w');a.advanceTime(.02);a.action('w');
 assert.equal(g.jumps,1);a.advanceTime(.04);assert.equal(g.jumps,2);
 const v=g.vy;a.action('w');assert.equal(g.vy,v);
 a.retryLap();a.action('w');a.action('w');a.pause();a.resume();a.advanceTime(.10);
 assert.equal(a.g.jumps,1);
 const b=trial(30);
 b.action('hook');b.advanceTime(.47);b.detach();
 while(City.lapAt(b.g.m)<58)b.tick(.01);
 assert.ok(b.g.onDeck&&b.g.lift>2.6);
 b.action('s');b.action('w');
 let prev=b.g.lift;
 while(b.g.dives){
  b.advanceTime(.01);assert.ok(b.g.lift<prev);
  prev=b.g.lift
 }
 assert.equal(b.g.jumps,1);assert.ok(b.g.vy>0);
 const c=trial(45.3);
 assert.equal(c.g.action,'s');c.action('w');
 assert.ok(c.g.jumpQueued);
 c.advanceTime(.12);assert.equal(c.g.bumps,0);assert.equal(c.g.jumps,1);
 assert.ok(c.g.vy>0&&!c.g.jumpQueued)
});
test('Tall roof ghosts round-trip without clipping; legacy samples keep their scale',()=>{
 const {Rally}=runtime(),t=Rally.trace('demo');
 for(let i=1;i<=101;i++)Rally.sample(t,i/10,i,4.125);
 const next=Rally.loadTrace(Rally.finalize(t,10130));
 assert.equal(Rally.at(next,200).lift,4.125);
 const old={...next,points:next.points.map((v,i)=>i?1000*i+60:0)};
 delete old.units;
 assert.deepEqual(Rally.at(Rally.loadTrace(old),200),{s:2,lift:1.5})
});

// Measure shape in local coordinates. Scrolling, particles and the camera
// cannot make a frozen leg or a snapped arm appear to be moving.
function chain(z){
 const {hip,tilt}=z,head=[73*Math.sin(tilt),hip-73*Math.cos(tilt)];
 const points=[head];
 for(const leg of z.legs){
  const {k,z:y,f,h,boot}=leg;
  assert.ok(Math.abs(Math.hypot(k,y)-41)<1e-5);
  assert.ok(Math.abs(Math.hypot(f-k,h-y)-40)<1e-5);
  const bottom=Math.max(19*Math.sin(boot)+9*Math.cos(boot),-6*Math.sin(boot)+10*Math.cos(boot));
  assert.ok(hip+h+bottom<=.01,'shoe crosses the local ground');
  points.push([k,y+hip],[f,h+hip])
 }
 for(const arm of z.arms){
  const x=arm.shoulder-1;
  const el=[x*Math.cos(tilt)+46*Math.sin(tilt)+29*Math.sin(arm.a-tilt),
   hip+x*Math.sin(tilt)-46*Math.cos(tilt)+29*Math.cos(arm.a-tilt)];
  const hand=[el[0]+25*Math.sin(arm.b-tilt),el[1]+25*Math.cos(arm.b-tilt)];
  points.push(el,hand);
 }
 return points
}
test('Sub-tick body poses stay continuous through running, vaults, release and slide',()=>{
 for(const hz of [60,120,144,240]){
  const api=runtime();api.start('practice');api.startRace();
  const controls=[[.35,'w'],[.73,'w'],[1.17,'s'],[1.82,'w'],[2.64,'hook'],[3.11,'release'],[4.39,'s'],[5.23,'w']];
  let last,grabs=0;
  for(let i=0;i<hz*6;i++){
   if(controls.length&&i/hz>=controls[0][0]){
    const k=controls.shift()[1];
    if(k==='release')api.detach();else api.action(k)
   }
   api.advanceTime(1/hz);
   const pose=api.displayPose(),j=chain(Stride.sample(pose));
   if(pose.cast>.8&&pose.cord>.9){
    const head=j[0],fist=j[j.length-1];
    assert.ok(Math.hypot(fist[0]-head[0],fist[1]-head[1])>23,'hidden grip');
    grabs++
   }
   if(last){
    const deltas=j.map(([x,y],n)=>Math.hypot(x-last[n][0],y-last[n][1]));
    assert.ok(Math.max(...deltas)>1e-7,'held pose at '+hz+' Hz');
    assert.ok(Math.max(...deltas)*hz<2500,'joint snap at '+hz+' Hz')
   }
   last=j
  }
  assert.ok(grabs>hz*.20);
 }
});

test('Every rendered pose on all four complete routes is live and survives consecutive dives',()=>{
 const reference=runtime();reference.start('practice');
 const street=drive(reference);
 for(const controls of [street,rooftops,relay,shortcuts]){
  let result;
  for(const hz of [60,120,144,240,360]){
   const api=runtime();api.start('practice');api.startRace();
   const g=api.g;
   // Issue the same actions on the same simulation ticks at every refresh
   // rate. Render all intervening sub-ticks, including the first 10 ms.
   const run=skyline({get state(){return api.state},g,action:api.action,
    detach:api.detach,tick:()=>api.advanceTime(.01-g.remainder)},controls);
   let last,velocity;
   for(let frame=1;frame<60*hz;frame++){
    const target=frame/hz;
    while(api.state==='playing'&&g.time+.01<=target+1e-9){
     if(run.next().done)break
    }
    if(api.state!=='playing')break;
    api.advanceTime(Math.max(0,target-g.time-g.remainder));
    const joints=chain(Stride.sample(api.displayPose()));
    if(last){
     const speeds=joints.map(([x,y],n)=>[(x-last[n][0])*hz,(y-last[n][1])*hz]);
     const max=Math.max(...speeds.map(([x,y])=>Math.hypot(x,y)));
     const label=hz+' Hz at '+(g.m-g.raceBase).toFixed(2)+' m';
     assert.ok(max>1e-7&&max<2500,'frozen body or joint snap, '+label);
     if(velocity&&hz>=240){
      // A restarted slide clock winds the knee backwards for one tick.
      const change=speeds.map(([x,y],n)=>Math.hypot(x-velocity[n][0],y-velocity[n][1]));
      assert.ok(Math.max(...change)<1100,'abrupt joint reversal, '+label)
     }
     velocity=speeds
    }
    last=joints;
   }
   assert.equal(api.state,'finished');
   assert.equal(g.lastLap.bumps,0);
   if(result===undefined)result=g.lastLap.ms;
   assert.equal(g.lastLap.ms,result);
  }
 }
});
