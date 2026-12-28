'use strict';

// Keep the extra modes isolated. They share the classic road renderer and the
// same movement functions, but own their starting state, rewards and records.
function enterDaily(plan,training=false){
 if(!plan)return;
 const mode=training||plan.date!==Rally.day()?'dayPractice':'daily';
 start(mode,plan.seed,0,{plan});
}
function resumeCamp(){
 const run=Trek.restore(expeditions.camp);
 if(!run){showDreamGuide();return}
 start('dream',run.seed,0,{run});
 state='camp';$('readyGo').hidden=true;stopJourney();
 showCamp(run);
}
function enterDream(hard=false,seed){
 if(expeditions.camp){expeditions.camp=null;save()}
 start('dream',seed,0,{hard:hard&&expeditions.wins>0});
}
function dreamEntry(run){
 const {seed,hard,stage,hp,shields,energy,cards}=run;
 return {seed,hard,stage,hp,shields,energy,cards:cards.slice()};
}
// Isolated single-stage practice starts with the exact same equipment, HP,
// energy and route as the previous attempt. There is no settlement or camp.
function trainDreamStage(entry){
 const run=Object.assign(Trek.create(entry.seed,entry.hard),dreamEntry(entry));
 start('dream',run.seed,0,{run,training:true});
}
function selectRoute(run){
 const rng=SnowRoute.dreamRng(run.seed^(run.stage?0x43a291:0x997abe));
 const route=Rally.routes[run.stage===0?0:2].gates;
 return route.map(([m,k])=>{
  if([20,44,150,392,416].includes(m))return [m,k];
  const kinds=HAZARDS[k].jump?'CHDEG':'TP';
  const kind=kinds[rng()%kinds.length];
  return [m,kind];
 });
}
function prepareJourney(){
 const run=g.dream,plan=g.plan;
 if(run){
  g.stageEntry=dreamEntry(run);
  g.theme=Trek.stages[run.stage].theme;
  g.magnet=Trek.has(run,'magnet');
  if(g.snow){
   const {rows,drops}=SnowRoute.build(run.seed);
   g.rows=rows;g.drops=drops;g.nextM=Infinity;
  }else{
   g.route=selectRoute(run);
   g.nextM=g.raceBase+g.route[0][0];
  }
  g.tide=run.stage===2?Trek.tide(run,0):null;
  g.chaseGap=g.tide===null?null:-g.tide;
 }else if(plan){
  g.route=plan.gates;
  g.theme=plan.theme;
 }
 if(!run && (plan||g.mode==='circuit'||g.mode==='practice'&&g.initialSeed===Circuit.SEED&&g.lapIndex===0)){
  const key=plan?plan.code:Rally.circuitKey;
  const old=plan?rally.daily:rally.circuit;
  const best=plan?rally.days[plan.date]:book.fast[0];
  g.pacer=old?.key===key&&old.ms===best?.ms?old:null;
  if(!g.training)g.recording=Rally.trace(key);
 }
 const title=run?(g.training?'训练 · ':'')+(run.stage+1)+' / 3　'+Trek.stages[run.stage].name:
  plan?(g.training?'训练 · ':'今日 · ')+plan.name:'';
 $('readyTitle').hidden=!title;
 setText($('readyTitle'),title);
 $('pacePin').hidden=true;
}
function prepareCrystals(row){
 // Convert one of the bonus coins around a gate to a blue crystal. This is
 // done when the row is generated, so collisions and replay cannot respawn it.
 const i=g.route.findIndex(pair=>pair[0]===lapAt(row.m));
 if(i%2===0)return;
 const group=g.drops.filter(item=>item.bonus&&Math.abs(item.m-row.m)<4.5&&item.kind==='coin');
 const pick=group[Math.floor(group.length/2)];
 if(pick){
  pick.kind='crystal';
  // Low gates teach the slide. Keep their crystal in the opening even
  // when the alternate line above is faster. The east medal uses the roof.
  if(!HAZARDS[row.slots[1]].jump&&lapAt(row.m)!==44)pick.high=false;
  pick.level=pick.high?Math.max(1.5,pick.level):.27;
 }
}
function tryBurst(){
 const run=g?.dream;
 if(state!=='playing'||!run||g.recoil>0||!Trek.cast(run))return;
 g.stun=0;
 $('notice').style.opacity=0;noticeT=0;
 sound(400,.26,'sine',.06,1200);
 refreshDream();
}
function dreamGem(){
 const run=g.dream;
 const was=run.energy;
 Trek.crystal(run);
 if(was<100&&run.energy>=100)readyToBurst();
 // The sound and crystal flare acknowledge pickups without covering the next gate.
 sound(790,.16,'sine',.046,1260);
}
function readyToBurst(){
 if(!window.matchMedia('(pointer:coarse), (max-aspect-ratio:1/1)').matches)notify('按 E 爆发',.85);
 sound(640,.18,'sine',.05,1030);
}
function dreamClear(r,trick){
 if(r.scored||r.broken)return;
 r.scored=true;
 const run=g.dream,was=run.energy;
 Trek.clear(run,trick);
 if(was<100&&run.energy>=100)readyToBurst();
 if(run.combo%5===0)sound(505,.13,'sine',.05,850);
}
function dreamImpact(r){
 const run=g.dream,why=Trek.impact(run);
 r.broken=true;
 if(why!=='damage'){
  if(why==='guard'){notify('护盾抵挡 · 剩 '+run.shields+' 层',.95);sound(420,.18,'sine',.06,760)}
  return;
 }
 City.clearBuffer(g);releaseHookInput();
 g.carry=0;g.lip=0;g.stun=.92;g.boost=0;g.rush=0;g.bumps++;
 if(!g.snow)g.recoil=.09;
 notify('受撞 · 剩 '+run.hp+' 颗心',.85,true);
 sound(155,.21,'triangle',.09,55);
}
function mountainStep(){
 const r=g.rows[g.row];
 if(!r||g.m<r.m-1.2)return;
 const lane=Math.round(g.x)+1,def=HAZARDS[r.slots[lane]];
 const safe=!def||(def.jump?g.action==='w'&&!g.dives&&g.lift>.08:g.action==='s'||g.dives||g.lift>def.ratio+.1);
 r.done=true;g.row++;
 if(!safe)dreamImpact(r);
 else dreamClear(r,!!def);
 // Award at the same crossing as collision resolution. The next lane change
 // must not steal a crystal that was legitimately earned.
 const gem=g.drops.find(item=>item.gate===r.m);
 if(gem&&!gem.gone){
  gem.gone=true;
  if(safe&&r.gem===lane)dreamGem();
 }
}
function advanceDream(previous,dt){
 const run=g.dream;
 if(!run.hp){endDream('hearts');return}
 const finish=g.raceBase+g.lapMeters;
 const crossed=g.m>=finish;
 const t=crossed?Circuit.crossing(previous,g.m,finish,g.time,dt):g.time;
 if(run.stage===2){
  // Keep the head start in metres. On the same 360 layouts, a clean
  // street run takes 24.98 s instead of 28.04 s. Coasting and gate
  // exits account for another 4% on top of the city's base increase.
  g.tide=Trek.tide(run,t*City.tempo*1.04);
  g.chaseGap=Math.min(480,g.m-g.raceBase)-g.tide;
  if(g.chaseGap<=0){endDream('tide');return}
 }
 if(!crossed)return;
 g.m=finish;g.time=t;
 if(g.training){endDream('clear');return}
 if(!Trek.recordStage(run,Math.round(1000*t)))return;
 if(run.stage===2){endDream('clear');return}
 state='camp';stopJourney();
 expeditions.camp=Trek.restore(run);
 save();
 sound(615,.19,'sine',.045,950);
 showCamp(run);
}
function stopJourney(){
 swipe=null;releaseHookInput();City.clearBuffer(g);wind(0);syncScore();
 $('notice').style.opacity=0;$('burstBtn').hidden=true;
}
function pickCard(run,id){
 if(state!=='camp'||g.dream!==run||!Trek.choose(run,id))return;
 start('dream',run.seed,0,{run});
}
function endDream(reason){
 const run=g.dream;
 if(run.ended)return;
 if(g.training){
  run.ended=true;run.reason=reason;
  state='finished';stopJourney();showStagePracticeResult(run);
  return
 }
 const result=Trek.settle(run,expeditions,{reason,s:g.m-g.raceBase,
  ms:Math.round(1000*g.time),nick:scores.nick,day:Rally.day()});
 if(!result)return;
 state='finished';stopJourney();scores.gold+=result.coins;
 save();balance();showDreamResult(run,result);
}
function endDaily(result){
 state='finished';g.m=g.raceBase+g.lapMeters;g.time=result.ms/1000;stopJourney();
 const report=Rally.settle(rally,g.plan,result,g.recording,g.training);
 if(!g.training){scores.gold+=report.reward;save()}
 balance();showDailyResult(result,report);
}
function ghostAtTime(time=g.time){
 return g.pacer&&rally.ghostOn?Rally.at(g.pacer,time*1000):null;
}
function refreshPace(){
 const ghost=ghostAtTime(),tide=g.tide;
 const pos=ghost?ghost.s:tide;
 const pin=$('pacePin');
 pin.hidden=pos==null||state==='finished';
 if(pin.hidden)return;
 pin.style.left=clamp(0,100*pos/g.lapMeters,100)+'%';
 pin.className=ghost?'paceGhost':'paceTide';
}
