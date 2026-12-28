'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {runtime,play}=require('./runtime.cjs');
const {drive,shortcuts,skyline}=require('./play-stage.cjs');
const {cues}=require('../src/circuit-challenge.js');

function race(a,skips=[]){
 a.start('circuit');
 const before=a.activeCues(a.g);
 drive(a,{skips});
 assert.equal(a.state,'finished');
 assert.equal(a.g.lastLap.bumps,skips.length);
 assert.equal(a.activeCues(a.g),before,'cues changed during the lap');
 return before
}

test('Two steady laps retire timing, then direction. A rough lap and a restart earn nothing',()=>{
 const a=runtime();
 assert.equal(race(a,[20,70,132]),cues.timed);
 assert.equal(a.book.steadyLaps,0);
 a.retryLap();drive(a,{until:676});a.retryLap();
 assert.equal(a.activeCues(a.g),cues.timed);
 assert.equal(a.book.clears,1);
 assert.equal(race(a,[20,132]),cues.timed);
 assert.equal(a.book.steadyLaps,1);
 const b=runtime(390,844,a.saved());
 assert.equal(race(b,[20,70,132]),cues.direction);
 assert.equal(b.book.steadyLaps,1);
 assert.equal(race(b,[20]),cues.direction);
 b.retryLap();assert.equal(b.activeCues(b.g),cues.off);
 b.pause();b.resume();assert.equal(b.activeCues(b.g),cues.off);
 assert.equal(race(b,[20,70,132]),cues.off);
 const c=runtime(568,320,b.saved());
 assert.equal(race(c),cues.off)
});

test('An old score on both boards only counts once. Empty, archived and invalid progress cannot skip cues',()=>{
 const a=runtime();race(a);
 const old=a.saved(),b=old.circuitV1;
 delete b.steadyLaps;b.clears=42;
 assert.equal(b.fast[0].id,b.skill[0].id);
 assert.equal(runtime(1280,720,old).book.steadyLaps,1);
 const different={...b.skill[0],id:2};
 b.skill.push(different);
 assert.equal(runtime(1280,720,old).book.steadyLaps,2);
 delete b.meters;b.steadyLaps=2;
 const c=runtime(1280,720,old);
 assert.equal(c.book.steadyLaps,0);assert.equal(c.book.archive.skill.length,2);
 for(const value of [null,3,-1,'2',1.5])assert.equal(c.Circuit.book({meters:680,clears:25,steadyLaps:value}).steadyLaps,0)
});

test('Practice adapts in memory. Slow practice restores cues immediately and never advances them',()=>{
 const a=runtime(),p=()=>a.activeCues(a.g);
 a.start('practice');a.switchTempo();a.startRace();
 drive(a,{until:112});a.switchTempo();drive(a);
 a.retryLap();assert.equal(p(),cues.timed);
 drive(a);a.retryLap();assert.equal(p(),cues.direction);
 drive(a);a.retryLap();assert.equal(p(),cues.off);
 a.pause();a.switchTempo();assert.equal(p(),cues.timed);
 a.resume();drive(a,{until:323});a.switchTempo();assert.equal(p(),cues.off);
 assert.equal(a.writes(),0);assert.equal(a.book.steadyLaps,0);
 assert.equal(race(a),cues.timed);assert.equal(a.book.steadyLaps,1);
 a.start('practice');assert.equal(p(),cues.off);
 const clean=runtime();
 a.Profile.replace(a.Profile.unpack(clean.Profile.pack(clean.scores)));
 a.start('practice');assert.equal(p(),cues.timed);
 assert.equal(a.book.clears,0)
});

test('Chase uses the next level when the next city comes into view, including after a save transfer',()=>{
 for(const [index,level] of [[0,cues.timed],[1,cues.direction],[2,cues.off]]){
  const a=runtime(),{City}=a;
  play(a,42,'mixed',index*City.PERIOD+City.ENTRY-2);
  assert.equal(a.state,'playing');
  assert.equal(a.g.cam<.5,true);assert.equal(a.activeCues(a.g),level);
  assert.equal(a.book.steadyLaps,index);
  assert.equal(a.book.fast.length,0);
  const b=runtime(390,844);
  b.Profile.replace(b.Profile.unpack(a.Profile.pack(a.scores)));
  b.start('circuit');assert.equal(b.activeCues(b.g),level)
 }
});

test('The same inputs earn the same shortcut and dodge times after all assistance disappears',()=>{
 const a=runtime(),outcomes=[];
 for(const level of [cues.timed,cues.direction,cues.off]){
  a.start('circuit');
  assert.equal(a.activeCues(a.g),level);
  for(const _ of skyline(a,shortcuts)){}
  assert.equal(a.g.lastLap.perfects,1);assert.equal(a.g.lastLap.lines.length,3);
  assert.equal(a.g.lastLap.bumps,0);
  outcomes.push([a.g.lastLap,a.g.coins])
 }
 assert.deepEqual(outcomes[0],outcomes[1]);assert.deepEqual(outcomes[1],outcomes[2]);
 a.start('practice');a.switchTempo();assert.equal(a.activeCues(a.g),cues.timed);
 a.start('circuit');assert.equal(a.activeCues(a.g),cues.off);
 a.start('dream',267);assert.equal(a.activeCues(a.g),cues.timed);
 a.start('dayPractice',1,0,{plan:a.Rally.plan('2026-12-25')});
 assert.equal(a.activeCues(a.g),cues.timed);
 drive(a);assert.equal(a.g.lapMeters,480);
 assert.equal(a.book.steadyLaps,2)
});
