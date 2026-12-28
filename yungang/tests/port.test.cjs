'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {runtime}=require('./runtime.cjs');
const {drive,skyline,rooftops,relay}=require('./play-stage.cjs');
const City=require('../src/city.js');

test('The waterfront switchbacks connect playable streets, decks and overhead beams',()=>{
 assert.equal(City.LAP,680);assert.equal(City.PERIOD,980);
 assert.equal(City.roofSpans.length,5);assert.equal(City.rails.length,16);
 const y=City.points.map(p=>p[1]);
 assert.ok(Math.max(...y)-Math.min(...y)>14);
 for(let i=1;i<City.gates.length;i++){
  const a=City.gates[i-1][0],b=City.gates[i][0];
  assert.ok(b-a>=18);
  if(b-a>30)assert.ok(City.bends.some(([n])=>a<n&&n<b),'empty straight '+a+' to '+b);
 }
 for(let d=1;d<=42;d++){
  assert.deepEqual(City.point(-d),[-d,0]);
  assert.deepEqual(City.point(City.LAP+d),[d,0])
 }
 for(const [a,b] of City.roofSpans){
  for(let m=a;m<=b;m+=.25){
   const upper=City.roofAt(m),lower=City.bridgeAt(m);
   assert.ok(upper-lower>1.32);
   assert.equal(City.below({lapMeters:680},m,upper),upper);
   assert.equal(City.below({lapMeters:480},m,upper),lower);
   const rail=City.railAt(m);
   if(rail)assert.ok(City.point(m)[1]-upper-City.anchor(rail,680)>1.28)
  }
 }
 for(const [m,type] of City.gates){
  if(City.bulkhead(m,type))assert.equal(City.roofAt(m),0)
 }
});

test('A street lap, the fifteen decks and all five upper spans offer progressively faster times',()=>{
 const a=runtime();
 a.start('circuit');drive(a);
 const street=a.g.lastLap;
 assert.equal(street.bumps,0);
 const lines=[];
 for(const plan of [rooftops,relay]){
  for(const shift of [-1.1,-.55,0,.55,1.1])for(const hold of [-6,0,6]){
   a.start('circuit');const g=a.g;
   const path=plan.map(([m,k,t])=>[m+shift,k,t?t+hold:0]);
   const seen=new Set(),upper=new Set();
   for(const _ of skyline(a,path)){
    if(!g.onDeck)continue;
    const m=City.lapAt(g.m),tier=g.tier;
    assert.equal(City.platform(m,tier),g.lift);
    if(tier===2)upper.add(City.roofSpans.findIndex(([a,b])=>a<=m&&m<=b));
    else seen.add(City.spanIndex(m))
   }
   const tag=[plan===relay?'upper':'lower',shift,hold].join(' ');
   assert.equal(a.state,'finished',tag);
   assert.equal(g.lastLap.count,3,tag);assert.equal(g.bumps,0,tag);
   assert.equal(seen.size+upper.size,15,tag);
   assert.equal(upper.size,plan===relay?5:0,tag);
   if(!shift&&!hold)lines.push({ms:g.lastLap.ms,coins:g.coins})
  }
 }
 assert.ok(lines[0].ms+2000<street.ms);
 assert.ok(lines[1].ms+500<lines[0].ms);
 assert.ok(lines[1].coins>lines[0].coins)
});

test('Sliding out of the last two gates permits either a swing or a normal jump',()=>{
 const a=runtime();
 for(const gate of [550,651])for(const pace of ['slow','normal','fast']){
  for(const shift of [-2,0,1.8])for(const hold of [35,47,60]){
   a.start('practice');drive(a,{[pace]:true,until:gate+shift});
   const g=a.g;
   a.action('hook');
   assert.ok(g.hookWait>0);
   for(let i=0;i<70&&!g.hook;i++)a.tick(.01);
   assert.ok(g.hook,'missed '+gate);
   const catchAt=City.lapAt(g.m);
   assert.ok(catchAt>gate+2&&catchAt<gate+5);
   for(let i=0;i<hold;i++)a.tick(.01);
   a.detach();
   while(a.state==='playing'&&City.lapAt(g.m)<gate+31)a.tick(.01);
   assert.equal(g.bumps,0,JSON.stringify({gate,pace,shift,hold}))
  }
 }
});

test('Boost pickups, speed caps and low gear give usable jump cues for both faces of the box',()=>{
 const a=runtime(),full=process.env.PORT_SWEEP==='1';
 const seeds=full?Array.from({length:72},(_,i)=>i):[1,3,7,10,12,19,25,34,55];
 const delays=full?[0,9,18,22]:[0,22];
 for(const id of seeds)for(const pace of ['a',null,'d'])for(const delay of delays){
  a.start('practice',Math.imul(id+1,0x9e3779b1)>>>0);a.startRace();
  if(pace)a.action(pace);
  const g=a.g;
  let last,due,key,signals=0;
  for(let i=0;i<8500&&a.state==='playing';i++){
   const row=g.rows[g.row];
   if(row&&row!==last){
    const type=row.slots[1],cue=City.approach(g,row.m,type,a.boxes[type],1.02);
    if(cue?.now){
     last=row;due=i+delay;signals++;key=a.HAZARDS[type].jump?'w':'s'
    }
   }
   if(i===due)a.action(key);
   a.tick(.01)
  }
  const detail=JSON.stringify({id,pace,delay,hit:g.firstHit});
  assert.equal(a.state,'finished',detail);
  assert.equal(g.bumps,0,detail);
  assert.equal(signals,City.gates.length,detail)
 }
});

test('Historic 480 m records survive import and subsequent long laps without becoming targets',()=>{
 const a=runtime();
 a.start('circuit');drive(a,{mixed:true});
 const saved=JSON.parse(a.Profile.pack(a.scores));
 const old=saved.player.circuitV1;
 delete old.archive;delete old.meters;
 for(const list of [old.fast,old.skill]){
  list[0].ms=27800;list[0].splits=[10000,21600,27800]
 }
 saved.player.rallyV1.circuit={key:'circuit-1',units:16,points:Array.from({length:279},(_,i)=>i*1700),ms:27800};
 const b=runtime(),p=b.Profile.unpack(JSON.stringify(saved));
 b.Profile.replace(p);
 assert.equal(b.book.clears,1);assert.ok(b.book.star);assert.ok(b.book.wear);
 assert.deepEqual(b.book.fast,[]);assert.deepEqual(b.book.skill,[]);
 assert.deepEqual(b.book.archive.fast,old.fast);assert.deepEqual(b.book.archive.skill,old.skill);
 b.start('circuit');assert.equal(b.g.pacer,null);drive(b,{mixed:true});
 const after=b.Profile.unpack(b.Profile.pack(b.scores));
 assert.equal(after.circuitV1.fast.length,1);
 assert.deepEqual(after.circuitV1.fast[0].ms,b.g.lastLap.ms);
 assert.deepEqual(after.circuitV1.archive,b.book.archive);
 assert.equal(after.circuitV1.clears,2);
 b.retryLap();assert.equal(b.g.pacer.key,b.Rally.circuitKey);
 assert.equal(b.Rally.at(b.g.pacer,b.g.pacer.ms).s,680)
});

test('A high jump on the upper catwalk survives ghost compression while short events end at 480 m',()=>{
 const a=runtime(),{Rally}=a,t=Rally.trace(Rally.circuitKey);
 for(let i=1;i<=120;i++)Rally.sample(t,i/10,i*5.6,6.75);
 const copy=Rally.loadTrace(Rally.finalize(t,12000));
 assert.deepEqual(Rally.at(copy,11700),{s:655.2,lift:6.75});
 for(const date of ['2026-12-25','2026-12-26','2026-12-27']){
  a.start('dayPractice',1,0,{plan:Rally.plan(date)});
  drive(a,{mixed:true});
  assert.equal(a.g.lapMeters,480);assert.equal(a.g.m-a.g.raceBase,480);
  assert.equal(a.g.lastLap.bumps,0)
 }
 a.start('dream',1995);drive(a);
 assert.equal(a.g.lapMeters,480);
 assert.equal(a.state,'camp');assert.equal(a.g.m-a.g.raceBase,480)
});
