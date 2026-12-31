
'use strict';
const $=id=>document.getElementById(id);
const ui={home:$('home'),hud:$('hud'),panel:$('overlay'),canvas:$('world')};
const SKINS=[
 {name:'松岭戎装',price:0,colors:['#38381e','#736a36','#a08b44','#67582b','#414524'],scarf:''},
 {name:'丹霞逐日',price:18,colors:['#541f1c','#a72d1d','#ef7740','#7a241b','#431e18'],scarf:'#ffb83c'},
 {name:'苍蓝疾风',price:45,colors:['#102534','#1d5069','#498c9b','#223959','#142637'],scarf:'#78e3df'},
 {name:'雪峰金甲',price:80,colors:['#827056','#f6e4b9','#fffef5','#c89a52','#aa751e'],scarf:'#d13819'},
 {name:'追风信使 · 横版',price:100,colors:['#102538','#14619c','#31dcd7','#fff9e9','#ff512c'],scarf:'#cf2338'}
];
const MODES={endless:'无尽'};
function daylight(m){
 const phase=m%800,light=Math.cos(phase*Math.PI/400);
 return {night:eased((.32-light)/.91),warm:Math.pow(1-light*light,3),
  label:light>.4?'白天':light<-.4?'黑夜':phase<400?'黄昏':'黎明'}
}
function rollingSpeed(m){return Math.min(18,Math.sqrt(64+.8*Math.max(0,m)))}
const DUCK=1.02;
const key='dengfeng.records.v1';
let stored=true,scores={nick:'登山客',gold:0,skins:[0],worn:0,mix:[],endless:[],side:[],back:[],sound:true};
try{
 const data=JSON.parse(localStorage.getItem(key));
 if(data&&Array.isArray(data.back)&&Array.isArray(data.side)) scores={...scores,...data};
 localStorage.setItem(key,JSON.stringify(scores));
}catch{stored=false}
function save(){try{localStorage.setItem(key,JSON.stringify(scores))}catch{stored=false}}
const clamp=(a,b,c)=>Math.min(c,Math.max(a,b));
let state='home',lastMode='endless',g,modal='',last=0,noticeT=0,clock=0,audioCtx,swipe=null;
const view=new MountainView(ui.canvas);
function balance(){$('balance').textContent=scores.gold;$('bestRun').textContent='横版无限跑圈'}
balance();
function size(){view.resize();if(g&&state!=='home')view.draw(g,clock)}
window.addEventListener('resize',size);
size();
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
scoreTrack.volume=.78;
const recordings=[['yang21','小羊羊 · 原唱',1,'小羊羊'],['summit21','徐州会议 · 影视混音',0,'蒋介石'],['zhuxian','灭霸 · 诛仙台（DJosama）',2,'灭霸']];
const audioRoot='../';
let playingScore=false,nowPlaying=-1,misses=0;
function nextRecording(){
 nowPlaying=(nowPlaying+1)%recordings.length;
 scoreTrack.src=audioRoot+recordings[nowPlaying][0]+'.mp3'+(location.protocol==='file:'?'':'?v=611');
 if(playingScore)scoreTrack.play().catch(()=>{})
}
function pursuitTarget(role){
 return role===1?0:role===0?2:role===2?1:null
}
function newLead(role){
 const to=pursuitTarget(role);
 if(role===2){
  const choices=[0,1,2,3,4].filter(i=>i!==(g.cast??4));
  const cast=choices[Math.floor(Math.random()*choices.length)];
  return {p:0,age:0,to,cast,name:squad[cast]}
 }
 return {p:0,age:0,to,name:recordings.find(track=>track[2]===to)[3]}
}
function stationChange(opening=false){
 const active=recordings[nowPlaying],old=g.portrait;
 if(!opening){g.hookHeld=false;g.idle=0;g.waitKey=0}
 g.portrait=active[2];g.previous=g.portrait;g.cut=0;
 const stone=!opening&&old===2&&g.portrait===1;
 if(stone){g.cast=(g.chaseLead||newLead(2)).cast;g.castName=squad[g.cast]}
 if(!g.teamRun&&(!g.practice||g.classic))g.runner=g.portrait===1?g.cast:undefined;
 g.power=null;g.shield=0;g.fire.ring=g.fire.burst=g.fire.screen=g.fire.pull=0;
 const capture=!stone&&!opening&&pursuitTarget(old)===g.portrait;
 g.scene={opening,capture,stone,from:opening?1:old,to:opening?0:g.portrait,age:0,duration:capture?6:10,};
 if([2,7].includes(g.event?.kind))g.event=null;
 g.chaseLead=null;
 if(g.classic){g.pending=null;g.storyAt=g.time;updateTeam()}
 ui.hud.classList.toggle('capture',capture);ui.hud.classList.add('cutscene');$('skipShot').hidden=false;
 $('notice').style.opacity=0;
}
function endScene(){
 if(!g?.scene)return;
 const opening=g.scene.opening;g.scene=null;if(g.classic){g.storyAt=g.time;updateTeam();skillPanel();firePanel()}
 if(opening&&!reduceMotion.matches)ui.canvas.animate([{opacity:.25},{opacity:1}],{duration:250});
 ui.hud.classList.remove('cutscene','capture');$('skipShot').hidden=true;
 if(!opening)g.shield=Math.max(g.shield,1.8);
 notify(opening?'操控'+(g.castName||'小羊羊')+' · 追上蒋介石':'现在操控 · '+(g.portrait===1&&g.castName||recordings[nowPlaying][3]),1.2);
 last=performance.now()
}
$('skipShot').onclick=endScene;
// The target enters during live play. Only the close-up suspends input.
function pursuitTick(dt){
 if(g.drill){if(g.chaseLead){g.chaseLead.age+=dt;Crisis.hunt(dt)}return}
 if(g.classic){classicPursuit(dt);return}
 if(g.teamRun||g.wall||g.practice||pursuitTarget(g.portrait)==null||g.scene)return;
 const remaining=scoreTrack.duration-scoreTrack.currentTime;
 if(!g.chaseLead&&remaining<=12)g.chaseLead=newLead(g.portrait);
 const a=g.chaseLead;if(!a)return;
 a.age+=dt;
 Crisis.pursuit(a);
 if(Crisis.hunt(dt))return;
 const target=a.manual||a.ended?1:clamp(0,1-remaining/12,1);
 // Closing the last metres needs forward movement on the manual circuit.
 const moving=g.speed>0;
 const limit=a.manual||moving?1:.46;
 a.p=Math.max(a.p,Math.min(target,limit,a.p+dt/(a.manual?5:8)));
 if(a.p>=.9999&&(a.ended||a.manual)){g.hookHeld=false;if(g.hook)detach()}
 if(a.p>=.9999&&(a.ended||a.manual)&&!g.hook&&(g.onDeck||g.lift<.02)&&g.duck<.05){
  nextRecording();stationChange()
 }
}
function classicPursuit(dt){
 if(g.scene||g.bump||g.wall)return;
 const elapsed=g.time-g.storyAt;
 const left=scoreTrack.duration-scoreTrack.currentTime;
 const remaining=Number.isFinite(left)&&!scoreTrack.error&&!scoreTrack.paused?left:34-elapsed;
 if(!g.chaseLead&&remaining>12&&elapsed<7)return;
 const a=g.chaseLead??=newLead(g.portrait);
 a.age+=dt;
 const end=a.manual||a.ended||remaining<=0||elapsed>65;
 const target=end?1:Math.max(.21+.54*clamp(0,(elapsed-7)/39,1),1-remaining/12);
 a.p=Math.min(1,Math.max(a.p,Math.min(target,a.p+dt/(a.manual?4:7))));
 if(!end||a.p<.999||g.tunnel||Routes.nearWall(lapAt(g.m),4)||g.collapse.traps.some(z=>Math.abs(z.d-lapAt(g.m))<3))return;
 // Pause physics in place at the handoff.
 if(g.hook)detach();
 g.hookHeld=false;g.onDeck=false;g.express=null;g.lift=g.vy=g.duck=0;g.dives=false;g.action='';
 nextRecording();stationChange()
}
function relay(manual=false){
 if(g?.classic&&state==='playing'&&!g.scene){
  const a=g.chaseLead??=newLead(g.portrait);
  if(manual===true)a.manual=true;else if(!scoreTrack.error)a.ended=true;
  return
 }
 if(g?.drill){if(!scoreTrack.error&&state==="playing")scoreTrack.play().catch(()=>{});return}
 if(g?.teamRun){
  if(state==='playing'&&!scoreTrack.error&&g.pending==null&&!g.bump)requestTag(Crisis.alive(g.runner));
  if(state==='playing'&&misses<recordings.length)nextRecording();
  return
 }
 if(g?.practice){if(!scoreTrack.error&&state==='playing')scoreTrack.play().catch(()=>{});return}
 if(!g||state!=='playing')return;
 if(pursuitTarget(g.portrait)!=null&&!g.scene&&!scoreTrack.error){
  const a=g.chaseLead??=newLead(g.portrait);
  if(manual===true)a.manual=true;else a.ended=true;
  return
 }
 nextRecording();stationChange()
}
scoreTrack.onplaying=()=>{misses=0};
scoreTrack.onended=()=>relay();
scoreTrack.onerror=()=>{if(++misses<recordings.length&&state==='playing')relay()};
const lounge=makeLounge('lobby.mp3');
function lobby(){
 if(state!=='home'||document.hidden||!scores.sound){lounge.pause();return}
 if(!lounge.playing)lounge.play()
}
document.addEventListener('visibilitychange',lobby);
function syncScore(reset=false){
 if(reset)lounge.pause();
 const desired=state==='playing'&&!document.hidden;
 if(reset){nowPlaying=-1;misses=0;playingScore=false;nextRecording()}
 if(!reset&&desired===playingScore)return;
 playingScore=desired;
 if(desired&&(reset||!g?.chaseLead?.ended))scoreTrack.play().catch(()=>{});
 else scoreTrack.pause()
}
document.addEventListener('visibilitychange',()=>syncScore());
function retryTrack(){
 if(state==="home"&&scores.sound){arm();lobby()}
 if(playingScore&&!g?.chaseLead?.ended&&scoreTrack.paused&&!scoreTrack.error)scoreTrack.play().catch(()=>{})
}
document.addEventListener('pointerdown',retryTrack);
document.addEventListener('pointerup',retryTrack);
document.addEventListener('click',retryTrack);
document.addEventListener('keydown',retryTrack);
function showSound(){
 scoreTrack.muted=!scores.sound;lobby();
 
 for(const b of document.querySelectorAll('.soundbtn')){
  b.querySelector('use').setAttribute('href',scores.sound?'#sound':'#muted');b.setAttribute('aria-label',scores.sound?'关闭音效':'打开音效')
 }
}
showSound();
document.querySelectorAll('.soundbtn').forEach(b=>b.onclick=()=>{scores.sound=!scores.sound;save();showSound();arm();sound(580)});
function format(seconds){
 const tenths=Math.floor(seconds*10+1e-6);
 return Math.floor(tenths/600)+':'+String(Math.floor(tenths/10)%60).padStart(2,'0')+'.'+tenths%10
}
function notify(s,secs=1.25,bad=false){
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
const courses=['松岭环线','潮汐高架','云港环线',...Realms.data.map(r=>r[0])];
const harborHills=[[0,0],[44,-.72],[90,.58],[133,-1.01],[175,.65],[216,0],[264,0],[314,-.97],[388,.8],[456,-.63],[502,.9],[590,-1.14],[645,.63],[696,0],[744,0],[806,-.94],[853,.69],[904,-.45],[960,0]];
function routeFor(m){
 const lap=Math.floor(m/PERIOD);
 if(lap!==g.routeLap){
  g.routeLap=lap;
  if(!g.bag.length){
   g.bag=courses.map((_,i)=>i);
   for(let i=courses.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[g.bag[i],g.bag[j]]=[g.bag[j],g.bag[i]]}
   if(g.bag[courses.length-1]===g.currentCourse)[g.bag[0],g.bag[courses.length-1]]=[g.bag[courses.length-1],g.bag[0]]
  }
  g.currentCourse=g.bag.pop()
 }
 return g.currentCourse
}
function towerHeight(){return (g?.tower||3)*6.2/3}
function chooseCourse(index){
 g.vine=0;g.overdrive=0;g.lavaGap=28;g.tower=[3,5,7][Math.floor(Math.random()*3)];g.testGate=0;g.track=index;g.canal=index===1;g.port=index===2;
 g.seals=0;g.hookDelay=0;g.express=null;g.combo=0;g.downhill=0
}
function stamp(bit,label){
 if(g.drill||g.online||g.lapStart==null||g.seals&bit)return;
 g.seals|=bit;
 notify(g.seals===7?'三章集齐 · 星芒尾迹':label+' · 获得印章',1.15);
 if(g.seals===7){try{localStorage.setItem('yy.star.'+g.track,'1')}catch{}}
}
function medal(i){try{return localStorage.getItem('yy.star.'+i)?' ★':''}catch{return ''}}

// Geometry is authored on a 960-unit loop. Physics and scoring use metres.
const STRETCH=1.5,LEG=360,LAP=960,PERIOD=LEG+LAP*STRETCH+60;
function loopMetres(d){return LEG+30+d*STRETCH}
function lapAt(m){return (m%PERIOD-LEG-30)/STRETCH}
// Heights at successive route markers, in runner heights.
const skylineProfile=[[0,0],[24,0],[50,-1.48],[72,-1.48],[108,1.25],[133,1.25],[153,.18],[169,.18],[195,-.9],[216,0]];
const subwayProfile=[[264,0],[289,0],[323,1.75],[360,1.75],[398,-.65],[424,-.65],[443,.46],[460,.46],[492,-1.28],[518,-1.28],[549,.96],[580,.96],[603,-.25],[632,-.25],[666,1.3],[696,0]];
const towerProfile=[[744,0],[768,0],[800,-1.6],[829,-1.6],[856,.55],[877,.55],[901,-1.08],[927,-1.08],[946,0],[960,0]];
function profile(points,m){
 for(let i=1;i<points.length;i++){
  const [a,y]=points[i-1],[b,z]=points[i];
  if(m<=b){const u=clamp(0,(m-a)/(b-a),1);return y+(z-y)*u*u*(3-2*u)}
 }
 return 0
}
const canal=[[0,0],[25,.1],[52,1.6],[84,1.6],[110,-.42],[140,-.42],[178,1.12],[216,0],
 [264,0],[299,-.7],[332,1.22],[360,1.22],[395,-1.31],[423,-1.31],[457,1],[496,1],[521,-.65],[556,-.65],[595,1.57],[630,1.57],[667,-.6],[696,0],
 [744,0],[785,1.42],[806,1.42],[845,-1.2],[886,-1.2],[918,.8],[960,0]];
const viaducts=[[23,98,1.08],[115,134,1.31],[143,199,1.12],[275,294,1.17],[303,373,1.07],[385,407,1.18],[418,503,1.24],[519,538,1.12],[547,642,1.17],[657,680,1.07],[751,816,1.18],[838,875,1.15],[884,935,1.28]];
function coursePoint(s){
 // The two half turns connect the upper and lower straights at matching tangents.
 s=(s%LAP+LAP)%LAP/2;
 const a=(s%240-108)*Math.PI/24;
 if(s>=108&&s<132)return [216+15.28*Math.sin(a),towerHeight()*.5*(1-Math.cos(a))];
 if(s>=348&&s<354)return [-216-(s-348)*1.6,towerHeight()];
 if(s>=354&&s<372){
  const n=(s-354)*g.tower/18,j=Math.floor(n),u=n-j;
  return [-225.6+7.2*(j%2?1-u:u),towerHeight()*(1-n/g.tower)-1.9*u*(1-u)]
 }
 const low=s>=132&&s<348,x=low?240-s:s>348?s-480:s;
 const hill=g?.track>=3?Realms.profileAt(s*2):g?.port?profile(harborHills,s*2):g?.canal?profile(canal,s*2):profile(low?subwayProfile:s>=372?towerProfile:skylineProfile,s*2);
 return Routes.shape(s*2,2*x-(s>=372?2.4*(1-eased((s-372)/8)):0),(low?towerHeight():0)+hill)
}
const spans=[[17,42,1.08],[49,78,1.55],[87,129,2.04],[144,175,1.1],[181,207,1.66],
 [279,320,1.16],[328,355,1.84],[372,405,1.32],[437,468,1.08],[474,506,1.73],[526,565,2.16],[582,612,1.14],[622,650,1.63],[659,686,2.1],
 [758,792,1.08],[801,826,1.58],[834,869,2.04],[880,904,1.14],[910,940,1.74]];
function bridge(m){
 const d=lapAt(m);
 if(Routes.nearWall(d,1))return 0;
 const custom=Realms.bridge(d);if(custom!=null)return custom;
 if(g?.port)return Routes.deck(d)||PortCourse.height(d);
 for(const [a,b,h] of (g?.canal?viaducts:spans))if(d>=a&&d<b)return g?.canal?Math.min(2.8,h+Math.max(0,profile(canal,d)-profile(canal,a))):h;
 return 0
}
// Ground-level launch zones. The lower lane always stays open.
const springs=[8,40,76,134,172,269,317,363,427,465,505,572,609,648,748,791,825,870,903];
function pads(){const list=Realms.data[g?.track-3]?.[6]|| (g?.port?PortCourse.pads:g?.canal?[12,104,135,265,292,376,409,510,538,648,746,825,876]:springs);return list.filter(m=>!Routes.nearWall(m+2.5,9))}
function springAt(d){return pads().find(m=>d>=m&&d<m+5)}
const held=new Map();
function clearKeys(){held.clear();if(g?.wall){g.wall.queued=0;g.wall.pending=0}}
function steer(id,k){
 if(state==='playing'&&(k==='a'||k==='d'))held.set(id,k==='a'?-1:1)
}
function releaseDir(id){if(held.delete(id)&&g)g.waitKey=0}
window.addEventListener('keyup',e=>releaseDir(e.code));
window.addEventListener('blur',()=>clearKeys());
function way(d){return d>=240&&d<720?-1:1}
// Each jump press can arm exactly one take-off. A completed chord survives key-up.
function wallInput(k){
 const a=g.wall,step=a.n+Number(a.moving);
 if(a.queued||step>=wallCount())return;
 const dir=wallDirection(step);
 if(k==='w')a.pending=g.time+.16;
 if(!(a.pending>g.time)||Array.from(held.values()).at(-1)!==dir)return;
 a.pending=0;a.queued=dir;
 if(!a.moving)kickWall()
}
function kickWall(){
 const a=g.wall;
 if(a.queued!==wallDirection(a.n))return;
 g.runStats.kick=g.time;g.runStats.origin=lapAt(g.m);g.runStats.dir=wallDirection(a.n);a.queued=0;a.pending=0;a.moving=true;a.u=0;a.phase=0;g.hop=.28;
 sound(360+a.n*90,.14,'triangle',.045,800)
}
function climb(dt){
 const a=g.wall;
 if(a.moving){
  const duration=(g.runner===3?.415:.48)*(g.practice&&a.clean&&a.n>0?.92:1);
  a.phase=Math.min(1,a.phase+dt/duration);
  const du=a.phase*(1+.48*a.phase*(1-a.phase))-a.u;
  const span=a.zone?12:36;
  a.u+=du;g.m=Math.floor(g.m/PERIOD)*PERIOD+loopMetres((a.zone?.a??708)+span*(a.n+a.u)/wallCount());g.speed=span*STRETCH*du/(dt*wallCount());g.step+=dt*8;
  if(a.u>=1){
   a.n++;a.since=g.time;earnHeat(8);stamp(4,"蹬墙");a.u=0;a.moving=false;g.speed=0;
   if(a.n===wallCount()){
    g.wall=null;Stride.init(g.motionPose);g.motionPose.prior={};g.pose=null;g.bend=null;g.facing=1;g.drive=0;g.land=.17;
    g.waitKey=0;g.speed=g.drive=g.practice?10:rollingSpeed(g.m);g.carry=Math.max(19,g.speed+5);g.action='w';g.age=0;g.jumps=1;g.vy=2.48;g.lift=.06;g.land=0;g.autoOnce=!!(a.preHook&&g.hookHeld);if(a.clean)Momentum.award('PERFECT');if(a.clean&&g.practice){g.carry=38;g.wallRunUntil=g.time+.84;g.bonusFlash=.32;notify('连续蹬墙 · 出塔加速',.75)}else notify(g.hookHeld?'出塔 · 自动接钩':'出塔 · 惯性飞跃',.72)
   }else kickWall()
  }
 }
 g.hop=Math.max(0,g.hop-dt);collect(dt);flight(dt)
}
function drive(dt,cruise){
 const d=lapAt(g.m);
 g.facing=1;
 if(d<0||d>=LAP){
  g.drive=cruise;if(d>=LAP||g.cam>.01)g.hookHeld=false;
  return cruise
 }
 const key=(Array.from(held.values()).at(-1)||0)*(g.reverse>0?-1:1);
 const slope=coursePoint(d+1)[1]-coursePoint(d)[1];
 const target=cruise*(key<0?.72:key>0?1.12:1)*(1+clamp(-.12,slope*1.55,.22));
 const accel=(g.lift&&!g.onDeck?19:39)*dt;
 g.drive=(g.drive||0)+clamp(-accel,target-(g.drive||0),accel);
 return g.drive
}
function circuitStep(dt){
 const x=lapAt(g.m);
 if(x>=0&&x<LAP&&g.lapStart==null){
  g.lapStart=g.practice&&g.laps===0?0:g.time;g.airTime=0;
  if(!scores.learntRelease)notify('绳子闪金光时松手',1.25)
 }
 if(g.lapStart!=null&&g.hook)g.airTime+=dt;
 if(x>=LAP&&g.lapStart!=null){
  const time=g.time-g.lapStart;Career.lap();
  g.lapStart=null;
  if(g.practice&&++g.laps<g.lapLimit){
   if(g.classic){
    raceRecord(time);g.best=readBest(g.track,g.tower);
    g.fastest=Math.min(g.fastest??Infinity,time);
    Season.earn();g.rewarded=false;g.runStats.hitsAtLap=g.runStats.hits
   }
   g.lapStart=g.time;g.airTime=0;g.frames=[];g.testGate=0;g.seals=0;
   g.m-=LAP*STRETCH;if(g.hook)g.hook.at-=LAP*STRETCH;g.nextM=loopMetres(0);g.prevM=g.m;g.rows=[];g.row=0;g.drops=[];g.trace=[];g.runStats.after=[];g.fire.deckEnd=-1;g.pad=null;g.express=null;g.vine=0;g.history=[];g.routeBurst=null;g.tunnel=null;g.takeLow=0;
   extendRun();notify('第 '+g.laps+' 圈 · '+time.toFixed(2)+' 秒  /  继续跑！',1.5);return
  }
  if(g.practice){
   state='trained';clearKeys();g.hookHeld=false;
   if(g.online){if(g.room)Rooms.done();else window.doneRace();return}
   dialog('trained','完成一圈',courses[g.track]+' · 1440 米 · '+(g.tower+Routes.lifts().length*3)+' 跳',false,[['换赛道',selectRace,'soft'],['再练一圈',()=>start('practice'),'teal'],['开始追逐',()=>start(),'red']]);
   $('body').textContent=(g.seals===7?'★ 三章集齐 · ':'')+raceRecord(time)+' · 奖章 +1 · 金币 +12 · 用时 '+time.toFixed(1)+' 秒 · 摆荡 '+g.airTime.toFixed(1)+' 秒 · 收集 '+g.coins+' 枚练习金币 · 完美闪避 '+g.perfects+' 次';Momentum.report();Season.earn();Talent.podium();Studio.add();
   return
  }
  notify('完圈 '+time.toFixed(2)+' 秒 · '+'摆荡 '+g.airTime.toFixed(1)+' 秒',1.55);
  sound(840,.25,'sine',.055,1230)
 }
 if(g.express&&x>=g.express[0])return;
 const h=g.tunnel?0:bridge(g.m),before=g.lift;
 if(g.practice&&!g.started)return;
 const pad=g.tunnel?undefined:springAt(x);
 if(pad===undefined)g.pad=null;
 if(pad!=null&&g.pad!==pad&&g.speed>1&&!g.onDeck&&!g.hook&&!g.action&&g.lift<.01){
  g.pad=pad;g.action='w';g.age=0;g.vy=6.34;g.jumps=1;g.hop=.28;g.bonusFlash=.32;
  sound(315,.19,'triangle',.045,980);
  if(!g.padHint){g.padHint=true;notify('跳板送上高架 · 按 S 可回下层',1.6)}
 }
 g.grace=Math.max(0,(g.grace||0)-dt);
 g.buffer=Math.max(0,(g.buffer||0)-dt);
 if(g.onDeck&&(g.hook||g.action==='w'))g.onDeck=false;
 if(g.onDeck&&(!h||g.action==='s')){
  g.grace=h?0:.14;g.onDeck=false;g.action='w';g.dives=!!h;g.vy=h?-13:0;g.jumps=1;g.age=0
 }
 if(g.onDeck&&h)g.lift=h;
 motion(dt);
 if(h&&!g.hook&&!g.dives&&g.vy<=0&&before>=h&&g.lift<=h){
  if(!g.onDeck)stamp(2,"高架");
  if(!g.onDeck&&fireUser()&&g.m>g.fire.deckEnd){earnHeat(15);g.fire.deckEnd=g.m+35}
  g.lift=h;g.vy=0;g.onDeck=true;g.jumps=0;g.action='';g.age=0
 }
 if(!g.action&&!g.hook&&(g.buffer>0||g.jumpQueued)){g.buffer=0;g.jumpQueued=false;actVertical('w')}
}
const eased=x=>{x=clamp(0,x,1);return x*x*x*(10+x*(-15+6*x))};

function extendRun(){

 const rng=()=>{let s=g.seed;s^=s<<13;s^=s>>>17;s^=s<<5;g.seed=s>>>0;return g.seed/4294967296};
 const pick=a=>a[Math.floor(rng()*a.length)];
 while(g.nextM<g.m+148){
  const m=g.nextM,base=m-m%PERIOD,back=m%PERIOD<LEG;
  if(!back){
   const d=lapAt(m);
   for(let j=0;j<5;j++){
    const pos=m+j*4,air=bridge(pos)?bridge(pos)+.46:1.8+.8*Math.cos((d+j*4)*Math.PI/28);
    g.drops.push({m:pos,l:0,kind:bridge(pos)&&j===2&&d%60===0?"bolt":"coin",bonus:true,high:true,level:air,sky:true});
    if(j%2===0)g.drops.push({m:pos,l:0,kind:'coin',level:.43,ground:true})
   }
   g.prevM=m+16;g.nextM=d+20/STRETCH>=LAP?base+PERIOD+26:m+20;continue
  }
  const ramp=Math.min(1,m/1600);
  const pool=m<90?'RBHCT':m<200?'RLHBTGPCD':'RHLBTPFGCED';
  let type=pick(pool);
  if(g.prevHazard===type)type=pick(pool.replace(type,''));
  g.prevHazard=type;
  let slots=['.',type,'.'];
  if(back&&m>48){
   const free=pick([0,1,2]),pattern=rng();
   if(pattern<.14)slots[1]=type;
   else if(pattern<.84-ramp*.16){
    slots=[type,type,type];slots[free]='.';
    if(rng()<.5)slots[(free+1)%3]=pick(pool);
   }else{
    slots=[type,type,type];
    if(m>450&&rng()<.5)slots[free]=pick(HAZARDS[type].jump?'BPT':'RHLG')
   }
  }
  // Paired rows share an escape lane. Full-width jumps and slides repeat
  // the same action so a single input can clear both rows.
  const gap=Math.max(Math.ceil(13+rng()*4),Math.ceil(Math.min(18,8+m/100)*1.06)+Math.floor(rng()*3))/.9;
  const second=slots.slice();
  if(!slots.includes('.'))second.fill(type);
  g.rows.push({m,pair:m,first:true,slots:slots.join('')},{m:m+gap*.5,pair:m,slots:second.join('')});
  const safe=slots.indexOf('.');
  const target=back&&safe!==-1&&m>80?safe-1:0;
  for(let p=g.prevM+7;p<m-5;p+=5.9){
   const lane=m-p<22?target:0;
   const bolt=p>=g.nextBolt;
   if(bolt)g.nextBolt=p+110+rng()*61;
   g.drops.push({m:p,l:lane,kind:bolt?'bolt':'coin'})
  }

  g.prevM=m;
  let next=m+gap;
  const turn=base+LEG;
  if(next>turn-42)next=turn+30;
  g.drops.sort((a,b)=>a.m-b.m);
  g.nextM=next
 }
 while(g.row>0&&g.rows[0].m<g.m-20){g.rows.shift();g.row--}
 while(g.drops.length&&g.drops[0].m<g.m-5)g.drops.shift();
}
function biome(m){
 const k=m%960;
 return eased((k-438)/84)*(1-eased((k-875)/80));
}

function collect(dt){
 if(g.tunnel||g.practice&&!g.started)return;
 g.boost=Math.max(0,g.boost-dt);
 g.rush+=clamp(-dt*2.5,(g.boost>0?1:0)-g.rush,dt*3.1);
 for(const item of g.drops){
  if(item.m>g.m+.82)break;
  if(item.gone||item.m<g.m-.58||Math.abs(g.x-item.l)>.54)continue;
  if(item.ground&&g.lift>.75||item.sky&&Math.abs(g.lift+.46-item.level)>.73)continue;
  if(item.bonus){
   if(item.high?(g.lift<.68):g.action!=='s')continue;
   g.bonusFlash=.32
  }
  item.gone=true;
  if(item.kind==='coin'){
   g.coins++;if(!g.practice&&!g.drill){scores.gold++;save();balance()}g.coinGlow=.25;
   sound(825,.105,'sine',.021,1240);
  }else{
   g.boost=3.5;notify('疾风加速  +30%',1.1);
   sound(285,.46,'triangle',.061,960);
  }
 }
 g.coinGlow=Math.max(0,g.coinGlow-dt)
}
function controls(){
 const side=g.cam<.5;
 document.querySelector('[data-dir=a] span').textContent=side?'减速':'左移';
 document.querySelector('[data-dir=d] span').textContent=side?'加速':'右移';
 $('deskhelp').textContent=side?'自动跑　A 减速 / D 加速　W 跳　S 快落　长按 X / 空格 持续连荡':'A / D  左右换道　 ·　 W  跳跃　 ·　 S  快落 / 滑行　 ·　 Esc  暂停';
}
let selectedTrack=0,selectedRunner=4;
const squad=['炎王','青帝','灰雾之上的主宰','张豆豆','小羊羊'];
const skills=[
 ['三相','#ff7535',0,0],['万物生长','#a5fe67',7,1.8],['灰雾降临','#d6e6ff',11,2.6],
 ['超频领域','#ce89ff',9,3.8],['逐风极境','#56dfff',8,2.5],['先遣令','#ffdb74',10,4],['力量宝石','#c785ff',11,2.2]
];
function skillId(){return g.portrait===2?6:g.portrait===0?5:g.runner??4}
function skillPanel(){
 const b=$('special'),i=skillId(),skill=skills[i];
 b.hidden=i===0||!!g.online&&!g.items||!!g.scene||!!g.bump||g.fire.ring>0;
 if(b.hidden)return;
 const left=g.cooldowns[i],text=skill[0]+(g.power?' · '+g.power.left.toFixed(1)+'s':left>0?' · '+Math.ceil(left)+'s':'  E');
 if(b.textContent!==text){b.textContent=text;b.style.setProperty('--spark',skill[1])}
 b.classList.toggle('cool',left>0&&!g.power)
}
function special(){
 if(state!=='playing'||g.scene||g.bump||g.wall||g.online&&(!g.items||performance.now()<g.goAt)||g.fire.ring>0)return;
 const i=skillId(),skill=skills[i];if(!i||g.cooldowns[i]>0)return;
 if(i<5)Talent.cast(i);g.power={id:i,left:skill[3]};g.cooldowns[i]=skill[2];
 if(i===1){
  if(g.hook)detach();g.hookHeld=false;g.onDeck=false;g.action='w';g.age=0;g.dives=false;g.vy=6.1;g.jumps=1;g.hop=.28
 }
 if(i===2||i===6)g.shield=Math.max(g.shield,skill[3]);
 if(i===3&&g.cam===0&&!g.hook)attach(true);
 if(i===5)g.power.guard=true;
 if(i===6){for(const r of g.rows)if(r.m>=g.m&&r.m<g.m+32)r.slots='...'}
 g.bonusFlash=.32;sound(260,.18,'triangle',.05,740);
 notify(['','藤蔓托举 · 跨越高架','灰雾护体 · 穿越障碍','超频领域 · 强化钩索与跑速','逐风极境 · 加速 35%','先遣令 · 提速并抵挡一次','力量宝石 · 清空前方 32 米'][i],1.25)
}
$('special').onclick=special;
const passives=['三相控火 · E 随动作变化，满焰按 R','高架跑速 +8% · E 万物生长','提前 0.32 秒预跳 · E 灰雾降临','快速蹬墙 · E 超频领域','松钩惯性延长 · E 逐风极境'];
const ghostKey=(track,n)=>'yy.ghost.38.'+track+(n>3?'.tower'+n:'');
function readBest(track,n=3){
 try{
  const b=JSON.parse(localStorage.getItem(ghostKey(track,n)));
  if(b&&Array.isArray(b.frames)&&b.frames.length&&b.time>15&&Number.isFinite(b.time))return b
 }catch{}
 return null
}
function traceRace(){
 if(g.online||!g.practice||!g.started||state!=='playing')return;
 if(g.frames.length>=18000||g.frames.length>(g.time-(g.lapStart||0))*15)return;
 g.frames.push([+lapAt(g.m).toFixed(2),+g.lift.toFixed(2),+g.step.toFixed(2),g.facing||1,+g.duck.toFixed(2),g.wall?g.wall.n+1:0,g.hook?+g.hook.angle.toFixed(3):null,g.runner,+!!g.tunnel,g.portrait])
}
function raceRecord(time){
 const was=g.best;
 if(was&&was.time<=time)return '距纪录 '+(time-was.time).toFixed(2)+' 秒';
 if(g.frames.length>=18000)return '超出回放时长';
 try{
  localStorage.setItem(ghostKey(selectedTrack,g.tower),JSON.stringify({time,frames:g.frames,runner:g.runner??4}));
  return was?'刷新纪录 · 快了 '+(was.time-time).toFixed(2)+' 秒':'首圈已保存 · 再跑可追逐自己的残影'
 }catch{return '本机存储不可用，未保存回放'}
}


function fireUser(){return g?.runner===0&&(!g.online||g.items)&&g.portrait===1}
function earnHeat(n){
 if(!fireUser()||g.fire.ring>0)return;
 const f=g.fire,was=f.heat;
 f.heat=Math.min(100,was+n);
 if(was<100&&f.heat===100){notify('烈焰不灭 · R 焚天',1.4);sound(590,.2,'sine',.04,1100)}
}
function firePhase(){
 if(g.action==='s'||g.dives)return ['展开',30];
 if(g.hook||g.action==='w'||g.lift>.04&&!g.onDeck)return ['延伸',20];
 return ['聚拢',25]
}
function firePanel(){
 const panel=$('flame'),f=g.fire;
 panel.hidden=!fireUser()&&!f?.ring;
 if(panel.hidden)return;
 const [name,cost]=firePhase();
 const text=f.ring>0?(fireUser()?'焚天':'余烬护送')+' · '+f.ring.toFixed(1)+' 秒':
  (f.screen>0?'火幕 '+f.screen.toFixed(1)+'s':f.burst>0?'聚拢 '+f.burst.toFixed(1)+'s':'炎王')+' · '+f.heat+' / 100';
 const label=$('heat').lastElementChild;
 if(label.textContent!==text){label.textContent=text;$('heat').firstElementChild.style.transform='scaleX('+(f.ring>0?f.ring/6:f.heat/100)+')'}
 const btn=$('phaseBtn'),caption='E '+name+' '+cost;
 if(btn.textContent!==caption)btn.textContent=caption;
 btn.hidden=$('ringBtn').hidden=!fireUser()||f.ring>0;
 btn.classList.toggle('low',f.heat<cost||f.lock>0||!!g.wall);
 $('ringBtn').classList.toggle('low',f.heat<100||!!g.wall)
}
function castFire(ultimate){
 if(state!=='playing'||!fireUser()||g.online&&performance.now()<g.goAt||g.bump||g.scene||g.wall)return;
 const f=g.fire,[name,cost]=ultimate?['焚天',100]:firePhase();
 if(f.ring>0||f.lock>0)return;
 if(f.heat<cost){notify('还需 '+(cost-f.heat)+' 点焰能 · 躲障或精准松钩',1);return}
 if(ultimate){Talent.cast(0);f.ring=6;f.burst=f.screen=0;f.passed=false;g.bonusFlash=.32}
 else if(name==='聚拢'){
  f.burst=1.2
 }else if(name==='展开'){
  if(f.screen>0)return;
  f.screen=1.5
 }else{
  if(g.cam===0){
   if(g.hook)detach();
   attach(true);if(!g.hook)return;
   g.hook.flame=true;g.hook.v=Math.max(7.6,g.hook.v);
   g.hook.goal=Math.min(g.hook.length,1.48)
  }else{
   g.action='w';g.vy=Math.max(g.vy,3.45);g.age=0;g.jumps=2;g.land=0;
   f.pull=.54
  }
 }
 f.heat-=cost;f.lock=.35;
 sound(ultimate?95:195,.19,'triangle',.06,ultimate?650:455);
 if(ultimate)sound(330,.35,'sine',.04,880,.12);
 notify(ultimate?'焚天 · 6 秒护送':name+'  −'+cost,.73);firePanel()
}
function fireClock(dt){
 const f=g.fire;
 for(const k of ['lock','burst','ring','screen','pull'])if(f[k]>0)f[k]=Math.max(0,f[k]-dt)
}
function firePace(){
 if(!fireUser())return 1;
 const f=g.fire;
 return f.ring>0&&!f.passed?1.5:f.burst>0?1.45:f.pull>0?1.3:f.heat===100?1.15:1
}
$('phaseBtn').onclick=()=>castFire(false);
$('ringBtn').onclick=()=>castFire(true);
const teamBar=$('teamBar');
function updateTeam(){
 const visible=(g.practice||g.teamRun)&&!g.online&&g.portrait===1;
 teamBar.hidden=!visible;
 if(!visible)return;
 if(!teamBar.childElementCount){
  squad.forEach((name,i)=>{
   const b=document.createElement('button'),pic=document.createElement('canvas');
   b.style.setProperty('--h',['#93332a','#497222','#556896','#693c98','#145498'][i]);
   b.title=name;b.setAttribute('aria-label','换成'+name);b.onclick=()=>requestTag(i);
   pic.width=pic.height=88;paintRunner(pic.getContext('2d'),{runner:i,portrait:1,step:.4,turn:0,idle:1},32,177,157,0,0,0);
   const key=document.createElement('b');key.textContent=i+1;b.append(pic,key);teamBar.append(b)
  });
  const hint=document.createElement('span');hint.textContent='Q 换人';teamBar.append(hint)
 }
 squad.forEach((_,i)=>{const b=teamBar.children[i];b.setAttribute('aria-pressed',i===g.runner);b.classList.toggle('waiting',i===g.pending);b.disabled=g.dead.has(i)})
}
function requestTag(i){
 if(state!=='playing'||!g||g.online||g.portrait!==1||g.scene||!(g.teamRun||g.practice)||g.bump||g.dead.has(i)||!squad[i])return;
 g.pending=i===g.runner?null:i;
 if(g.pending!=null&&!canTag())notify('准备接力 · '+squad[i],1);
 updateTeam()
}
function canTag(){
 return !g.wall&&!g.recoil&&!g.scene&&(g.cam===0||g.cam===1)
}
function tagTick(dt){
 if(g.pending!=null&&!g.bump&&canTag()){
  g.bump={from:g.runner,to:g.pending,age:0,air:!!(g.hook||g.action||g.lift>.01)};g.pending=null;
  $('notice').style.opacity=0;noticeT=0;updateTeam()
 }
 const b=g.bump;if(!b)return false;
 b.age+=dt*(reduceMotion.matches?3:b.air?2.65:1);
 if(b.age>=.76&&!b.hit){
  b.hit=true;if(b.air)g.runStats.lastAir=g.time;
  if(b.from===0){g.fire.burst=g.fire.screen=g.fire.pull=0;if(g.fire.ring>0)g.fire.passed=true}
  g.windUntil=g.phaseUntil=g.vineUntil=g.autoAim=0;g.power=null;g.runner=b.to;if(g.classic){g.cast=b.to;g.castName=squad[b.to]}g.shield=1.2;updateTeam();firePanel();skillPanel();
  sound(135,.12,'triangle',.055,52);sound(640,.16,'sine',.036,1080,.04)
 }
 if(b.age>=1.72){g.bump=null;notify(squad[g.runner]+' · '+(g.fire.ring>0?'余烬护送':passives[g.runner]),1.3)}
 return true
}
function start(modeName='endless',drill=0){
 const classic=modeName==='classic',practice=classic||modeName==='practice';
 const mode='endless';
 clearKeys();lastMode=mode;state='playing';modal='';arm();syncScore(true);swipe=null;
 Studio.reset();g={classic,laps:0,lapLimit:classic?Infinity:1,runStats:Momentum.fresh(),mode,practice,canal:practice&&selectedTrack===1,cam:cameraAt(mode,0),m:0,time:0,penalty:0,life:1,shield:0,nextM:24,prevM:0,nextBolt:68,seed:(Math.random()*4294967295>>>0)||1,action:'',age:0,lane:0,x:0,pace:0,
  speed:8,coins:0,boost:0,rush:0,coinGlow:0,skin:scores.worn===4?0:scores.worn,courier:scores.worn===4,step:0,stun:0,hits:0,rows:[],row:0,turn:0,bob:0};
 resetMotion();
 g.bag=[];g.cooldowns=Array(7).fill(0);g.power=null;
 chooseCourse(practice?selectedTrack:routeFor(0));
 g.fire={heat:25,lock:0,burst:0,ring:0,screen:0,pull:0,deckEnd:-1,slideAt:-10};g.teamRun=modeName==='team'||drill===5;Crisis.plan();
 if(practice||g.teamRun||drill){
  g.runner=selectedRunner;g.skin=0;
  if(practice){g.started=true;g.frames=[];g.best=readBest(selectedTrack,g.tower);g.m=LEG+30;g.cam=0;g.portrait=g.previous=1;g.cut=0;g.nextM=g.m;g.speed=0;}else{g.portrait=g.previous=1;g.cut=0}
  ui.hud.classList.remove('cutscene','capture');$('skipShot').hidden=true
 }else {g.cast=g.skin&&selectedRunner===4?undefined:selectedRunner;g.castName=squad[selectedRunner];stationChange(true)}
 if(classic){g.cast=g.runner;g.castName=squad[g.cast];g.storyAt=0;Crisis.startCollapse()}
 if(drill)Crisis.setup(drill);
 g.motionPose={speed:g.speed,impact:.5,rem:0,prior:{}};Stride.init(g.motionPose);
 g.draft=0;g.perfects=0;g.testGate=0;
 updateTeam();g.drops=[];extendRun();
 $('endStatus').hidden=false;
 ui.hud.classList.add('marathon');ui.panel.hidden=true;ui.home.hidden=true;ui.hud.hidden=false;ui.canvas.hidden=false;
 controls();
 refresh();view.draw(g,clock);
 noticeT=0;
 sound(330,.2);sound(495,.23,'sine',.05,495,.1);
 last=performance.now();
}
function refresh(){
 Crisis.hud();
 skillPanel();
 firePanel();
 showTricks();
 $('runCoins').textContent=g.coins;$('runGold').style.transform='scale('+(1+g.coinGlow*.55)+')';
 $('boost').hidden=g.boost<=0;
 if(g.boost>0)$('seconds').textContent=g.boost.toFixed(1)+' 秒';
 $('meters').textContent=Math.floor(g.drill?g.m-g.origin:g.practice?lapAt(g.m)*STRETCH:g.m);$('timer').textContent=format(g.time+g.penalty);
 $('progress').style.width=(100*(g.cam<.5?clamp(0,lapAt(g.m)/LAP,1):Math.min(1,(g.m%PERIOD)/LEG)))+'%';
 $('endStatus').textContent=(g.cam<.5?courses[g.track]+' '+[1,2,4].map(n=>g.seals&n?'★':'☆').join(''):daylight(g.m).label)+' · '+Math.abs(g.speed).toFixed(1)+' 米/秒'
 if(g.classic){$('endStatus').textContent=courses[g.track]+' · 本圈 '+(g.time-(g.lapStart||0)).toFixed(1)+'s'+(g.fastest?' · 最快 '+g.fastest.toFixed(1)+'s':'')}else if(g.drill){
  const progress={2:g.time/9,3:(g.m-g.origin)/(60*STRETCH),4:(g.m-g.origin)/(157+14*STRETCH),5:g.m/200,7:1-(g.event?.gap??0)/62};
  $('progress').style.width=(100*clamp(0,progress[g.drill],1))+'%';
  $('endStatus').textContent='特训 · '+Math.abs(g.speed).toFixed(1)+' 米/秒'}else if(g.online){$('endStatus').textContent=g.networkLabel||'等待起跑'}else if(g.best){
  const frame=g.best.frames[Math.min(g.best.frames.length-1,Math.floor((g.time-(g.lapStart||0))*15))];
  const diff=(lapAt(g.m)-frame[0])*STRETCH;
  $('endStatus').textContent=[1,2,4].map(n=>g.seals&n?'★':'☆').join('')+' '+g.best.time.toFixed(1)+'s · '+(diff>=0?'领先':'落后')+Math.abs(diff).toFixed(1)+'m'
 }
 if(!g.classic&&!g.online&&!g.drill&&!g.best&&g.portrait===1)$('endStatus').textContent=Career.label(g)+' · '+$('endStatus').textContent;
 $('modeLabel').textContent=g.classic||g.room?'第 '+(g.laps+1)+' 圈':g.cam>=.5?['左道','中道','右道'][g.lane+1]:'自动跑';
 Array.from($('life').children).forEach((el,i)=>el.classList.toggle('lost',i>=g.life));
 $('flash').style.opacity=clamp(0,g.stun*.46,1);
}
function action(k){
 if(g?.bump||g?.scene||g?.online&&performance.now()<g.goAt)return;
 if(state!=='playing')return;
 if(g.wall){if(k==='hook'){g.hookHeld=true;return}if(k==='w'||k==='a'||k==='d')wallInput(k);return}
 if(k==='a'||k==='d'){
  const delta=k==='a'?-1:1;
  if(g.cam<.5){return}
  else{g.lane=clamp(-1,g.lane+delta,1);g.turn=(g.lane-g.x)}
  sound(250,.09,'sine',.024,375);return
 }
 if(!g.action&&!g.hook&&!g.onDeck&&(k==='w'||k==='s'))g.dodge={jump:k==='w',time:g.time};
 if(g.practice&&k==='s')g.wallRunUntil=0;
 if(g.practice&&k==='s'&&!g.tunnel)g.takeLow=g.time+.86;
 actVertical(k);
}
// These light gates test timing without blocking either route.
const gates=[{d:59,jump:true},{d:122,jump:false},{d:335,jump:true},{d:395,jump:false},{d:550,jump:true},{d:626,jump:false},{d:777,jump:true},{d:850,jump:false}];
function perfectWindow(jump){return jump?.16:.055}
function perfectTest(jump,overshoot){
 const a=g.dodge;g.dodge=null;
 if(!a||a.jump!==jump||g.hook||g.onDeck||g.dives||g.shield>0||g.stun>0||g.action!==(jump?'w':'s'))return;
 const lead=g.time-a.time-overshoot/Math.max(1,g.speed)-perfectWindow(jump);
 if(lead<-.01||lead>.115)return;
 g.perfects++;g.draft=.70;Crisis.credit(4);
 notify('完美闪避  +10%',.7);sound(1060,.105,'sine',.043,1750)
}
function tick(dt){
 simulate(dt);Crisis.tick(dt);stepPose(g,dt);stepCourier(g,dt);Momentum.step(dt)
}
function simulate(dt){
 Career.progress(dt);g.signature=Math.max(0,(g.signature||0)-dt);
 for(let i=0;i<7;i++)g.cooldowns[i]=Math.max(0,g.cooldowns[i]-dt);
 if(g.power&&(g.power.left-=dt)<=0)g.power=null;

 g.draft=Math.max(0,g.draft-dt);
 if(g.online&&performance.now()<g.goAt)return;
 clock+=dt;fireClock(dt);
 if(!g.practice&&g.track!==routeFor(g.m)){chooseCourse(routeFor(g.m));Crisis.plan();updateTeam()}
 g.hookDelay=Math.max(0,g.hookDelay-dt);
 if(!g.practice||g.started||g.online)g.time+=dt;g.cut=Math.max(0,g.cut-dt);
 if((noticeT-=dt)<=0||g.hook?.tutorial)$('notice').style.opacity=0;
 g.stun=Math.max(0,g.stun-dt);g.shield=Math.max(0,g.shield-dt);
 if(g.cam<.5)g.x*=Math.exp(-dt*4.5);else g.x+=clamp(-dt*6.8,g.lane-g.x,dt*6.8);
 g.turn+=(0-g.turn)*Math.min(1,dt*9);
 traceRace();
 if(g.room){Rooms.step(dt);if(g.freeze>0)return}if(g.wall){climb(dt);return}
 const cruise=g.practice?10:rollingSpeed(g.m);
 const paceBonus=g.power?[1,1.12,1.08,1.19,1.35,1.22,1.2][g.power.id]:1;
 const targetSpeed=drive(dt,cruise*paceBonus*firePace()*(1+.30*g.rush)*(g.stun>0?1-.65*Math.min(1,g.stun/.62):g.onDeck?(g.canal?1.52:1.25)*(g.runner===1?1.08:1):1));
 const before=lapAt(g.m);
 if(g.recoil>0){
  g.speed=-19*(g.recoil/.24);g.recoil=Math.max(0,g.recoil-dt)
 }else{
  const bonus=g.draft>0?1+.10*Math.min(1,(.70-g.draft)/.07,g.draft/.16):1;
  advance(dt,clamp(-21*firePace()*paceBonus,targetSpeed,21*firePace()*paceBonus)*bonus)
 }
 if(g.cam===0)Routes.flow(dt);
 if(g.time<g.wallRunUntil&&!g.hook&&!g.tunnel&&g.speed>0&&!g.dives&&g.action!=='s')g.speed=Math.max(g.speed,37-7*(1-(g.wallRunUntil-g.time)/.84));
 if(g.time<g.trippedUntil&&!g.hook&&g.speed>0)g.speed*=.56;
 if(g.classic&&g.time<g.dragUntil&&g.speed>0)g.speed*=.49;
 g.m+=dt*g.speed;Routes.choose(before);if(!g.tunnel)Realms.pace(dt,before);
 const zone=!g.tunnel&&Routes.lifts().find(w=>before<w.a&&lapAt(g.m)>=w.a&&lapAt(g.m)<w.b);
 if(zone&&g.time<g.phaseUntil){g.m+=(zone.b-lapAt(g.m))*STRETCH;resetMotion();g.carry=32;g.action='';notify('灰雾穿墙',.66)}else if(zone||before<708&&lapAt(g.m)>=708&&lapAt(g.m)<744){
  g.m+=((zone?.a??708)-lapAt(g.m))*STRETCH;g.express=null;g.onDeck=false;g.action='';resetMotion();
  g.runStats.streak=0;g.wall={since:g.time,clean:true,zone,n:0,moving:false,u:0};g.socket=null;$('notice').style.opacity=0;g.drive=g.speed=g.idle=0;g.bend=null;g.facing=1;
  noticeT=0;$('notice').style.opacity=0;
  return
 }
 if(before>=744&&before<750&&lapAt(g.m)<744){g.m+=(744-lapAt(g.m))*STRETCH;g.speed=g.drive=g.carry=0;g.hook=null}
 if(before<240&&lapAt(g.m)>=240&&before>200)notify('自动转弯 · 继续摆荡',.9);
 extendRun();
 collect(dt);
 const prevCam=g.cam;
 g.cam=cameraAt(g.mode,g.m);
 if((g.cam>=.5)!==(prevCam>=.5)){
  controls();noticeT=0;
  if(g.cam<.5)g.lane=0;
  sound(440,.28,'sine',.04,660);
 }
 g.idle=clamp(0,(g.idle||0)+(g.cam===0&&Math.abs(g.speed)<.25&&!g.lift&&!g.action?6:-14)*dt,1);
 g.runBlend=(g.runBlend||0)+(Math.min(1,Math.abs(g.speed)/18)-(g.runBlend||0))*(1-Math.exp(-dt*10));
 g.step+=dt*2*Math.PI*(1.22+Math.abs(g.speed)*.042)*Math.min(1,Math.abs(g.speed)/3);
 circuitStep(dt);flight(dt);
 if(g.cam===0){
  const gate=gates[g.testGate];
  if(gate&&lapAt(g.m)>=gate.d){if(!g.tunnel)perfectTest(gate.jump,lapAt(g.m)-gate.d);g.testGate++}
 }
 if((g.hookHeld||g.time<g.autoAim)&&!g.express&&!g.hookDelay&&(lapAt(g.m)<695||lapAt(g.m)>744)&&g.cam===0&&!g.hook&&!g.dives&&!g.waitKey&&(g.onDeck||g.lift<2.26)&&g.vy<=.7&&g.speed>1)attach();
 const r=g.rows[g.row];
 if(g.cam<.5)return;
 if(r&&g.m>=r.m-1.2){
  const type=r.slots[Math.round(g.x)+1],thing=HAZARDS[type];
  const safe=g.onDeck||thing&&(thing.jump?g.action==='w'&&!g.dives:(g.action==='s'||g.dives||g.lift>thing.ratio+.1));
  const covered=r.pair&&g.clearedPair===r.pair&&g.clearedLane===Math.round(g.x)&&g.clearedJump===thing?.jump;
  const hit=thing&&!safe&&!covered;
  if(!hit&&thing&&r.first){g.clearedPair=r.pair;g.clearedLane=Math.round(g.x);g.clearedJump=thing.jump}
  if(!hit)Crisis.credit(2.5);
  if(thing&&!hit)perfectTest(thing.jump,g.m-r.m+1.2);else g.dodge=null;
  r.done=true;g.row++;
  if(!hit&&(thing||Math.abs(g.turn)>.09&&r.slots.includes('.')&&r.slots!=='...'))earnHeat(10);
  if(hit&&g.shield<=0&&g.power?.guard){g.power.guard=false;notify('先遣令 · 挡下一击',.9);return}
  if(hit&&g.shield<=0&&g.fire.ring<=0&&g.fire.screen>0){
   g.fire.screen=0;notify('火幕挡下了一次撞击',1);sound(180,.11,'triangle',.04,75);return
  }
  if(hit&&g.shield<=0&&g.fire.ring<=0){
   if(fireUser())g.fire.heat=Math.max(0,g.fire.heat-20);
   if(Crisis.rescue())return;
   crash(type);return
  }else if(type!=='.'){sound(680,.09,'sine',.035,950)}
 }
}
function frame(now){
 if(state==='playing'&&Options.skip(now)){requestAnimationFrame(frame);return}
 const elapsed=Math.max(0,(now-last)/1000);let dt=Math.min(elapsed,.12);last=now;
 if(state==='defeat'){
  g.defeatAge+=dt;view.draw(g,clock);Crisis.effect(view);
  if(g.defeatAge>=1.12)finish()
 }else if(state==='playing'&&g.scene){
  g.scene.age+=g.scene.capture?dt:elapsed;
  if(!g.scene.opening){
   if(g.scene.stone){
    const t=g.scene.age;g.step+=dt*10;
    if(t>=2.48&&!g.scene.blast){g.scene.blast=true;sound(560,.36,'triangle',.08,58)}
    if(t>=5&&!g.scene.stomp){g.scene.stomp=true;sound(115,.2,'sine',.07,36)}
   }else if(g.scene.capture){
    const t=g.scene.age;
    g.step+=dt*(10.5-9.6*eased((t-.48)/.75)+12*eased((t-2.8)/.75)-2.4*eased((t-4.4)/1.6));
    if(t>=.84&&!g.scene.grab){g.scene.grab=true;sound(155,.11,'triangle',.047,62)}
    if(g.scene.from===1&&t>=3.95&&!g.scene.impact){g.scene.impact=true;sound(98,.22,'triangle',.075,32)}
    if(t>=3.06&&!g.scene.snap){g.scene.snap=true;sound(215,.14,'triangle',.05,58);sound(92,.18,'sine',.038,38,.06)}
   }else g.step+=dt*(11-7*Math.exp(-((g.scene.age-5.5)**2)));
   if(g.hook)detach();
   if(g.action||g.lift||g.duck){motion(dt);if(g.onDeck&&!g.action)g.lift=bridge(g.m)}
   g.flow*=Math.exp(-dt*5);g.rise*=Math.exp(-dt*5);g.carry=0
  }
  view.chase(g);
  if(g.scene.age>=g.scene.duration)endScene()
 }else if(state==='playing'){
  if(tagTick(dt)){Crisis.hud();view.draw(g,clock);syncScore();requestAnimationFrame(frame);return}
  dt*=ReleaseGuide.rate(g);
  if(g.online)dt=Math.min(dt,Math.max(0,(now-g.goAt)/1000));
  const dtFrame=dt;
  while(dt>1e-6&&state==='playing'){const t=Math.min(1/100,dt);tick(t);dt-=t}
  if(state==='playing')pursuitTick(dtFrame);
  if(g.online&&state==='playing'){if(g.room)Rooms.frame();else Duel.frame()}refresh();view.draw(g,clock);Crisis.effect(view);Talent.frame(view);Studio.frame(now);
 }
 syncScore();
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame);
function home(){
 Rooms.close();Duel.close();if(g&&!g.online)save();

 if(g?.scene)endScene();
 
 state='home';lobby();modal='';ui.panel.hidden=true;ui.home.hidden=false;ui.hud.hidden=true;ui.canvas.hidden=true;$('flash').style.opacity=0
}
function dialog(type,title,label,canClose,buttons){
 
 modal=type;ui.panel.hidden=false;$('heading').textContent=title;$('eyebrow').textContent=label;
 $('body').replaceChildren();$('actions').replaceChildren();$('closeDialog').hidden=!canClose;
 for(const [label,f,css] of buttons){const b=document.createElement('button');b.textContent=label;b.className=css;b.onclick=f;$('actions').append(b)}
 $('panel').scrollTop=0
}
// A collision stops simulation before any further pickups or score changes.
function crash(type){
 g.life=0;g.hits++;g.stun=0;swipe=null;$('notice').style.opacity=0;
 sound(140,.35,'triangle',.16,38);sound(76,.3,'sine',.18,31);
 clearKeys();finish();syncScore()
}
function backgroundPause(){pause()}

function pause(){
 if(g?.online){clearKeys();g.hookHeld=false;detach();return}
 clearKeys();
 if(state!=='playing')return;
 g.hookHeld=false;detach();state='paused';swipe=null;
 dialog('pause','暂歇片刻','正在播放 · '+recordings[nowPlaying][1],true,[['回到首页',home,'soft'],['重新跑',()=>g.drill?start('drill',g.drill):start(g.classic?'classic':g.practice?'practice':g.teamRun?'team':g.mode),'teal'],['继续',resume,'red']]);
 $('body').innerHTML='<b>'+Math.floor(g.m)+' 米　'+format(g.time+g.penalty)+'</b><p>向上滑或按 W 跳过地面障碍<br>下滑或按 S 立即断绳、快落接滑铲<br>方向键或 A / D '+(g.cam<.5?'自动跑，A 减速、D 加速<br>金色跳板自动起跳，按 S 滑过或快落<br>按住钩索可自动等待下一段横梁。绳子闪金光时松手，连续精准松钩最多加速五次<br>下坡按 S 俯冲，坡底借惯性飞跃。蹬墙每跳重按 W + 方向，可在空中预按<br>精准松钩、登上高架、主动蹬墙各得一章':'切换山道')+'</p>'
 const tips=document.createElement('p');
 tips.textContent='动画期间 E 跳过 · 跑动中 E 使用技能。'+['炎王可按 R 释放焚天。','万物生长 · 藤蔓托举并加速。','灰雾降临 · 保护 2.6 秒。','超频领域 · 强化钩索和跑速。','逐风极境 · 提速 35%。','先遣令 · 提速并抵挡一次撞击。','力量宝石 · 清除前方 32 米障碍。'][skillId()];
 $('body').append(tips);Options.panel();
 if(g.classic)Options.button($('body'),'结束并结算',()=>{
   state='trained';dialog('trained',courses[g.track],g.laps+' 圈完成 · '+Math.floor(g.laps*1440+lapAt(g.m)*STRETCH)+' 米',false,[['大厅',home,'soft'],['换地图',()=>selectRace(),'teal'],['再跑一次',()=>start('classic'),'red']]);
   $('body').textContent='总计 '+format(g.time)+(g.fastest?' · 最快单圈 '+g.fastest.toFixed(2)+' 秒':' · 未完成首圈');Momentum.report();Studio.add()
  });
 const crisis=Crisis.status();Crisis.hud();
 if(crisis){const msg=document.createElement('p');msg.textContent=crisis.main+'｜'+crisis.sub;$('body').append(msg)}
 if(g.classic&&!g.scene)Options.button($('body'),'提前追上下一位',()=>{resume();relay(true)});
 if(g.practice||g.teamRun){if(fireUser()){
 const guide=document.createElement('p');guide.textContent='炎王 · 精准松钩 +12，蹬墙 +8，躲障 +10，快落滑铲 +8，登高架 +15。E 地面聚拢、空中延伸、滑铲展开。满焰提速 15%，R 释放焚天，碰拳传递剩余保护。';$('body').append(guide)
 }if(g.portrait===1)$('body').firstChild.after(' · 点头像或按 1–5 指定角色，Q 顺序换人');return}
 if(g.drill||g.event)return;
 const skip=document.createElement('button');
 skip.className='teal';skip.textContent='切换追逐角色  ▷';
 skip.style.cssText='margin:6px auto;padding:9px 20px';
 skip.onclick=()=>{resume();if(g.scene)endScene();relay(true)};
 $('body').append(skip)
}
function resume(){if(state==='paused'){state='playing';modal='';ui.panel.hidden=true;arm();syncScore();last=performance.now()}}
function compare(a,b){return b.m-a.m||a.time-b.time}
function finish(){
 if(g.drill){Crisis.result(false);return}
 if(state==='finished')return;
 if(g.classic){state='trained';dialog('trained','世界毁灭追上了你',courses[g.track]+' · '+g.laps+' 圈 · '+Math.floor(g.laps*1440+lapAt(g.m)*STRETCH)+' 米',false,[['大厅',home,'soft'],['换地图',()=>selectRace(),'teal'],['再跑一次',()=>start('classic'),'red']]);$('body').textContent='跳过碎石，滑过横梁。长按钩索或连续蹬墙拉开距离。';Momentum.report();Studio.add();return}
 state='finished';$('notice').style.opacity=0;
 const mode=g.mode,t=+(g.time+g.penalty).toFixed(2),entry={m:Math.floor(g.m),time:t,nick:scores.nick,date:new Date().toLocaleDateString('zh-CN')};
 const table=scores[mode];table.push(entry);table.sort(compare);table.splice(10);balance();
 const rank=table.indexOf(entry)+1;
 save();
 dialog('result',g.loss||'本次征程',g.survival?'五人接力 · 全队生存':MODES[mode]+' · '+'山道挑战',false,[['首页',home,'soft'],['排行榜',()=>rankings(mode),'teal'],['再跑一次',()=>start(g.teamRun?'team':mode),'red']]);
 drawResult(entry,rank);Momentum.report();Season.earn();Talent.podium();Studio.add();
 if(g.failure){const retry=document.createElement('button');retry.className='teal retryDrill';retry.textContent='单练这项危机';retry.onclick=()=>start('drill',g.failure);$('body').prepend(retry);const tip=document.createElement('p');tip.textContent={2:'超过 27 米追丢目标。下一次用钩索缩小距离。',3:'碎石追上了你。贴墙后交替按方向和跳跃。',4:'道路在脚下断裂。长按钩索可以甩开裂缝。',5:'五人全部出局。下次试试提前碰拳换人。',7:'灭霸完成蓄力。用加速、闪避或钩索追上他。'}[g.failure];$('body').prepend(tip)}
}
function drawResult(entry,rank){
 const summary=$('body');
 summary.innerHTML='<div class="stats"><div>跑过距离<b>'+entry.m+' 米</b></div><div>总用时<b>'+format(entry.time)+'</b></div><div>金币<b>'+g.coins+'</b></div></div><p class="best">'+(rank?'本模式第 '+rank+' 名':'本次未进入前十')+'</p>';
 if(rank){
  const lb=document.createElement('label'),input=document.createElement('input');
  lb.className='name';lb.textContent='榜上昵称';input.maxLength=10;input.value=entry.nick;input.placeholder='登山客';input.autocomplete='off';
  input.oninput=()=>{scores.nick=entry.nick=input.value.trim()||'登山客';save()};lb.append(input);summary.append(lb);
 }
 const p=document.createElement('p');p.className='note';p.textContent=stored?'成绩已保存在本机，修改昵称会自动保存。':'浏览器未开放存储，成绩仅在本次打开时保留。';
 summary.append(p);
 const feedback=document.createElement('div');feedback.className='feedback';
 feedback.innerHTML='<label for="opinion">试玩感受</label><textarea id="opinion" rows="2" maxlength="480" placeholder="哪里最好玩？镜头切换、操作或难度有什么可以改进的？"></textarea><button type="button" id="copyReply">复制试玩反馈</button><div role="status" class="note">复制后请粘贴发给邀请你的人，意见不会自动发送。</div>';
 summary.append(feedback);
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
function rankings(mode){
 
 const prev=state==='finished'&&modal==='result'?{body:Array.from($('body').childNodes),buttons:Array.from($('actions').childNodes),heading:$('heading').textContent,label:$('eyebrow').textContent}:null;
 function close(){if(prev){dialog('result',prev.heading,prev.label,false,[]);$('body').append(...prev.body);$('actions').append(...prev.buttons)}else home()}
 dialog('rank','本机排行榜','松风岭 · 前十名',true,[['返回',close,'teal']]);
 const tabs=document.createElement('div');tabs.className='tabs';const area=document.createElement('div');
 $('body').append(tabs,area);
 function show(which){
  Array.from(tabs.children).forEach(b=>b.classList.toggle('active',b.dataset.tab===which));
  area.innerHTML='';
  if(!scores[which].length){area.innerHTML='<p style="padding:25px 0">山道还没有足迹<br>来留下第一条成绩吧</p>'}
  else{
   const t=document.createElement('table');
   t.innerHTML='<thead><tr><th>名次</th><th>昵称</th><th>距离</th><th>用时</th><th>日期</th></tr></thead>';
   const body=t.createTBody();
   scores[which].forEach((e,i)=>{const r=body.insertRow();[i+1,e.nick,e.m+' 米',format(e.time),String(e.date).replace(/^\d{4}\//,'')].forEach(s=>r.insertCell().textContent=s)});
   area.append(t);
  }
  const p=document.createElement('p');p.className='note';p.textContent='距离优先，同距离用时短者在前。每局一条命。'+(stored?'':' 当前记录仅本次有效。');area.append(p)
 }
 for(const [id,name] of Object.entries(MODES)){const b=document.createElement('button');b.textContent=name;b.dataset.tab=id;b.onclick=()=>show(id);tabs.append(b)}
 show(mode)
}
$('pause').onpointerdown=e=>{if(e.pointerType==='touch'){e.preventDefault();pause()}};
$('pause').onclick=()=>g?.online?(g.room?Rooms.leave():Duel.leave()):pause();
$('ranks').onclick=()=>rankings(lastMode);
$('closeDialog').onclick=()=>{if(modal==='shop')home();else if(modal==='pause')resume();else if(modal==='rank')$('actions').firstChild.click()};
function selectRace(fun=false){
 fun=fun===true;
 if(state==='trained')home();
 dialog('shop',fun?'娱乐模式':'经典模式',fun?'选择跑者  /  追逐与接力':'选择跑者  /  横版无限跑圈',true,[]);
 const row=document.createElement('div'),info=document.createElement('p');
 row.className='squad';$('body').append(row,info);
 function choose(i){
  selectedRunner=i;
  Array.from(row.children).forEach((b,n)=>b.setAttribute('aria-pressed',n===i));
  info.textContent=squad[i]+' · '+Career.label({portrait:1,runner:i})+' · '+passives[i]
 }
 squad.forEach((name,i)=>{
  const b=document.createElement('button'),art=document.createElement('canvas');
  art.width=456;art.height=738;const label=document.createElement('span');label.textContent=name;b.append(art,label);b.onclick=()=>choose(i);row.append(b);
  paintRunner(art.getContext('2d'),{runner:i,portrait:1,step:.4,turn:0,idle:.86},79,225,190,0,0,0)
 });
 choose(selectedRunner);Talent.animate(row);

 if(fun){
  const box=document.createElement('div');box.className='funGrid';
  box.innerHTML='<button class="red" id="chaseRun">竖版追逐</button><button class="teal" id="tagRun">五人接力</button><div class="raceHelp">竖版起跑，途中切换横版。左右换道，上跳下滑。</div>';
  $('body').append(box);$('chaseRun').onclick=()=>start('endless');$('tagRun').onclick=()=>start('team');return
 }
 const blurb=document.createElement('small');blurb.className='realmTip';$('body').append(blurb);
 const grid=document.createElement('div');grid.className='funGrid';$('body').append(grid);
 grid.innerHTML='<div class="trackSwitch"><button aria-label="上一条赛道">‹</button><b aria-live="polite"></b><button aria-label="下一条赛道">›</button></div><button class="red" id="soloRun">开始跑圈</button><button class="teal" id="randomRun">随机地图</button><div class="raceHelp">每圈 1440 米 · 自动开始下一圈，暂停可结算<br>逃离崩塌，跳碎石、滑横梁。交替预按 WD、WA 连跳出塔加速。岔口按 S 或点滑行进下层，跳跃穿环加速。</div>';
 const change=delta=>{
  selectedTrack=(selectedTrack+delta+courses.length)%courses.length;
  blurb.textContent=Realms.data[selectedTrack-3]?.[1]||['林间索道 · 连坡飞越','多层立交 · 连环蹬墙','移动货台 · 吊轨快线'][selectedTrack];grid.querySelector('b').textContent=courses[selectedTrack]+medal(selectedTrack)+' · '+(selectedTrack+1)+' / '+courses.length
 };
 grid.querySelectorAll('.trackSwitch button').forEach((b,i)=>b.onclick=()=>change(i?1:-1));change(0);
 $('randomRun').onclick=()=>change(1+Math.floor(Math.random()*(courses.length-1)));
 if(navigator.maxTouchPoints)grid.querySelector('.raceHelp').textContent='长按钩索逃离崩塌。跳过碎石，滑过横梁。方向和跳跃同时按可蹬墙，连跳出塔加速。暂停可提前追上下一位。';
 $('soloRun').onclick=()=>start('classic')
}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>b.dataset.mode==='race'?Rooms.menu():selectRace(b.dataset.mode==='fun'));
document.querySelectorAll('[data-dir]').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);steer(e.pointerId,b.dataset.dir);action(b.dataset.dir)};
 if(['a','d'].includes(b.dataset.dir))b.onpointermove=e=>{
  if(state!=='playing'||!g.wall||!held.has(e.pointerId)||!b.hasPointerCapture(e.pointerId))return;
  const pad=b.parentElement.getBoundingClientRect(),dx=e.clientX-pad.left-pad.width/2;
  if(Math.abs(dx)<4||Math.sign(dx)===held.get(e.pointerId))return;
  const dir=dx<0?'a':'d';steer(e.pointerId,dir);action(dir)
 };
 b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>releaseDir(e.pointerId);b.onclick=e=>{if(e.detail===0)action(b.dataset.dir)}});
bindHook();
window.addEventListener('keydown',e=>{
 if(e.target.matches('input,textarea,select')||modal==='rooms')return;
 if(state==='playing'&&g.items&&e.code==='KeyF'&&!e.repeat){Rooms.use();return}
 if(state==='playing'&&g.scene&&(e.code==='KeyE'||e.code==='Space'||e.code==='KeyX')){
  e.preventDefault();if(e.code==='KeyE'&&!e.repeat)endScene();return
 }
 if(e.code==='Space'&&state==='playing')e.preventDefault();
 if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
 if(state==='playing'&&e.code==='KeyE'&&!fireUser()){e.preventDefault();special();return}
 if(state==='playing'&&fireUser()&&(e.code==='KeyE'||e.code==='KeyR')){
  e.preventDefault();castFire(e.code==='KeyR');return
 }
 if(state==='playing'&&(g.teamRun||g.practice)&&!g.online&&!e.metaKey&&!e.ctrlKey&&(e.code==='KeyQ'||/^(Digit|Numpad)[1-5]$/.test(e.code))){
  e.preventDefault();requestTag(e.code==='KeyQ'?Crisis.alive(g.pending??g.runner):Number(e.code.slice(-1))-1);return
 }
 if(e.code==='Escape'||e.code==='KeyP'){
  if(state==='playing'){if(g.online)(g.room?Rooms.leave():Duel.leave());else pause()}else if(modal==='pause'||modal==='rank'||modal==='shop')$('closeDialog').click();return
 }
 const k=({KeyX:'hook',KeyZ:'w',KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d',ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a',ArrowRight:'d',Space:g?.cam<=.001?'hook':'w'})[e.code];
 if(k&&state==='playing'){e.preventDefault();steer(e.code,k);action(k)}
});
ui.canvas.onpointerdown=e=>{
 if(state!=='playing')return;swipe={x:e.clientX,y:e.clientY,id:e.pointerId};
 ui.canvas.setPointerCapture(e.pointerId)
};
function gesture(e){
 if(!swipe||e.pointerId!==swipe.id)return;
 const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;
 if(Math.max(Math.abs(dx),Math.abs(dy))>=Math.max(16,Math.min(34,Math.min(innerWidth,innerHeight)*.045))){
  action(Math.abs(dx)>Math.abs(dy)?dx<0?'a':'d':dy<0?'w':'s');swipe=null
 }
}
ui.canvas.onpointermove=gesture;ui.canvas.onpointerup=e=>{gesture(e);swipe=null};ui.canvas.onpointercancel=()=>swipe=null;
document.addEventListener('visibilitychange',()=>{if(document.hidden){backgroundPause();}});
window.addEventListener('blur',backgroundPause);
function shop(){
 dialog('shop','角色与商店','持有 '+scores.gold+' 金币',true,[['返回首页',home,'teal']]);
 Career.store();Season.store();Options.panel();
 const grid=document.createElement('div');grid.className='skinGrid';$('body').append(grid);
 SKINS.forEach((outfit,id)=>{
  const cell=document.createElement('div'),preview=document.createElement('canvas'),btn=document.createElement('button');
  const own=scores.skins.includes(id),on=scores.worn===id,canBuy=scores.gold>=outfit.price;
  preview.width=260;preview.height=232;
  cell.className='outfit'+(on?' selected':'');grid.append(cell);
  const ctx=preview.getContext('2d');
  ctx.fillStyle='#59432824';ctx.beginPath();ctx.ellipse(129,211,70,9,0,0,Math.PI*2);ctx.fill();
  if(id===4)Athlete.draw(ctx,{runner:4,pose:Gait.exchange(null,.44,0,true)},130,212,181);
  else paintRunner(ctx,{step:.86,turn:0,action:'',skin:id},124,209,188,.04,0,0);
  const label=document.createElement('b');label.textContent=outfit.name;
  btn.textContent=on?'已穿戴':own?'穿戴':canBuy?outfit.price+' 金币兑换':'还差 '+(outfit.price-scores.gold)+' 金币';
  btn.disabled=on||(!own&&!canBuy);
  btn.onclick=()=>{
   if(!scores.skins.includes(id)){
    if(scores.gold<outfit.price)return;
    scores.gold-=outfit.price;scores.skins.push(id);
   }
   scores.worn=id;save();balance();arm();sound(620,.24,'sine',.06,930);shop()
  };
  cell.append(preview,label,btn)
 });
 const p=document.createElement('p');p.className='note';p.textContent=stored?'沿途拾取金币，兑换后自动穿戴。所有模式通用。':'当前浏览器限制存储，皮肤与金币仅本次有效。';$('body').append(p)
}
$('shop').onclick=shop;$('itemBtn').onclick=Rooms.use;



if(location.hash==="#tracks")selectRace();
if(/^#room=\d{6}$/.test(location.hash))Rooms.menu(location.hash.slice(6));
