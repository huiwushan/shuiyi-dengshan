'use strict';
// Encounter state uses gameplay time. Pausing, cutscenes and tags stop the clock.
const Crisis=(()=>{
 const names={2:'目标逃脱',3:'高塔崩塌',4:'世界解体',5:'全员阵亡',7:'力量宝石引爆'};
 const panel=document.getElementById('crisis'),fill=panel.querySelector('i'),title=panel.querySelector('b'),hint=panel.querySelector('span');
 const drills={
  2:['紧追不舍','竖版躲障追击 9 秒，别落后 27 米。'],
  3:['高塔崩塌','七次蹬墙。按住对面方向再跳，左右交替。'],
  4:['世界解体','长按钩索连荡，冲出 157 米断裂带。'],
  5:['全队生存','五人接力跑完 200 米，撞击后队友自动接棒。'],
  7:['宝石倒计时','9 秒内追上灭霸。长按钩索，配合技能加速。']
 };
 function setup(k){
  g.drill=k;g.seed=35005;g.currentCourse=0;g.routeLap=0;chooseCourse(0);g.tower=7;
  g.eventPlan=k;g.survival=k===5;g.breakAt=314;
  const vertical=k===5||k===2;g.m=vertical?0:loopMetres(k===3?684:k===4?300:28);
  g.origin=g.m;g.cam=vertical?1:0;g.drive=g.speed=rollingSpeed(g.m);
  g.nextM=g.m+24;g.nextBolt=g.m+68;g.prevM=g.m;
  if(k===7){nextRecording();g.portrait=g.previous=0;g.runner=undefined}
  if(k===2||k===7){g.chaseLead=newLead(g.portrait);g.chaseLead.rolled=true;begin(k)}
 }
 function result(ok){
  if(state==='trained')return;
  state='trained';clearKeys();g.hookHeld=false;panel.hidden=true;syncScore();
  const k=g.drill,[name,guide]=drills[k],time=Number(g.time.toFixed(2));
  const best=scores.drills??={},record=ok&&(!best[k]||time<best[k]);
  if(record){best[k]=time;save()}
  dialog('trained',ok?'脱险成功':g.loss||'特训失败',name+' · '+(record?'个人新纪录':'危机特训'),false,
   [['回到首页',home,'soft'],['再练一次',()=>start('drill',k),'red']]);
  const stats=document.createElement('div');stats.className='stats';
  stats.innerHTML='<div>本次用时<b>'+time.toFixed(2)+' 秒</b></div><div>最快通过<b>'+(best[k]?best[k].toFixed(2)+' 秒':'—')+'</b></div><div>完成项目<b>'+Object.keys(drills).filter(i=>best[i]).length+' / 5</b></div>';
  const tip=document.createElement('p');tip.textContent=ok?(k===5?'剩余 '+(5-g.dead.size)+' 名跑者。':'已通过本项特训。')+'特训金币不计入钱包。':guide;
  $('body').append(stats,tip)
 }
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
   e.gap=kind===7?(g.drill?62:20):13;e.duration=9;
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
  if(g.drill){result(true);return}
  sound(630,.17,'sine',.044,1190);notify('脱险 · 继续前进',1.1)
 }
 function lose(kind){
  g.loss=names[kind];g.failure=kind;g.event=null;panel.hidden=true;
  g.life=0;clearKeys();g.hookHeld=false;state='defeat';g.defeatAge=0;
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
 function startCollapse(){
  const traps=[];
  for(const [i,a] of [42,108,176,292,358,424,490,558,632,789,855,921].entries()){
   for(let j=0;j<39;j++){
    const d=a+(g.track*7+j)%39-13;
    if(Routes.nearWall(d,18)||Routes.under(d)||springAt(d)!=null||gates.some(z=>Math.abs(z.d-d)<10)||traps.some(t=>Math.abs(t.d-d)<40))continue;
    traps.push({d,rock:(i+g.track)%2===0,lap:-1});break
   }
  }
  g.collapse={gap:64,last:0,traps,wait:0}
 }
 function collapse(dt){
  const e=g.collapse,d=lapAt(g.m),m=g.laps*1440+d*STRETCH;
  const advance=Math.max(0,m-e.last);
  e.last=m;
  if(g.wall)e.wait+=dt;else e.wait=0;
  // Give the player time to line up the first jump, then follow up the shaft.
  const pace=g.time<4?0:g.wall?(e.wait<1.65?0:9):Math.min(20,13.4+g.time*.039)*(g.port?.82:1);
  e.gap=Math.min(78,e.gap+advance-dt*pace);
  if(e.gap<=0){lose(4);g.loss='世界毁灭';return}
  if(g.wall||g.tunnel)return;
  for(const trap of e.traps){
   if(trap.lap===g.laps||d<trap.d||d>=trap.d+1)continue;
   trap.lap=g.laps;
   if(g.lift>(trap.rock?.44:1.34)||!trap.rock&&(g.action==='s'||g.duck>.56)||g.shield>0||g.fire.ring>0||g.fire.screen>0)continue;
   if(g.power?.guard){g.power.guard=false;continue}
   g.dragUntil=g.time+(trap.rock?.83:.64);g.carry=0;g.downhill=0;g.wallRunUntil=0;
   if(g.hook)detach();
   notify(trap.rock?'碎石绊脚 · 跳跃避开':'横梁挡路 · 滑行避开',.82);sound(165,.15,'triangle',.048,53)
  }
 }
 function drawCollapse(v,at,d,px,H,dir){
  const {c,w,h}=v,e=g.collapse;
  if(!e)return;
  c.save();
  for(const z of e.traps){
   if(z.d<d-8||z.d>d+45)continue;
   const [x,y]=at(z.d),hit=z.lap===g.laps;
   c.save();c.translate(x,y);c.scale(H,H);c.globalAlpha=hit?.3:1;
   if(z.rock){
    for(let i=0;i<3;i++){
     c.save();c.translate((i-1)*.25,0);c.scale(.75,i===1?1:.58);
     v.poly([[-.36,0],[-.29,-.29],[-.06,-.48],[.22,-.38],[.37,-.1],[.29,0]],'#372634');
     v.poly([[-.29,-.29],[-.06,-.48],[.22,-.38],[.02,-.23]],'#ffcb82');
     v.poly([[-.29,-.29],[.02,-.23],[-.07,-.03],[-.32,-.05]],'#aa6642');c.restore()
    }
   }else{
    v.line(.22,0,.22,-1.14,'#27334a',.09);
    c.fillStyle='#171c30';c.fillRect(-.51,-1.1,1.02,.35);
    for(let j=-2;j<=2;j++)v.line(j*.18-.04,-.8,j*.18+.05,-1.04,'#ffbf46',.09)
   }
   c.restore();
   if(!hit&&z.d-d<30){
    c.textAlign='center';c.font='bold 13px sans-serif';c.fillStyle='#101b2a';c.beginPath();c.roundRect(x-24,y-H*1.63-16,48,22,6);c.fill();
    c.fillStyle='#ffeaa5';c.fillText(z.rock?'↑ 跳':'↓ 滑',x,y-H*1.63)
   }
  }
  if(dir<0){c.translate(w,0);c.scale(-1,1);px=w-px}
  const age=g.time+(g.defeatAge||0),front=px*(1-clamp(0,e.gap/78,1))+(g.defeatAge||0)*w;
  const lava=c.createLinearGradient(front-70,0,front+32,0);
  lava.addColorStop(0,'#130d26');lava.addColorStop(.54,'#541b39');lava.addColorStop(.69,'#ff6727');lava.addColorStop(.73,'#ffdb88');lava.addColorStop(1,'#ff481000');
  c.fillStyle=lava;c.beginPath();c.moveTo(-100,-30);
  for(let i=0;i<=36;i++)c.lineTo(front+32+Math.sin(age*3+i*.8)*9+Math.sin(i*17+age)*7,h*i/36);
  c.lineTo(-100,h);c.fill();
  for(let j=0;j<44;j++){
   const u=(age*.8+rnd(j+17))%1,k=3+rnd(j)*12;
   c.save();c.translate(front+28-u*66,h*rnd(j+3)+u*u*105-43);c.rotate(u*4+j);
   c.fillStyle=j%3?'#31182d':'#ffa84b';c.fillRect(-k,-k,k*1.4,k);c.fillStyle='#ffc66d';c.fillRect(-k,-k,k,1.6);c.restore()
  }
  c.restore()
 }
 function tick(dt){
  if(g.classic&&state==='playing'){collapse(dt);return}
  if(state==='playing'&&g.drill===5&&g.m>=200){result(true);return}
  if(state!=='playing'||g.practice||g.online||g.survival)return;
  const d=lapAt(g.m);
  if(g.eventPlan===3&&g.wall&&!g.wall.zone){
   if(!g.event)begin(3);
   g.eventPlan=0
  }
  if(g.eventPlan===4&&d>=g.breakAt&&d<465){
   if(!g.event&&!g.chaseLead)begin(4);
   if(g.event?.kind===4)g.eventPlan=0
  }
  const e=g.event;if(!e)return;
  if(g.wall?.zone)return;
  e.age+=dt;
  if(e.kind===3){
   if(!g.wall){win();return}
   e.front=(e.age-1.7)/1.36;
   if(e.front>=g.wall.n+g.wall.u+.25)lose(3)
  }else if(e.kind===4){
   const moved=g.m-e.start;
   if(moved>=e.distance){win();return}
   e.front=-18+Math.max(0,e.age-1.2)*e.v*(g.port?1.27:1.38);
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
   a.p=clamp(.045,1-e.gap/(g.drill?74:25),1)*eased(e.age/.8);
   if(e.gap<=0){a.p=1;win();return false}
   if(e.age>=e.duration){lose(7);return true}
  }
  return true
 }
 function credit(n){
  const e=g.event;if(e&&(e.kind===7||e.kind===2))e.gap=Math.max(0,e.gap-n)
 }
 function status(){
  if(g.classic){const gap=Math.max(0,g.collapse.gap);return {kind:4,main:'世界毁灭 · 领先 '+Math.ceil(gap)+' 米',sub:g.time<g.dragUntil?'减速中！':gap<21?'快用钩索拉开距离！':'跳过碎石 · 滑过横梁',ratio:gap/78,urgent:gap<21}}
  const e=g.event;
  if(!e&&!g.survival)return null;
  let main,sub,ratio;
  if(g.survival){
   main='全队生存 · '+(5-g.dead.size)+' / 5';sub=g.drill?'还剩 '+Math.max(0,Math.ceil(200-g.m))+' 米 · 碰撞换人':'碰撞出局，队友接棒';ratio=1-g.dead.size/5
  }else if(e.kind===3){
   const left=Math.max(0,(g.wall.n+g.wall.u+.25-e.front)*1.36);
   main='高塔崩塌 · 余量 '+left.toFixed(1)+' 秒';sub='每跳重按 WD、WA，可预按';ratio=left/2.1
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
    Math.min(w+16,at(lapAt(e.start)+e.front/STRETCH)[0]);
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
 return {startCollapse,drawCollapse,setup,result,plan,alive,pursuit,tick,hunt,status,hud,credit,rescue,rubble,effect}
})();

