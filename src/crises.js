'use strict';
// Encounter state uses gameplay time. Pausing, cutscenes and tags stop the clock.
const Crisis=(()=>{
 const names={2:'目标逃脱',3:'高塔崩塌',4:'世界解体',5:'全员阵亡',7:'力量宝石引爆'};
 const panel=document.getElementById('crisis'),fill=panel.querySelector('i'),title=panel.querySelector('b'),hint=panel.querySelector('span');
 function plan(){
  g.dead??=new Set();
  if(g.practice||g.online||g.survival)return;
  const roll=Math.random();
  if(g.teamRun&&roll<.42){g.survival=true;g.eventPlan=5;return}
  g.eventPlan=Math.random()<.5?3:4;
  g.breakAt=290+Math.floor(Math.random()*100)
 }
 function alive(i){
  for(let step=1;step<=5;step++){const j=(i+step)%5;if(!g.dead.has(j))return j}
  return i
 }
 function begin(kind){
  if(g.event||g.practice||g.online||g.survival)return;
  const v=rollingSpeed(g.m);
  const e=g.event={kind,age:0,v,bonus:0,start:g.m};
  if(kind===3){e.duration=g.tower*1.36+1.7;e.front=-1}
  if(kind===4){e.distance=157;e.front=-18}
  if(kind===2||kind===7){
   e.gap=kind===7?20:13;e.duration=9;
   e.vertical=g.cam>.5;
  }
  sound(kind===7?180:260,.22,'triangle',.048,95);noticeT=0;$('notice').style.opacity=0
 }
 function pursuit(a){
  if(a.rolled||a.manual||a.ended||g.wall||g.event||g.practice||g.teamRun)return;
  a.rolled=true;
  const d=lapAt(g.m);
  if(d>510&&d<749)return;
  const r=Math.random();
  if(a.to===2&&r<.72)begin(7);else if(r<(a.to===2?.81:.64))begin(2)
 }
 function win(){
  g.event=null;
  sound(630,.17,'sine',.044,1190);notify('脱险 · 继续前进',1.1)
 }
 function lose(kind){
  g.loss=names[kind];g.failure=kind;g.event=null;panel.hidden=true;
  g.life=0;held.clear();g.hookHeld=false;wind(0);state='defeat';g.defeatAge=0;
  sound(kind===7?310:145,.52,'triangle',.085,36);syncScore()
 }
 function rescue(){
  if(!g.survival||!g.teamRun)return false;
  const old=g.runner;g.dead.add(old);g.pending=null;
  if(g.dead.size===5){updateTeam();lose(5);return true}
  g.runner=alive(old);g.shield=2;g.power=null;g.fire.screen=g.fire.pull=g.fire.burst=0;
  g.stun=0;g.hookHeld=false;g.action='';g.onDeck=false;resetMotion();
  g.bonusFlash=.32;updateTeam();firePanel();skillPanel();
  notify(squad[old]+' 出局 · '+squad[g.runner]+' 接棒',1.5);sound(220,.23,'triangle',.05,520);
  return true
 }
 function tick(dt){
  if(state!=='playing'||g.practice||g.online||g.survival)return;
  const d=lapAt(g.m);
  if(g.eventPlan===3&&g.wall){
   if(!g.event)begin(3);
   g.eventPlan=0
  }
  if(g.eventPlan===4&&d>=g.breakAt&&d<465){
   if(!g.event&&!g.chaseLead)begin(4);
   if(g.event?.kind===4)g.eventPlan=0
  }
  const e=g.event;if(!e)return;
  e.age+=dt;
  if(e.kind===3){
   if(!g.wall){win();return}
   e.front=(e.age-1.7)/1.36;
   if(e.front>=g.wall.n+g.wall.u+.25)lose(3)
  }else if(e.kind===4){
   const moved=g.m-e.start;
   if(moved>=e.distance){win();return}
   e.front=-18+Math.max(0,e.age-1.2)*e.v*1.38;
   if(e.front>=moved)lose(4)
  }
 }
 function hunt(dt){
  const e=g.event,a=g.chaseLead;
  if(!e||![2,7].includes(e.kind)||!a)return false;
  if(g.wall){g.event=null;return false}
  // Measure the gap in metres against the current unboosted pace.
  const run=rollingSpeed(g.m),extra=g.speed-run;
  if(e.kind===2){
   e.gap=Math.max(0,e.gap+dt*(run*(g.cam>.5?.08:.13)-extra));
   if(e.gap>=27){lose(2);return true}
   a.p=clamp(.045,.76-e.gap/38,.88)*eased(e.age/.8);
   if(e.gap<=0||e.age>=e.duration){win();return false}
  }else{
   e.gap=Math.max(0,e.gap-dt*(extra+run*(g.cam>.5?.105:.062)));
   a.p=clamp(.045,1-e.gap/25,1)*eased(e.age/.8);
   if(e.gap<=0){a.p=1;win();return false}
   if(e.age>=e.duration){lose(7);return true}
  }
  return true
 }
 function credit(n){
  const e=g.event;if(e&&(e.kind===7||e.kind===2))e.gap=Math.max(0,e.gap-n)
 }
 function status(){
  const e=g.event;
  if(!e&&!g.survival)return null;
  let main,sub,ratio;
  if(g.survival){
   main='全队生存 · '+(5-g.dead.size)+' / 5';sub='碰撞出局，队友接棒';ratio=1-g.dead.size/5
  }else if(e.kind===3){
   const left=Math.max(0,(g.wall.n+g.wall.u+.25-e.front)*1.36);
   main='高塔崩塌 · 余量 '+left.toFixed(1)+' 秒';sub='连续蹬墙，别让碎石追上';ratio=left/2.1
  }else if(e.kind===4){
   const m=g.m-e.start;
   main='世界解体 · 出口 '+Math.ceil(e.distance-m)+' 米';sub='长按钩索逃离 · 领先 '+Math.ceil(m-e.front)+' 米';ratio=(m-e.front)/25
  }else{
   const stone=e.kind===7;
   main=(stone?'灭霸蓄力':'追紧'+g.chaseLead.name)+' · '+Math.max(0,e.duration-e.age).toFixed(1)+' 秒';
   sub=(stone?'追近 '+Math.ceil(e.gap)+' 米':'距离 '+Math.ceil(e.gap)+' / 27 米')+(g.cam>.5?' · 躲障或加速':' · 长按钩索');
   ratio=stone?1-e.age/e.duration:1-e.gap/27
  }
  const kind=e?.kind||5,urgent=kind!==5&&ratio<=.25;
  return {kind,main:urgent?'危险 · '+main:main,sub,ratio:clamp(0,ratio,1),urgent}
 }
 function hud(){
  const info=state==='playing'&&!g.scene&&!g.bump?status():null;
  panel.hidden=!info;
  if(!info)return;
  title.textContent=info.main;hint.textContent=info.sub;fill.style.transform='scaleX('+info.ratio+')';
  panel.dataset.kind=info.kind;panel.classList.toggle('urgent',info.urgent)
 }
 function rubble(v,at,size,floor){
  const e=g.event;if(!e||![3,4].includes(e.kind))return;
  const {c,w,h}=v;
  c.save();
  const tower=e.kind===3;
  const edge=tower?floor+size*(g.wall.n+g.wall.u+.25-e.front)*2.067:
    Math.min(w+16,at(lapAt(e.start)+e.front)[0]);
  if(!tower){c.translate(0,h);c.rotate(-Math.PI/2)}
  const width=tower?w:h,y=edge,H=tower?h:w;
  const g1=c.createLinearGradient(0,y-24,0,y+75);
  g1.addColorStop(0,'#ff582200');g1.addColorStop(.22,'#ff7c3390');g1.addColorStop(.36,'#572141');g1.addColorStop(1,'#100c24');
  c.fillStyle=g1;c.fillRect(0,y-24,width,Math.max(0,H-y+24));
  for(let j=0;j<45;j++){
   const x=j*width/44,u=(e.age*1.4+rnd(j+11))%1,k=7+rnd(j)*19;
   c.save();c.translate(x,y+u*103-21);c.rotate(j+u*4);
   c.fillStyle=j%4?'#392439':'#ffbb60';c.fillRect(-k/2,-k/2,k,k*.65);
   c.fillStyle='#ff7548';c.fillRect(-k/2,-k/2,k,2);c.restore()
  }
  c.restore()
 }
 function effect(v){
  const {w,h,c}=v;
  if(g.event?.kind===7){
   const k=g.event.age/g.event.duration;
   const l=c.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.max(w,h)*.62);
   l.addColorStop(.29,'#7822cc00');l.addColorStop(1,'#b53cff');
   c.save();c.globalAlpha=.18+.72*k;c.fillStyle=l;c.fillRect(0,0,w,h);c.restore()
  }
  if(state!=='defeat')return;
  const t=clamp(0,g.defeatAge/.94,1);
  c.save();c.fillStyle='#090b20';c.globalAlpha=.2+t*.62;c.fillRect(0,0,w,h);c.globalAlpha=1;
  c.translate(w*.5,h*.49);
  if(g.failure===7){
   c.strokeStyle='#cf81ff';c.lineWidth=12;c.beginPath();c.arc(0,0,t*Math.max(w,h),0,Math.PI*2);c.stroke()
  }
  c.textAlign='center';c.font='900 '+Math.min(42,w*.084)+'px sans-serif';c.fillStyle='#ffde93';c.fillText(g.loss,0,0);c.restore()
 }
 return {plan,alive,pursuit,tick,hunt,status,hud,credit,rescue,rubble,effect}
})();

