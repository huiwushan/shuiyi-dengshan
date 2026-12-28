'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {runtime}=require('./runtime.cjs');
const {drive}=require('./play-stage.cjs');
function lapAt(m,policy={}){
 const api=runtime();
 api.start('circuit');drive(api,{until:m,...policy});return api
}
test('The four reversals are continuous, and every rail is reachable from below',()=>{
 const {City}=runtime();
 assert.deepEqual(City.point(0),City.point(City.LAP));
 let length=0,turns=0;
 for(let m=1;m<=City.LAP;m++){
  const [x,y]=City.point(m),[px,py]=City.point(m-1);
  assert.ok(Math.hypot(x-px,y-py)<1.2,'gap at '+m);
  assert.deepEqual(City.points[m],[x,y]);length+=Math.abs(x-px);
  if(City.direction(m)!==City.direction(m-1))turns++;
 }
 assert.equal(turns,4);assert.ok(length>620);
 for(const rail of City.rails){
  const [a,b]=rail;
  assert.equal(City.railAt(a),rail);assert.equal(City.railAt(b),rail);
  assert.equal(City.railAt(b+.01),null);
  const api=lapAt(Math.max(0,a-8));
  // Jumping over a box shortens the reach. Follow the airborne player
  // until the projected socket is actually under a beam.
  while(api.City.lapAt(api.g.m)<b&&api.grip()?.rail[0]!==a)api.tick(.01);
  assert.deepEqual(api.grip()?.rail,rail,'unreachable rail at '+a);
  api.action('hook');
  assert.ok(api.g.hook&&api.City.railAt(api.City.lapAt(api.g.hook.at)));
 }
 for(const m of [City.east,150,220,City.west,512,550,612])assert.equal(lapAt(m).grip(),null);
 for(const [m,t] of City.gates)if(City.bulkhead(m,t))assert.equal(City.beams[m],0)
});
test('A slightly early hold catches a beam. Releasing it or pausing cancels the buffered grip',()=>{
 for(const action of ['hold','release','pause','drop']){
  const a=lapAt(60);
  assert.equal(a.grip(),null);a.action('hook');
  assert.ok(a.g.hookWait>0);assert.equal(a.g.hook,null);
  if(action==='release')a.releaseHookInput();
  if(action==='drop')a.action('s');
  if(action==='pause'){a.pause();a.resume()}
  a.advanceTime(.11);
  assert.equal(!!a.g.hook,action==='hold',action);
  assert.equal(a.g.hookWait,0);
 }
 const a=lapAt(30);
 a.action('hook');a.advanceTime(.18);a.detach();
 assert.ok(a.g.lift>.1);assert.equal(a.grip(),null);
 a.action('hook');a.advanceTime(.19);assert.equal(a.g.hook,null);
 assert.equal(a.g.hookWait,0);
});
test('A clean swing can land on the upper route and jump just beyond its edge',()=>{
 const a=lapAt(30);
 a.action('hook');a.advanceTime(.47);a.releaseHookInput();
 const g=a.g;
 let landed=false;
 for(let n=0;n<260&&g.lip<=0;n++){
  a.tick(.01);
  if(g.onDeck){landed=true;assert.equal(g.lift,a.City.bridge(g.m))}
 }
 assert.ok(landed&&g.lip>0);assert.ok(a.City.lapAt(g.m)>60);
 a.advanceTime(.04);a.action('w');
 assert.equal(g.vy,a.City.jumpSpeed);assert.equal(g.jumps,1);assert.equal(g.lip,0);
 a.advanceTime(.08);a.action('w');assert.equal(g.jumps,2);
 a.action('w');assert.equal(g.jumps,2)
});
test('Crashes keep distance monotone, flag the first mistake and lose time',()=>{
 const a=lapAt(1),g=a.g;
 let m=g.m;
 while(a.state==='playing'){
  a.tick(.01);
  assert.ok(g.m>=m&&g.speed>0);
  m=g.m
 }
 assert.deepEqual(g.firstHit,{m:20,type:'C'});
 assert.equal(g.lastLap.bumps,26);
 for(const pace of [{},{slow:true},{fast:true}]){
  const main=lapAt(681,pace).g.lastLap;
  const mixed=lapAt(681,{...pace,mixed:true}).g.lastLap;
  assert.equal(main.bumps,0);assert.equal(mixed.bumps,0);
  assert.deepEqual(mixed.stamps,[true,true,true]);
  assert.ok(mixed.ms<main.ms);
 }
});
test('Retry starts on the same route, preserves the wallet and never resets a campaign',()=>{
 for(const mode of ['circuit','practice','daily','dayPractice']){
  const a=runtime();
  a.start(mode);drive(a,{until:30});
  const prior=a.g,save=a.saved();
  a.action('hook');a.advanceTime(.2);assert.ok(prior.hook);
  a.retryLap();assert.equal(a.state,'playing');
  assert.equal(prior.hook,null);
  assert.equal(a.g.mode,mode);assert.equal(a.g.m,a.g.raceBase);
  assert.equal(a.g.initialSeed,prior.initialSeed);
  assert.equal(a.g.plan?.code,prior.plan?.code);
  assert.equal(a.g.time,0);assert.equal(a.g.coins,0);
  assert.deepEqual(a.saved(),save);
  drive(a,{mixed:true});assert.equal(a.g.lastLap.count,3);
  const once=a.saved();a.retryLap();assert.deepEqual(a.saved(),once)
 }
 const a=runtime();a.enterDream(false,43);drive(a,{until:43});
 const time=a.g.time;a.retryLap();assert.equal(a.g.time,time);
 a.begin(93);a.advanceTime(.5);const before=a.g;a.retryLap();assert.equal(before,a.g)
});
test('Render interpolation smooths a 360 Hz display without moving the simulation or its trace',()=>{
 for(const hz of [30,60,90,120,144,240,360]){
  const a=runtime();a.start('circuit');a.startRace();
  let last=a.g.m;
  for(let n=0;n<hz;n++){
   a.advanceTime(1/hz);
   const m=a.g.m,t=a.g.time,pose=a.displayPose();
   assert.ok(pose.m<=m&&pose.m>=last);
   if(n/hz>.03)assert.ok(pose.m>last,'stuck frame at '+hz);
   assert.equal(a.g.time,t);assert.equal(a.g.m,m);last=pose.m
  }
  assert.ok(Math.abs(a.g.time-1)<1e-8);
  a.retryLap();assert.equal(a.displayPose(),a.g);
 }
});

test('A previous V2.3 profile is read only, even when the releases share an origin',()=>{
 const legacy={gold:87,nick:'风铃',skins:[0,2],worn:2,adventure:[{score:8}]};
 const a=runtime(1280,720,null,legacy);
 assert.equal(a.scores.gold,87);assert.equal(a.scores.worn,2);
 a.start('practice');drive(a,{mixed:true});
 assert.equal(a.saved(),null);assert.deepEqual(a.legacy(),legacy);
 a.start('circuit');drive(a,{mixed:true});
 const p=a.saved();
 assert.ok(p.gold>87);assert.equal(p.nick,legacy.nick);
 assert.deepEqual(a.legacy(),legacy);
 assert.deepEqual(p.adventure,legacy.adventure);
 const b=runtime(1280,720,p,{...legacy,gold:9999});
 assert.equal(b.scores.gold,p.gold);assert.equal(b.legacy().gold,9999);
 b.Profile.replace(b.Profile.unpack(b.Profile.pack(a.scores)));
 assert.equal(b.legacy().gold,9999);
 assert.equal(JSON.parse(b.previous()).player.gold,p.gold)
});

test('Timing prompts clear both faces at all paces, before and after a catwalk',()=>{
 const a=runtime(),{City}=a;
 const highest=City.takeoff(0)**2/(2*City.gravity);
 assert.ok(highest<Math.min(...City.spans.map(span=>span[2])),'single jump reaches an express platform');
 for(const swing of [false,true])for(const pace of ['a',null,'d']){
  for(const delay of [0,5,10,15,18,20,22]){
   a.start('circuit');a.startRace();const g=a.g;
   if(pace)a.action(pace);
   let last,command,due,cast=false,release=-1;
   for(let i=0;i<8000&&a.state==='playing';i++){
    const row=g.rows[g.row],s=City.lapAt(g.m);
    if(swing&&!cast&&s>=30){a.action('hook');release=i+47;cast=true}
    if(release===i)a.detach();
    if(row&&row!==last&&!(swing&&City.lapAt(row.m)===44)){
     const type=row.slots[1],cue=City.approach(g,row.m,type,a.boxes[type],1.02);
     if(cue?.now){
      last=row;due=i+delay;command=a.HAZARDS[type].jump?'w':'s'
     }
    }
    if(i===due)a.action(command);
    a.tick(.01)
   }
   assert.equal(a.state,'finished');
   assert.equal(g.lastLap.bumps,0,JSON.stringify({swing,pace,delay,hit:g.firstHit}));
  }
 }
});
