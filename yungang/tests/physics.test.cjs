'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const City=require('../src/city.js');
const {runtime,play}=require('./runtime.cjs');

test('World-space contact bounds, bridge immunity and gap limits',()=>{
 const box=City.shape('C',{jump:true,ratio:.75});
 assert.equal(box.half,1.568);
 assert.equal(box.top,.715);
 assert.equal(City.contact(box,{lift:.714,duck:0}),true);
 assert.equal(City.contact(box,{lift:.716,duck:0}),false);
 assert.equal(City.contact(box,{lift:0,duck:0,onDeck:true}),false);
 const pipe=City.shape('T',{jump:false,ratio:.93});
 assert.equal(pipe.half,2.08);
 assert.equal(City.contact(pipe,{lift:0,duck:1}),false);
 assert.equal(City.contact(pipe,{lift:0,duck:0}),true);
 assert.equal(City.contact(pipe,{lift:1.15,duck:0}),false);
 const gap=City.shape('G',{jump:true,ratio:.12});
 assert.equal(gap.half,1.45);
 assert.equal(City.contact(gap,{lift:.05,duck:0}),false);
 assert.equal(City.contact(gap,{lift:0,duck:1}),true);
});
test('680 m cached geometry and 980 m loop line up at the seams',()=>{
 assert.equal(City.lapAt(270),0);
 assert.equal(City.lapAt(950),680);
 assert.equal(City.lapAt(1250),0);
 assert.deepEqual(City.points[0],City.points[680]);
 assert.equal(City.gates.length,26);
 for(let s=0;s<680;s++){
  assert.deepEqual(City.points[s],City.point(s));
  assert.equal(City.beams[s],City.bridge(1250+s));
 }
});
test('A fast drop buffers one jump and the queue expires or is cleared on pause',()=>{
 const api=runtime(),g=api.begin(123);
 api.action('w');api.advanceTime(.32);api.action('s');api.action('w');
 assert.ok(g.jumpQueued);
 api.advanceTime(.10);
 assert.equal(g.jumpQueued,false);
 assert.equal(g.action,'w');assert.equal(g.jumps,1);assert.ok(g.vy>0);
 api.advanceTime(1.2);assert.equal(g.lift,0);assert.equal(g.action,'');
 api.action('w');api.advanceTime(.56);api.action('w');
 assert.ok(g.jumpQueued);api.advanceTime(.2);assert.equal(g.jumpQueued,false);
 api.advanceTime(.5);assert.equal(g.lift,0);
 api.action('w');api.advanceTime(.32);api.action('s');api.action('w');
 api.pause();assert.equal(g.jumpQueued,false);api.resume();api.advanceTime(.12);
 assert.equal(g.action,'s');assert.equal(g.lift,0);
 g.m=City.ENTRY;g.cam=0;api.action('hook');assert.ok(g.hook);assert.equal(City.queueJump(g),false);
 api.pause();assert.equal(g.hook,null);
});
test('Second jump, release, recoil, landing and a new run cannot add a third jump',()=>{
 const api=runtime(),g=api.begin(19);
 g.m=270;g.cam=0;
 api.action('w');api.advanceTime(.16);api.action('w');
 assert.equal(g.jumps,2);const vy=g.vy;api.action('w');assert.equal(g.vy,vy);
 api.action('hook');assert.ok(g.hook);api.detach();assert.equal(g.hook,null);
 assert.ok(g.carry>0);
 g.recoil=.2;assert.equal(City.queueJump(g),false);
 api.resetMotion();assert.equal(g.recoil,0);assert.equal(g.jumpBuffer,0);assert.equal(g.onDeck,false);
});
test('Equal time at 30, 60, 90, 120 and 144 Hz gives the same state',()=>{
 const api=runtime(), snapshots=[];
 for(const hz of [30,60,90,120,144]){
  const g=api.begin(7);
  for(let i=0;i<hz*3;i++){
   if(i===hz)api.action('w');
   api.advanceTime(1/hz);
  }
  snapshots.push([g.m,g.time,g.x,g.speed,g.lift,g.jumpQueued,g.coins]);
 }
 for(const snapshot of snapshots)assert.deepEqual(snapshot,snapshots[0]);
});
test('Coin saving is batched, pause flushes, classic and dream data are preserved',()=>{
 const old={back:[],side:[],gold:99,skins:[0,2],worn:2,nick:'测试',endless:[{m:800,time:99}],adventure:[{score:100}],extra:22};
 const api=runtime(390,844,old),g=api.begin(1),base=api.writes();
 api.advanceTime(3);
 assert.ok(g.coins>=3);assert.equal(api.writes(),base);
 api.pause();assert.equal(api.writes(),base+1);
 const data=api.saved();
 assert.equal(data.gold,99+g.coins);
 for(const field of ['nick','skins','worn','endless','adventure','extra'])assert.deepEqual(data[field],old[field]);
});
test('100 seeds, portrait, landscape and repeated rotation yield identical per-run results',()=>{
 const a=runtime(),b=runtime(390,844);
 for(let i=1;i<=100;i++){
  const seed=Math.imul(i,0x9e3779b1)>>>0;
  const x=play(a,seed),y=play(b,seed);
  assert.deepEqual(y,x,'seed '+seed);assert.ok(x.m>=980);assert.equal(x.bumps.length,0);
  if(i<=10){
   const idled=play(a,seed,'idle');
   assert.equal(idled.bumps.length,26);assert.deepEqual(play(b,seed,'idle',980,true),idled);
   assert.deepEqual(play(a,seed,'hook'),play(b,seed,'hook',980,true));
  }
 }
});
