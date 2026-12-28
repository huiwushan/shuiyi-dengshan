
'use strict';
const $=id=>document.getElementById(id);
const ui={home:$('home'),hud:$('hud'),panel:$('overlay'),canvas:$('world'),voice:$('voiceTrack')};
const padText=Object.fromEntries(['w','s','a','d'].map(k=>[k,document.querySelector('[data-dir='+k+'] span')]));
function setText(el,value){if(el.textContent!==String(value))el.textContent=value}
const debugBoxes=new URLSearchParams(location.search).get('debug')==='1';
const SKINS=[
 {name:'松岭戎装',price:0,colors:['#38381e','#736a36','#a08b44','#67582b','#414524'],scarf:''},
 {name:'丹霞逐日',price:18,colors:['#541f1c','#a72d1d','#ef7740','#7a241b','#431e18'],scarf:'#ffb83c'},
 {name:'苍蓝疾风',price:45,colors:['#102534','#1d5069','#498c9b','#223959','#142637'],scarf:'#78e3df'},
 {name:'雪峰金甲',price:80,colors:['#827056','#f6e4b9','#fffef5','#c89a52','#aa751e'],scarf:'#d13819'},
 {name:'海雾流光',price:220,colors:['#163641','#146864','#56c7b6','#a7fff0','#052e3b'],scarf:'#fdde57'},
 {name:'夜航星火',price:380,colors:['#241c4e','#503685','#855acc','#d7c3ff','#251646'],scarf:'#ff8569'}
];
const MODES={endless:'无尽追逐',circuit:'环线挑战',practice:'环线练习',daily:'每日挑战',dayPractice:'每日训练',dream:'梦境冒险'};
function daylight(m){
 const phase=m%800,light=Math.cos(phase*Math.PI/400);
 return {night:eased((.32-light)/.91),warm:Math.pow(1-light*light,3),
  label:light>.4?'白天':light<-.4?'黑夜':phase<400?'黄昏':'黎明'}
}
function rollingSpeed(m){return Math.min(18,8+m/100)}
function runningSpeed(p){
 const base=p.dream?Trek.pace(p.dream,p.m-p.raceBase):rollingSpeed(p.m);
 return base*(1+(City.tempo-1)*(1-p.cam))
}
const DUCK=1.02;
// A server can host both builds on one origin. Use the old save as a
// read-only fallback until the first real save, including after a restart.
const legacyKey='dengfeng.records.v1',key=legacyKey+'.harbor';
let stored=true,scores={nick:'登山客',gold:0,skins:[0],worn:0,mix:[],endless:[],side:[],back:[],sound:true};
try{
 const data=JSON.parse(localStorage.getItem(key)??localStorage.getItem(legacyKey));
 if(data && typeof data==='object' && !Array.isArray(data)){
  const merged={...scores,...data};
  if(!Array.isArray(merged.endless))merged.endless=[];
  merged.endless=merged.endless.filter(r=>r&&Number.isFinite(r.m)&&Number.isFinite(r.time)).slice(0,10);
  merged.skins=Array.isArray(data.skins)?data.skins.filter(i=>Number.isInteger(i)&&SKINS[i]):[0];
  if(!merged.skins.includes(0))merged.skins.unshift(0);
  if(!merged.skins.includes(merged.worn))merged.worn=0;
  if(!Number.isFinite(merged.gold)||merged.gold<0)merged.gold=0;
  if(typeof merged.nick!=='string')merged.nick=scores.nick;
  scores=merged;
 }
}catch{stored=false}
scores.circuitV1=Circuit.book(scores.circuitV1);
const book=scores.circuitV1;
// Practice learns on this page only. No saves or competitive progress
// are earned there, and the slow practice clock always shows all cues.
let practiceLaps=0;
function learnedCues(mode){
 return Math.min(Circuit.cues.off,book.steadyLaps+(mode==='practice'?practiceLaps:0))
}
function activeCues(p){
 return p.mode==='practice'&&slowTraining?Circuit.cues.timed:p.cueLevel??Circuit.cues.timed
}
const rally=scores.rallyV1=Rally.recordState(scores.rallyV1);
const expeditions=scores.trekV1=Trek.ledger(scores.trekV1);
let pendingSave=0;
function save(){
 if(pendingSave)clearTimeout(pendingSave);
 pendingSave=0;
 try{localStorage.setItem(key,JSON.stringify(scores));stored=true}catch{stored=false}
}
function scheduleSave(){if(!pendingSave)pendingSave=setTimeout(save,500)}
function flushCoins(){if(pendingSave)save()}
window.addEventListener('pagehide',flushCoins);
const clamp=(a,b,c)=>Math.min(c,Math.max(a,b));
let state='home',lastMode='endless',g,modal='',last=0,noticeT=0,clock=0,audioCtx,swipe=null;
const view=new MountainView(ui.canvas);
function balance(){
 homeJourney();
 setText($('balance'),scores.gold);
 const best=scores.endless[0]?.m;
 setText($('bestRun'),best?'最佳 '+best+' 米':'挑战最远距离');
 setText($('bestLap'),book.fast.length?'最快 '+Circuit.seconds(book.fast[0].ms)+' 秒':City.LAP+' 米 · 集齐三章');
}
balance();
function size(){view.resize();if(g&&state!=='home')view.draw(g,clock)}
window.addEventListener('resize',size);
size();
if(window.requestIdleCallback)window.requestIdleCallback(()=>{
 if(state==='home'&&!ui.home.hidden)Harbor.prime(view)
},{timeout:900});
function sound(f,d=.1,t='sine',vol=.05,end=f,delay=0){
 if(!audioCtx||!scores.sound)return;
 const c=audioCtx,a=c.createGain(),o=c.createOscillator(),now=c.currentTime+delay;
 o.type=t;o.frequency.setValueAtTime(f,now);o.frequency.exponentialRampToValueAtTime(end,now+d);
 a.gain.setValueAtTime(.0001,now);a.gain.exponentialRampToValueAtTime(vol,now+.012);a.gain.exponentialRampToValueAtTime(.0001,now+d);
 o.connect(a);a.connect(c.destination);o.start(now);o.stop(now+d+.005);
}
function arm(){
 try{if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume().catch(()=>{})}catch{}
}
const scoreTrack=new Audio();
scoreTrack.preload='metadata';
scoreTrack.volume=.88;
const recordings=[['yang','阳 · 广告原唱',1,'阳'],['summit','徐州会议 · 影视混音',0,'蒋介石'],['thanos','灭霸 · 诛仙台',2,'灭霸']];
const audioRoot='../';
const localTracks=['summit'];
const available=new Set(localTracks);
function currentClip(){return available.has(recordings[nowPlaying][0])?recordings[nowPlaying][0]:'summit'}
function loadRecording(){
 const clip=currentClip();
 if(!available.has(clip))return;
 scoreTrack.src=audioRoot+clip+'.mp3';
 if(playingScore)scoreTrack.play().catch(()=>{})
}
let playingScore=false,nowPlaying=-1,misses=0;
function nextRecording(){
 nowPlaying=(nowPlaying+1)%recordings.length;
 loadRecording()
}
function stationChange(opening=false){
 releaseHookInput();City.clearBuffer(g);swipe=null;
 const active=recordings[nowPlaying],old=g.portrait;
 g.portrait=active[2];g.previous=g.portrait;g.cut=0;
 g.scene={opening,from:opening?1:old,to:opening?0:g.portrait,age:0,duration:reduceMotion.matches?1.15:opening?3.6:nowPlaying===2?5.4:2.8};
 ui.hud.classList.add('cutscene');$('skipShot').hidden=false;
 $('notice').style.opacity=0;wind(0)
}
function endScene(){
 if(!g?.scene)return;
 const opening=g.scene.opening;g.scene=null;
 if(!reduceMotion.matches)ui.canvas.animate([{opacity:.25},{opacity:1}],{duration:250});
 ui.hud.classList.remove('cutscene');$('skipShot').hidden=true;
 if(!opening)g.shield=Math.max(g.shield,1.15);
 notify(opening?'操控阳 · 追上蒋介石':'现在操控 · '+recordings[nowPlaying][3],1.2);
 last=performance.now()
}
$('skipShot').onclick=endScene;
function relay(){
 if(!g||state!=='playing'||g.mode!=='endless')return;
 nextRecording();stationChange()
}
scoreTrack.onplaying=()=>{misses=0};
scoreTrack.onended=relay;
scoreTrack.onerror=()=>{
 const failed=currentClip();available.delete(failed);
 if(failed!=='summit'&&state==='playing')loadRecording();
};
function syncScore(reset=false){
 const desired=state==='playing'&&!document.hidden;
 if(reset){nowPlaying=-1;misses=0;playingScore=false;nextRecording()}
 if(!reset&&desired===playingScore)return;
 playingScore=desired;
 if(desired)scoreTrack.play().catch(()=>{});
 else scoreTrack.pause()
}
document.addEventListener('visibilitychange',()=>syncScore());
function retryTrack(){
 if(playingScore&&scoreTrack.paused&&!scoreTrack.error)scoreTrack.play().catch(()=>{})
}
document.addEventListener('pointerdown',retryTrack);
document.addEventListener('keydown',retryTrack);
function showSound(){
 scoreTrack.muted=!scores.sound;
 if(!scores.sound)wind(0);
 for(const b of document.querySelectorAll('.soundbtn')){
  b.querySelector('use').setAttribute('href',scores.sound?'#sound':'#muted');b.setAttribute('aria-label',scores.sound?'关闭音效':'打开音效')
 }
}
showSound();
function toggleSound(){
 scores.sound=!scores.sound;save();showSound();arm();sound(580)
}
document.querySelectorAll('.soundbtn').forEach(b=>b.onclick=toggleSound);
function voiceLabel(active){
 $('listen').classList.toggle('playing',active);
 $('listen').querySelector('span').textContent=active?'停止播放':'蒋介石配音';
 $('listen').setAttribute('aria-label',active?'停止播放':'播放蒋介石配音');
}
function stopVoice(){ui.voice.pause();ui.voice.currentTime=0;voiceLabel(false)}
ui.voice.onended=()=>voiceLabel(false);
$('listen').onclick=()=>{if(!ui.voice.paused){stopVoice();return}
 ui.voice.play().then(()=>voiceLabel(true)).catch(()=>voiceLabel(false));
}
function format(seconds){
 const tenths=Math.floor(seconds*10+1e-6);
 return Math.floor(tenths/600)+':'+String(Math.floor(tenths/10)%60).padStart(2,'0')+'.'+tenths%10
}
function notify(s,secs=1.25,bad=false){
 $('raceBanner').hidden=true;$('lapLive').hidden=true;
 const n=$('notice');n.textContent=s;n.style.opacity=1;n.classList.toggle('warn',bad);noticeT=secs
}
// Jump and duck are determined by the silhouette, including moving obstacles.
const HAZARDS={
 R:{name:'山石',jump:true,crop:[13,57,390,319],ratio:.65},
 H:{name:'水泥墩',jump:true,crop:[419,123,410,223],ratio:.51},
 L:{name:'原木堆',jump:true,crop:[835,76,413,284],ratio:.55},
 B:{name:'低树枝',jump:false,crop:[6,432,411,367],ratio:1.07},
 T:{name:'蒸汽管道',jump:false,crop:[419,462,415,324],ratio:.93},
 P:{name:'卷帘闸门',jump:false,crop:[842,434,404,363],ratio:1.07},
 F:{name:'落石',jump:true,crop:[13,57,390,319],ratio:.65},
 C:{name:'货箱',jump:true,crop:[37,855,344,368],ratio:.75},
 E:{name:'电缆盘',jump:true,crop:[435,852,371,369],ratio:.71},
 D:{name:'油桶',jump:true,crop:[843,864,390,344],ratio:.68},
 G:{name:'断路',jump:true,ratio:.12}
};
const CIRCUIT=['东站','地下管廊','西塔'];
const {LEG,LAP,PERIOD,gates,lapAt,bridge,point:coursePoint}=City;
const boxes=Object.fromEntries(Object.entries(HAZARDS).map(([k,v])=>[k,City.shape(k,v)]));
const markEdges=Circuit.marks.map(mark=>boxes[gates.find(pair=>pair[0]===mark.at)[1]].half);
function circuitStep(dt,previous){
 const s=lapAt(g.m),before=g.lift;
 if(g.tier===3)rideChute();
 else if(g.onDeck){
  const h=City.platform(s,g.tier);
  if(!h){
   g.jumped=false;g.onDeck=false;g.tier=0;g.lip=.125;g.action='w';g.vy=0;
   g.launch=before;g.jumps=1;g.age=0
  }else g.lift=h
 }
 motion(dt);
 // Resolve the highest one-way crossing first. A runner passing below a
 // catwalk is free to stay on the lower route, including near a ramp lip.
 if(!g.snow&&!g.onDeck&&!g.hook&&!g.dives&&g.action==='w'&&(g.vy<=0||g.age>.10)){
  for(let tier=g.lapMeters===LAP?2:1;tier>0;tier--){
   const h=City.platform(s,tier);
   if(!h||g.lift>h||before+1e-8<(City.platform(lapAt(previous),tier)||h))continue;
   g.impact=clamp(.32,-g.vy/5,1);g.lift=h;g.vy=0;g.onDeck=true;g.tier=tier;g.lip=0;
   g.link=null;g.jumped=false;g.lastRail=null;g.jumps=0;g.action='';g.age=0;g.land=.16;
   break
  }
 }
 if(g.hook?.finished)detach();
 if(g.tapAgain&&g.age>=.045&&g.jumps===1&&g.action==='w'&&!g.dives)actVertical('w');
 if(City.bufferedLanding(g,dt,slidingUnder()))jumpFromSurface()
}
const eased=x=>{x=clamp(0,x,1);return x*x*x*(10+x*(-15+6*x))};

function randomStream(field){
 let s=g[field];s^=s<<13;s^=s>>>17;s^=s<<5;
 g[field]=s>>>0;return g[field]/4294967296
}
function extendRun(){
 if(g.snow)return;
 const course=g.route||gates;
 const rng=()=>randomStream('seed');
 const cityRng=()=>randomStream('citySeed');
 const pick=a=>a[Math.floor(rng()*a.length)];
 while(g.nextM<g.m+148){
  const m=g.nextM,base=m-m%PERIOD,back=m%PERIOD<LEG;
  const ramp=Math.min(1,m/1600);
  const pool=m<90?'RBHCT':m<200?'RLHBTGPCD':'RHLBTPFGCED';
  let type;
  if(back){
   type=pick(pool);
   if(g.prevHazard===type)type=pick(pool.replace(type,''));
   g.prevHazard=type;
  }else{
   type=course.find(a=>a[0]===lapAt(m))[1];
  }
  let slots=['.',type,'.'];
  if(back&&m>80){
   const free=pick([0,1,2]),pattern=rng();
   if(pattern<.23)slots[1]=type;
   else if(pattern<.78-ramp*.26){
    slots=[type,type,type];slots[free]='.';
    if(rng()<.5)slots[(free+1)%3]=pick(pool);
   }else{
    slots=[type,type,type];
    if(m>450&&rng()<.5)slots[free]=pick(HAZARDS[type].jump?'BPT':'RHLG')
   }
  }
  if(!back){
   const s=lapAt(m);
   if(s===course[0][0]){
    // A replay needs only the original seed and lap number, not the previous mountain RNG.
    const entry=m-s;
    for(let p=g.prevM+7;p<entry-5;p+=5.9)g.drops.push({m:p,l:0,kind:'coin'});
    g.prevM=entry-2;
    g.citySeed=Circuit.routeSeed(g.initialSeed,g.dream?g.dream.stage+24:base/PERIOD);
    g.dropSeed=Circuit.routeSeed(g.citySeed,17);
    g.nextBolt=entry+64+randomStream('dropSeed')*38;
   }
  }
  g.rows.push({m,slots:slots.join('')});
  const safe=slots.indexOf('.');
  const target=back&&safe!==-1&&m>80?safe-1:0;
  for(let p=g.prevM+7;p<m-5;p+=5.9){
   const lane=m-p<22?target:0;
   const bolt=p>=g.nextBolt;
   if(bolt)g.nextBolt=p+110+randomStream('dropSeed')*61;
   g.drops.push({m:p,l:lane,kind:bolt?'bolt':'coin'})
  }
  equipRow(g.rows[g.rows.length-1]);
  if(g.dream)prepareCrystals(g.rows[g.rows.length-1]);
  g.prevM=m;
  let next=m;
  const turn=base+(back?LEG:PERIOD);
  if(back){
   next+=Math.ceil(31+rng()*5);
   if(next>turn-42)next=turn+30+gates[0][0]
  }
  else{
   const gate=course.find(a=>a[0]>lapAt(m));
   if(gate)next=base+City.ENTRY+gate[0];
   else{
    // Close out the final straight. A standalone lap has no following mountain
    // row to generate these coins, and practice must match the original course.
    const finish=base+City.ENTRY+g.lapMeters;
    for(let p=m+7;p<finish-1;p+=5.9)g.drops.push({kind:'coin',m:p,l:0});
    g.prevM=finish-1;
    next=turn+48+Math.floor(cityRng()*6);
   }
  }
  g.drops.sort((a,b)=>a.m-b.m);
  g.nextM=g.mode!=='endless'&&next>=g.raceBase+g.lapMeters?Infinity:next
 }
 while(g.row>0&&g.rows[0].m<g.m-20){g.rows.shift();g.row--}
 while(g.drops.length&&g.drops[0].m<g.m-5)g.drops.shift();
}
function biome(m){
 const k=m%960;
 return eased((k-438)/84)*(1-eased((k-875)/80));
}

function collect(dt){
 g.boost=Math.max(0,g.boost-dt);
 g.rush+=clamp(-dt*2.5,(g.boost>0?1:0)-g.rush,dt*3.1);
 for(const item of g.drops){
  if(item.m>g.m+(g.magnet?3.4:.82))break;
  const magnet=g.magnet&&item.kind==='coin';
  if(item.gone||item.m<g.m-.58||(!magnet&&(item.m>g.m+.82||Math.abs(g.x-item.l)>.54)))continue;
  if(item.bonus&&!magnet){
   if(item.roof&&Math.abs(g.lift+.42-item.level)>.87)continue;
   if(item.high?(g.lift<.68):g.action!=='s')continue;
   g.bonusFlash=.32
  }
  item.gone=true;
  if(item.kind==='crystal'){dreamGem();continue}
  if(item.kind==='coin'){
   g.coins+=g.dream?Trek.coin(g.dream):1;
   if(g.mode==='endless'){ scores.gold++;scheduleSave()}
   sound(825,.125,'sine',.038,1240);
  }else{
   g.boost=3.5;if(!g.lap&&!g.dream)notify('疾风加速  +30%',1.1);
   sound(285,.46,'triangle',.061,960);
  }
 }
}
function controls(){
 const side=g.cam<.5;
 setText(padText.a,side?'减速':'左移');
 setText(padText.d,side?'加速':'右移');
 ui.hud.classList.toggle('sideView',side);
}
function start(mode='endless',seed,index=0,options={}){
 if(!Object.hasOwn(MODES,mode))mode='endless';
 const single=mode!=='endless';
 const plan=mode==='daily'||mode==='dayPractice'?options.plan||Rally.plan():null;
 if(plan){seed=plan.seed;if(plan.date!==Rally.day())mode='dayPractice'}
 if(mode==='circuit')seed=Circuit.SEED;
 const rand=()=>((Math.random()*4294967295>>>0)||1);
 seed=(Number(seed)>>>0)||(!single||mode==='dream'?rand():Circuit.SEED);
 const dream=mode==='dream'?options.run||Trek.create(seed,!!options.hard):null;
 const snow=dream?.stage===1,training=mode==='practice'||mode==='dayPractice'||!!dream&&!!options.training;
 index=mode==='practice'&&Number.isSafeInteger(index)&&index>=0?index:0;
 const m=single&&!snow?Circuit.entry(index):0;
 flushCoins();wind(0);lastMode=mode;state=single?'ready':'playing';modal='';arm();stopVoice();
 swipe=null;noticeT=0;poseSource=visual=null;
 $('notice').style.opacity=0;$('raceBanner').hidden=true;$('skipShot').hidden=true;
 ui.hud.classList.remove('cutscene');
 g={mode,plan,dream,training,snow,cam:dream?(snow?1:0):cameraAt(mode,m),m,time:0,penalty:0,life:1,revived:false,shield:0,
  nextM:single?m+gates[0][0]:34,prevM:single?m-2:0,nextBolt:68,seed,initialSeed:seed,
  citySeed:Circuit.routeSeed(seed,index),dropSeed:Circuit.routeSeed(seed,71),action:'',age:0,lane:0,x:0,pace:0,portrait:1,cut:0,
  speed:0,coins:0,boost:0,rush:0,skin:scores.worn,step:0,stun:0,hits:0,
  rows:[],row:0,drops:[],turn:0,bob:0,bumps:0,lap:null,lastLap:null,raceBase:m,lapIndex:index,lapMeters:plan||dream?City.SHORT:LAP,
  cueLevel:plan||dream?Circuit.cues.timed:learnedCues(mode),usedSlow:false,
  ready:3,starTrail:book.wear,remainder:0};
 g.speed=runningSpeed(g);
 resetMotion();
 if(single&&!snow&&!reduceMotion.matches)g.prep=.56;
 scoreTrack.loop=single;syncScore(true);
 prepareJourney();
 if(!single)stationChange(true);
 else if(!dream)g.lap=Circuit.begin(seed,index,0);
 extendRun();
 $('startCount').hidden=true;
 $('readyGo').hidden=!single;setText($('readyNumber'),'3');
 ui.panel.hidden=true;ui.home.hidden=true;ui.hud.hidden=false;ui.canvas.hidden=false;
 if(g.training)paintTempo($('tempoBtn'));
 controls();refresh();view.draw(g,clock);
 sound(330,.2);sound(495,.23,'sine',.05,495,.1);
 last=performance.now()
}
function restart(){
 if(g.dream){
  if(g.training)trainDreamStage(g.stageEntry);else enterDream(g.dream.hard,g.dream.seed);
  return
 }
 if(g.plan){enterDaily(g.plan,g.training);return}
 start(g.mode,g.initialSeed,g.lapIndex)
}
function startRace(){
 if(state!=='ready')return;
 state='playing';$('readyGo').hidden=true;swipe=null;arm();syncScore();refresh();last=performance.now();
 sound(690,.16,'sine',.046,1020)
}
// The racing line is shared by the mountain and the city. Only the current
// objective is live. Coins, splits and instructions stay in pause/results.
function refresh(){
 const ready=state==='ready',dream=!!g.dream,endless=g.mode==='endless';
 const chased=dream&&g.dream.stage===2;
 const distance=endless?g.m:clamp(0,g.m-g.raceBase,g.lapMeters);
 const fraction=!endless?distance/g.lapMeters:g.lap?(g.m-g.lap.base)/LAP:
  g.m%PERIOD>LEG+30+LAP?0:(g.m%PERIOD)/(LEG+30);
 ui.hud.classList.toggle('preparing',ready);
 $('tempoBtn').hidden=!g.training||!ready;
 showTricks();
 $('raceTime').hidden=dream;
 $('dreamVitals').hidden=!dream;
 $('tideLive').hidden=!chased;
 $('odometer').hidden=chased;
 if(!chased)setText($('meters'),Math.floor(distance));
 if(!dream)setText($('timer'),endless?format(g.time+g.penalty):Circuit.seconds(Math.round(g.time*1000)));
 // Reveal the existing bar. Scaling a 1-pixel glow from zero can cause
 // an expensive first raster on a cold graphics context.
 $('progress').style.clipPath='inset(0 '+((1-clamp(0,fraction,1))*100).toFixed(3)+'% 0 0)';
 if(dream)refreshDream();else refreshCircuit();
 refreshPace();
 $('flash').style.opacity=clamp(0,g.stun*.28,1);
}
function raceCue(text,kind=''){
 const banner=$('raceBanner');
 const visible=!!text&&state==='playing'&&noticeT<=0;
 banner.hidden=!visible;
 if(!visible){setText(banner,'');return}
 setText(banner,text);
 if(banner.className!==kind)banner.className=kind
}
function retryLap(){
 if(!g||g.dream||g.mode==='endless')return;
 releaseHookInput();City.clearBuffer(g);
 restart();startRace()
}
function action(k){
 if(g?.scene)return;
 if(state!=='playing')return;
 if(k==='burst'){tryBurst();return}
 if(k==='a'||k==='d'){
  const delta=k==='a'?-1:1;
  if(g.cam<.5){
   const pace=clamp(-1,g.pace+delta,1);
   if(g.pace!==pace)notify(['减速','常速','加速'][pace+1],.52);
   g.pace=pace
  }
  else{g.lane=clamp(-1,g.lane+delta,1);g.turn=(g.lane-g.x)}
  sound(250,.09,'sine',.024,375);return
 }
 actVertical(k);
}
function tick(dt){
 if(g.mode==='practice'&&slowTraining)g.usedSlow=true;
 const previous=g.m;
 clock+=dt;g.time+=dt;g.cut=Math.max(0,g.cut-dt);
 if(noticeT>0&&(noticeT-=dt)<=0)$('notice').style.opacity=0;
 g.stun=Math.max(0,g.stun-dt);g.shield=Math.max(0,g.shield-dt);
 if(g.cam<.5)g.x*=Math.exp(-dt*4.5);else g.x+=clamp(-dt*6.8,g.lane-g.x,dt*6.8);
 g.turn+=(0-g.turn)*Math.min(1,dt*9);
 if(g.dream)Trek.tick(g.dream,dt);
 const cruise=runningSpeed(g);
 // Carry the run-up across the lip, then give it back over the landing.
 const rowAhead=g.rows[g.row];
 const slip=g.action==='s'&&g.cam<=.001&&g.duck>.64&&rowAhead&&
  boxes[rowAhead.slots[1]]?.bottom>0&&Math.abs(rowAhead.m-g.m)<3;
 const fastLine=g.onDeck||slip;
 const paceFactor=g.tier===2?1.65:1;
 // The feet are still off the road on a slide. Carry the speed gained
 // under the door until the runner stands up or starts the next move.
 const catchUp=fastLine?8.7:g.action==='w'?1.55:g.action==='s'?1.95:6.8;
 g.runUp+=((fastLine?paceFactor:0)-g.runUp)*(1-Math.exp(-dt*catchUp));
 if(g.runUp<.0001||g.stun>0||g.cam>.001)g.runUp=0;
 g.streetPace=cruise*(1+([.78,1,1.23][g.pace+1]-1)*(1-g.cam));
 const targetSpeed=g.streetPace*(1+.30*g.rush)*(g.stun>0?1-.65*Math.min(1,g.stun/.62):1+.21*g.runUp);
 // A hit takes momentum, never distance. Controls stay responsive while
 // speed recovers. This also keeps the camera and saved trace monotonic.
 g.recoil=Math.max(0,g.recoil-dt);
 const limit=City.speedLimit(g.runUp);
 g.draft=Math.max(0,g.draft-dt);
 let goal=Math.min(limit,targetSpeed)*City.draft(g.draft);
 if(g.tier===3&&!g.stun)goal=Math.min(32,Math.max(23,g.streetPace*1.69)*(1+.10*g.rush));
 if(g.dream?.burst>0)goal=Math.min(26,Math.max(cruise,targetSpeed)*1.32);
 advance(dt,goal);
 g.m+=dt*g.speed;
 extendRun();
 collect(dt);
 const prevCam=g.cam;
 g.cam=cameraAt(g.mode,g.m);
 if((g.cam>=.5)!==(prevCam>=.5)){
  controls();noticeT=0;$('notice').style.opacity=0;
  if(g.cam<.5){
   g.lane=0;
   if(g.mode==='endless')g.cueLevel=learnedCues(g.mode)
  }
  sound(440,.28,'sine',.04,660);
 }
 g.step+=dt*2*Math.PI*(1.22+g.speed*.042);
 circuitStep(dt,previous);flight(dt);
 const r=g.rows[g.row];
 if(g.cam<.5){
  const hit=r?checkCityObstacle(r):null;
  if(g.dream){advanceDream(previous,dt);return}
  if(g.recording)Rally.sample(g.recording,g.time,g.m-g.raceBase,g.lift);
  updateLap(previous,dt,hit);
  return
 }
 if(g.snow){mountainStep();advanceDream(previous,dt);return}
 if(r&&g.m>=r.m-1.2){
  const type=r.slots[Math.round(g.x)+1],thing=HAZARDS[type];
  const safe=g.onDeck||thing&&(thing.jump?g.action==='w'&&!g.dives:(g.action==='s'||g.dives||g.lift>thing.ratio+.1));
  const hit=thing&&!safe;
  r.done=true;g.row++;
  if(hit&&g.shield<=0){
   crash(type);return
  }else if(type!=='.'){sound(680,.09,'sine',.035,950)}
 }
}
function checkCityObstacle(r){
 const type=r.slots[1],box=boxes[type],dx=r.m-g.m;
 if(!box||dx>box.half)return null;
 if(dx < -box.half){
  if(g.dream)dreamClear(r,r.trick);else clearEdge(r);
  g.row++;return null
 }
 if(g.dream&&dx<=0&&r.trick===undefined)r.trick=g.onDeck||!!g.hook||g.lift>1.12||g.duck>.65;
 const door=City.bulkhead(lapAt(r.m),type);
 const hit=door?g.lift>.075||g.duck<.62:City.contact(box,g);
 testEdge(r,box,dx,hit);
 if(!hit||g.shield>0)return null;
 if(g.dream){g.row++;dreamImpact(r);return r}
 City.clearBuffer(g);detach();
 // A full-width low gate takes a little longer to recover from. Leave
 // the hands free to catch the next beam as soon as the head clears.
 g.link=null;g.draft=0;g.lineFlash=0;
 g.carry=0;g.stun=door?1.24:1.08;g.recoil=.09;g.lip=0;g.bumps++;g.boost=0;g.rush=0;
 if(!g.firstHit)g.firstHit={m:lapAt(r.m),type};
 g.row++;r.broken=true;
 notify(door?'贴地滑过':HAZARDS[type].jump?'起跳越过':'下滑通过',.55,true);sound(130,.18,'triangle',.07,48);
 return r
}
function updateLap(previous,dt,hit){
 if(!g.lap){
  const index=Math.floor(g.m/PERIOD),entry=Circuit.entry(index);
  if(previous>=entry||g.m<entry)return;
  g.lap=Circuit.begin(g.initialSeed,index,Circuit.crossing(previous,g.m,entry,g.time,dt));
  g.bumps=0;g.firstHit=null;
 }
 const effect=g.lap.feedback;
 const result=Circuit.advance(g.lap,g,previous,dt,hit,markEdges);
 if(effect!==g.lap.feedback&&g.lap.feedback?.ok)sound(880,.18,'sine',.045,1300);
 if(!result)return;
 if(g.lapMeters===LAP){
  result.perfects=g.lap.perfects;result.lines=g.lap.lines.slice()
 }
 g.lastLap=result;g.lap=null;
 if(g.plan){endDaily(result);return}
 if(g.mode==='practice'&&!g.usedSlow&&g.cueLevel<Circuit.cues.off&&Circuit.steady(result))practiceLaps++;
 const record=Circuit.record(book,result,g.mode,scores.nick,new Date().toLocaleDateString('zh-CN'));
 // The just-finished lap and its final frame keep their original cues.
 const next=learnedCues(g.mode);
 if(next>g.cueLevel)record.nextCues=next;
 g.starTrail=book.wear;
 if(g.mode==='circuit'){
  scores.gold+=g.coins;
  if(record.best)rally.circuit=Rally.finalize(g.recording,result.ms);
 }
 if(g.mode!=='practice')save();
 balance();sound(840,.25,'sine',.055,1230);
 if(g.mode==='endless'){
  g.reportUntil=g.time+2.9;
  const note=record.nextCues===Circuit.cues.off?'下圈隐藏箭头':record.nextCues?'下圈只留方向':'';
  g.lapMessage=Circuit.seconds(result.ms)+' 秒 · '+result.count+'/3 枚 · '+
   (result.bumps?'撞击 '+result.bumps+' 次':'零碰撞')+(record.unlocked?' · 解锁星芒尾迹':note?' · '+note:'');
 }else{
  state='finished';g.m=g.raceBase+g.lapMeters;g.time=result.ms/1000;
  swipe=null;releaseHookInput();City.clearBuffer(g);wind(0);syncScore();
  showLapResult(result,record)
 }
}
const STEP=.01;
// Keep physics, input and recording on the 100 Hz clock. Between two ticks
// only the camera and articulated runner are sampled, never the game state.
const poseFields=['m','time','lift','corner','duck','x','cam','turn','step','flow','rise','lean','speed','vy','hop','land','bonusFlash',...Stride.fields];
let poseSource=null,visual=null;
const prior={};
function rememberPose(){
 if(poseSource!==g){poseSource=g;visual=Object.create(g)}
 for(const key of poseFields)prior[key]=g[key];
 Stride.remember(g,prior);
}
function displayPose(){
 if(state!=='playing'||!g||g.scene||g.cut>0)return g;
 if(poseSource!==g||g.time-prior.time>STEP+.000001){
  if(g.time!==0||!(g.remainder>0))return g;
  return Object.assign(Object.create(g),{stride:g.stride+g.cadence*g.remainder})
 }
 const k=clamp(0,g.remainder/STEP,1);
 visual.stride=g.stride+g.cadence*k*STEP;
 for(const key of poseFields)visual[key]=prior[key]+(g[key]-prior[key])*k;
 Stride.smooth(visual,prior,g,k,STEP);
 return visual
}
function advanceTime(dt){
 g.remainder=(g.remainder||0)+dt;
 let stepped=false;
 while(g.remainder+1e-10>=STEP&&state==='playing'&&!g.scene){
  g.remainder-=STEP;
  // Keep just the final pair even after a long frame.
  if(g.remainder+1e-10<STEP)rememberPose();
  tick(STEP);stepped=true
 }
 return stepped
}
function frame(now){
 let dt=clamp(0,(now-last)/1000,.12);last=now;
 if(state==='ready'&&!document.hidden){
  g.ready-=dt;setText($('readyNumber'),Math.max(1,Math.ceil(g.ready)));
  if(g.ready<=0){startRace();dt=0}
  else if(!reduceMotion.matches&&g.cam<=.001){
   // Only the crouch and breathing change on the line. Never advance
   // positions, best-run data, the fixed-step clock or campaign timers.
   const t=3-g.ready;
   g.prep=.56+.08*Math.sin(5.2*t)+.26*eased((t-2.4)/.59);
   view.draw(g,clock)
  }else if(!g.readyPainted&&view.hazards.naturalWidth&&view.skyline.naturalWidth){
   view.draw(g,clock);g.readyPainted=true
  }
 }
 if(state==='countdown'&&!document.hidden){
  g.reentry-=dt;$('startCount').textContent=Math.max(1,Math.ceil(g.reentry));
  if(g.reentry<=0){state='playing';$('startCount').hidden=true;notify('复活成功 · 短暂无敌',1.65);sound(690,.31);dt=0}
 }
 if(state==='playing'&&g.scene){
  g.scene.age+=dt;
  view.chase(g);
  if(g.scene.age>=g.scene.duration)endScene()
 }else if(state==='playing'){
  if(advanceTime(g.training&&slowTraining?dt*.65:dt)){
   refresh();wind(g.flow<.035?0:g.flow)
  }
  const pose=displayPose();
  view.draw(pose,clock-(g.time-pose.time));
 }
 syncScore();
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame);
function home(){
 flushCoins();balance();swipe=null;
 if(g?.scene)endScene();
 wind(0);
 state='home';modal='';syncScore();$('readyGo').hidden=true;$('raceBanner').hidden=true;ui.panel.hidden=true;ui.home.hidden=false;ui.hud.hidden=true;ui.canvas.hidden=true;$('flash').style.opacity=0
}
function dialog(type,title,label,canClose,buttons){
 wind(0);
 modal=type;$('panel').dataset.kind=type;ui.panel.hidden=false;$('heading').textContent=title;$('eyebrow').textContent=label;
 $('body').replaceChildren();$('actions').replaceChildren();$('closeDialog').hidden=!canClose;
 for(const [label,f,css] of buttons){const b=document.createElement('button');b.textContent=label;b.className=css;b.onclick=f;$('actions').append(b)}
 $('panel').scrollTop=0;$('body').scrollTop=0
}
// A collision stops simulation before any further pickups or score changes.
const film=$('clip');
const movieSource='../reward.mp4';
let verifiedTime=0,filmError=false,viewingRound=0;
function crash(type){
 flushCoins();City.clearBuffer(g);g.life=0;g.hits++;g.stun=0;swipe=null;$('notice').style.opacity=0;
 sound(140,.35,'triangle',.16,38);sound(76,.3,'sine',.18,31);
 if(g.revived){finish();return}
 state='choice';const thing=HAZARDS[type];
 dialog('revive','挑战中断',MODES[g.mode]+' · '+Math.floor(g.m)+' 米',false,[['直接结算',()=>finish(),'soft'],['看广告复活',watchAd,'red']]);
 const box=$('body');
 box.innerHTML='<div class="hitTip"><canvas width="188" height="144" id="hitArt"></canvas><div><b>'+thing.name+'</b><br>'+ (thing.jump?'上滑或按 W 跳过':'下滑或按 S 滑过')+'</div></div><p>看完约 51 秒的视频，原地复活一次。</p><div class="note">每局仅一次，保留已获得的 '+g.coins+' 枚金币。</div>';
 const a=$('hitArt').getContext('2d');
 if(thing.crop&&view.hazards.naturalWidth){
  const [x,y,w,h]=thing.crop,f=Math.min(175/w,130/h);
  a.drawImage(view.hazards,x,y,w,h,(188-w*f)/2,(144-h*f)/2,w*f,h*f)
 }else{
  a.font='bold 35px sans-serif';a.fillStyle='#a3371a';a.fillText('↑  跳跃',23,92)
 }
}
function watchAd(){
 if(state!=='choice'||g.revived)return;
 state='watch';modal='watch';ui.panel.hidden=true;ui.hud.hidden=true;$('watch').hidden=false;
 verifiedTime=0;filmError=false;viewingRound++;$('remain').textContent='约 51 秒';$('seen').style.width='0%';
 film.src=movieSource;film.playbackRate=1;film.muted=!scores.sound;
 $('volumeAd').textContent=film.muted?'开声音':'静音';
 playMovie()
}
function playMovie(){
 if(state!=='watch')return;
 const id=viewingRound;
 $('playAd').textContent='暂停';$('videoInfo').textContent='看完自动复活，退出将结束本局。';
 if(filmError){filmError=false;verifiedTime=0;film.load()}
 film.play().catch(()=>{if(id!==viewingRound||state!=='watch')return;
  $('playAd').textContent=filmError?'重试':'继续播放';
  $('videoInfo').textContent=filmError?'视频加载失败，可重试或直接结算。':'请点击继续播放，完整观看后复活。'
 })
}
function leaveMovie(){
 viewingRound++;$('watch').hidden=true;film.pause();film.removeAttribute('src');film.load();ui.hud.hidden=false
}
function watched(){
 const ranges=film.played;
 let through=0;
 for(let n=0;n<ranges.length;n++){
  if(ranges.start(n)>through+.12)break;
  through=Math.max(through,ranges.end(n))
 }
 return through
}
film.ontimeupdate=()=>{
 if(state!=='watch'||!Number.isFinite(film.duration))return;
 verifiedTime=Math.max(verifiedTime,watched());
 $('remain').textContent='剩余 '+Math.max(0,Math.ceil(film.duration-verifiedTime))+' 秒';
 $('seen').style.width=Math.min(100,100*verifiedTime/film.duration)+'%'
};
film.onseeking=()=>{
 if(state==='watch'&&film.currentTime>Math.max(verifiedTime,watched())+.32)film.currentTime=verifiedTime
};
film.onratechange=()=>{if(film.playbackRate!==1)film.playbackRate=1};
film.onpause=()=>{if(state==='watch'&&!film.ended&&!filmError)$('playAd').textContent='继续播放'};
film.onplay=()=>{if(state==='watch')$('playAd').textContent='暂停'};
film.onerror=()=>{if(state!=='watch'||!film.hasAttribute('src'))return;filmError=true;$('playAd').textContent='重试';$('videoInfo').textContent='视频加载失败，可重试或直接结算。'};
film.onended=()=>{
 if(state!=='watch'||g.revived)return;
 const duration=film.duration;
 if(!film.ended||!Number.isFinite(duration)||duration<50||Math.max(verifiedTime,watched())<duration-.33){
  filmError=true;$('playAd').textContent='重试';$('videoInfo').textContent='视频未完整播放，请重新观看或结算。';return
 }
 g.revived=true;state='countdown';modal='';leaveMovie();
 resetMotion();g.life=1;g.action='';g.age=0;g.stun=0;g.lane=0;g.x=0;g.turn=0;g.boost=0;g.rush=0;g.pace=0;
 g.reentry=3;g.shield=2.1;
 $('startCount').hidden=false;$('startCount').textContent='3';
 refresh();view.draw(g,clock);
 last=performance.now()
};
$('playAd').onclick=()=>{if(film.paused||filmError)playMovie();else film.pause()};
$('volumeAd').onclick=()=>{film.muted=!film.muted;$('volumeAd').textContent=film.muted?'开声音':'静音'};
$('leaveAd').onclick=()=>{if(state==='watch'){state='choice';leaveMovie();finish()}};
function backgroundPause(){
 flushCoins();wind(0);
 if(state==='watch'){film.pause();$('videoInfo').textContent='视频已暂停，点击继续播放。'}
 else if(state==='countdown'){g.reentry=3}
 else pause()
}

function pause(){
 if(state!=='playing'&&state!=='ready')return;
 g.resumeState=state;
 flushCoins();releaseHookInput();City.clearBuffer(g);state='paused';swipe=null;syncScore();
 const side=g.cam<.5;
 const progress=g.mode==='endless'?Math.floor(g.m)+' 米':Math.max(0,Math.floor(g.m-g.raceBase))+' / '+g.lapMeters+' 米';
 const practice=g.dream&&g.training;
 const again=()=>{
  if(!practice&&g.dream&&expeditions.camp){
   dialog('pause','重开全程','放弃本次进度',true,[['取消',resume,'soft'],['放弃并重开',restart,'red']]);
   $('body').append(el('p','','重开将从第一关重新出发，清除本局营地和暂存金币。'));
  }else restart()
 };
 dialog('pause','已暂停',(practice?'单关练习':MODES[g.mode])+' · '+progress,true,
  [['回到首页',home,'soft'],[practice?'重练本关':g.dream?'重开全程':'重新跑',again,'teal'],['继续',resume,'red']]);
 const touch=window.matchMedia('(pointer:coarse), (max-aspect-ratio:1/1)').matches;
 const keys=side?(touch?'长按钩索摆荡，松手飞出。左右滑动可调速。':'W 连按二段跳，S 快落或滑行。长按空格摆荡，A / D 调速。'):
  (touch?'左右换道，上跳下滑。也可直接在赛道上滑动。':'A / D 换道，W 跳跃，S 快落或滑行。');
 $('body').append(el('b','pauseScore',format(g.time+g.penalty)+'　·　'+(g.dream?g.dream.coins:g.coins)+' 金币'),
  el('p','padGuide',keys));
 if(g.lap&&g.lapMeters===LAP){
  const hint=g.cueLevel===Circuit.cues.timed?'跳起抓粉环，下滑进近道。闪白时跳或滑可提速。':
   '橙色跳，蓝色滑。完美闪避仍可提速。'+(g.training?'慢练显示全部提示。':'');
  $('body').append(el('p','padGuide',hint))
 }
 const audioLabel=()=>scores.sound?'关闭声音':'打开声音';
 const audioButton=control(audioLabel(),()=>{toggleSound();setText(audioButton,audioLabel())},'linkButton pauseAudio');
 $('body').append(audioButton);
 if(g.training)tempoControl($('body'));
 if(g.lap)$('body').append(stampList(g.lap.stamps));
 if(g.dream)appendDreamPause($('body'));
 if(g.plan)$('body').append(el('p','note',dailyAim(g.plan)));
 if(g.pacer)paceControl($('body'));
 if(g.mode==='endless'){
  const skip=document.createElement('button');
  skip.className='teal switchRunner';skip.textContent='切换追逐角色  ▷';
  skip.onclick=()=>{resume();relay()};
  $('body').append(skip)
 }
}
function resume(){
 if(state!=='paused')return;
 state=g.resumeState==='ready'?'ready':'playing';
 if(state==='ready'){g.ready=3;setText($('readyNumber'),3)}
 modal='';ui.panel.hidden=true;arm();syncScore();refresh();last=performance.now()
}
function compare(a,b){return b.m-a.m||a.time-b.time}
function finish(){
 if(state==='finished')return;
 state='finished';syncScore();$('notice').style.opacity=0;
 const mode=g.mode,t=+(g.time+g.penalty).toFixed(2),entry={m:Math.floor(g.m),time:t,seed:g.initialSeed,nick:scores.nick,date:new Date().toLocaleDateString('zh-CN')};
 const table=scores[mode];table.push(entry);table.sort(compare);table.splice(10);balance();
 const rank=table.indexOf(entry)+1;
 save();
 dialog('result','本次征程',MODES[mode]+' · '+'山道挑战',false,[['首页',home,'soft'],['排行榜',()=>rankings(mode),'teal'],['同图再跑',restart,'red']]);
 drawResult(entry,rank);
}
function drawResult(entry,rank){
 const summary=$('body');
 summary.innerHTML='<div class="stats"><div>跑过距离<b>'+entry.m+' 米</b></div><div>总用时<b>'+format(entry.time)+'</b></div><div>复活<b>'+(g.revived?'1 次':'未使用')+'</b></div></div><p class="best">本局获得 '+g.coins+' 金币　·　'+(rank?'本模式第 '+rank+' 名':'本次未进入前十')+'</p>';
 appendReplayTools(summary);
 const extra=raceDetails('昵称与试玩反馈');
 summary.append(extra);
 if(rank){
  const lb=document.createElement('label'),input=document.createElement('input');
  lb.className='name';lb.textContent='榜上昵称';input.maxLength=10;input.value=entry.nick;input.placeholder='登山客';input.autocomplete='off';
  input.oninput=()=>{scores.nick=entry.nick=input.value.trim()||'登山客';save()};lb.append(input);extra.append(lb);
 }
 const p=document.createElement('p');p.className='note';p.textContent=stored?'成绩已保存在本机，修改昵称会自动保存。':'浏览器未开放存储，成绩仅在本次打开时保留。';
 extra.append(p);
 const feedback=document.createElement('div');feedback.className='feedback';
 feedback.innerHTML='<label for="opinion">试玩感受</label><textarea id="opinion" rows="2" maxlength="480" placeholder="哪里最好玩？镜头切换、操作或难度有什么可以改进的？"></textarea><button type="button" id="copyReply">复制试玩反馈</button><div role="status" class="note">复制后请粘贴发给邀请你的人，意见不会自动发送。</div>';
 extra.append(feedback);
 const message=feedback.querySelector('textarea'),note=feedback.querySelector('[role=status]');
 const intro='《阳阳快跑》'+MODES[g.mode]+' · '+entry.m+' 米 · 用时 '+format(entry.time)+' · '+g.coins+' 金币';
 feedback.querySelector('button').onclick=async()=>{
  const txt=message.value.trim();
  if(!txt){message.focus();note.textContent='先写下你的感受，再复制给朋友吧。';return}
  const report=txt.startsWith(intro)?txt:intro+'\n'+txt;
  try{
   await navigator.clipboard.writeText(report);
   note.textContent='成绩和意见已复制，请粘贴发给邀请你的人。';
  }catch{
   message.value=report;message.focus();message.select();message.setSelectionRange(0,report.length);
   note.textContent='浏览器限制了自动复制，请手动复制选中的内容。';
  }
 };

}
$('pause').onpointerdown=e=>{if(e.pointerType==='touch'){e.preventDefault();pause()}};
$('pause').onclick=pause;
$('ranks').onclick=()=>rankings(lastMode);
$('closeDialog').onclick=()=>{if(modal==='profile')showPassport();else if(['shop','guide','daily','dream','passport'].includes(modal))home();else if(modal==='pause')resume();else if(modal==='rank')$('actions').firstChild.click()};
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>start(b.dataset.mode));
document.querySelectorAll('[data-dir]').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();action(b.dataset.dir)};b.onclick=e=>{if(e.detail===0)action(b.dataset.dir)}});
bindHook();
// Movement is handled on pointerdown. A delayed touch click could otherwise
// activate a pause/camp button that appeared under a finger during a blur.
// Pause and burst can move a new target under the fingertip before
// touchend. Suppress the browser's follow-up click on that new target.
for(const surface of [ui.canvas,$('touchpad'),$('pause'),$('burstBtn')]){
 surface.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault()},{passive:false});
}
window.addEventListener('keydown',e=>{
 if(e.target?.matches?.('input,textarea'))return;
 if(state==='watch'||state==='choice'||state==='countdown')return;
 if(e.code==='Space'&&state==='playing'){e.preventDefault();if(g.scene&&!e.repeat){endScene();return}}
 if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
 if(state==='ready'&&(e.code==='Space'||e.code==='Enter')){e.preventDefault();startRace();return}
 if(state==='camp'&&/^Digit[1-3]$/.test(e.code)){
  e.preventDefault();const run=g.dream;pickCard(run,Trek.cards[run.stage][Number(e.code.at(-1))-1].id);return
 }
 if(e.code==='KeyF'&&g?.training&&['playing','ready','paused'].includes(state)){e.preventDefault();switchTempo();return}
 if(e.code==='KeyE'&&state==='playing'&&g.dream){e.preventDefault();action('burst');return}
 if(e.code==='KeyR'&&g&&!g.dream&&g.mode!=='endless'&&
    (state==='playing'||state==='ready'||state==='finished'&&modal==='result')){
  e.preventDefault();retryLap();return
 }
 if(e.code==='KeyR'&&state==='finished'&&modal==='result'){e.preventDefault();restart();return}
 if(e.code==='Escape'||e.code==='KeyP'){
  if(state==='playing'||state==='ready')pause();else if(['pause','rank','shop','guide','daily','dream','passport','profile'].includes(modal))$('closeDialog').click();return
 }
 const k=({KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d',ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a',ArrowRight:'d',Space:g?.cam<=.001?'hook':'w'})[e.code];
 if(k&&state==='playing'){e.preventDefault();action(k)}
});
ui.canvas.onpointerdown=e=>{
 if(state!=='playing'||g.scene||swipe)return;swipe={x:e.clientX,y:e.clientY,id:e.pointerId};
 ui.canvas.setPointerCapture(e.pointerId)
};
function gesture(e){
 if(!swipe||e.pointerId!==swipe.id)return;
 const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;
 if(Math.max(Math.abs(dx),Math.abs(dy))>=Math.max(16,Math.min(34,Math.min(innerWidth,innerHeight)*.045))){
  action(Math.abs(dx)>Math.abs(dy)?dx<0?'a':'d':dy<0?'w':'s');swipe=null
 }
}
ui.canvas.onpointermove=gesture;
ui.canvas.onpointerup=e=>{if(swipe?.id===e.pointerId){gesture(e);swipe=null}};
ui.canvas.onpointercancel=ui.canvas.onlostpointercapture=e=>{if(swipe?.id===e.pointerId)swipe=null};
document.addEventListener('visibilitychange',()=>{if(document.hidden){backgroundPause();stopVoice()}});
window.addEventListener('blur',backgroundPause);
function shop(){
 stopVoice();dialog('shop','皮肤商店','持有 '+scores.gold+' 金币',true,[['返回首页',home,'teal']]);
 const grid=document.createElement('div');grid.className='skinGrid';$('body').append(grid);
 SKINS.forEach((outfit,id)=>{
  const cell=document.createElement('div'),preview=document.createElement('canvas'),btn=document.createElement('button');
  const own=scores.skins.includes(id),on=scores.worn===id,canBuy=scores.gold>=outfit.price;
  const locked=!own&&(id===4&&!rally.paid.length?'每日赛拿星后可购':id===5&&!expeditions.wins?'梦境通关后可购':'');
  preview.width=260;preview.height=232;
  cell.className='outfit'+(on?' selected':'');grid.append(cell);
  const ctx=preview.getContext('2d');
  ctx.fillStyle='#59432824';ctx.beginPath();ctx.ellipse(129,211,70,9,0,0,Math.PI*2);ctx.fill();
  paintRunner(ctx,{step:.86,turn:0,action:'',skin:id},124,209,188,.04,0,0);
  const label=document.createElement('b');label.textContent=outfit.name;
  btn.textContent=locked|| (on?'已穿戴':own?'穿戴':canBuy?outfit.price+' 金币兑换':'还差 '+(outfit.price-scores.gold)+' 金币');
  btn.disabled=!!locked||on||(!own&&!canBuy);
  btn.onclick=()=>{
   flushCoins();
   if(!scores.skins.includes(id)){
    if(locked||scores.gold<outfit.price)return;
    scores.gold-=outfit.price;scores.skins.push(id);
   }
   scores.worn=id;save();balance();arm();sound(620,.24,'sine',.06,930);shop()
  };
  cell.append(preview,label,btn)
 });
 appendTrailSwitch($('body'));
 const p=document.createElement('p');p.className='note';p.textContent=stored?'沿途拾取金币，兑换后自动穿戴。所有模式通用。':'当前浏览器限制存储，皮肤与金币仅本次有效。';$('body').append(p)
}
$('shop').onclick=shop;
$('readyGo').onclick=startRace;
$('tempoBtn').onclick=switchTempo;
$('lapGuide').onclick=showCircuitGuide;
$('practice').onclick=()=>start('practice',Circuit.SEED);



$('dream').onclick=showDreamGuide;
$('daily').onclick=()=>showDayGuide(Rally.plan());
$('passport').onclick=showPassport;
$('burstBtn').onpointerdown=e=>{if(e.button===0){e.preventDefault();action('burst')}};
$('burstBtn').onclick=e=>{if(e.detail===0)action('burst')};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&state==='home')homeJourney()});
