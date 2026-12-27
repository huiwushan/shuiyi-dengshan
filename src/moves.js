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
function equipRow(row){
 if(!sideAt(row.m)||!HAZARDS[row.slots[1]])return;
 const high=HAZARDS[row.slots[1]].jump;
 if(bridge(row.m)){for(const d of [-3,0,3])g.drops.push({kind:'coin',m:row.m+d,l:0,level:bridge(row.m)+.4,high:true,bonus:true});return}
 // The ground lane is always passable without using the optional upper route.
 for(const d of [-2.7,0,2.7]){
  const at=row.m-1.2+d;
  g.drops.push({kind:'coin',m:at,l:0,level:high?1.62-.018*d*d:.235,high,bonus:true})
 }
}
// Distances on the trail are metres, vertical units are runner heights.
const ROPE_SCALE=.235, PIVOT=2.35, MAX_LIFT=1.97;
function resetMotion(){
 Object.assign(g,{flow:0,lean:0,rise:0,chain:0,streak:0,trace:[],lift:0,jumpQueued:false,vy:0,dives:false,jumps:0,hook:null,carry:0,bonusFlash:0,hop:0,land:0,duck:0});
}
function attach(){
 if(g.scene||g.cam>.001||g.hook||g.recoil>0)return;
 const dy=PIVOT-g.lift,dx=clamp(.76,dy,1.96);
 const angle=-Math.atan2(dx,dy),length=Math.hypot(dx,dy);
 const tangent=g.speed*ROPE_SCALE*Math.cos(angle)+g.vy*Math.sin(angle);
 // Project incoming velocity onto the tangent. Falling into the swing carries extra speed.
 const v=clamp(4.7,Math.max(tangent,rollingSpeed(g.m)*ROPE_SCALE*1.6),7.9);
 g.chain=g.lift>.06?g.chain+1:1;g.streak=.72;
 g.jumpQueued=false;g.hook={at:g.m+dx/ROPE_SCALE,angle,length,initial:length,goal:Math.min(length,1.47),v,reel:0,age:0};
 g.action='w';g.age=0;g.jumps=2;g.dives=false;g.carry=0;g.land=0;
 sound(610,.12,'sine',.045,1110)
}
function detach(){
 const r=g?.hook;if(!r)return;
 g.hook=null;
 g.vy=clamp(-5,r.v*Math.sin(r.angle)+r.reel*Math.cos(r.angle),4.6);
 g.carry=Math.min(34,Math.max(rollingSpeed(g.m)*1.42,(r.v*Math.cos(r.angle)-r.reel*Math.sin(r.angle))/ROPE_SCALE));
 g.hop=.18
}
function advance(dt,pace){
 const r=g.hook;
 if(!r){
  if(g.carry)g.carry+=(pace-g.carry)*(1-Math.exp(-dt*(g.lift>0?1.35:6)));
  g.speed=g.carry||pace;
  if(Math.abs(g.speed-pace)<.05)g.carry=0;
  return
 }
 // Retract the initial slack, then constrain the runner to the fixed anchor.
 r.age+=dt;
 const u=Math.min(1,r.age/.29);
 const radius=r.initial+(r.goal-r.initial)*(u+u*u-u*u*u);
 r.reel=(r.length-radius)/dt;
 r.v=clamp(Math.max(4.8,pace*ROPE_SCALE*1.48),r.v+dt*(-8.24*Math.sin(r.angle)+.58*(pace*ROPE_SCALE-r.v)),8.4);
 r.angle+=dt*r.v/((radius+r.length)*.5);
 r.length=radius;
 const next=r.at+radius*Math.sin(r.angle)/ROPE_SCALE;
 g.speed=Math.max(0,(next-g.m)/dt);
 g.lift=Math.max(0,PIVOT-radius*Math.cos(r.angle));
 if(r.angle>=.84||g.lift>=MAX_LIFT||g.cam>.001)detach()
}
function motion(dt){
 g.hop=Math.max(0,g.hop-dt);g.land=Math.max(0,g.land-dt);g.bonusFlash=Math.max(0,g.bonusFlash-dt);
 g.age+=dt;
 if(g.action==='w'&&!g.hook){
  g.lift+=g.vy*dt-4.12*dt*dt;g.vy-=8.24*dt;
  if(g.lift>MAX_LIFT){g.lift=MAX_LIFT;g.vy=Math.min(g.vy,0)}
  if(g.lift<=0){
   g.lift=0;g.vy=0;g.jumps=0;g.land=.16;
   g.action=g.dives?'s':'';g.dives=false;g.age=0
  }
 }else if(g.action==='s'&&g.age>=DUCK)g.action='';
 const down=g.dives||g.action==='s'&&g.age<DUCK-.07;
 g.duck=clamp(0,g.duck+(down?16:-18)*dt,1)
}
function actVertical(k){
 if(k==='hook'){attach();return}
 if(k==='s'){
  if(g.action==='w'){
   detach();g.jumpQueued=false;g.vy=-Math.max(12,g.lift/.095);g.dives=true;g.hop=0;
   sound(320,.09,'sine',.035,80)
  }else{
   g.action='s';g.age=0;sound(195,.14,'triangle',.03,76)
  }
  return
 }
 if(k!=='w')return;
 if(g.action==='w'&&!g.dives){
  if(g.hook||g.cam>.001||g.jumps!==1||g.age<.045)return;
  g.vy=Math.sqrt(16.48*Math.max(.32,1.54-g.lift));g.jumps=2;g.hop=.28;
  sound(480,.19,'triangle',.04,1050);return
 }
 if(g.dives&&g.lift>.001){g.jumpQueued=true;return}
 g.action='w';g.age=0;g.vy=4.1;g.jumps=1;g.dives=false;g.land=0;
 sound(275,.21,'sine',.07,630)
}
function bindHook(){
 const b=$('hook');
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);action('hook')};
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=detach;
 window.addEventListener('keyup',e=>{if(e.code==='Space')detach()});
}
function showTricks(){
 const b=$('hook'),swing=!!g.hook;
 b.hidden=g.cam>.001;b.classList.toggle('lit',swing);
 b.lastElementChild.textContent=swing?'松开':'钩索';
 $('deskhelp').classList.toggle('lit',swing);
 const jumping=g.action==='w';
 document.querySelector('[data-dir=w] span').textContent=g.cam<=.001&&jumping&&g.jumps===1&&!g.dives?'二段跳':'跳跃';
 document.querySelector('[data-dir=s] span').textContent=jumping?'快落':'滑行'
}

const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
function flight(dt){
 const active=g.cam<.02&&(g.hook||g.chain&&g.lift>0);
 const vy=g.hook?g.hook.v*Math.sin(g.hook.angle)+g.hook.reel*Math.cos(g.hook.angle):g.vy;
 const force=active?clamp(0,(g.speed-6)/13+.15,1):0;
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
