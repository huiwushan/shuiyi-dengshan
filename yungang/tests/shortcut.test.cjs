'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {runtime}=require('./runtime.cjs');
const {drive,skyline,relay,shortcuts}=require('./play-stage.cjs');

const marks=[[183,187,196],[329,333,341],[637,642,652]];
function selected(mask){
 const add=marks.flatMap((line,i)=>mask&(1<<i)?line:[]);
 // Match the first dodge in every comparison. Only the branches vary.
 const keep=relay.filter(([m])=>m!==644||!(mask&4))
  .map(([m,...rest])=>[m===14.55?15.2:m,...rest]);
 return keep.concat(shortcuts.filter(([m])=>m!==183&&add.includes(m))).sort(([a],[b])=>a-b)
}
function run(a,seq=shortcuts,seed=20261227){
 a.start('practice',seed);
 for(const _ of skyline(a,seq)){}
 assert.equal(a.g.lastLap?.bumps,0,'unexpected obstacle '+JSON.stringify(a.g.firstHit));
 return a.g.lastLap
}
test('Each upper branch saves time independently and works in every combination',()=>{
 const a=runtime(),{cuts}=a.City;
 assert.equal(cuts.length,3);
 const times=[];
 for(let mask=0;mask<8;mask++){
  const result=run(a,selected(mask));
  assert.equal(result.count,3);
  assert.equal(result.perfects,1);
  assert.deepEqual(result.lines,cuts.filter((_,i)=>mask&(1<<i)).map(q=>q.name));
  times.push(result.ms)
 }
 for(let i=0;i<8;i++)for(const bit of [1,2,4])if(!(i&bit))assert.ok(times[i|bit]+120<times[i],times.join('/'));
 assert.ok(times[7]+1500<times[0])
});

test('Feeder jump, loaded catch, fast drop and slide are continuous at all three merges',()=>{
 const a=runtime(),{City}=a;
 a.start('practice',20261227);
 const g=a.g,progress=new Map(),ticks=new Map();
 let previous=0,speed=0,old=null;
 for(const _ of skyline(a,shortcuts)){
  const s=City.lapAt(g.m),q=g.chute||g.link;
  if(q){
   const stage=progress.get(q)||new Set();
   if(g.hook){
    assert.equal(City.lapAt(g.hook.at),q.at);
    assert.equal(g.hook.rail,q);
    stage.add('grip')
   }
   if(a.canDive(g))stage.add('ready');
   if(g.dives)stage.add('fall');
   if(a.inChute(g)){
    assert.equal(g.action,'s');assert.ok(g.onDeck);
    assert.equal(g.lift,City.cutHeight(q,s));
    assert.equal(a.grip(),null);
    if(s>=q.mouth){
     assert.ok(g.duck>.70);stage.add('slide');
     ticks.set(q,(ticks.get(q)||0)+1)
    }
   }
   progress.set(q,stage);
   assert.ok(Math.abs(g.speed-speed)<=1.31);
   assert.ok(Math.abs(g.lift-previous)<.18);
   assert.ok(g.lift<8.25)
  }
  if(old&&!q){
   assert.ok(s>=old.end);
   assert.equal(g.tier,old.merge||0);
   assert.ok(Math.abs(g.lift-previous)<.045);
   assert.ok(g.speed>=21)
  }
  speed=g.speed;previous=g.lift;old=q
 }
 assert.equal(progress.size,3);
 for(const q of City.cuts){
  assert.deepEqual([...progress.get(q)],['grip','ready','fall','slide']);
  assert.ok(ticks.get(q)>=10,q.name)
 }
});

test('Omitting a move or slipping off either side of a ring returns to a slower, playable lane',()=>{
 const a=runtime();
 for(const [i,line] of marks.entries()){
  const left=a.City.cuts.filter((_,j)=>i!==j).map(q=>q.name);
  for(const m of line)assert.deepEqual(run(a,shortcuts.filter(([x])=>x!==m)).lines,left,'missing '+m);
  for(const delta of [-6,-4,5,7]){
   const keys=shortcuts.map(([x,...tail])=>[x===line[2]?x+delta:x,...tail]).sort(([a],[b])=>a-b);
   assert.deepEqual(run(a,keys).lines,left,'down '+line[2]+' offset '+delta)
  }
  const tap=shortcuts.map(([x,key,t])=>[x,key,x===line[1]?2:t]);
  assert.deepEqual(run(a,tap).lines,left,'tap at '+line[1])
 }
});

test('Moving the takeoff and release marks, including held inputs, preserves the full line',()=>{
 const a=runtime();
 for(const phase of [-1,0,1])for(const hold of [-4,0,4]){
  const seq=shortcuts.map(([m,k,t])=>[
   m+(marks.flat().includes(m)?phase:0),k,t?t+hold:undefined]);
  const r=run(a,seq);
  assert.equal(r.lines.length,3);
  assert.equal(r.count,3)
 }
});

test('All three feeder bridges can also be reached directly from street level',()=>{
 const a=runtime();
 const entries=[[140,[[144,'s']],150,71],[284,[[293,'s']],301,79],[608,[],620,48]];
 for(const [i,[until,lead,cast,hold]] of entries.entries()){
  const q=a.City.cuts[i];
  for(const offset of [-1,0,1])for(const lag of [-5,0,5]){
   a.start('practice',20261227);drive(a,{until});
   const g=a.g;
   const chain=shortcuts.filter(([x])=>x>=q.jump&&x<=q.end);
   let firstDeck=false;
   for(const _ of skyline(a,[...lead,[cast+offset,'hook',hold+lag],...chain])){
    const m=a.City.lapAt(g.m);
    if(g.tier===1&&m>cast)firstDeck=true;
    if(m>q.end+1)break
   }
   const msg=[q.name,cast+offset,hold+lag].join('/');
   assert.ok(firstDeck,msg);assert.equal(g.bumps,0,msg);
   assert.deepEqual(g.lap.lines,[q.name],msg)
  }
 }
});

function manual(a,sequence,until=25){
 a.start('practice',20261227);a.startRace();
 const g=a.g,events=sequence.slice();
 for(let i=0;i<900&&g.m-g.raceBase<until;i++){
  if(events.length&&g.m-g.raceBase>=events[0][0])a.action(events.shift()[1]);
  a.tick(.01)
 }
 return g
}
test('A perfect pays after the back edge, lasts 0.70 s and never provides immunity',()=>{
 const a=runtime(),{City}=a;
 const g=manual(a,[[15.2,'w']],20.6);
 assert.equal(g.lap.perfects,0);assert.equal(g.draft,0);
 for(let i=0;i<35&&g.row===0;i++)a.tick(.01);
 assert.equal(g.lap.perfects,1);assert.equal(g.draft,.70);
 assert.equal(City.draft(g.draft),1);
 const initial=g.speed;
 for(let i=0;i<35;i++)a.tick(.01);
 assert.equal(City.draft(g.draft),1.10);
 assert.ok(g.speed>initial*1.07);
 assert.equal(g.shield,0);
 for(let i=0;i<36;i++)a.tick(.01);
 assert.equal(g.draft,0);assert.equal(City.draft(g.draft),1);
 assert.equal(g.lap.perfects,1);
 const slide=manual(a,[[13.75,'w'],[41,'s']],48);
 assert.equal(slide.lap.perfects,1);assert.ok(slide.draft>0);assert.equal(slide.bumps,0)
});

test('No reward for an early move, slide spam, starting too late, or a trailing-edge hit',()=>{
 const a=runtime();
 for(const [keys,end,hits] of [
  [[[13.95,'w']],25,0],[[[16.9,'w']],25,1],[[[15.2,'w'],[20,'s']],25,1],
  [[[13.75,'w'],[39,'s'],[41.5,'s']],48,0],[[[13.75,'w'],[42,'s']],48,1]
 ]){
  const g=manual(a,keys,end);
  assert.equal(g.bumps,hits);
  assert.equal(g.lap.perfects,0);
  assert.equal(g.draft,0)
 }
});

test('Follow the white flash at three speeds, even with 50 or 80 ms input delay',()=>{
 const a=runtime(),{City}=a;
 for(let i=0;i<(process.env.PORT_SWEEP==='1'?72:2);i++)
 for(const gear of ['a',null,'d'])for(const lag of [0,5,8]){
  a.start('practice',Math.imul(i+1,0x9e3779b1)>>>0);a.startRace();
  if(gear)a.action(gear);
  const g=a.g;
  let last,due,button,presses=0;
  for(let j=0;j<8700&&a.state==='playing';j++){
   const row=g.rows[g.row],type=row?.slots[1];
   if(row&&row!==last&&City.approach(g,row.m,type,a.boxes[type],1.02)?.tight){
    last=row;due=j+lag;button=a.HAZARDS[type].jump?'w':'s'
   }
   if(j===due){a.action(button);presses++}
   a.tick(.01)
  }
  const id=[i,gear,lag].join('/');
  assert.equal(presses,City.gates.length,id);
  assert.equal(g.lastLap?.bumps,0,id);
  assert.equal(g.lastLap.perfects,presses,id);
  assert.deepEqual(g.lastLap.lines,[])
 }
});

test('Pause, replay, ghost save and the 480 m courses do not inherit a previous ring or boost',()=>{
 const a=runtime();
 a.start('circuit',20261227);
 const g=a.g;
 let paused=false;
 for(const _ of skyline(a,shortcuts)){
  if(!paused&&a.inChute(g)){
   paused=true;const s=g.m;
   a.pause();assert.equal(a.state,'paused');a.resume();
   assert.equal(s,g.m);assert.equal(g.chute,a.City.cuts[0])
  }
 }
 assert.ok(paused);assert.equal(g.lastLap?.lines.length,3);
 assert.equal(a.book.fast[0].ms,g.lastLap.ms);
 a.retryLap();
 const clean=()=>{
  const p=a.g;
  assert.equal(p.link,null);assert.equal(p.chute,null);assert.equal(p.corner,0);
  assert.equal(p.draft,0);assert.equal(p.lineFlash,0)
 };
 clean();
 assert.deepEqual(a.g.lap.lines,[]);assert.equal(a.g.lap.perfects,0);
 assert.equal(a.g.pacer.key,a.Rally.circuitKey);
 const copy=a.Profile.unpack(a.Profile.pack(a.scores));
 assert.equal(copy.circuitV1.fast[0].ms,g.lastLap.ms);
 assert.equal(copy.rallyV1.circuit.inner,true);assert.equal(a.g.pacer.inner,true);
 a.start('dayPractice',2,0,{plan:a.Rally.plan('2026-12-25')});
 clean();
 for(const _ of skyline(a,shortcuts)){
  assert.equal(a.g.link,null);assert.equal(a.g.chute,null);assert.equal(a.g.draft,0)
 }
 assert.equal(a.g.lapMeters,480);assert.equal(a.g.lastLap?.lines,undefined);
 assert.equal(a.g.lastLap?.perfects,undefined)
});
