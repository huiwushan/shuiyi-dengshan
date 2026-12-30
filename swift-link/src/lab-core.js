'use strict';
let g;
const SKINS=[{}];
function rollingSpeed(m){return Math.min(18,8+m/100)}
const DUCK=1.02;

const clamp=(a,b,c)=>Math.min(c,Math.max(a,b));

const LEG=240,LAP=960,PERIOD=LEG+LAP+60;

function lapAt(m){return m%PERIOD-LEG-30}
function circuitStep(dt){
 const x=lapAt(g.m);
 if(x>=0&&x<LAP&&g.lapStart==null){
  g.lapStart=g.practice?0:g.time;g.airTime=0;
  notify(courses[g.track]+' · 自动跑，长按钩索持续连荡',1.9)
 }
 if(g.lapStart!=null&&g.hook)g.airTime+=dt;
 if(x>=LAP&&g.lapStart!=null){
  const time=g.time-g.lapStart;
  g.lapStart=null;
  if(g.practice){
   state='trained';held.clear();g.hookHeld=false;
   if(g.online){window.doneRace();return}
   dialog('trained','完成一圈',courses[g.track]+' · 960 米',false,[['换赛道',selectRace,'soft'],['再练一圈',()=>start('practice'),'teal'],['开始追逐',()=>start(),'red']]);
   $('body').textContent=(g.seals===7?'★ 三章集齐 · ':'')+raceRecord(time)+' · 用时 '+time.toFixed(1)+' 秒 · 摆荡 '+g.airTime.toFixed(1)+' 秒 · 收集 '+g.coins+' 枚练习金币 · 完美闪避 '+g.perfects+' 次';
   return
  }
  notify('完圈 '+time.toFixed(2)+' 秒 · '+'摆荡 '+g.airTime.toFixed(1)+' 秒',1.55);
  sound(840,.25,'sine',.055,1230)
 }
 const h=bridge(g.m),before=g.lift;
 if(g.practice&&!g.started)return;
 const pad=springAt(x);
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


const ROPE_SCALE=.235, PIVOT=3.52, MAX_LIFT=3.1;
function resetMotion(){
 Object.assign(g,{flow:0,lean:0,rise:0,chain:0,streak:0,trace:[],lift:0,jumpQueued:false,vy:0,dives:false,jumps:0,hook:null,carry:0,bonusFlash:0,hop:0,land:0,duck:0});
}
function attach(power=false){
 if(!power&&(g.hookDelay>0||g.wall||lapAt(g.m)>=695&&lapAt(g.m)<744))return;
 if(g.scene||g.cam>.001||g.hook||g.recoil>0)return;
 const dy=PIVOT-g.lift,dx=clamp(.76,dy,2.91);
 const angle=-Math.atan2(dx,dy),length=Math.hypot(dx,dy);
 const sign=g.facing||1;
 const tangent=sign*g.speed*ROPE_SCALE*Math.cos(angle)+g.vy*Math.sin(angle);
 // Project incoming velocity onto the tangent. Falling into the swing carries extra speed.
 const v=clamp(4.7,Math.max(tangent,rollingSpeed(g.m)*ROPE_SCALE*1.6),7.9);
 g.chain=g.lift>.06?g.chain+1:1;g.streak=.72;
 g.jumpQueued=false;g.hook={sign,at:g.m+sign*dx/ROPE_SCALE,angle,length,initial:length,goal:Math.min(length,2.08),v,reel:0,age:0};
 g.action='w';g.age=0;g.jumps=2;g.dives=false;g.carry=0;g.land=0;
 sound(610,.12,'sine',.045,1110)
}
function detach(manual=false){
 const r=g?.hook;if(!r)return;
 g.hook=null;
 const perfect=manual&&r.angle>.21&&r.angle<.76;
 if(perfect)stamp(1,'精准松钩');
 g.hookDelay=perfect?.14:manual?.28:.36;
 g.vy=clamp(-5,r.v*Math.sin(r.angle)+r.reel*Math.cos(r.angle),4.6);
 g.carry=r.sign*Math.min(34,Math.max(rollingSpeed(g.m)*1.42,(r.v*Math.cos(r.angle)-r.reel*Math.sin(r.angle))/ROPE_SCALE));
 if(perfect){
  g.carry=r.sign*Math.min(36,Math.abs(g.carry)*1.23+2);
  if(g.runner===0){g.boost=Math.max(g.boost,1.8);earnHeat(12)}g.vy=Math.max(g.vy,2.35);g.bonusFlash=.32;
  notify('精准松钩 · 顺势飞出',.77);sound(810,.13,'sine',.046,1260)
 }
 g.hop=.18
}
function advance(dt,pace){
 const r=g.hook;
 if(!r){
  if(g.carry)g.carry+=(pace-g.carry)*(1-Math.exp(-dt*(g.lift>0&&!g.onDeck?(g.runner===4?.91:1.35):10)));
  g.speed=g.carry||pace;
  if(Math.abs(g.speed-pace)<.05)g.carry=0;
  return
 }
 // Retract the initial slack, then constrain the runner to the fixed anchor.
 r.age+=dt;
 const u=Math.min(1,r.age/.43);
 const radius=r.initial+(r.goal-r.initial)*(u+u*u-u*u*u);
 r.reel=(r.length-radius)/dt;
 pace=Math.abs(pace);
 r.v=clamp(Math.max(4.8,pace*ROPE_SCALE*1.48),r.v+dt*(-8.24*Math.sin(r.angle)+.48*(pace*ROPE_SCALE-r.v)+.38*r.reel*r.v/radius),8.4);
 r.angle+=dt*r.v/((radius+r.length)*.5);
 r.length=radius;
 const next=r.at+r.sign*radius*Math.sin(r.angle)/ROPE_SCALE;
 g.speed=r.sign*Math.max(0,r.sign*(next-g.m)/dt);
 g.lift=Math.max(0,PIVOT-radius*Math.cos(r.angle));
 if(r.angle>=1.01||g.lift>=MAX_LIFT||g.cam>.001)detach()
}
function motion(dt){
 g.hop=Math.max(0,g.hop-dt);g.land=Math.max(0,g.land-dt);g.bonusFlash=Math.max(0,g.bonusFlash-dt);
 g.age+=dt;
 if(g.action==='w'&&!g.hook){
  g.lift+=g.vy*dt-4.12*dt*dt;g.vy-=8.24*dt;
  if(g.lift>MAX_LIFT){g.lift=MAX_LIFT;g.vy=Math.min(g.vy,0)}
  if(g.lift<=0){
   g.lift=0;g.vy=0;g.jumps=0;g.land=.16;
   if(g.dives&&fireUser()&&Math.abs(g.speed)>=8&&g.time-g.fire.slideAt>1){earnHeat(8);g.fire.slideAt=g.time}
   g.action=g.dives?'s':'';g.dives=false;g.age=0
  }
 }else if(g.action==='s'&&g.age>=DUCK)g.action='';
 const down=g.dives||g.action==='s'&&g.age<DUCK-.07;
 g.duck=clamp(0,g.duck+(down?16:-18)*dt,1)
}
function actVertical(k){
 if(k==='hook'){if(g.cam===0&&!g.wall&&!g.hookHeld){g.hookHeld=true;attach()}return}
 if(k==='s'){
  g.hookHeld=false;g.grace=0;g.buffer=0;
  if(g.action==='w'){
   detach();g.jumpQueued=false;g.vy=-Math.max(12,g.lift/.095);g.dives=true;g.hop=0;
   sound(320,.09,'sine',.035,80)
  }else{
   g.action='s';g.age=0;sound(195,.14,'triangle',.03,76)
  }
  return
 }
 if(k!=='w')return;
 if(g.grace>0&&!g.hook){g.action='';g.grace=0}
 if(g.action==='w'&&!g.dives){
  if(!g.hook&&g.cam===0&&g.vy<0&&(g.jumps===2||g.lift<.4))g.buffer=g.runner===2?.32:.16;
  if(g.hook||g.cam>.001||g.jumps!==1||g.age<.045)return;
  g.buffer=0;g.vy=Math.sqrt(16.48*Math.max(.32,1.54-g.lift));g.jumps=2;g.hop=.28;
  sound(480,.19,'triangle',.04,1050);return
 }
 if(g.dives&&g.lift>.001){g.jumpQueued=true;return}
 g.action='w';g.age=0;g.vy=4.1;g.jumps=1;g.dives=false;g.land=0;
 sound(275,.21,'sine',.07,630)
}

function flight(dt){
 const active=g.cam<.02&&(g.hook||g.chain&&g.lift>0);
 const vy=g.hook?g.hook.v*Math.sin(g.hook.angle)+g.hook.reel*Math.cos(g.hook.angle):g.vy;
 const force=active?clamp(0,(Math.abs(g.speed)-6)/13+.15,1):0;
 g.flow+=(force-g.flow)*(1-Math.exp(-dt*6));
 g.rise+=((active?g.lift/2:0)-g.rise)*(1-Math.exp(-dt*5));
 g.lean+=((active?clamp(-1,vy/4,1):0)-g.lean)*(1-Math.exp(-dt*8));
 g.streak=Math.max(0,g.streak-dt);
 if(g.lift<.005&&!g.hook){g.chain=0;g.streak=0}
 if(g.cam>.05)g.chain=0;
 if(g.flow>.04)g.trace.push([g.m,g.lift]);
 while(g.trace.length>24||g.trace.length&&g.trace[0][0]<g.m-6)g.trace.shift();
 if(g.flow<=.04)g.trace.length=0;
}
