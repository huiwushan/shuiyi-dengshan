'use strict';

// Integrated laps and standalone races share the same rules. A practice lap never
// writes to the record book. Distance increases are tested as swept intervals.
const Circuit = (() => {
  const track=typeof module!=='undefined' && module.exports ? require('./city.js') : City;
  const SEED=20261227;
  const marks=[
    {at:44, pre:22, station:'东站', name:'飞越', icon:'flight', caption:'从闸门上方通过',
      cue:'按住钩索，飞过闸门', hint:'跳过第一个货箱后，约 30 米时按住钩索，从闸门上方飞过。',
      test:g=>g.lift>=1.12},
    {at:150, pre:108, station:'管廊', name:'下滑', icon:'slide', caption:'贴地滑过蒸汽管道',
      cue:'松索，贴地滑过', hint:'折返后松开钩索，靠近管道时按 S 或下滑，贴着地面通过。',
      test:g=>g.lift<.10 && g.duck>.65 && g.action==='s'},
    {at:416, pre:354, station:'西塔', name:'落桥', icon:'land', caption:'踩在发光的高架上',
      cue:'断路二段跳，落上金桥', hint:'在 392 米断路前起跳，越过缺口后再跳一次，落在金色桥面上。',
      test:g=>!!g.onDeck}
  ];
  const splits=[120,360,track.LAP],shortSplits=[120,360,track.SHORT];
  const names=['东站','管廊','西塔'];
  const routeSeed=(seed,index)=>(seed^Math.imul(index+1,0x9e3779b1))>>>0||1;
  const entry=index=>track.ENTRY+index*track.PERIOD;
  const seconds=ms=>(ms/1000).toFixed(2);
  function begin(seed,index,start){
    return {seed,index,start,base:entry(index),elapsed:0,lines:[],perfects:0,stamps:['open','open','open'],
      splits:[],impacts:new Set(),feedback:null,finished:false};
  }
  function crossing(previous,current,target,now,dt){
    const fraction=Math.min(1,Math.max(0,(target-previous)/(current-previous)));
    return now-dt+dt*fraction;
  }
  function resolve(lap,i,ok,time){
    if(lap.stamps[i]==='got'||lap.stamps[i]==='miss')return;
    lap.stamps[i]=ok?'got':'miss';
    lap.feedback={i,ok,until:time+1.55};
  }
  function advance(lap,g,previous,dt,hit,edges){
    if(!lap || lap.finished)return null;
    const a=previous-lap.base,b=g.m-lap.base;
    lap.elapsed=Math.max(0,Math.round((g.time-lap.start)*1000));
    if(hit)lap.impacts.add(hit.m-lap.base);
    if(b<=a)return null;
    for(let i=0;i<marks.length;i++){
      const mark=marks[i],at=mark.at;
      if(lap.stamps[i]==='got'||lap.stamps[i]==='miss')continue;
      if(lap.impacts.has(at)){
        resolve(lap,i,false,g.time);
        continue;
      }
      if(a<at && b>=at && lap.stamps[i]==='open'){
        if(mark.test(g))lap.stamps[i]='pending';
        else resolve(lap,i,false,g.time);
      }
      // Contact can still occur on the far half of the same obstacle.
      if(lap.stamps[i]==='pending' && b>at+edges[i])resolve(lap,i,true,g.time);
    }
    const points=g.lapMeters===track.SHORT?shortSplits:splits;
    while(lap.splits.length<points.length && b>=points[lap.splits.length]){
      const when=crossing(a,b,points[lap.splits.length],g.time,dt);
      lap.splits.push(Math.max(1,Math.round((when-lap.start)*1000)));
    }
    if(lap.splits.length!==3)return null;
    lap.finished=true;
    const stamps=lap.stamps.map(value=>value==='got');
    return {ms:lap.splits[2],stamps,count:stamps.filter(Boolean).length,
      bumps:lap.impacts.size,splits:[...lap.splits],seed:lap.seed,index:lap.index};
  }
  function hint(result){
    const missed=result.stamps.indexOf(false);
    if(missed!==-1)return marks[missed].hint;
    if(result.bumps)return '三枚印章已集齐。在追逐或正式挑战中零碰撞集齐三章，可解锁星芒尾迹。';
    return '在青色横梁下摆荡，松手落上高架，跑得更快。';
  }
  function valid(r){
    return r && Number.isFinite(r.ms) && r.ms>0 && Number.isInteger(r.bumps) && r.bumps>=0 &&
      Array.isArray(r.stamps) && r.stamps.length===3 &&
      r.stamps.every(s=>typeof s==='boolean') && r.count===r.stamps.filter(Boolean).length &&
      Array.isArray(r.splits) && r.splits.length===3 && r.splits[2]===r.ms &&
      r.splits.every((v,i)=>Number.isFinite(v) && v>(r.splits[i-1]||0));
  }
  function fastest(a,b){return a.ms-b.ms || a.bumps-b.bumps || b.count-a.count}
  function skill(a,b){return b.count-a.count || a.bumps-b.bumps || a.ms-b.ms}
  function ranked(r){
    return valid(r) && r.seed===SEED && r.index===0 &&
      typeof r.nick==='string' && Number.isSafeInteger(r.id) && r.id>0;
  }
  // One steady 680 m lap removes the timing signal. The second removes
  // the direction badge too. Crashes on a later lap never undo learning.
  const cues={timed:0,direction:1,off:2};
  const steady=lap=>lap.bumps<=2;
  function book(old={}){
    const clean=(list,by)=>Array.isArray(list)?list.filter(ranked).sort(by).slice(0,10):[];
    // Keep both historical tables on import. A short time is never a
    // target or a rank for a longer course. Cosmetic progress is shared.
    const current=old?.meters===track.LAP;
    const prior=current?old.archive:old;
    const archive={fast:clean(prior?.fast,fastest),skill:clean(prior?.skill,skill)};
    const fast=clean(current&&old.fast,fastest),tech=clean(current&&old.skill,skill);
    const count=Number.isSafeInteger(old?.clears)?old.clears:0;
    // An older result may appear on both boards. Never promote twice for
    // a single ID or borrow results from the old 480 m archive.
    const priorLaps=new Set(fast.concat(tech).filter(steady).map(r=>r.id)).size;
    const learned=current&&Number.isInteger(old.steadyLaps)&&old.steadyLaps>=0&&old.steadyLaps<=cues.off?old.steadyLaps:0;
    const steadyLaps=Math.min(cues.off,Math.max(learned,priorLaps));
    return {meters:track.LAP,archive,fast,skill:tech,steadyLaps,clears:Math.max(0,count,...fast.concat(tech,archive.fast,archive.skill).map(r=>r.id)),
      clean:!!old?.clean, all:!!old?.all, improved:!!old?.improved,
      star:!!old?.star, wear:!!old?.star && old.wear!==false};
  }
  function record(book,lap,mode,nick,date){
    const result={unlocked:false,best:false,rank:0,skillRank:0,previous:book.fast[0]||null};
    if(!['endless','circuit'].includes(mode)||!valid(lap))return result;
    if(mode==='circuit'&&(lap.seed!==SEED||lap.index!==0))return result;
    book.clears++;
    if(steady(lap))book.steadyLaps=Math.min(cues.off,book.steadyLaps+1);
    if(!lap.bumps)book.clean=true;
    if(lap.count===3)book.all=true;
    if(!book.star && !lap.bumps && lap.count===3){
      result.unlocked=true;book.star=true;book.wear=true;
    }
    // Only comparable standing starts enter the two fixed-course leaderboards.
    if(mode!=='circuit')return result;
    const row={...lap,nick,date,id:book.clears};
    function insert(list,compare){
      list.push(row);list.sort(compare);list.splice(10);return list.indexOf(row)+1;
    }
    result.rank=insert(book.fast,fastest);
    result.skillRank=insert(book.skill,skill);
    result.best=!result.previous||row.ms<result.previous.ms;
    if(result.previous && result.best)book.improved=true;
    result.id=row.id;
    return result;
  }
  return {SEED,marks,splits,names,cues,steady,routeSeed,entry,seconds,begin,crossing,advance,hint,book,record,fastest,skill};
})();
if(typeof module!=='undefined' && module.exports)module.exports=Circuit;
