'use strict';

// The three stages share one short-lived run. No ability changes classic physics.
// Energy, one-use shields, temporary invulnerability and streaks are adapted from
// the local dream prototype. Here only an actual cleared row can extend a streak.
const Trek=(()=>{
 const stages=[
  {name:'流萤港',theme:'lagoon',label:'高架与管廊',tip:'用跳跃、滑行和钩索过关。蓝晶补充能量，蓄满后可冲刺。'},
  {name:'霜松岭',theme:'frost',label:'三车道雪岭',tip:'左右换道，金币指向安全路。想要蓝晶，就去旁边那条道跳过或滑过障碍。'},
  {name:'赤霞城',theme:'sunset',label:'黑潮追逐',tip:'黑潮从身后逼近。向右加速、荡钩或释放爆发，别让距离降到零。'}
 ];
 const cards=[
  [
   {id:'guard',name:'护心镜',icon:'shield',desc:'立刻得到 2 层护盾。抵挡伤害和撞退，保住连击。'},
   {id:'magnet',name:'引星石',icon:'magnet',desc:'余下两关吸取全车道、上下层的金币。蓝晶额外充能 12 点。'},
   {id:'gold',name:'点金叶',icon:'leaf',desc:'余下两关拾取金币翻倍，每枚蓝晶另加 100 分。'}
  ],
  [
   {id:'restore',name:'回春露',icon:'heart',desc:'恢复 2 颗心，额外获得 1 层护盾。'},
   {id:'burst',name:'破晓之力',icon:'bolt',desc:'立即充满能量，本关每次爆发可持续 5 秒。'},
   {id:'wind',name:'风行羽',icon:'wing',desc:'本关基础速度增加 12%，每次安全过障再加 25 分。'}
  ]
 ];
 const has=(run,id)=>run.cards.includes(id);
 const pad=n=>Math.max(0,Math.trunc(Number(n)||0));
 function create(seed,hard=false){
  const life=hard?2:4;
  return {seed:Number(seed)>>>0||1,hard:!!hard,stage:0,hp:life,maxHp:life,shields:0,energy:36,burst:0,
   casts:0,combo:0,bestCombo:0,cleared:0,crystals:0,coins:0,score:0,hits:0,spent:0,
   cards:[],results:[],ended:false,reason:'',stageLock:false,flash:0};
 }
 function addEnergy(run,n){
  if(!run.ended&&run.burst<=0)run.energy=Math.min(100,run.energy+n);
 }
 function cast(run){
  if(!run||run.stageLock||run.ended||run.energy<100||run.burst>0)return false;
  run.energy=0;run.casts++;run.burst=has(run,'burst')?5:3.2;
  return true;
 }
 function tick(run,dt){
  run.burst=Math.max(0,run.burst-dt);
  run.flash=Math.max(0,run.flash-dt);
 }
 function crystal(run){
  run.crystals++;run.score+=has(run,'gold')?240:140;
  addEnergy(run,has(run,'magnet')?32:20);
 }
 function coin(run){
  const amount=has(run,'gold')?2:1;
  run.coins+=amount;run.score+=amount*3;
  return amount;
 }
 function clear(run,trick=false){
  if(run.stageLock||run.ended)return;
  run.cleared++;run.combo++;run.bestCombo=Math.max(run.bestCombo,run.combo);
  const pts=60+Math.min(10,run.combo-1)*8+(trick?35:0)+(has(run,'wind')?25:0);
  run.score+=pts;run.flash=.54;
  addEnergy(run,trick?11:8);
  return pts;
 }
 function impact(run){
  if(run.burst>0)return 'burst';
  if(run.shields>0){run.shields--;return 'guard'}
  run.hits++;run.hp=Math.max(0,run.hp-1);run.combo=0;run.flash=0;
  return 'damage';
 }
 function pace(run,s){
  const k=Math.max(0,Math.min(1,s/480));
  return ([10.4,13.1,13.6][run.stage]+k*[3.9,3.7,3.4][run.stage])*(has(run,'wind')?1.12:1);
 }
 function tide(run,time){
  return time*(run.hard?18.4:16.65)-(run.hard?30:38);
 }
 function recordStage(run,ms){
  if(run.stageLock||run.ended||run.stage!==run.results.length)return false;
  run.stageLock=true;run.spent+=ms;run.burst=0;
  run.score+=300+Math.max(0,Math.round((43000-ms)/35));
  run.results.push({ms,hp:run.hp,score:run.score,coins:run.coins});
  return true;
 }
 function choose(run,id){
  if(!run.stageLock||run.ended||!cards[run.stage]?.some(c=>c.id===id))return false;
  run.cards.push(id);
  if(id==='guard')run.shields+=2;
  if(id==='restore'){run.hp=Math.min(run.maxHp,run.hp+2);run.shields++}
  if(id==='burst')run.energy=100;
  run.stage++;run.stageLock=false;run.flash=0;
  return true;
 }
 // Save only validated camp data. Rebuild everything transient (input, hooks,
 // cooldowns and the chase) when starting a new stage after a reload.
 function restore(raw){
  const integer=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
  if(!raw||!integer(raw.seed,1,4294967295)||typeof raw.hard!=='boolean'||raw.ended||
   !integer(raw.stage,0,1)||raw.stageLock!==true||!Array.isArray(raw.cards)||
   !Array.isArray(raw.results)||raw.cards.length!==raw.stage||raw.results.length!==raw.stage+1)return null;
  const run=create(raw.seed,raw.hard);
  if(!integer(raw.hp,1,run.maxHp))return null;
  if(raw.cards.some((id,i)=>!cards[i].some(c=>c.id===id)))return null;
  const limits={shields:2,energy:100,casts:60,combo:32,bestCombo:32,cleared:32,crystals:24,coins:400,score:50000,hits:4};
  for(const [key,limit] of Object.entries(limits)){
   if(!integer(raw[key],0,limit))return null;
   run[key]=raw[key];
  }
  if(raw.combo>raw.bestCombo||raw.bestCombo>raw.cleared)return null;
  for(const row of raw.results){
   if(!row||!integer(row.ms,10000,150000)||!integer(row.hp,1,run.maxHp)||
     !integer(row.score,0,50000)||!integer(row.coins,0,400))return null;
   run.spent+=row.ms;
   run.results.push({ms:row.ms,hp:row.hp,score:row.score,coins:row.coins});
  }
  const last=run.results.at(-1);
  if(last.hp!==raw.hp||last.coins!==raw.coins||last.score!==raw.score||run.spent!==raw.spent)return null;
  run.hp=raw.hp;run.stage=raw.stage;run.stageLock=true;run.cards=raw.cards.slice();
  return run;
 }
 function ledger(raw){
  const count=n=>Number.isSafeInteger(n)&&n>0?n:0;
  const list=Array.isArray(raw?.rows)?raw.rows.filter(r=>r&&count(r.ms)&&count(r.seed)&&
    count(r.score)===r.score&&typeof r.nick==='string'&&typeof r.won==='boolean'&&count(r.m)===r.m&&
    Number.isInteger(r.combo)&&typeof r.hard==='boolean'&&typeof r.day==='string').sort(compare).slice(0,10):[];
  return {rows:list,camp:restore(raw?.camp),runs:count(raw?.runs),wins:count(raw?.wins),hardWins:count(raw?.hardWins),
   combo:count(raw?.combo),gems:count(raw?.gems),flawless:!!raw?.flawless};
 }
 function compare(a,b){return Number(b.won)-Number(a.won)||b.score-a.score||b.m-a.m||a.ms-b.ms}
 function settle(run,log,{reason,s,ms,nick,day}){
  if(run.ended||!['clear','hearts','tide'].includes(reason))return null;
  const won=reason==='clear';
  if(won&&run.results.length!==3)return null;
  run.ended=true;run.reason=reason;log.camp=null;
  const m=won?1440:run.stage*480+Math.max(0,Math.min(479,pad(s)));
  const total=run.spent+(won?0:Math.max(1,pad(ms)));
  const coins=won?run.coins+50:Math.floor(run.coins*.25);
  const score=Math.round((run.score+m+(won?run.hp*240+600:0))*(run.hard?1.35:1));
  const row={score,m,ms:total,nick,day,combo:run.bestCombo,seed:run.seed,won,hard:run.hard};
  const first=won&&!log.wins;
  log.runs++;log.combo=Math.max(log.combo,run.bestCombo);log.gems+=run.crystals;
  if(won){log.wins++;if(run.hard)log.hardWins++;if(!run.hits)log.flawless=true}
  log.rows.push(row);log.rows.sort(compare);log.rows.splice(10);
  return {row,coins,first,rank:log.rows.indexOf(row)+1};
 }
 return {stages,cards,has,create,addEnergy,cast,tick,crystal,coin,clear,impact,pace,tide,
  recordStage,choose,restore,ledger,compare,settle};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Trek;
