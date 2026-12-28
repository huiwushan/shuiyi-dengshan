'use strict';
// Exercise the same gameplay scripts that src/index.html loads. Only browser I/O is stubbed.
const fs=require('node:fs'), path=require('node:path');
const src=file=>fs.readFileSync(path.join(__dirname,'..','src',file),'utf8');
const scripts=[...src('index.html').matchAll(/<script src="([\w.-]+\.js)"><\/script>/g)]
  .map(m=>m[1]).filter(name=>!['art.js','runner.js'].includes(name));
const noop=()=>{};
function element(){
  return {
    style:{setProperty:noop},dataset:{},children:[],lastElementChild:{},hidden:false,
    classList:{toggle:noop,add:noop,remove:noop,contains:()=>false},
    addEventListener:noop,setAttribute:noop,removeAttribute:noop,animate:noop,
    append(...children){this.children.push(...children)},
    appendChild(child){this.children.push(child)},replaceChildren(){this.children=[]},
    querySelector:()=>element(),querySelectorAll:()=>[],getContext:()=>({drawImage:noop,fillText:noop}),
    play:()=>Promise.resolve(),pause:noop,load:noop
  };
}
const runScripts=new Function('window','document','localStorage','Audio','MountainView','location',
 'requestAnimationFrame','setTimeout','clearTimeout','Math','module','paintRunner',
 scripts.map(src).join('\n;\n')+
 `\nreturn {start,home,pause,resume,finish,action,advanceTime,tick,detach,refresh,extendRun,endScene,
  startRace,frame,displayPose,restart,retryLap,grip,canDive,inChute,releaseHookInput,backgroundPause,stationChange,relay,book,Circuit,markEdges,updateLap,
  get last(){return last},get hidden(){return document.hidden},set hidden(value){document.hidden=value},
  City,boxes,HAZARDS,activeCues,resetMotion,view,scores,film,watchAd,save,flushCoins,
  Rally,Trek,Profile,enterDream,switchTempo,trainDreamStage,enterDaily,resumeCamp,pickCard,tryBurst,rally,expeditions,endDream,ghostAtTime,
  get g(){return g},get state(){return state},get modal(){return modal}};`);
function runtime(w=1280,h=720,old=null,legacy=null){
 const items=new Map(),get=id=>{
  if(!items.has(id))items.set(id,element());
  return items.get(id);
 };
 const doc={hidden:false,getElementById:get,querySelector:get,querySelectorAll:()=>[],
   createElement:()=>element(),addEventListener:noop};
 const win={matchMedia:()=>({matches:true}),addEventListener:noop};
 const oldKey='dengfeng.records.v1',key=oldKey+'.harbor',data=new Map();
 if(old!==null)data.set(key,JSON.stringify(old));
 if(legacy!==null)data.set(oldKey,JSON.stringify(legacy));
 let writes=0,remaining=Infinity;
 const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{
   if(remaining--<=0)throw Error('storage unavailable');
   data.set(k,v);writes++;
 }};
 class Sound{play(){return Promise.resolve()}pause(){}}
 class View{constructor(){this.w=w;this.h=h;this.hazards={naturalWidth:0};this.skyline={naturalWidth:0}}
   resize(){}draw(){}chase(){}}
 const math=Object.create(Math);
 const api=runScripts(win,doc,storage,Sound,View,{search:''},noop,()=>1,noop,math,undefined,noop);
 api.begin=(seed=1)=>{
  math.random=()=>seed/4294967295;
  api.start('endless',seed);
  api.endScene();
  return api.g;
 };
 api.get=get;
 api.saved=()=>JSON.parse(storage.getItem(key));
 api.legacy=()=>JSON.parse(storage.getItem(oldKey));
 api.previous=()=>storage.getItem(key+'.previous');
 api.limitWrites=n=>{remaining=n};
 api.writes=()=>writes;
 return api;
}

// Centred mountain route. City controls are chosen before each 10 ms physics step.
function play(api,seed,policy='basic',end=api.City.PERIOD,rotate=false,mode='endless',index=0){
 if(mode==='endless')api.begin(seed);
 else{
  api.start(mode,seed,index);
  api.startRace();
  end=api.g.raceBase+api.City.LAP;
 }
 const g=api.g, bumps=[], seen=[], coins=[], states=[], items=[], recorded=new WeakSet();
 let lapIndex=-1;
 let last=null,hooked=false,released=false,doubled=false,next=0,release=0;
 for(let i=0;i<18000 && g.m<end && api.state==='playing';i++){
  const row=g.rows[g.row],s=api.City.lapAt(g.m),city=s>=0&&s<g.lapMeters;
  if(g.lap && lapIndex!==g.lap.index){
   lapIndex=g.lap.index;
   hooked=released=doubled=false;next=release=0;
  }
  if(g.lap)for(const d of g.drops){
   if(recorded.has(d)||d.m<g.lap.base||d.m>=g.lap.base+api.City.LAP)continue;
   recorded.add(d);
   items.push([g.lap.index,d.m,d.l,d.kind,d.level,!!d.bonus]);
  }
  if(rotate&&i%19===0)[api.view.w,api.view.h]=[api.view.h,api.view.w];
  if(!city){
   if(row&&row!==last&&row.m%api.City.PERIOD<api.City.LEG&&row.m-g.m-1.2<=.45*g.speed){
    last=row;
    const def=api.HAZARDS[row.slots[1]];
    if(def)api.action(def.jump?'w':'s');
   }
  }else{
   if((policy==='basic'||policy==='mixed')&&row&&row!==last&&api.City.lapAt(row.m)>=0&&
       row.m-g.m<=.5*Math.max(5,g.speed)){
    last=row;
    const def=api.HAZARDS[row.slots[1]], gate=api.City.lapAt(row.m);
    if(def&&!(policy==='mixed'&&(gate===44||gate===416)))api.action(def.jump?'w':'s');
   }
   if(policy==='mixed'){
    if(!hooked&&s>=30){api.action('hook');hooked=true;release=g.time+.47}
    if(!released&&release&&g.time>=release){api.detach();released=true}
    if(!doubled&&s>=397){api.action('w');doubled=true}
   }
   if(policy==='hook'){
    if(!next)next=g.time;
    if(release&&g.time+1e-8>=release){api.detach();release=0}
    if(g.time+1e-8>=next){api.action('hook');release=g.time+.47;next+=.60}
   }
  }
  const m=g.m, prior=g.bumps||0, count=g.coins;
  api.tick(.01);
  if((g.bumps||0)>prior)bumps.push([row.m,g.m]);
  if(row&&(row.broken||row.done||row!==g.rows[g.row]))seen.push([row.m,row.slots]);
  if(count!==g.coins)coins.push([i,g.coins]);
  if(i%100===0||Math.floor(m/120)!==Math.floor(g.m/120))states.push([g.m,g.speed,g.lift,g.action,g.cam]);
 }
 return {status:api.state,m:g.m,bumps,coins,seen,states,items};
}
module.exports={runtime,play};
