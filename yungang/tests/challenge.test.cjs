'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const City=require('../src/city.js'), Circuit=require('../src/circuit-challenge.js');
const {runtime,play}=require('./runtime.cjs');
const SEED=Circuit.SEED;
const finish=(api,policy='basic',mode='circuit',seed=SEED,index=0)=>{
 const run=play(api,seed,policy,City.PERIOD,false,mode,index);
 assert.equal(api.state,'finished');
 assert.equal(api.modal,'result');
 assert.equal(api.g.m,api.g.raceBase+City.LAP);
 assert.equal(api.g.time,api.g.lastLap.ms/1000);
 return run;
};

test('Each stamp checks the actual movement at the crossing',()=>{
 const [high,low,deck]=Circuit.marks;
 assert.equal(high.test({lift:1.1199}),false);
 assert.equal(high.test({lift:1.12}),true);
 const p={lift:.09,duck:.66,action:'s'};
 assert.equal(low.test(p),true);
 for(const change of [{action:''},{duck:.65},{lift:.1}])assert.equal(low.test({...p,...change}),false);
 assert.equal(deck.test({lift:1.16,onDeck:false}),false);
 assert.equal(deck.test({onDeck:true}),true);
});
test('A stamp remains pending until clear, and hitting the far edge cancels it permanently',()=>{
 const api=runtime(), edges=api.markEdges;
 for(let i=0;i<3;i++)for(const collide of [false,true]){
  const lap=Circuit.begin(SEED,0,0),at=lap.base+Circuit.marks[i].at;
  const body=[{lift:1.2},{action:'s',lift:0,duck:1},{onDeck:true}][i];
  let previous=at-.13,time=0;
  function step(m,hit=false){
   time+=.01;
   const result=Circuit.advance(lap,{m,time,...body},previous,.01,hit?{m:at}:null,edges);
   previous=m;return result;
  }
  step(at+.09);
  assert.equal(lap.stamps[i],'pending');
  step(at+edges[i]-.02,collide);
  if(collide){
   assert.equal(lap.stamps[i],'miss');
   step(at-2);step(at+.10,true);
   assert.equal(lap.impacts.size,1);
  }
  step(at+edges[i]+.02);
  assert.equal(lap.stamps[i],collide?'miss':'got');
  const feedback=lap.feedback;
  step(at-1);step(at+.01);step(at+4);
  assert.equal(lap.feedback,feedback);
 }
});
test('Swept splits interpolate fractional steps, ignore backward re-crossings and settle once',()=>{
 const lap=Circuit.begin(SEED,0,20);
 let m=270;
 const step=(distance,time,dt)=>{
  const prev=m;m=lap.base+distance;
  return Circuit.advance(lap,{m,time:time+20},prev,dt,null,[2.08,2.08,1.568]);
 };
 step(119.9,9.99,.01);
 step(120.1,10,.01);
 assert.deepEqual(lap.splits,[9995]);
 step(119,10.5,.5);step(122,11,.5);
 assert.deepEqual(lap.splits,[9995]);
 step(359.9,25,.01);step(360.1,25.01,.01);
 step(679.8,32,.01);
 const result=step(680.05,32.01,.01);
 assert.deepEqual(result.splits,[9995,25005,32008]);
 assert.equal(result.ms,32008);
 assert.equal(step(681,32.1,.01),null);
 assert.ok(Math.abs(Circuit.crossing(269.5,270.5,270,20,.01)-19.995)<1e-10);
});
test('Countdown, pause, blur and relay do not advance the fixed-course clock',()=>{
 const a=runtime();
 a.start('circuit',1,7);
 const g=a.g;
 assert.equal(g.initialSeed,SEED);assert.equal(g.lapIndex,0);
 assert.equal(g.m,270);assert.ok(Math.abs(g.speed-11.556)<1e-8);assert.equal(g.cam,0);
 assert.equal(g.scene,undefined);assert.equal(g.shield,0);
 assert.equal(a.state,'ready');
 a.frame(a.last+100);a.pause();
 for(let k=0;k<35;k++)a.frame(a.last+100);
 assert.equal(a.state,'paused');assert.equal(g.time,0);
 a.resume();assert.equal(a.state,'ready');assert.equal(g.ready,3);
 for(let k=0;k<30;k++)a.frame(a.last+100);
 assert.equal(a.state,'playing');assert.equal(g.time,0);
 a.relay();assert.equal(g.scene,undefined);
 a.action('hook');a.advanceTime(.23);a.backgroundPause();
 assert.equal(g.hook,null);
 const t=g.time,where=g.m;
 a.advanceTime(3);a.frame(a.last+8000);
 assert.equal(g.time,t);assert.equal(g.m,where);
 a.resume();a.advanceTime(.1);
 assert.ok(g.m>where);
 a.restart();assert.equal(a.state,'ready');assert.equal(a.g.m,270);
 assert.equal(a.g.time,0);assert.equal(a.g.initialSeed,SEED);
 assert.equal(a.writes(),0);
});
test('Idle, ground, swing and combination routes have distinct costs and outcomes',()=>{
 const a=runtime(),runs={};
 for(const mode of ['idle','basic','hook','mixed']){
  finish(a,mode);runs[mode]=a.g.lastLap;
  assert.equal(runs[mode].splits.length,3);
 }
 const {idle,basic,hook,mixed}=runs;
 assert.equal(idle.bumps,26);assert.equal(idle.count,0);
 assert.equal(basic.bumps,0);assert.deepEqual(basic.stamps,[false,true,false]);
 assert.ok(hook.bumps>=3&&hook.bumps<idle.bumps);assert.equal(hook.stamps[1],false);
 assert.equal(mixed.bumps,0);assert.equal(mixed.count,3);
 assert.ok(mixed.ms<hook.ms&&mixed.ms<basic.ms&&basic.ms<idle.ms);
 assert.equal(a.book.fast[0].ms,mixed.ms);assert.equal(a.book.skill[0].ms,mixed.ms);
 assert.ok(a.book.improved&&a.book.star&&a.book.wear&&a.book.all&&a.book.clean);
});
test('Practice does not save, award coins or unlock cosmetics. Official runs settle once',()=>{
 const old={nick:'星光',gold:79,endless:[{m:204,time:22}],skins:[0,3],worn:3,
  side:[{m:200}],adventure:[{score:88}],unknown:{task:2}};
 const a=runtime(390,844,old);
 finish(a,'mixed','practice');
 assert.equal(a.g.lastLap.count,3);assert.ok(a.g.coins>0);
 assert.equal(a.scores.gold,old.gold);assert.equal(a.book.star,false);
 assert.deepEqual(a.saved(),old);assert.equal(a.writes(),0);
 a.start('circuit');a.startRace();a.advanceTime(1.1);
 assert.ok(a.g.coins>0);a.pause();a.home();
 assert.equal(a.scores.gold,old.gold);assert.equal(a.writes(),0);
 finish(a,'mixed','circuit',1);
 const paid=old.gold+a.g.coins;
 assert.equal(a.saved().gold,paid);
 assert.equal(a.book.clears,1);assert.equal(a.book.fast.length,1);
 assert.equal(a.book.skill.length,1);assert.ok(a.book.star);
 a.finish();a.frame(a.last+6000);a.advanceTime(3);a.flushCoins();
 assert.equal(a.writes(),1);assert.equal(a.saved().gold,paid);
 const data=a.saved();
 for(const key of Object.keys(old))if(key!=='gold')assert.deepEqual(data[key],old[key]);
 const b=runtime(1280,720,data);
 assert.equal(b.scores.gold,paid);assert.equal(b.book.skill.length,1);
 assert.equal(b.book.fast[0].nick,'星光');
 assert.ok(b.book.wear);
 finish(b,'hook','practice');assert.deepEqual(b.saved(),data);
 assert.equal(b.writes(),0);
});
test('Invalid records are ignored. The two independent top tens survive reloads',()=>{
 const row={seed:SEED,index:0,ms:35000,stamps:[true,true,true],count:3,bumps:0,splits:[9000,26000,35000]};
 const b=Circuit.book({clears:'bad',fast:[null,{},row,{...row,index:1,id:2,nick:'x'}],skill:'bad',wear:true});
 assert.deepEqual(b,Circuit.book());
 for(const wrong of [{seed:123},{index:1},{ms:NaN},{count:2},{bumps:-1},{splits:[123,100,35000]}]){
  Circuit.record(b,{...row,...wrong},'circuit','x','');
 }
 assert.equal(b.clears,0);
 for(let i=0;i<15;i++){
  const ms=35000-i*250,count=i%4;
  const r={...row,ms,count,bumps:i%2,stamps:[0,1,2].map(v=>v<count),splits:[9000,26000,ms]};
  Circuit.record(b,r,'circuit','选手'+i,'');
 }
 assert.equal(b.clears,15);assert.equal(b.fast.length,10);assert.equal(b.skill.length,10);
 assert.equal(b.fast[0].ms,31500);assert.equal(b.skill[0].count,3);
 assert.ok(b.fast[0].id!==b.skill[0].id);
 assert.deepEqual(Circuit.book(JSON.parse(JSON.stringify(b))),b);
 const old=runtime(800,450,{endless:[null,{}],skins:null,worn:9,gold:-5,circuitV1:null});
 assert.deepEqual(old.scores.skins,[0]);assert.equal(old.scores.worn,0);
 assert.deepEqual(old.scores.endless,[]);assert.equal(old.scores.gold,0);
});
test('Two endless laps run without a modal, then practice reproduces both full item layouts',()=>{
 const a=runtime(),b=runtime(390,844);
 for(const seed of [1,42,SEED,0xfedcba98]){
  const before=a.book.clears;
  const run=play(a,seed,'mixed',City.PERIOD*2);
  assert.equal(run.status,'playing');assert.equal(a.modal,'');
  assert.equal(a.book.clears,before+2);
  assert.equal(a.g.lastLap.index,1);assert.equal(a.g.lastLap.seed,seed);
  assert.equal(a.book.fast.length+a.book.skill.length+a.scores.endless.length,0);
  assert.equal(a.g.initialSeed,seed);assert.equal(a.g.lap,null);
  for(const index of [0,1]){
   const replay=finish(b,'mixed','practice',seed,index);
   const actual=run.items.filter(d=>d[0]===index);
   assert.equal(actual.length,replay.items.length);
   assert.deepEqual(actual,replay.items);
   assert.deepEqual(run.seen.filter(([m])=>m>=Circuit.entry(index)&&m<Circuit.entry(index)+City.LAP),replay.seen);
   assert.ok(actual.at(-1)[1]>Circuit.entry(index)+City.LAP-10);
  }
  const rerun=play(b,seed,'mixed',City.PERIOD*2);
  assert.deepEqual(rerun,run);
 }
 assert.equal(a.book.star,true);
});
test('100 seeded combinations clear the first lap without an impact on both orientations',()=>{
 const a=runtime(),b=runtime(390,844);
 for(let i=1;i<=100;i++){
  const seed=Math.imul(i,0x9e3779b1)>>>0;
  const x=play(a,seed,'mixed'),y=play(b,seed,'mixed',City.PERIOD,true);
  assert.deepEqual(x,y);
  assert.equal(x.bumps.length,0,'seed '+seed);assert.equal(a.g.lastLap.count,3,'seed '+seed);
  assert.deepEqual(a.g.lastLap,b.g.lastLap);
 }
});
