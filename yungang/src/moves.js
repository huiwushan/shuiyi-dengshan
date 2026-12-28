'use strict';
// Camera is driven by distance, so pause, frame rate and resuming all keep the exact pose.
function passAt(mode,m){
 if(mode==='dream')return {mid:0,f:1,power:0,side:!g?.snow};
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
 if(bridge(row.m)){
  const upperTarget=!g.dream&&[44,416].includes(lapAt(row.m));
  // Reuse coins to show where the second jump or swing can land.
  const s=lapAt(row.m);
  if(g.lapMeters===LAP&&City.roofAt(s)){
   for(const d of [-3,0,3]){
    const level=City.roofAt(s+d)+.42;
    g.drops.push({kind:'coin',m:row.m+d,l:0,level,high:true,bonus:true,roof:true})
   }
  }
  for(const d of upperTarget?[-3,3]:[-3,0,3])
   g.drops.push({kind:'coin',m:row.m+d,l:0,level:(bridge(row.m+d)||bridge(row.m))+.4,high:true,bonus:true});
  return
 }
 // The ground lane is always passable without using the optional upper route.
 for(const d of [-2.7,0,2.7]){
  const at=row.m-1.2+d;
  g.drops.push({kind:'coin',m:at,l:0,level:high?1.62-.018*d*d:.235,high,bonus:true})
 }
}
// A metre horizontally is measured in the same units as the vertical
// runner height for the pendulum. The hook is attached around the chest.
const ROPE_SCALE=.235, HAND=.58, REACH=1.96;
function resetMotion(){
 Object.assign(g,{draft:0,jumped:false,link:null,chute:null,inner:false,corner:0,lineFlash:0,flow:0,lean:0,rise:0,chain:0,streak:0,trace:[],lift:0,jumpQueued:false,jumpBuffer:0,onDeck:false,tier:0,lip:0,hookWait:0,lastRail:null,recoil:0,vy:0,dives:false,jumps:0,hook:null,carry:0,coast:0,bonusFlash:0,hop:0,land:0,duck:0,
   runUp:0,launch:0,impact:0,plunge:null,tapAgain:false,imprint:null});
 Stride.init(g);
}
function grip(player=g){
 if(player.scene||player.cam>.001||player.hook||player.recoil>0||player.dives||slidingUnder(player))return null;
 const ring=ringSocket(player);if(ring)return ring;
 const dx=Math.max(1.31,REACH-player.lift*.19),at=player.m+dx/ROPE_SCALE;
 if(lapAt(at)>=player.lapMeters)return null;
 const rail=City.railAt(lapAt(at));
 if(!rail||rail===player.lastRail&&player.lift>.01&&!player.onDeck)return null;
 const pivot=City.anchor(rail,player.lapMeters)+HAND;
 const dy=City.point(lapAt(player.m))[1]-player.lift-pivot;
 if(dy<.45)return null;
 return {dy,dx,at,rail,pivot};
}
function attach(buffer=true){
 const socket=grip();
 if(!socket){
  if(buffer&&g.cam<.04&&!g.hook&&!g.scene){
   // The last command wins. A held line may arm while the head is still
   // under the gate or before a dive touches down. Release always cancels.
   City.clearBuffer(g);
   const drop=g.dives?Math.max(0,g.plunge.span-g.plunge.age):0;
   g.hookWait=Math.max(.16,drop+.09,slideCatchWindow())
  }
  return false
 }
 const {dx,dy,at,rail,pivot}=socket;
 g.lastRail=rail;g.link=socket.cut||null;
 if(g.link?.bend)g.inner=true;
 g.chute=null;g.jumped=false;
 const angle=-Math.atan2(dx,dy),length=Math.hypot(dx,dy);
 const vx=g.speed*ROPE_SCALE,vy=clamp(-4,g.vy,4.2);
 const v=Math.max(.1,(vx*dy-vy*dx)/length);
 const inward=clamp(-.6,(vx*dx+vy*dy)/length,5.2);
 const floor=City.point(lapAt(at))[1];
 const goal=socket.cut?clamp(.82,floor-pivot-City.cutHeight(socket.cut,socket.cut.at)-.95,length-.26):clamp(.87,floor-pivot-Math.max(1.52,g.lift+.24),length-.23);
 g.chain=g.lift>.06?g.chain+1:1;g.streak=.72;
 City.clearBuffer(g);g.lip=0;g.hookWait=0;
 g.hook={at,rail,cut:socket.cut,pivot,angle,length,initial:length,goal,v,inward,age:0};
 g.action='w';g.age=0;g.jumps=2;g.dives=false;g.onDeck=false;g.tier=0;g.carry=0;g.land=0;
 sound(610,.12,'sine',.045,1110);return true
}
function detach(kick=false){
 if(g)g.hookWait=0;
 const r=g?.hook;if(!r)return;
 g.hook=null;
 if(r.cut&&r.age<.10)g.link=null;
 // Taking the last actual velocity avoids a second acceleration spike
 // when unhooking. A very short tap cannot manufacture a speed boost.
 g.vy=clamp(-5,g.vy,4.45);
 // Pressing jump to leave a loaded line lets the runner push away.
 // This uses the existing jump. Repeated taps cannot add another kick.
 if(kick&&r.age>.10){
  g.jumped=true;
  const push=eased((r.age-.10)/.16);
  g.vy+=push*Math.max(0,2.64-g.vy)*.72
 }
 g.carry=g.speed;
 g.hop=.18
}
function advance(dt,pace){
 if(g.hookWait>0){
  g.hookWait=Math.max(0,g.hookWait-dt);
  attach(false);
 }
 const r=g.hook;
 if(!r){
  // Preserve horizontal momentum across a release, fast landing or the
  // end of a burst. Drag is weakest in flight and strongest on the street.
  if(g.cam<=.001&&!g.stun&&g.speed>pace+.07&&!g.carry)g.carry=g.speed;
  if(g.stun>0)g.carry=0;
  if(g.carry){
   const drag=g.carry<pace?6.4:g.action==='w'?City.airDrag:g.action==='s'?2.1:5.6;
   g.carry+=(pace-g.carry)*(1-Math.exp(-dt*drag));
   if(Math.abs(g.carry-pace)<.045)g.carry=0
  }
  // Keep taps responsive without changing several metres per second in
  // one tick. A collision is brisker than braking with the pace controls.
  const desired=g.carry||pace;
  const limit=g.stun>0?192:49;
  g.speed=g.cam<=.001?g.speed+clamp(-limit*dt,desired-g.speed,limit*dt):desired;
  g.coast=Math.max(0,g.speed-pace);
  return
 }
 // Match the entering speed in radial and tangential coordinates. A cubic
 // reel finishes with zero radial speed, so a held swing rounds the bottom.
 r.age+=dt;
 const duration=r.cut?.405:.54/City.tempo,u=Math.min(1,r.age/duration);
 const radius=r.initial+(r.goal-r.initial)*u*u*(3-2*u)-duration*r.inward*u*(1-u)**2;
 // Catching is still possible after a knock. Reeling in should not
 // instantly erase the speed that was lost at impact.
 const load=1-.78*clamp(0,g.stun/.83,1);
 const target=clamp(4.45*City.tempo,pace*ROPE_SCALE*1.20,7.55*City.tempo)*load;
 r.v+=dt*(-City.gravity*Math.sin(r.angle)+4.6*City.tempo*(target-r.v));
 const turn=r.angle+dt*r.v/((radius+r.length)*.5);
 const wanted=r.at+radius*Math.sin(turn)/ROPE_SCALE;
 const speed=clamp(Math.max(4,g.speed-1.3),(wanted-g.m)/dt,Math.min(33,g.speed+.72*load));
 const s=g.m+dt*speed;
 r.angle=Math.asin(clamp(-1,(s-r.at)*ROPE_SCALE/radius,1));
 r.length=radius;
 const lift=Math.max(0,City.point(lapAt(s))[1]-r.pivot-radius*Math.cos(r.angle));
 g.vy=(lift-g.lift)/dt;g.lift=lift;g.speed=speed;g.coast=0;
 r.finished=r.angle>=.72||r.age>.83||g.cam>.001
}
// A quick drop has a longer visible arc from the tall roofs. Arrive with
// bent knees instead of changing from full falling speed to zero in one tick.
function startDrop(){
 if(g.dives)return;
 const target=canDive(g)?g.link:null;
 attemptDodge(false);
 // Start on the incoming tangent, then drive the heels down. Limit the
 // arc near a low gate so a late dive still has time to settle.
 let span=Math.min(.19,.055+.044*g.lift,.01+.17*g.lift);
 let entry=Math.max(4,-g.vy);
 if(g.cam<=.001){
  entry=clamp(-4,-g.vy,6);
  const row=g.rows[g.row],box=row&&boxes[row.slots[1]];
  const room=box?.bottom>0?(row.m-box.half-g.m)/Math.max(5,g.speed)-.018:1;
  span=City.diveTime(g.lift,room)
 }
 if(target){
  const d=g.lift-City.cutHeight(target,lapAt(g.m));
  span=clamp(.065,.075+Math.max(0,d)*.066,.156);
  span=Math.min(span,Math.max(.065,(target.mouth-lapAt(g.m)-.5)/Math.max(6,g.speed+2)));
 }
 const fallback=target?null:catchDeck(g,span);
 detach();g.chute=target;g.jumped=false;g.link=null;
 g.onDeck=false;g.tier=0;g.action='w';g.dives=true;g.hop=0;
 g.plunge={height:g.lift,age:0,span:fallback?.span||span,entry,target,deck:fallback?.deck};
 g.vy=-g.plunge.entry
}
function motion(dt){
 g.lineFlash=Math.max(0,g.lineFlash-dt);
 if(g.inner&&(lapAt(g.m)>366||!g.link&&!g.chute&&g.lift<=0))g.inner=false;
 g.corner=clamp(0,g.corner+(g.inner?dt*4:-dt*4),1);
 if(g.link&&lapAt(g.m)>g.link.mouth)g.link=null;
 g.lip=Math.max(0,g.lip-dt);g.hop=Math.max(0,g.hop-dt);g.land=Math.max(0,g.land-dt);g.bonusFlash=Math.max(0,g.bonusFlash-dt);
 g.age+=dt;
 if(g.action==='w'&&!g.hook){
  if(g.dives&&g.plunge){
   const p=g.plunge,t=Math.min(1,(p.age+=dt)/p.span),u=1-t;
   const s=lapAt(g.m);
   const floor=p.target?City.cutHeight(p.target,s):p.deck?City.bridgeAt(clamp(p.deck[0],s,p.deck[1])):0;
   const h=floor+(p.height-floor)*u*u*(1+2*t)+p.span*u*t*(5*t-p.entry*u);
   if(t>=1&&p.target){enterChute(p.target);return}
   if(t>=1&&p.deck&&s>=p.deck[0]){
    g.lift=floor;g.tier=1;g.onDeck=true;g.vy=0;g.jumps=0;
    g.lastRail=null;g.action='s';g.age=0;g.dives=false;g.plunge=null;g.impact=.68;g.land=.16;
    return
   }
   g.vy=(h-g.lift)/dt;g.lift=h
  }else{
   const gravity=g.cam<=.001?City.gravity:City.mountainGravity;
   g.lift+=g.vy*dt-gravity*.5*dt*dt;g.vy-=gravity*dt
  }
  if(g.lift<=0){
   g.link=null;g.jumped=false;g.impact=clamp(.35,-g.vy/5,1);g.lift=0;g.vy=0;g.jumps=0;g.lastRail=null;g.land=.16;
   g.action=g.dives?'s':'';g.dives=false;g.plunge=null;g.age=0
  }
 }else if(g.action==='s'&&g.age>=DUCK&&!slidingUnder())g.action='';
 const down=g.dives||g.action==='s'&&(g.age<DUCK-.07||slidingUnder());
 g.duck=clamp(0,g.duck+(down?15:-10)*dt,1)
}
// A low gate cannot catch a rising silhouette for a few milliseconds
// just before the feet clear the far lip. The next jump waits for daylight.
function slidingUnder(p=g){
 if(inChute(p))return true;
 if(p.cam>.001||p.action!=='s'||p.age>DUCK+.14)return false;
 const r=p.rows[p.row],b=r&&boxes[r.slots[1]];
 return !!(b&&b.bottom>0&&Math.abs(r.m-p.m)<=b.half)
}
// While sliding, accept a held line up to the first reachable socket
// beyond a low gate. A tap still ends immediately on key / pointer up.
function slideCatchWindow(){
 if(g.action!=='s'&&!g.dives)return 0;
 const hand=lapAt(g.m)+REACH/ROPE_SCALE;
 const next=City.rails.find(rail=>rail[0]<g.lapMeters&&rail[0]>=hand);
 if(!next)return 0;
 const lead=next[0]-hand;
 if(lead>8.8)return 0;
 return Math.min(.60,lead/Math.max(7,g.speed)+.055)
}
function gateDelay(){
 if(inChute(g))return Math.min(.38,Math.max(0,g.chute.clear-lapAt(g.m))/Math.max(6,g.speed)+.025);
 if(!slidingUnder())return 0;
 const row=g.rows[g.row],end=row.m+boxes[row.slots[1]].half;
 return Math.min(.43,Math.max(0,end-g.m)/Math.max(6,g.speed)+.025)
}
// This is a mark on the pavement or the deck. Keep its original world
// coordinates when the runner leaves it, including across camera turns.
function footfall(landing){
 if(g.cam>.001||reduceMotion.matches)return;
 g.imprint={m:g.m,corner:g.corner,lift:g.lift,when:g.time,bank:g.bank,landing,power:landing?g.impact:.72}
}
function jumpFromSurface(){
 attemptDodge(true);
 g.jumped=true;g.chute=null;g.link=null;
 if(!g.lip)footfall(false);
 City.clearBuffer(g);
 g.launch=g.lift;g.onDeck=false;g.tier=0;g.lip=0;g.lastRail=null;g.action='w';g.age=0;g.vy=g.cam<=.001?City.takeoff(g.speed,g):City.mountainJump;g.jumps=1;g.dives=false;g.land=0;
 sound(275,.21,'sine',.07,630)
}
function actVertical(k){
 if(k==='hook'){attach();return}
 if(k==='s'){
  if(inChute(g))return;
  City.clearBuffer(g);g.lip=0;g.hookWait=0;
  if(g.tier===3||aboveHazard(g)){g.age=0;g.action='s';return}
  if(g.action==='w'||g.onDeck){
   startDrop();
   sound(320,.09,'sine',.035,80)
  }else{
   attemptDodge(false);
   g.action='s';g.age=0;sound(195,.14,'triangle',.03,76)
  }
  return
 }
 if(k!=='w')return;
 g.hookWait=0;
 if(slidingUnder()){
  City.queueJump(g,true);
  g.jumpBuffer=Math.max(g.jumpBuffer,gateDelay());
  return
 }
 if(g.action==='w'&&!g.dives){
  if(g.hook){detach(true);return}
  if(g.lip>0){jumpFromSurface();return}
  if(g.cam>.001||g.jumps!==1){
   if(g.vy<0)City.queueJump(g);
   return
  }
  if(g.age<.045){g.tapAgain=true;return}
  attemptDodge(true);
  City.clearBuffer(g);
  g.jumped=true;g.vy=Math.sqrt(2*City.gravity*Math.max(.61,1.64+g.launch-g.lift));g.jumps=2;g.hop=.28;
  sound(480,.19,'triangle',.04,1050);return
 }
 if(g.dives&&g.lift>.001){City.queueJump(g);return}
 jumpFromSurface()
}
let hookPointer=null;
function releaseHookInput(){
 const b=$('hook'),id=hookPointer;
 hookPointer=null;
 if(id!==null&&b.hasPointerCapture?.(id))b.releasePointerCapture(id);
 detach()
}
function bindHook(){
 const b=$('hook');
 b.onpointerdown=e=>{
  if(hookPointer!==null||state!=='playing'||g.scene)return;
  e.preventDefault();hookPointer=e.pointerId;b.setPointerCapture(hookPointer);action('hook');
 };
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{
  if(hookPointer===e.pointerId)releaseHookInput();
 };
 window.addEventListener('keyup',e=>{if(e.code==='Space'&&hookPointer===null)detach()});
}
function showTricks(){
 const b=$('hook'),swing=!!g.hook;
 b.hidden=g.cam>.001;b.classList.toggle('lit',swing);
 const aim=grip();
 b.classList.toggle('rest',!swing&&!aim);
 b.classList.toggle('ring',!!aim?.cut);
 setText(b.lastElementChild,g.hook?.cut?'已挂':swing?'松开':'钩索');
 if(b.hidden)b.classList.remove('lit');
 const jumping=g.action==='w';
 setText(padText.w,g.cam<=.001&&jumping&&g.jumps===1&&!g.dives?'二段跳':'跳跃');
 padText.s.parentElement?.classList.toggle('dive',activeCues(g)===Circuit.cues.timed&&canDive(g));
 setText(padText.s,jumping?'快落':'滑行')
}

const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
function flight(dt){
 if(g.wasFlying&&g.land>0&&g.action!=='w')footfall(true);
 if(g.onDeck||g.lift<.005&&!g.hook){g.chain=0;g.streak=0}
 Stride.update(g,dt);
 const active=g.cam<.02&&(g.hook||g.chain&&g.lift>0);
 const vy=g.vy;
 const force=active?clamp(0,(g.speed-6)/13+.15,1):0;
 g.flow+=(force-g.flow)*(1-Math.exp(-dt*6));
 g.rise+=(clamp(0,(g.lift-.55)/2.7,1.6)-g.rise)*(1-Math.exp(-dt*5.2));
 g.lean+=((active?clamp(-1,vy/4,1):0)-g.lean)*(1-Math.exp(-dt*8));
 g.streak=Math.max(0,g.streak-dt);
 if(g.cam>.05)g.chain=0;
 if(g.flow>.04&&!reduceMotion.matches)g.trace.push([g.m,g.lift+.54-.33*g.tuck,g.time,g.corner]);
 while(g.trace.length&&g.trace[0][2]<g.time-.19)g.trace.shift();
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
