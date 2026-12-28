'use strict';

// A local date is frozen at the starting line. The rules number is part of the
// share code so a future layout change cannot silently alter an old challenge.
const Rally=(()=>{
 const DAY=86400000, reward=36;
 const course=typeof module!=='undefined'&&module.exports?require('./city.js'):City;
 const circuitKey='harbor-'+course.LAP;
 const lengthOf=key=>key===circuitKey?course.LAP:course.SHORT;
 const routes=[
  {name:'青湾快线',theme:'lagoon',goal:0,limit:35000,
   gates:[[20,'C'],[44,'P'],[66,'H'],[92,'T'],[150,'T'],[176,'E'],[199,'G'],[225,'P'],
    [251,'C'],[278,'T'],[301,'D'],[327,'H'],[392,'G'],[416,'E'],[438,'P'],[462,'C']]},
  {name:'雾灯港',theme:'violet',goal:1,limit:34500,
   gates:[[20,'C'],[44,'P'],[65,'D'],[86,'C'],[150,'T'],[170,'P'],[191,'C'],[213,'T'],
    [236,'H'],[258,'G'],[282,'P'],[305,'E'],[328,'T'],[392,'G'],[416,'E'],[440,'T'],[461,'D']]},
  {name:'赤霞高架',theme:'sunset',goal:2,limit:35000,
   gates:[[20,'C'],[44,'P'],[64,'G'],[86,'P'],[150,'T'],[170,'H'],[190,'D'],[210,'P'],
    [229,'G'],[248,'T'],[268,'C'],[287,'P'],[307,'D'],[328,'C'],[392,'G'],[416,'E'],[439,'P'],[461,'H']]}
 ];
 const two=n=>String(n).padStart(2,'0');
 function day(d=new Date()){
  return d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate());
 }
 function ordinal(key){
  if(typeof key!=='string'||!/^\d{4}-\d\d-\d\d$/.test(key))return NaN;
  const [y,m,d]=key.split('-').map(Number),t=Date.UTC(y,m-1,d);
  if(y<2000||y>2099||new Date(t).toISOString().slice(0,10)!==key)return NaN;
  return Math.round(t/DAY);
 }
 const fromOrdinal=n=>new Date(n*DAY).toISOString().slice(0,10);
 function plan(date=day()){
  const n=ordinal(date);
  if(!Number.isInteger(n))return null;
  const i=n%routes.length;
  const seed=(Math.imul(n+23,0x9e3779b1)^0x6d2b79f5)>>>0;
  return {...routes[i],i,date,seed:seed||1,code:'YY23-'+date.replaceAll('-','')};
 }
 function readCode(input){
  const match=String(input??'').trim().toUpperCase().match(/^(?:YY23-)?(\d{4})(\d\d)(\d\d)$/);
  return match?plan(match.slice(1).join('-')):null;
 }
 function grade(plan,lap){
  const ok=lap.bumps<=6;
  const mark=ok&&lap.stamps[plan.goal];
  const clean=mark&&lap.bumps===0&&lap.ms<=plan.limit;
  return ok?(mark?(clean?3:2):1):0;
 }
 function validMs(t){return Number.isSafeInteger(t)&&t>=10000&&t<=150000}
 function ordinalList(rows){
  return Object.keys(rows).filter(k=>Number.isInteger(ordinal(k))).sort();
 }
 function recordState(old){
  const days={};
  if(old?.days&&typeof old.days==='object'){
   for(const key of ordinalList(old.days).slice(-45)){
    const row=old.days[key];
    if(!row||!validMs(row.ms)||!Number.isInteger(row.stars)||row.stars<0||row.stars>3)continue;
    days[key]={ms:row.ms,stars:row.stars,paid:!!row.paid||row.stars>0};
    if(Number.isSafeInteger(row.bestStarTime)&&validMs(row.bestStarTime))days[key].bestStarTime=row.bestStarTime;
   }
  }
  const paid=Array.isArray(old?.paid)?old.paid.filter(k=>Number.isInteger(ordinal(k))):[];
  for(const key of Object.keys(days))if(days[key].paid)paid.push(key);
  return {days,perfect:!!old?.perfect||Object.values(days).some(d=>d.stars===3),paid:[...new Set(paid)].sort(),ghostOn:old?.ghostOn!==false,
   circuit:loadTrace(old?.circuit),daily:loadTrace(old?.daily)};
 }
 function streak(store,key=day()){
  const start=ordinal(key),paid=new Set(store.paid);
  if(!Number.isInteger(start))return 0;
  let n=start;
  if(!paid.has(key))n--;
  const head=n;
  while(paid.has(fromOrdinal(n)))n--;
  return head-n;
 }
 function settle(store,plan,lap,trace,training){
  const prev=store.days[plan.date],stars=grade(plan,lap);
  const out={prev,stars,reward:0,pb:false};
  if(training||!validMs(lap.ms)||lap.seed!==plan.seed||lap.index!==0)return out;
  out.pb=!prev||lap.ms<prev.ms;
  const earned=store.paid.includes(plan.date);
  if(stars===3)store.perfect=true;
  if(stars&&!earned){store.paid.push(plan.date);store.paid.sort();out.reward=reward}
  const upgraded=!prev||stars>prev.stars||stars===prev.stars&&lap.ms<(prev.bestStarTime||prev.ms);
  store.days[plan.date]={ms:out.pb?lap.ms:prev.ms,stars:Math.max(stars,prev?.stars||0),
    paid:earned||stars>0,bestStarTime:upgraded?lap.ms:prev.bestStarTime||prev.ms};
  for(const key of ordinalList(store.days).slice(0,-45))delete store.days[key];
  if(out.pb)store.daily=finalize(trace,lap.ms);
  return out;
 }
 // A trace is visual only. Save one packed position per 0.1 s, never raw inputs.
 // Version-one records used 40 units per runner height, clipping at 2.475.
 // A double jump above the new catwalks can exceed 6.19 heights. Use
 // twelve steps per height for this route and preserve both old scales.
 function trace(key){return {key,units:key===circuitKey?12:16,points:[0],ms:0}}
 function sample(record,time,s,lift){
  if(!record||record.points.length>1500||time*10+1e-6<record.points.length)return;
  const x=Math.max(0,Math.min(lengthOf(record.key)*10,Math.round(10*s)));
  const y=Math.max(0,Math.min(99,Math.round((record.units||40)*lift)));
  record.points.push(x*100+y);
 }
 // Reuse distance and height samples. One optional flag selects the
 // inside bend, so older pace recordings keep the ordinary projection.
 function bend(t){
  return t.key===circuitKey&&t.inner===true?{inner:true}:{}
 }
 function finalize(raw,ms){
  if(!raw||!validMs(ms)||Math.abs(raw.points.length-(ms/100+1))>1.1)return null;
  return {...bend(raw),key:raw.key,units:raw.units||40,points:raw.points.slice(0,Math.floor(ms/100)+1),ms};
 }
 function loadTrace(t){
  if(!t||!validMs(t.ms)||typeof t.key!=='string'||t.key.length>20||!Array.isArray(t.points)||
    t.points.length!==Math.floor(t.ms/100)+1||t.points[0]!==0||
    !t.points.every(v=>Number.isInteger(v)&&v>=0&&v<lengthOf(t.key)*1000+100))return null;
  return {...bend(t),key:t.key,units:t.units===12&&t.key===circuitKey?12:t.units===16?16:40,points:t.points.slice(),ms:t.ms};
 }
 function at(t,ms){
  if(!t||ms<0)return null;
  const finish=lengthOf(t.key);
  if(ms>=t.ms)return {s:finish,lift:0};
  const i=Math.floor(ms/100),a=t.points[i],b=t.points[i+1]??(finish*1000);
  const f=(ms-i*100)/Math.min(100,t.ms-i*100);
  return {s:(Math.floor(a/100)*(1-f)+Math.floor(b/100)*f)/10,lift:((a%100)*(1-f)+(b%100)*f)/(t.units||40)};
 }
 return {circuitKey,day,ordinal,fromOrdinal,routes,plan,readCode,grade,recordState,streak,settle,reward,
  trace,sample,finalize,loadTrace,at};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Rally;
