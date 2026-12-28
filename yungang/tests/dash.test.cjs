'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {runtime}=require('./runtime.cjs');
const {drive,skyline,relay,rooftops}=require('./play-stage.cjs');
const Stride=require('../src/stride.js');
const City=require('../src/city.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
function at(m,opts={},a=runtime()){
 a.start('practice');
 drive(a,{...opts,until:m});
 return a
}
test('The city starts 8% faster, with a steady gear change and the same jump range',()=>{
 const a=at(0),g=a.g;
 near(g.speed,10.7*1.08);
 near(City.jumpSpeed**2/(2*City.gravity),4.1**2/(2*8.24));
 near(g.speed*City.jumpSpeed/City.gravity,10.7*4.1/8.24);
 a.action('d');
 for(let i=0;i<9;i++){
  const last=g.speed;
  a.tick(.01);
  assert.ok(g.speed>last&&g.speed-last<.5)
 }
 assert.ok(g.speed>14);
 a.start('dream',4096);
 near(a.g.speed,a.Trek.pace(a.g.dream,0)*City.tempo);
 a.start('endless',4096);a.endScene();
 assert.equal(a.g.speed,8);
 a.action('w');near(a.g.vy,4.1);
 a.tick(.01);near(a.g.vy,4.1-.0824)
});
test('Sustained holds under each low gate catch the next rail without touching the door',()=>{
 const a=runtime();
 for(const [gate,roof] of [[150,2],[220,4],[301,6]]){
  for(const pace of ['slow','normal','fast'])for(const offset of [-2,0,1.8]){
   for(const hold of [35,40,43,47,50,55,60,70,100]){
    at(gate+offset,{[pace]:true},a);
    const g=a.g,position=()=>City.lapAt(g.m);
    const label=[gate,pace,offset,hold].join(' ');
    assert.equal(g.action,'s',label);
    a.action('hook');
    assert.ok(!g.hook&&g.hookWait>0,label);
    let caught=0,landed=false;
    for(let i=1;i<400&&position()<gate+34;i++){
     const m=position();
     a.tick(.01);
     if(g.hook&&!caught){
      caught=i;
      assert.ok(m>gate+2.08,label);
      assert.equal(g.hookWait,0)
     }
     if(caught&&i===caught+hold)a.releaseHookInput();
     if(g.onDeck&&City.spanIndex(position())===roof)landed=true
    }
    assert.ok(caught&&landed,label);
    assert.equal(g.bumps,0,label)
   }
  }
 }
});
test('A released, interrupted or superseded line never fires after the gate',()=>{
 for(const cmd of ['release','pause','s','w']){
  const a=at(150),g=a.g;
  a.action('hook');a.advanceTime(.03);assert.ok(g.hookWait>0);
  if(cmd==='release')a.releaseHookInput();
  else if(cmd==='pause'){a.pause();a.resume()}
  else a.action(cmd);
  assert.equal(g.hookWait,0);
  for(let i=0;i<42;i++){
   a.advanceTime(.01);assert.equal(g.hook,null);
   if(City.lapAt(g.m)<=152.08)assert.equal(g.action,'s')
  }
  assert.equal(g.bumps,0);
  assert.equal(g.jumps,cmd==='w'?1:0);
 }
});
test('The release follows the incoming vector and jump pushes off a loaded rope only once',()=>{
 const a=at(30),g=a.g;
 a.action('hook');a.advanceTime(.51);
 const [speed,vy]=[g.speed,g.vy];
 a.releaseHookInput();near(g.speed,speed);near(g.vy,vy);
 a.advanceTime(.10);
 assert.ok(g.speed<speed&&g.speed>speed-1.5);
 assert.ok(g.fling>.75&&g.cast<.4&&g.cord===0);
 const b=at(30);
 b.action('hook');b.advanceTime(.51);b.action('w');
 const pushed=b.g.vy;
 near(b.g.speed,speed);assert.ok(pushed>vy+.5&&pushed<2.65);
 b.action('w');near(b.g.vy,pushed);
 const c=at(30);
 c.action('hook');c.advanceTime(.06);
 const v=c.g.vy;c.action('w');near(c.g.vy,v)
});
test('Swing into a dive, roll onto a heel, clear the gate and push out of the slide',()=>{
 const a=at(30),g=a.g;
 a.action('hook');a.advanceTime(.32);
 const [speed,vy,h]=[g.speed,g.vy,g.lift];
 a.action('s');assert.ok(g.dives&&!g.hook);near(g.vy,vy);
 a.advanceTime(.01);assert.ok(g.lift>h);
 for(let i=0;i<23&&g.dives;i++)a.advanceTime(.01);
 assert.equal(g.action,'s');assert.equal(g.lift,0);
 assert.ok(g.speed>speed*.87&&g.tuck>.7&&g.tuck<.95);
 const early=g.slideTime;
 a.advanceTime(.13);
 assert.ok(g.slideTime>early&&g.tuck>.97&&g.brace>.94);
 assert.ok(Stride.sample(g).tilt< -1);
 while(City.lapAt(g.m)<44)a.advanceTime(.01);
 a.action('w');assert.ok(g.jumpQueued);
 a.advanceTime(.19);
 assert.equal(g.jumps,1);assert.ok(g.vy>0&&g.lift>0);
 assert.equal(g.bumps,0)
});
test('Toe-off, anticipatory leg extension and damped compression follow the contact phase',()=>{
 const a=at(14),g=a.g;
 a.action('w');a.advanceTime(.10);
 const front=()=>Stride.sample(g).legs[g.legLead>0?1:0];
 const kneeDrive=front();
 assert.ok(g.driveOff>.88&&g.reach===0&&kneeDrive.h<33);
 a.advanceTime(.40);
 assert.ok(g.driveOff<.01&&front().f>kneeDrive.f+13);
 a.advanceTime(.40);
 assert.ok(g.reach>.75&&front().h>58&&g.dip===0);
 a.advanceTime(.06);assert.ok(g.dip>.52&&g.lift===0);
 a.advanceTime(.14);assert.ok(g.dip<0&&g.dip>-.14);
 a.advanceTime(.16);assert.ok(Math.abs(g.dip)<.01)
});
test('The slide-to-rope line keeps all fifteen decks and three seals at race speed',()=>{
 const a=runtime();
 for(const keys of [rooftops,relay]){
  a.start('circuit');
  const g=a.g,seen=new Set();
  let angles=[],pending=0;
  const upper=new Set();
  for(const _ of skyline(a,keys)){
   if(g.onDeck){
    const s=City.lapAt(g.m);
    const deck=City.spanIndex(s);
    if(deck>=0)seen.add(deck);
    if(g.tier===2)upper.add(City.roofSpans.findIndex(([a,b])=>s>=a&&s<=b));
   }
   if(g.action==='s'&&g.hookWait>0)pending++;
   if(g.cast>.96&&g.hook){
    const p=Stride.sample(g);
    angles.push([p.tilt,p.legs[g.legLead>0?1:0].f])
   }
  }
  assert.deepEqual([...seen],City.spans.map((_,i)=>i));
  assert.deepEqual([...upper],keys===relay?[0,1,2,3,4]:[]);
  if(keys===relay)assert.ok(pending>50);
  assert.ok(angles.some(([t,x])=>t>.22&&x<5));
  assert.ok(angles.some(([t,x])=>t<-.15&&x>39));
  assert.equal(g.lastLap.bumps,0);assert.equal(g.lastLap.count,3);
  assert.ok(g.lastLap.ms<37500)
 }
});

test('Faster city play keeps the tide chase viable at street pace and dangerous in low gear',()=>{
 const a=runtime();
 for(let i=1;i<=40;i++){
  const seed=Math.imul(i,0x9e3779b1)>>>0;
  for(const slow of [false,true]){
   const run=a.Trek.create(seed,false);
   for(const card of ['guard',slow?'wind':'restore']){
    a.Trek.recordStage(run,30000);
    assert.ok(a.Trek.choose(run,card))
   }
   a.start('dream',seed,0,{run,training:true});
   near(a.g.chaseGap,38);
   drive(a,{slow});
   assert.equal(run.reason,slow?'tide':'clear','seed '+seed);
   assert.equal(run.hp,4);
   assert.equal(run.shields,slow?2:3)
  }
 }
});
