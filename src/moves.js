'use strict';
// Camera is driven by distance, so pause, frame rate and resuming all keep the exact pose.
function passAt(mode,m){
 const phase=m%PERIOD,base=m-phase;
 const side=phase<(PERIOD+LEG)/2&&!(phase<LEG/2&&base>0);
 const mid=base+(side?LEG:phase<LEG/2?0:PERIOD);
 const f=clamp(0,(m-mid+22)/44,1);
 return {mid,f,power:Math.sin(Math.PI*f)**2,side};
}
function cameraAt(mode,m){
 const {f,side}=passAt(mode,m);
 const v=f*f*(3-2*f);
 return side?1-v:v
}
function sideAt(m){return cameraAt(g.mode,m)===0}
// Distances on the trail are metres, vertical units are runner heights.
const ROPE_SCALE=.235, MAX_LIFT=3.1;
function resetMotion(){
 Object.assign(g,{flow:0,lean:0,rise:0,chain:0,streak:0,trace:[],lift:0,jumpQueued:false,vy:0,dives:false,jumps:0,hook:null,carry:0,bonusFlash:0,hop:0,land:0,duck:0});
}
function attach(power=false){
 if(!power&&(g.hookDelay>0||g.wall||lapAt(g.m)>=695&&lapAt(g.m)<744))return;
 if(g.scene||g.cam>.001||g.hook||g.recoil>0)return;
 if(g.express)return;
 const socket=Routes.socket();if(!socket)return;
 const dy=socket.h-g.lift,dx=(socket.at-g.m)*ROPE_SCALE;
 const angle=-Math.atan2(dx,dy),length=Math.hypot(dx,dy);
 const sign=g.facing||1;
 const tangent=sign*g.speed*ROPE_SCALE*Math.cos(angle)+g.vy*Math.sin(angle);
 // Project incoming velocity onto the tangent. Falling into the swing carries extra speed.
 const v=clamp(4.7,Math.max(tangent,rollingSpeed(g.m)*ROPE_SCALE*1.6),7.9);
 g.chain=g.lift>.06?g.chain+1:1;g.streak=.72;
 g.jumpQueued=false;g.hook={tree:socket.tree,entry:Math.abs(g.speed),sign,at:socket.at,pivot:socket.h,angle,length,initial:length,goal:Math.min(length,2.08),v,reel:0,age:0};
 g.action='w';g.age=0;g.jumps=2;g.dives=false;g.carry=0;g.land=0;
 if(g.autoOnce){g.autoOnce=false;g.hookHeld=false;g.hook.single=true}
 ReleaseGuide.connect(g);const stats=g.runStats;stats.hooks++;stats.best=Math.max(stats.best,++stats.streak);
 sound(610,.12,'sine',.045,1110)
}
function detach(manual=false){
 const r=g?.hook;if(!r)return;
 g.hook=null;
 const perfect=manual&&ReleaseGuide.ready(r);
 if(perfect){ReleaseGuide.success();g.signature=.45;stamp(1,'精准松钩')}
 const linking=!manual&&g.hookHeld&&g.cam===0;
 g.hookDelay=g.power?.id===3?.035:perfect?.055:manual?.11:.09;
 g.vy=clamp(-5,r.v*Math.sin(r.angle)+r.reel*Math.cos(r.angle),4.6);
 if(linking)g.vy=Math.min(g.vy,1.05);
 g.carry=r.sign*Math.min(34,Math.max(rollingSpeed(g.m)*1.42,(r.v*Math.cos(r.angle)-r.reel*Math.sin(r.angle))/ROPE_SCALE));
 g.carry=Math.min(46,Math.max(g.carry,r.entry*.86,r.v/ROPE_SCALE*.84)+(r.skim?3:0));
 if(perfect){
  g.carry=r.sign*Math.min(46,Math.abs(g.carry)*1.23+2);
  if(g.runner===0){g.boost=Math.max(g.boost,1.8);earnHeat(12)}g.vy=Math.max(g.vy,2.35);g.bonusFlash=.32;
  notify('精准松钩 · 顺势飞出',.77);sound(810,.13,'sine',.046,1260)
 }
 if(manual)Routes.release(r.angle,perfect);if(perfect)Momentum.release();
 g.hop=.18
}
function advance(dt,pace){
 const r=g.hook;
 if(!r){
  if(g.time<g.overdrive||g.time<g.windUntil)g.carry=Math.max(g.carry,g.time<g.overdrive?40:34);
  if(g.carry)g.carry+=(pace-g.carry)*(1-Math.exp(-dt*(g.lift>0&&!g.onDeck?(g.runner===4?.91:1.35):10)));
  g.speed=g.carry||pace;
  if(Math.abs(g.speed-pace)<.05)g.carry=0;
  return
 }
 // Retract the initial slack, then constrain the runner to the fixed anchor.
 if(r.tree)r.pivot=r.tree.h+.46*Math.sin(g.time*2.1+r.tree.a);
 if(g.power?.id===3)r.v=Math.max(8,r.v);r.age+=dt;
 const u=Math.min(1,r.age/.36);
 const radius=r.initial+(r.goal-r.initial)*(u+u*u-u*u*u);
 r.reel=(r.length-radius)/dt;
 pace=Math.abs(pace);
 r.v=clamp(Math.max(4.8,pace*ROPE_SCALE*1.48),r.v+dt*(-8.24*Math.sin(r.angle)+.48*(pace*ROPE_SCALE-r.v)+.38*r.reel*r.v/radius),8.4);
 r.angle+=dt*r.v/((radius+r.length)*.5);
 r.length=radius;r.tension=clamp(0,(r.v*r.v/radius-5)/21,1);
 const next=r.at+r.sign*radius*Math.sin(r.angle)/ROPE_SCALE;
 g.speed=r.sign*Math.max(0,r.sign*(next-g.m)/dt);
 g.lift=Math.max(0,r.pivot-radius*Math.cos(r.angle));
 if(g.lift<.31&&r.angle>-.38&&!r.skim&&!g.dives){r.skim=true;r.v=Math.min(8.4,r.v+.95);g.skimAt=g.time;g.skims=(g.skims||0)+1;notify('擦地加速',.48)}
 if(r.angle>=(g.hookHeld||g.time<g.autoAim||r.single?.68:1.01)||g.lift>=MAX_LIFT||g.cam>.001)detach()
}
function motion(dt){
 g.hop=Math.max(0,g.hop-dt);g.land=Math.max(0,g.land-dt);g.bonusFlash=Math.max(0,g.bonusFlash-dt);
 g.age+=dt;
 if(g.cam===0&&Realms.field(lapAt(g.m))&&!g.action&&!g.hook&&!g.onDeck){g.action='w';g.vy=1.4;g.jumps=1}
 if(g.action==='w'&&!g.hook){
  const gravity=g.cam===0&&Realms.field(lapAt(g.m))&&!g.dives?-6:8.24;
  g.lift+=g.vy*dt-gravity*.5*dt*dt;g.vy-=gravity*dt;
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
  if(g.cam===0&&(g.express||g.onDeck||g.lift>.01)){
   g.express=null;g.onDeck=false;g.action='w';g.age=0;g.downhill=0
  }
  g.autoAim=0;g.autoOnce=false;g.hookHeld=false;g.grace=0;g.buffer=0;
  if(g.action==='w'){
   const incoming=g.speed;detach();g.carry=Math.min(g.carry,Math.max(0,incoming));g.jumpQueued=false;g.vy=-Math.max(12,g.lift/.095);g.dives=true;g.hop=0;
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
function bindHook(){
 const b=$('hook');
 b.onpointerdown=e=>{if(g)g.autoOnce=false;e.preventDefault();b.setPointerCapture(e.pointerId);action('hook')};
 let releasedId;
 const release=e=>{
  if(e?.type==='lostpointercapture'&&e.pointerId===releasedId)return;
  releasedId=e?.pointerId;
  if(!g)return;
  if(state==='playing'&&g.wall&&e?.pointerType==='touch'&&e.type==='pointerup'){
   g.wall.preHook=!g.wall.preHook;g.hookHeld=g.wall.preHook;return
  }
  g.autoOnce=false;g.hookHeld=false;detach(e?.type!=='pointercancel')
 };
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=release;
 window.addEventListener('keyup',e=>{if(e.code==='Space'||e.code==='KeyX')release()});
}
function showTricks(){
 const side=g.cam<.5,wall=g.wall;
 for(const [i,k] of ['a','d'].entries()){
  const btn=document.querySelector('[data-dir='+k+']');
  btn.lastElementChild.textContent=wall?['向左','向右'][i]:side?['减速','加速'][i]:['左移','右移'][i];
  btn.classList.toggle('wallKey',!!wall&&(i?1:-1)===wallDirection(wall.n+Number(wall.moving)))
 }
 const b=$('hook'),swing=!!g.hook;
 b.style.opacity=g.hookDelay>0?'.62':'1';
 b.hidden=g.cam>.001;
 const next=wall&&wall.n+Number(wall.moving)<wallCount()&&!wall.queued;
 document.querySelector('[data-dir=w]').classList.toggle('wallKey',!!next);
 if(wall&&!next)for(const k of ['a','d'])document.querySelector('[data-dir='+k+']').classList.remove('wallKey');b.classList.toggle('lit',!!g.hook&&ReleaseGuide.ready(g.hook));
 b.lastElementChild.textContent=wall?(wall.preHook?'已预挂':g.hookHeld?'已按住':'预挂钩'):g.express?'捷径':g.hookHeld&&!swing&&!Routes.socket()?'等梁':swing?(ReleaseGuide.ready(g.hook)?'松手！':'摆荡'):g.hookDelay>0?g.hookDelay.toFixed(1)+'s':'钩索';
 $('deskhelp').classList.toggle('lit',b.classList.contains('lit'));
 const jumping=g.action==='w'||g.onDeck||!!g.express;
 document.querySelector('[data-dir=w] span').textContent=g.wall?(g.wall.queued?'已预按':'跳跃'):g.cam<=.001&&jumping&&g.jumps===1&&!g.dives?'二段跳':'跳跃';
 document.querySelector('[data-dir=s] span').textContent=jumping?'快落':'滑行'
}

const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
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
let breeze;
function wind(level){
 if(!audioCtx)return;
 const c=audioCtx;
 if(!scores.sound||state!=='playing')level=0;
 if(!breeze){
  if(level<.035)return;
  const noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate),buf=noise.getChannelData(0);
  for(let i=0;i<buf.length;i++)buf[i]=Math.random()*2-1;
  const source=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain();
  filter.type='bandpass';filter.Q.value=.65;source.buffer=noise;source.loop=true;
  gain.gain.value=0;source.connect(filter);filter.connect(gain);gain.connect(c.destination);
  breeze={source,filter,gain,level:0};source.start()
 }
 if(Math.abs(level-breeze.level)<.012&&level!==0)return;
 if(level===0&&breeze.level===0)return;
 breeze.level=level;
 breeze.filter.frequency.setTargetAtTime(280+level*990,c.currentTime,.08);
 breeze.gain.gain.setTargetAtTime(.115*level*level,c.currentTime,.045)
}
