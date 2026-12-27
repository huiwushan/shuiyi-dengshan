
'use strict';
const $=id=>document.getElementById(id);
const ui={home:$('home'),hud:$('hud'),panel:$('overlay'),canvas:$('world'),voice:$('voiceTrack')};
const SKINS=[
 {name:'松岭戎装',price:0,colors:['#38381e','#736a36','#a08b44','#67582b','#414524'],scarf:''},
 {name:'丹霞逐日',price:18,colors:['#541f1c','#a72d1d','#ef7740','#7a241b','#431e18'],scarf:'#ffb83c'},
 {name:'苍蓝疾风',price:45,colors:['#102534','#1d5069','#498c9b','#223959','#142637'],scarf:'#78e3df'},
 {name:'雪峰金甲',price:80,colors:['#827056','#f6e4b9','#fffef5','#c89a52','#aa751e'],scarf:'#d13819'}
];
const MODES={endless:'无尽'};
function daylight(m){
 const phase=m%800,light=Math.cos(phase*Math.PI/400);
 return {night:eased((.32-light)/.91),warm:Math.pow(1-light*light,3),
  label:light>.4?'白天':light<-.4?'黑夜':phase<400?'黄昏':'黎明'}
}
function rollingSpeed(m){return Math.min(18,8+m/100)}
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
function balance(){$('balance').textContent=scores.gold;const best=scores.endless[0]?.m;$('bestRun').textContent=best?'最佳 '+best+' 米':'挑战最远距离'}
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
const recordings=[['yang21','夏阳阳 · 原唱',1,'夏阳阳'],['summit21','徐州会议 · 影视混音',0,'蒋介石'],['zhuxian','灭霸 · 诛仙台（DJosama）',2,'灭霸']];
const audioRoot='../';
let playingScore=false,nowPlaying=-1,misses=0;
function nextRecording(){
 nowPlaying=(nowPlaying+1)%recordings.length;
 scoreTrack.src=audioRoot+recordings[nowPlaying][0]+'.mp3';
 if(playingScore)scoreTrack.play().catch(()=>{})
}
function stationChange(opening=false){
 const active=recordings[nowPlaying],old=g.portrait;
 if(!opening){g.idle=0;g.drive=0;g.waitKey=0}
 g.portrait=active[2];g.previous=g.portrait;g.cut=0;
 g.scene={opening,from:opening?1:old,to:opening?0:g.portrait,age:0,duration:10};
 ui.hud.classList.add('cutscene');$('skipShot').hidden=false;
 $('notice').style.opacity=0;wind(0)
}
function endScene(){
 if(!g?.scene)return;
 const opening=g.scene.opening;g.scene=null;
 if(opening&&!reduceMotion.matches)ui.canvas.animate([{opacity:.25},{opacity:1}],{duration:250});
 ui.hud.classList.remove('cutscene');$('skipShot').hidden=true;
 if(!opening)g.shield=Math.max(g.shield,1.15);
 notify(opening?'操控夏阳阳 · 追上蒋介石':'现在操控 · '+recordings[nowPlaying][3],1.2);
 last=performance.now()
}
$('skipShot').onclick=endScene;
function relay(){
 if(!g||state!=='playing')return;
 nextRecording();stationChange()
}
scoreTrack.onplaying=()=>{misses=0};
scoreTrack.onended=relay;
scoreTrack.onerror=()=>{if(++misses<recordings.length&&state==='playing')relay()};
const lounge=new Audio('lobby.mp3');
lounge.loop=true;lounge.volume=.64;
function lobby(){
 if(state!=='home'||document.hidden||!scores.sound||!ui.voice.paused){lounge.pause();return}
 if(lounge.paused)lounge.play().catch(()=>{})
}
ui.voice.onplay=()=>lounge.pause();
ui.voice.onpause=lobby;
document.addEventListener('visibilitychange',lobby);
function syncScore(reset=false){
 if(reset)lounge.pause();
 const desired=state==='playing'&&!document.hidden;
 if(reset){nowPlaying=-1;misses=0;playingScore=false;nextRecording()}
 if(!reset&&desired===playingScore)return;
 playingScore=desired;
 if(desired)scoreTrack.play().catch(()=>{});
 else scoreTrack.pause()
}
document.addEventListener('visibilitychange',()=>syncScore());
function retryTrack(){
 if(state==="home")lobby();
 if(playingScore&&scoreTrack.paused&&!scoreTrack.error)scoreTrack.play().catch(()=>{})
}
document.addEventListener('pointerdown',retryTrack);
document.addEventListener('pointerup',retryTrack);
document.addEventListener('click',retryTrack);
document.addEventListener('keydown',retryTrack);
function showSound(){
 scoreTrack.muted=!scores.sound;lobby();
 if(!scores.sound)wind(0);
 for(const b of document.querySelectorAll('.soundbtn')){
  b.querySelector('use').setAttribute('href',scores.sound?'#sound':'#muted');b.setAttribute('aria-label',scores.sound?'关闭音效':'打开音效')
 }
}
showSound();
document.querySelectorAll('.soundbtn').forEach(b=>b.onclick=()=>{scores.sound=!scores.sound;save();showSound();arm();sound(580)});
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
const LEG=240,LAP=960,PERIOD=LEG+LAP+60;
function lapAt(m){return m%PERIOD-LEG-30}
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
function coursePoint(s){
 // The two half turns connect the upper and lower straights at matching tangents.
 s=(s%LAP+LAP)%LAP/2;
 const a=(s%240-108)*Math.PI/24;
 if(s>=108&&s<132)return [216+15.28*Math.sin(a),3.1*(1-Math.cos(a))];
 if(s>=348&&s<372)return [-216-15.28*Math.sin(a),3.1*(1+Math.cos(a))];
 const low=s>=132&&s<348,x=low?240-s:s>348?s-480:s;
 const hill=profile(low?subwayProfile:s>=372?towerProfile:skylineProfile,s*2);
 return [2*x,(low?6.2:0)+hill]
}
const spans=[[17,42,1.08],[49,78,1.55],[87,129,2.04],[144,175,1.1],[181,207,1.66],
 [279,320,1.16],[328,355,1.84],[372,405,1.32],[437,468,1.08],[474,506,1.73],[526,565,2.16],[582,612,1.14],[622,650,1.63],[659,686,2.1],
 [758,792,1.08],[801,826,1.58],[834,869,2.04],[880,904,1.14],[910,940,1.74]];
function bridge(m){
 const d=lapAt(m);
 for(const [a,b,h] of spans)if(d>=a&&d<b)return h;
 return 0
}
const held=new Map();
function steer(id,k){
 if(state==='playing'&&(k==='a'||k==='d'))held.set(id,k==='a'?-1:1)
}
function releaseDir(id){if(held.delete(id)&&g)g.waitKey=0}
window.addEventListener('keyup',e=>releaseDir(e.code));
window.addEventListener('blur',()=>held.clear());
function way(d){return d>=240&&d<720?-1:1}
function drive(dt,cruise){
 const d=lapAt(g.m),manual=d>=0&&d<LAP;
 if(!manual){g.drive=0;g.facing=1;g.bend=null;return cruise}
 const key=Array.from(held.values()).at(-1)||0;
 // Latch the approach direction through a hairpin until the key changes.
 const corner=Math.abs(d-240)<17?240:Math.abs(d-720)<17?720:0;
 if(!corner)g.bend=null;
 if(corner&&(!g.bend||!key||key===way(d)&&way(d)!==g.bend))g.bend=way(d);
 let intent=key*(g.bend||way(d));
 if(g.waitKey&&g.waitKey!==key)g.waitKey=0;
 if(g.waitKey)intent=0;
 if(intent&&!g.hook)g.facing=intent;
 const slope=coursePoint(d+1)[1]-coursePoint(d)[1];
 const target=intent*cruise*(1+clamp(-.12,slope*intent*1.55,.28));
 const accel=(g.lift&&!g.onDeck?19:intent?39:49)*dt;
 g.drive=(g.drive||0)+clamp(-accel,target-(g.drive||0),accel);
 return g.drive
}
function circuitStep(dt){
 const x=lapAt(g.m);
 if(x>=0&&x<LAP&&g.lapStart==null){
  g.lapStart=g.time;g.airTime=0;
  notify('按住 D 或右箭头起跑 · 空格摆荡',1.4)
 }
 if(g.lapStart!=null&&g.hook)g.airTime+=dt;
 if(x>=LAP&&g.lapStart!=null){
  const time=g.time-g.lapStart;
  g.lapStart=null;
  notify('完圈 '+time.toFixed(2)+' 秒 · '+'摆荡 '+g.airTime.toFixed(1)+' 秒',1.55);
  sound(840,.25,'sine',.055,1230)
 }
 const h=bridge(g.m),before=g.lift;
 if(g.onDeck&&(g.hook||g.action==='w'))g.onDeck=false;
 if(g.onDeck&&(!h||g.action==='s')){
  g.onDeck=false;g.action='w';g.dives=!!h;g.vy=h?-13:0;g.jumps=1;g.age=0
 }
 motion(dt);
 if(h&&!g.hook&&!g.dives&&g.vy<=0&&before>=h&&g.lift<=h){
  g.lift=h;g.vy=0;g.onDeck=true;g.jumps=0;g.action='';g.age=0
 }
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
   g.prevM=m+16;g.nextM=d+20>=LAP?base+PERIOD+48:m+20;continue
  }
  const ramp=Math.min(1,m/1600);
  const pool=m<90?'RBHCT':m<200?'RLHBTGPCD':'RHLBTPFGCED';
  let type=pick(pool);
  if(g.prevHazard===type)type=pick(pool.replace(type,''));
  g.prevHazard=type;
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
  g.rows.push({m,slots:slots.join('')});
  const safe=slots.indexOf('.');
  const target=back&&safe!==-1&&m>80?safe-1:0;
  for(let p=g.prevM+7;p<m-5;p+=5.9){
   const lane=m-p<22?target:0;
   const bolt=p>=g.nextBolt;
   if(bolt)g.nextBolt=p+110+rng()*61;
   g.drops.push({m:p,l:lane,kind:bolt?'bolt':'coin'})
  }

  g.prevM=m;
  const gap=Math.ceil(31+rng()*5);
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
   g.coins++;scores.gold++;save();balance();g.coinGlow=.25;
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
 document.querySelector('[data-dir=a] span').textContent=side?'左跑':'左移';
 document.querySelector('[data-dir=d] span').textContent=side?'右跑':'右移';
 $('deskhelp').textContent=side?'按住 A / D 跑动　 W 连按二段跳　 S 下落 / 滑行　 X / 空格 摆荡':'A / D  左右换道　 ·　 W  跳跃　 ·　 S  快落 / 滑行　 ·　 Esc  暂停';
}
function start(){
 const mode='endless';
 held.clear();lastMode=mode;state='playing';modal='';arm();stopVoice();syncScore(true);swipe=null;
 g={mode,cam:cameraAt(mode,0),m:0,time:0,penalty:0,life:1,revived:false,shield:0,nextM:34,prevM:0,nextBolt:68,seed:(Math.random()*4294967295>>>0)||1,action:'',age:0,lane:0,x:0,pace:0,
  speed:8,coins:0,boost:0,rush:0,coinGlow:0,skin:scores.worn,step:0,stun:0,hits:0,rows:[],row:0,turn:0,bob:0};
 resetMotion();stationChange(true);
 g.drops=[];extendRun();
 $('endStatus').hidden=false;$('startCount').hidden=true;
 ui.hud.classList.add('marathon');ui.panel.hidden=true;ui.home.hidden=true;ui.hud.hidden=false;ui.canvas.hidden=false;
 controls();
 refresh();view.chase(g);
 noticeT=0;
 sound(330,.2);sound(495,.23,'sine',.05,495,.1);
 last=performance.now();
}
function refresh(){
 showTricks();
 $('runCoins').textContent=g.coins;$('runGold').style.transform='scale('+(1+g.coinGlow*.55)+')';
 $('boost').hidden=g.boost<=0;
 if(g.boost>0)$('seconds').textContent=g.boost.toFixed(1)+' 秒';
 $('meters').textContent=Math.floor(g.m);$('timer').textContent=format(g.time+g.penalty);
 $('progress').style.width=(100*(g.cam<.5?clamp(0,lapAt(g.m)/LAP,1):Math.min(1,(g.m%PERIOD)/LEG)))+'%';
 $('endStatus').textContent=(g.cam<.5?CIRCUIT[lapAt(g.m)<240?0:lapAt(g.m)<720?1:2]:daylight(g.m).label)+' · '+Math.abs(g.speed).toFixed(1)+' 米/秒'
 $('modeLabel').textContent=g.cam>=.5?['左道','中道','右道'][g.lane+1]:(way(lapAt(g.m))>0?'D →':'← A');
 Array.from($('life').children).forEach((el,i)=>el.classList.toggle('lost',i>=g.life));
 $('flash').style.opacity=clamp(0,g.stun*.46,1);
}
function action(k){
 if(g?.scene)return;
 if(state!=='playing')return;
 if(k==='a'||k==='d'){
  const delta=k==='a'?-1:1;
  if(g.cam<.5){return}
  else{g.lane=clamp(-1,g.lane+delta,1);g.turn=(g.lane-g.x)}
  sound(250,.09,'sine',.024,375);return
 }
 actVertical(k);
}
function tick(dt){
 clock+=dt;g.time+=dt;g.cut=Math.max(0,g.cut-dt);
 if((noticeT-=dt)<=0)$('notice').style.opacity=0;
 g.stun=Math.max(0,g.stun-dt);g.shield=Math.max(0,g.shield-dt);
 if(g.cam<.5)g.x*=Math.exp(-dt*4.5);else g.x+=clamp(-dt*6.8,g.lane-g.x,dt*6.8);
 g.turn+=(0-g.turn)*Math.min(1,dt*9);
 const cruise=rollingSpeed(g.m);
 const targetSpeed=drive(dt,cruise*(1+.30*g.rush)*(g.stun>0?1-.65*Math.min(1,g.stun/.62):g.onDeck?1.25:1));
 const before=lapAt(g.m);
 if(g.recoil>0){
  g.speed=-19*(g.recoil/.24);g.recoil=Math.max(0,g.recoil-dt)
 }else advance(dt,Math.min(21,targetSpeed));
 g.m+=dt*g.speed;
 if(before>=0&&before<LAP){
  if(before+dt*g.speed<0){g.m-=lapAt(g.m);g.speed=g.drive=g.carry=0;if(g.hook){detach();g.carry=0}}
  if(g.bend&&way(lapAt(g.m))!==g.bend&&Math.min(Math.abs(lapAt(g.m)-240),Math.abs(lapAt(g.m)-720))>=17){
   g.waitKey=Array.from(held.values()).at(-1)||0;g.bend=null;
   notify(way(lapAt(g.m))>0?'按住 D 向右跑 →':'← 按住 A 向左跑',1.6)
  }
 }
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
 g.step+=dt*2*Math.PI*(1.22+Math.abs(g.speed)*.042)*Math.min(1,Math.abs(g.speed)/3);
 circuitStep(dt);flight(dt);
 const r=g.rows[g.row];
 if(g.cam<.5)return;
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
function frame(now){
 const elapsed=Math.max(0,(now-last)/1000);let dt=Math.min(elapsed,.12);last=now;
 if(state==='countdown'&&!document.hidden){
  g.reentry-=dt;$('startCount').textContent=Math.max(1,Math.ceil(g.reentry));
  if(g.reentry<=0){state='playing';$('startCount').hidden=true;notify('复活成功 · 短暂无敌',1.65);sound(690,.31);dt=0}
 }
 if(state==='playing'&&g.scene){
  g.scene.age+=elapsed;
  if(!g.scene.opening){
   g.step+=dt*(11-7*Math.exp(-((g.scene.age-5.5)**2)));
   if(g.hook)detach();
   if(g.action||g.lift||g.duck){motion(dt);if(g.onDeck&&!g.action)g.lift=bridge(g.m)}
   g.flow*=Math.exp(-dt*5);g.rise*=Math.exp(-dt*5);g.carry=0
  }
  view.chase(g);
  if(g.scene.age>=g.scene.duration)endScene()
 }else if(state==='playing'){
  while(dt>1e-6&&state==='playing'){const t=Math.min(1/100,dt);tick(t);dt-=t}
  refresh();view.draw(g,clock);wind(g.flow<.035?0:g.flow);
 }
 syncScore();
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame);
function home(){
 if(g?.scene)endScene();
 wind(0);
 state='home';lobby();modal='';ui.panel.hidden=true;ui.home.hidden=false;ui.hud.hidden=true;ui.canvas.hidden=true;$('flash').style.opacity=0
}
function dialog(type,title,label,canClose,buttons){
 wind(0);
 modal=type;ui.panel.hidden=false;$('heading').textContent=title;$('eyebrow').textContent=label;
 $('body').replaceChildren();$('actions').replaceChildren();$('closeDialog').hidden=!canClose;
 for(const [label,f,css] of buttons){const b=document.createElement('button');b.textContent=label;b.className=css;b.onclick=f;$('actions').append(b)}
 $('panel').scrollTop=0
}
// A collision stops simulation before any further pickups or score changes.
const film=$('clip');
const movieSource='../reward.mp4';
let verifiedTime=0,filmError=false,viewingRound=0;
function crash(type){
 g.life=0;g.hits++;g.stun=0;swipe=null;$('notice').style.opacity=0;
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
 $('boost').hidden=true;refresh();view.draw(g,clock);
 last=performance.now()
};
$('playAd').onclick=()=>{if(film.paused||filmError)playMovie();else film.pause()};
$('volumeAd').onclick=()=>{film.muted=!film.muted;$('volumeAd').textContent=film.muted?'开声音':'静音'};
$('leaveAd').onclick=()=>{if(state==='watch'){state='choice';leaveMovie();finish()}};
function backgroundPause(){
 wind(0);
 if(state==='watch'){film.pause();$('videoInfo').textContent='视频已暂停，点击继续播放。'}
 else if(state==='countdown'){g.reentry=3}
 else pause()
}

function pause(){
 held.clear();
 if(state!=='playing')return;
 detach();state='paused';swipe=null;
 dialog('pause','暂歇片刻','正在播放 · '+recordings[nowPlaying][1],true,[['回到首页',home,'soft'],['重新跑',()=>start(g.mode),'teal'],['继续',resume,'red']]);
 $('body').innerHTML='<b>'+Math.floor(g.m)+' 米　'+format(g.time+g.penalty)+'</b><p>向上滑或按 W 跳过地面障碍<br>下滑或按 S 立即断绳、快落接滑铲<br>方向键或 A / D '+(g.cam<.5?'长按跑动，松开停下<br>空中再按 W 二段跳，按 S 快速下落<br>按住空格或钩索摆荡，松开飞出，可连续接钩':'切换山道')+'</p>'
 const skip=document.createElement('button');
 skip.className='teal';skip.textContent='切换追逐角色  ▷';
 skip.style.cssText='margin:6px auto;padding:9px 20px';
 skip.onclick=()=>{resume();relay()};
 $('body').append(skip)
}
function resume(){if(state==='paused'){state='playing';modal='';ui.panel.hidden=true;arm();syncScore();last=performance.now()}}
function compare(a,b){return b.m-a.m||a.time-b.time}
function finish(){
 if(state==='finished')return;
 state='finished';$('notice').style.opacity=0;
 const mode=g.mode,t=+(g.time+g.penalty).toFixed(2),entry={m:Math.floor(g.m),time:t,nick:scores.nick,date:new Date().toLocaleDateString('zh-CN')};
 const table=scores[mode];table.push(entry);table.sort(compare);table.splice(10);balance();
 const rank=table.indexOf(entry)+1;
 save();
 dialog('result','本次征程',MODES[mode]+' · '+'山道挑战',false,[['首页',home,'soft'],['排行榜',()=>rankings(mode),'teal'],['再跑一次',()=>start(mode),'red']]);
 drawResult(entry,rank);
}
function drawResult(entry,rank){
 const summary=$('body');
 summary.innerHTML='<div class="stats"><div>跑过距离<b>'+entry.m+' 米</b></div><div>总用时<b>'+format(entry.time)+'</b></div><div>复活<b>'+(g.revived?'1 次':'未使用')+'</b></div></div><p class="best">本局获得 '+g.coins+' 金币　·　'+(rank?'本模式第 '+rank+' 名':'本次未进入前十')+'</p>';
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
 stopVoice();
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
  const p=document.createElement('p');p.className='note';p.textContent='距离优先，同距离用时短者在前。每局最多复活一次。'+(stored?'':' 当前记录仅本次有效。');area.append(p)
 }
 for(const [id,name] of Object.entries(MODES)){const b=document.createElement('button');b.textContent=name;b.dataset.tab=id;b.onclick=()=>show(id);tabs.append(b)}
 show(mode)
}
$('pause').onpointerdown=e=>{if(e.pointerType==='touch'){e.preventDefault();pause()}};
$('pause').onclick=pause;
$('ranks').onclick=()=>rankings(lastMode);
$('closeDialog').onclick=()=>{if(modal==='shop')home();else if(modal==='pause')resume();else if(modal==='rank')$('actions').firstChild.click()};
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>start(b.dataset.mode));
document.querySelectorAll('[data-dir]').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);steer(e.pointerId,b.dataset.dir);action(b.dataset.dir)};
 b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>releaseDir(e.pointerId);b.onclick=e=>{if(e.detail===0)action(b.dataset.dir)}});
bindHook();
window.addEventListener('keydown',e=>{
 if(e.target.matches('input,textarea'))return;
 if(state==='watch'||state==='choice'||state==='countdown')return;
 if(e.code==='Space'&&state==='playing'){e.preventDefault();if(g.scene){endScene();return}}
 if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
 if(e.code==='Escape'||e.code==='KeyP'){
  if(state==='playing')pause();else if(modal==='pause'||modal==='rank'||modal==='shop')$('closeDialog').click();return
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
document.addEventListener('visibilitychange',()=>{if(document.hidden){backgroundPause();stopVoice()}});
window.addEventListener('blur',backgroundPause);
function shop(){
 stopVoice();dialog('shop','皮肤商店','持有 '+scores.gold+' 金币',true,[['返回首页',home,'teal']]);
 const grid=document.createElement('div');grid.className='skinGrid';$('body').append(grid);
 SKINS.forEach((outfit,id)=>{
  const cell=document.createElement('div'),preview=document.createElement('canvas'),btn=document.createElement('button');
  const own=scores.skins.includes(id),on=scores.worn===id,canBuy=scores.gold>=outfit.price;
  preview.width=260;preview.height=232;
  cell.className='outfit'+(on?' selected':'');grid.append(cell);
  const ctx=preview.getContext('2d');
  ctx.fillStyle='#59432824';ctx.beginPath();ctx.ellipse(129,211,70,9,0,0,Math.PI*2);ctx.fill();
  paintRunner(ctx,{step:.86,turn:0,action:'',skin:id},124,209,188,.04,0,0);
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
$('shop').onclick=shop;


