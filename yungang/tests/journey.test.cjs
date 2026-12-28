'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Rally=require('../src/rally.js');
const Trek=require('../src/expedition.js');
const Snow=require('../src/dream-routes.js');
const {runtime}=require('./runtime.cjs');
const {drive,dream}=require('./play-stage.cjs');

const planAt=n=>Rally.plan(Rally.fromOrdinal(20814+n));
const seedAt=i=>Math.imul(i+1,0x9e3779b1)>>>0;
const old={nick:'归客',sound:false,gold:19,skins:[0,3],worn:3,adventure:[{score:703}],
 endless:[{nick:'旧档',m:721,time:62,date:'2026/8/11'}]};
function lap(plan,ms,bumps,stamps){
 return {ms,bumps,stamps,seed:plan.seed,index:0};
}
function race(a,p,policy={},training=false){
 a.enterDaily(p,training);drive(a,policy);assert.equal(a.state,'finished');return a.g.lastLap;
}
test('Challenge codes use the local day, reject overflow dates and reproduce the same course',()=>{
 assert.equal(Rally.day(new Date(2028,1,29,0,2)),'2028-02-29');
 for(const code of ['YY23-20250229','20261300','20260230','20260132','20260011','19990917','21000101','YY24-20260301',null,'','@20250203']){
  assert.equal(Rally.readCode(code),null);
 }
 const p=Rally.plan('2028-02-29');
 assert.deepEqual(Rally.readCode(' yy23-20280229 '),p);
 assert.deepEqual(Rally.readCode('20280229'),p);
 assert.equal(Rally.fromOrdinal(Rally.ordinal('2028-02-29')+1),'2028-03-01');
 const a=runtime(),b=runtime(390,844);
 a.enterDaily(p);b.enterDaily(Rally.readCode(p.code),true);
 assert.equal(b.g.mode,'dayPractice');
 assert.deepEqual(a.g.rows,b.g.rows);assert.deepEqual(a.g.drops,b.g.drops);
 drive(a,{mixed:true});drive(b,{mixed:true});
 assert.deepEqual(a.g.lastLap,b.g.lastLap);
});
test('Every one of 120 dates permits all three stars with mixed inputs, with no training payouts',()=>{
 const a=runtime(390,844,old),counts=[0,0,0];
 for(let i=0;i<120;i++){
  const p=planAt(i),r=race(a,p,{mixed:true},true);
  counts[p.i]++;
  assert.equal(r.count,3,p.code);assert.equal(r.bumps,0,p.code);
  assert.equal(Rally.grade(p,r),3,p.code);
  assert.equal(a.g.mode,'dayPractice');assert.equal(a.g.shield,0);
 }
 assert.deepEqual(counts,[40,40,40]);assert.equal(a.writes(),0);
 assert.deepEqual(a.rally.days,{});assert.deepEqual(a.saved(),old);
});
test('Daily star thresholds and a faster non-perfect lap preserve both personal bests',()=>{
 const p=planAt(0),store=Rally.recordState(),all=[true,true,true],none=[false,false,false];
 const attempt=(ms,hits,marks)=>Rally.settle(store,p,lap(p,ms,hits,marks),null,false);
 assert.equal(attempt(50000,7,all).stars,0);
 assert.equal(store.paid.length,0);
 const one=attempt(40100,6,none);assert.deepEqual([one.stars,one.reward],[1,36]);
 assert.equal(attempt(p.limit-1,1,all).stars,2);
 assert.equal(attempt(p.limit+1,0,all).stars,2);
 const three=attempt(p.limit,0,all);assert.deepEqual([three.stars,three.reward],[3,0]);
 assert.equal(attempt(25000,0,none).stars,1);
 assert.deepEqual(store.days[p.date],{stars:3,paid:true,ms:25000,bestStarTime:p.limit});
 const invalid=lap(p,23000,0,all);
 for(const changed of [{index:2},{seed:19},{ms:-12},{ms:NaN}]){
  assert.equal(Rally.settle(store,p,{...invalid,...changed},null,false).pb,false);
 }
 assert.equal(store.days[p.date].ms,25000);
});
test('The daily log retains 45 recent results without paying an old day twice or losing the streak',()=>{
 const store=Rally.recordState();
 for(let i=0;i<71;i++){
  const p=planAt(i);
  const report=Rally.settle(store,p,lap(p,33000,0,[true,true,true]),null,false);
  assert.equal(report.reward,36);
 }
 const a=Rally.recordState(JSON.parse(JSON.stringify(store)));
 assert.equal(Object.keys(a.days).length,45);
 assert.equal(a.paid.length,71);assert.equal(a.perfect,true);
 assert.equal(Rally.streak(a,planAt(70).date),71);
 assert.equal(Rally.streak(a,planAt(71).date),71);
 assert.equal(Rally.streak(a,planAt(72).date),0);
 const p=planAt(0);
 assert.equal(Rally.settle(a,p,lap(p,29000,0,[true,true,true]),null,false).reward,0);
});
test('Official daily attempts pay only the first star and do not change any other mode after reload',()=>{
 const a=runtime(1280,720,old),p=Rally.plan(),book=structuredClone(a.book);
 const failed=race(a,p,{idle:true});
 assert.equal(failed.bumps,p.gates.length);assert.equal(a.scores.gold,old.gold);
 const perfect=race(a,p,{mixed:true});
 assert.equal(a.scores.gold,old.gold+36);assert.deepEqual(a.rally.paid,[p.date]);
 assert.equal(a.rally.perfect,true);assert.equal(a.rally.daily.ms,perfect.ms);
 const b=runtime(390,844,a.saved());
 b.enterDaily(p);assert.equal(b.g.pacer.ms,perfect.ms);
 drive(b,{mixed:true});
 assert.equal(b.scores.gold,old.gold+36);
 assert.deepEqual(b.g.lastLap,perfect);
 const snapshot=b.saved();
 race(b,p,{hook:true},true);assert.deepEqual(b.saved(),snapshot);
 assert.deepEqual(b.book,book);assert.deepEqual(b.scores.adventure,old.adventure);
 assert.deepEqual(b.scores.endless,old.endless);assert.equal(b.expeditions.runs,0);
 assert.equal(b.scores.worn,3);assert.equal(b.scores.nick,old.nick);
});
test('Pace data is packed, interpolated, isolated to its route and has no physical effect',()=>{
 const t=Rally.trace('demo');
 for(let i=1;i<=101;i++)Rally.sample(t,i/10,i,1);
 const packed=Rally.loadTrace(Rally.finalize(t,10130));
 assert.ok(packed);assert.deepEqual(Rally.at(packed,150),{s:1.5,lift:1});
 assert.deepEqual(Rally.at(packed,10130),{s:480,lift:0});assert.equal(Rally.at(packed,-10),null);
 for(const bad of [null,{...packed,key:0},{...packed,points:[0]},{...packed,ms:4},{...packed,points:packed.points.map(()=>-100)}]){
  assert.equal(Rally.loadTrace(bad),null);
 }
 const a=runtime();a.start('circuit');drive(a,{mixed:true});
 const first=a.g.lastLap;
 assert.equal(a.rally.circuit.ms,first.ms);
 const b=runtime(390,844,a.saved());
 b.start('practice',b.Circuit.SEED);
 drive(b,{until:9});assert.ok(b.ghostAtTime()?.s>0);
 b.rally.ghostOn=false;assert.equal(b.ghostAtTime(),null);
 b.start('circuit');drive(b,{mixed:true});assert.deepEqual(b.g.lastLap,first);
 b.rally.ghostOn=true;b.start('practice',123,1);assert.equal(b.ghostAtTime(),null);
 b.enterDaily(Rally.plan());assert.equal(b.ghostAtTime(),null);
 b.enterDream(false,11);assert.equal(b.ghostAtTime(),null);
});
test('Each snow route has four different sections and reachable safe lanes plus sixteen crystal gates',()=>{
 assert.equal(Snow.catalogue.length,30);
 const sections=new Set();
 for(let i=0;i<400;i++){
  const seed=seedAt(i),route=Snow.build(seed);
  assert.deepEqual(route,Snow.build(seed));
  const {rows,drops}=route;
  assert.equal(rows.length,16);assert.equal(new Set(rows.map(r=>r.section)).size,4);
  assert.equal(drops.filter(x=>x.kind==='crystal').length,16);
  let lane=1,previous=0;
  for(const r of rows){
   sections.add(r.section);
   assert.ok(r.m-previous>=27);assert.ok(Math.abs(lane-r.safe)<=1);
   assert.equal(r.slots[r.safe],'.');assert.notEqual(r.slots[r.gem],'.');
   assert.equal(drops.find(x=>x.gate===r.m).l,r.gem-1);
   assert.ok(drops.some(x=>x.m>previous&&x.m<r.m&&x.kind==='coin'&&x.l===r.safe-1));
   lane=r.safe;previous=r.m;
  }
 }
 assert.equal(sections.size,30);
});
test('A streak needs real clearance, shields and burst prevent damage, and a burst cannot refill itself',()=>{
 const r=Trek.create(87);
 assert.equal(Trek.cast(r),false);
 assert.equal(Trek.clear(r),60);assert.equal(Trek.clear(r,true),103);
 assert.equal(r.energy,55);assert.equal(r.bestCombo,2);
 assert.equal(Trek.impact(r),'damage');assert.equal(r.hp,3);assert.equal(r.combo,0);
 assert.equal(Trek.choose(r,'guard'),false);assert.equal(Trek.recordStage(r,34500),true);
 assert.equal(Trek.recordStage(r,34500),false);assert.equal(Trek.choose(r,'wind'),false);
 assert.ok(Trek.choose(r,'guard'));assert.equal(Trek.choose(r,'guard'),false);
 Trek.clear(r);assert.equal(Trek.impact(r),'guard');assert.equal(r.shields,1);assert.equal(r.combo,1);
 Trek.addEnergy(r,100);assert.ok(Trek.cast(r));assert.equal(r.burst,3.2);
 assert.equal(Trek.impact(r),'burst');assert.equal(r.shields,1);Trek.crystal(r);Trek.clear(r);
 assert.equal(r.energy,0);assert.equal(Trek.cast(r),false);
 Trek.tick(r,4);Trek.recordStage(r,31234);Trek.choose(r,'burst');
 assert.equal(r.energy,100);assert.ok(Trek.cast(r));assert.equal(r.burst,5);
});
test('All nine camp builds can win. Risking every crystal rewards skill, magnet and gold work differently',()=>{
 const a=runtime();
 for(const first of Trek.cards[0])for(const second of Trek.cards[1]){
  const r=dream(a,87,[first.id,second.id],[{},{risk:true},{fast:true}]);
  assert.deepEqual(r.cards,[first.id,second.id]);
  assert.equal(r.reason,'clear');assert.equal(r.hits,0);assert.equal(r.bestCombo,50);
  assert.equal(r.results.length,3);
 }
 function snow(card,risk){
  a.enterDream(false,87);drive(a);
  const r=a.g.dream;
  const {coins,crystals,score}=r;
  a.pickCard(r,card);drive(a,{risk});
  assert.equal(a.state,'camp');assert.ok(a.expeditions.camp);
  return {coins:r.coins-coins,gems:r.crystals-crystals,score:r.score-score};
 }
 const base=snow('guard',false),danger=snow('guard',true),magnet=snow('magnet',true);
 assert.equal(danger.gems,16);assert.equal(base.gems,0);assert.ok(danger.score>base.score);
 assert.ok(magnet.coins>danger.coins);assert.equal(magnet.gems,16);
 assert.equal(snow('gold',false).coins,base.coins*2);
 assert.equal(snow('gold',true).score-danger.score,1600);
 const m=Trek.create(87);Trek.recordStage(m,33000);Trek.choose(m,'magnet');
 Trek.crystal(m);assert.equal(m.energy,68);
});
test('A normal and expert route can be cleared for each of 60 seeds, slow play loses the chase even with shields',()=>{
 const a=runtime();
 for(let i=0;i<60;i++){
  const seed=seedAt(i);
  const easy=dream(a,seed,['guard','restore']);
  assert.equal(easy.reason,'clear');assert.equal(easy.hp,4);assert.equal(easy.bestCombo,50);
  const hard=dream(a,seed,['gold','wind'],[{burst:true},{risk:true,burst:true},{fast:true,burst:true}],true);
  assert.equal(hard.reason,'clear');assert.equal(hard.hp,2);assert.ok(hard.casts>=3);
  assert.ok(hard.crystals>=28);assert.equal(hard.bestCombo,50);
  const slow=dream(a,seed,['guard','restore'],[{},{},{slow:true}]);
  assert.equal(slow.reason,'tide');assert.equal(slow.hp,4);assert.equal(slow.shields,3);
 }
 assert.equal(a.expeditions.rows.length,10);assert.equal(a.expeditions.hardWins,60);
 assert.equal(a.expeditions.wins,120);assert.equal(a.expeditions.runs,180);
 assert.equal(a.expeditions.flawless,true);
 assert.ok(a.expeditions.rows.every(r=>r.won));assert.ok(a.expeditions.rows[0].score>=a.expeditions.rows[9].score);
});
test('Replay, camp reload and a second reload yield the exact same score and pay once at the finish',()=>{
 const a=runtime(1280,720,old);
 a.enterDream(true,87);assert.equal(a.g.dream.hard,false);drive(a);
 assert.equal(a.state,'camp');assert.equal(a.saved().gold,old.gold);
 assert.equal(a.expeditions.runs,0);assert.notEqual(a.expeditions.camp,a.g.dream);
 a.home();const b=runtime(390,844,a.saved());b.resumeCamp();
 assert.equal(b.state,'camp');const r=b.g.dream;
 assert.deepEqual(r,a.expeditions.camp);b.pickCard(r,'gold');
 drive(b,{risk:true});assert.equal(b.state,'camp');assert.equal(b.saved().gold,old.gold);
 assert.deepEqual(b.expeditions.camp.cards,['gold']);
 b.pickCard(r,'wind');drive(b,{until:70});b.pause();b.home();b.save();
 assert.deepEqual(b.saved().trekV1.camp.cards,['gold']);
 const c=runtime(844,390,b.saved());c.resumeCamp();const final=c.g.dream;
 c.pickCard(final,'wind');drive(c);
 assert.equal(c.state,'finished');assert.equal(c.expeditions.camp,null);assert.equal(final.reason,'clear');
 assert.equal(c.scores.gold,old.gold+final.coins+50);assert.equal(c.expeditions.wins,1);
 const settled=c.saved();c.endDream('clear');c.endDream('hearts');assert.deepEqual(c.saved(),settled);
 const d=runtime();const ref=dream(d,87,['gold','wind'],[{},{risk:true},{}]);
 assert.deepEqual(ref.results,final.results);assert.equal(ref.score,final.score);
 c.restart();assert.equal(c.g.dream.seed,87);assert.equal(c.g.dream.stage,0);
 assert.equal(c.g.dream.energy,36);assert.deepEqual(c.g.dream.cards,[]);
 c.enterDream(true,3);assert.equal(c.g.dream.hp,2);assert.equal(c.g.dream.hard,true);
});
test('Camp validation rejects damaged saves and refreshes mutable objects independently',()=>{
 const a=runtime();a.enterDream(false,831);drive(a);
 const camp=a.saved().trekV1.camp;assert.ok(camp);
 for(const broken of [null,{},...[
  {hp:0},{hp:99},{stage:2},{seed:-1},{ended:true},{cards:['wind']},{stageLock:false},
  {combo:28},{coins:999999},{score:camp.score+1},{spent:1},{results:[null]},{results:[]}
 ].map(x=>({...camp,...x}))]){
  assert.equal(Trek.restore(broken),null);
 }
 const copy=Trek.restore(camp);copy.results[0].score++;copy.cards.push('gold');
 assert.equal(camp.cards.length,0);assert.equal(camp.results[0].score,camp.score);
 const corrupt=runtime(1280,720,{...old,trekV1:{camp:{hp:1},rows:[null,{}]},rallyV1:{days:{bad:{}},daily:[]}});
 assert.equal(corrupt.expeditions.camp,null);assert.deepEqual(corrupt.expeditions.rows,[]);
 assert.equal(corrupt.rally.daily,null);assert.equal(corrupt.scores.gold,old.gold);
 a.enterDream(false,17);assert.equal(a.saved().trekV1.camp,null);assert.equal(a.scores.gold,0);
});
test('Life loss, restore, shield and controlled failure pay the right amount with no leaks into classic play',()=>{
 const a=runtime(1280,720,old);
 a.enterDream(false,7);drive(a,{skips:[20,44]});const r=a.g.dream;
 assert.equal(r.hp,2);assert.equal(r.hits,2);a.pickCard(r,'guard');drive(a);
 a.pickCard(r,'restore');assert.equal(r.hp,4);assert.equal(r.shields,3);
 drive(a,{skips:[20,44]});assert.equal(r.shields,1);assert.equal(r.hits,2);
 assert.equal(a.expeditions.flawless,false);
 const before=a.scores.gold;a.enterDream(true,9);drive(a,{idle:true});
 assert.equal(a.g.dream.reason,'hearts');assert.equal(a.g.dream.hits,2);
 assert.equal(a.scores.gold,before+Math.floor(a.g.dream.coins/4));assert.equal(a.expeditions.camp,null);
 const rows=structuredClone(a.expeditions.rows);a.home();
 a.begin(42);
 assert.equal(a.g.dream,null);assert.equal(a.g.pacer,undefined);assert.equal(a.g.shield,0);
 assert.ok(!a.g.magnet);assert.ok(!a.g.snow);assert.equal(a.g.pace,0);assert.equal(a.g.time,0);
 assert.equal(a.get('burstBtn').hidden,true);assert.equal(a.get('dreamVitals').hidden,true);assert.equal(a.get('tideLive').hidden,true);
 a.action('burst');assert.deepEqual(a.expeditions.rows,rows);assert.equal(a.book.clears,0);
});
test('One-stage practice restores the exact entry loadout, permits loss or success, and never re-settles',()=>{
 const a=runtime(1280,720,old);
 for(const policies of [[{idle:true}],[{},{idle:true}],[{},{risk:true},{slow:true}]]){
  const r=dream(a,87,['gold','burst'],policies);
  assert.equal(r.stage,policies.length-1);
  const state=a.saved(),entry=structuredClone(a.g.stageEntry);
  a.trainDreamStage(entry);
  assert.equal(a.g.training,true);assert.deepEqual(a.g.stageEntry,entry);
  assert.equal(a.g.dream.coins,0);assert.equal(a.g.dream.score,0);
  drive(a,policies.at(-1));assert.equal(a.g.dream.reason,r.reason);assert.deepEqual(a.saved(),state);
  a.restart();assert.equal(a.g.training,true);assert.deepEqual(a.g.stageEntry,entry);
  drive(a,{fast:true});assert.equal(a.state,'finished');assert.equal(a.g.dream.reason,'clear');
  assert.deepEqual(a.saved(),state);assert.equal(a.expeditions.camp,null);
 }
});

test('Backup transfer carries an active camp, daily rewards, pace and skins without adding coins or erasing unrelated data',()=>{
 const src=runtime(1280,720,old);
 race(src,Rally.plan(),{mixed:true});
 src.start('circuit');drive(src,{mixed:true});
 src.enterDream(false,413);drive(src);src.pickCard(src.g.dream,'gold');drive(src,{risk:true});
 const json=src.Profile.pack(src.scores);
 assert.equal(Object.hasOwn(JSON.parse(json).player,'adventure'),false);
 const to=runtime(390,844,{...old,gold:1000,nick:'另一个',adventure:[{score:900}]});
 const next=to.Profile.unpack(json);
 to.Profile.replace(next);
 assert.equal(to.scores.gold,src.scores.gold);assert.equal(to.scores.nick,old.nick);
 assert.equal(to.book.fast[0].ms,src.book.fast[0].ms);
 assert.deepEqual(to.rally.daily,src.rally.daily);assert.deepEqual(to.expeditions.camp,src.expeditions.camp);
 assert.deepEqual(to.saved().adventure,[{score:900}]);
 assert.equal(to.Profile.unpack(to.previous()).gold,1000);
 const reloaded=runtime(390,844,to.saved());
 reloaded.resumeCamp();reloaded.pickCard(reloaded.g.dream,'wind');drive(reloaded);
 assert.equal(reloaded.expeditions.wins,1);
 to.Profile.replace(to.Profile.unpack(to.previous()));
 assert.equal(to.scores.gold,1000);assert.equal(to.scores.nick,'另一个');
 assert.equal(to.expeditions.camp,null);assert.equal(to.rally.daily,null);
 assert.deepEqual(to.saved().adventure,[{score:900}]);
});
test('Broken backups or storage denial cannot partially replace a working player',()=>{
 const a=runtime(1280,720,old);
 const raw=JSON.parse(a.Profile.pack(a.scores));
 for(const text of ['','{}','null','{','[]',JSON.stringify({...raw,format:'future'}),'a'.repeat(1048577)]){
  assert.throws(()=>a.Profile.unpack(text));
 }
 for(const changes of [{nick:{}},{gold:-1},{worn:6},{skins:[1]}, {endless:[{}]}, {trekV1:null},
   {trekV1:{...raw.player.trekV1,camp:{}}},{rallyV1:{...raw.player.rallyV1,days:{'2024-02-30':{}}}}]){
  assert.throws(()=>a.Profile.unpack(JSON.stringify({...raw,player:{...raw.player,...changes}})));
 }
 const replacement=a.Profile.unpack(JSON.stringify({...raw,player:{...raw.player,gold:700,nick:'北风'}}));
 for(const n of [0,1]){
  a.limitWrites(n);assert.throws(()=>a.Profile.replace(replacement));
  assert.equal(a.scores.gold,old.gold);assert.deepEqual(a.saved(),old);
 }
});

test('Slow training changes only the wall-clock rate, including after pause, and cannot slow a real race',()=>{
 const a=runtime(),p=Rally.plan();
 a.enterDaily(p,true);
 assert.equal(a.get('tempoBtn').hidden,false);a.switchTempo();a.startRace();
 const advance=(count)=>{for(let i=0;i<count;i++)a.frame(a.last+100)};
 advance(10);assert.ok(Math.abs(a.g.time-.65)<1e-8);
 a.pause();advance(6);assert.ok(Math.abs(a.g.time-.65)<1e-8);a.resume();
 advance(10);assert.ok(Math.abs(a.g.time-1.3)<1e-8);
 assert.equal(a.writes(),0);
 for(const mode of ['daily','circuit','dream']){
  if(mode==='daily')a.enterDaily(p);else a.start(mode,77);
  assert.equal(a.get('tempoBtn').hidden,true);
  a.startRace();a.switchTempo();advance(10);
  assert.ok(Math.abs(a.g.time-1)<1e-8,mode);
 }
 a.start('practice',a.Circuit.SEED);a.startRace();advance(10);
 assert.ok(Math.abs(a.g.time-.65)<1e-8);
 a.switchTempo();advance(10);assert.ok(Math.abs(a.g.time-1.65)<1e-8);
});
test('Gold timing cue accounts for both obstacle faces. A 13 m jump falls short, 14.5 m clears the crate',()=>{
 const a=runtime();
 for(const [kind,box] of Object.entries(a.boxes)){
  for(const speed of [8.5,10.5,14,21,26]){
   const win=a.City.cueWindow(box,speed);
   assert.ok(win.min<.5&&win.max>.5,kind+' at '+speed);
   for(const lead of [win.min,.5,win.max]){
    for(let offset=-box.half;offset<=box.half+.0001;offset+=box.half/10){
     const dt=lead+offset/speed;
     const lift=box.bottom?0:Math.max(0,a.City.takeoff(speed)*dt-a.City.gravity*.5*dt*dt);
     const duck=box.bottom?Math.min(1,16*dt):0;
     assert.equal(a.City.contact(box,{lift,duck}),false,kind+' lead '+lead);
    }
   }
  }
 }
 for(const at of [13,14.5]){
  a.enterDream(false,87);drive(a,{idle:true,until:at});
  const seconds=(20-(a.g.m-a.g.raceBase))/a.g.speed;
  const win=a.City.cueWindow(a.boxes.C,a.g.speed);
  assert.equal(seconds<=win.max&&seconds>=win.min,at===14.5);
  a.action('w');drive(a,{idle:true,until:24});
  assert.equal(a.g.dream.hits,at===13?1:0);
 }
});
