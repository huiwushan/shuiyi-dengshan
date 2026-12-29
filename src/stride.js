'use strict';

// A pose is a sample of the 100 Hz movement clock. Drawing (including
// drawing a paused frame twice) never advances a joint or changes physics.
const Stride=(()=>{
 const track={lapAt:m=>lapAt(m),point:m=>coursePoint(m),below:p=>bridge(p.m),platform:m=>bridge(loopMetres(m)),cutX:()=>0};
 const tau=2*Math.PI;
 const mix=(a,b,t)=>a+(b-a)*t;
 const limit=(a,x,b)=>Math.max(a,Math.min(b,x));
 const ease=x=>{x=limit(0,x,1);return x*x*(3-2*x)};
 const soft=['legLead','armLead','airPose','armAir','dropPose','cast','angle','tuck','brace','pitch','flightY','rushPose','contact','drive','bank','rebound',
   'driveOff','reach','fling','sweep','accel','cloth','dip'];
 const fields=['cord','slideTime','prep',...soft];
 function init(p){
  p.vel={};
  for(const k of fields)p[k]=0;
  for(const k of soft)p.vel[k]=0;
  p.stride=0;p.cadence=limit(1.25,1.07+(p.speed||10)*.079,2.86);
  p.legLead=p.armLead=p.lead=1;p.contact=.23;p.wasFlying=false;p.prevJumps=0;p.anchor=null;p.prevSpeed=p.speed||0
 }
 // Closed-form damped response. Reversing an action preserves the joint's
 // angular velocity instead of starting a new linear blend at full speed.
 function follow(p,k,target,omega,dt){
  const x=p[k]-target,v=p.vel[k],b=v+omega*x,e=Math.exp(-omega*dt);
  p[k]=target+(x+b*dt)*e;
  p.vel[k]=(v-omega*b*dt)*e
 }
 // Interpolate between *two* fixed samples using endpoint velocities. At
 // 120/144/240 Hz this supplies new articulation on sub-tick frames, too.
 function remember(from,to){
  if(!to.vel)to.vel={};
  for(const k of soft)to.vel[k]=from.vel[k]
 }
 function smooth(out,a,b,t,dt){
  const h=t*t*(3-2*t),w=dt*t*(1-t);
  for(const k of soft)out[k]=mix(a[k],b[k],h)+w*((1-t)*a.vel[k]-t*b.vel[k])
 }
 // One impact feeds the whole body. The knees yield first, rebound
 // past neutral, then settle. A jump during recovery keeps that velocity.
 function absorb(p,impact,dt){
  const decay=18,omega=28,loss=Math.exp(-decay*dt);
  const a=Math.cos(omega*dt),b=Math.sin(omega*dt)/omega;
  const x=p.dip,v=p.vel.dip+43*impact;
  p.dip=loss*(a*x+b*(v+decay*x));
  p.vel.dip=loss*(a*v-b*(decay*v+(omega*omega+decay*decay)*x))
 }
 function update(p,dt){
  const flying=p.action==='w'&&!p.onDeck;
  const speed=p.speed;
  const city=1-p.cam;
  const acceleration=limit(-1,(speed-p.prevSpeed)/(dt*30),1);
  follow(p,'accel',city*acceleration,21,dt);
  p.prevSpeed=speed;
  const touchdown=!flying&&p.wasFlying&&p.land>0;
  absorb(p,touchdown?p.impact:0,dt);
  p.prep*=Math.exp(-dt*19);
  // Approximately 72 pose units of foot travel in the planted part of
  // each cycle. Shorten contact as speed rises instead of skating.
  const rate=limit(1.25,1.07+speed*.079,2.86);
  const support=limit(.147,72*rate*3.16/(169*Math.max(6,speed)),.287);
  follow(p,'contact',support,28,dt);
  if(flying&&!p.wasFlying)p.lead=Math.cos(p.stride*tau+.91)<0?1:-1;
  const kick=flying&&!p.hook&&p.jumps===2&&p.prevJumps===1;
  if(kick)p.lead*=-1;
  p.wasFlying=flying;p.prevJumps=p.jumps;
  // Cadence is fixed for the next 10 ms. A renderer can already sample
  // that interval at input time, even before the first simulation tick.
  p.stride+=dt*p.cadence;
  p.cadence=rate*(1-p.airPose*.67)*(1-p.tuck*.63);
  // Bring the leading shoe to the start of its support phase in flight.
  // Keep advancing through the cycle, never swap the legs on touchdown.
  if(flying&&p.airPose>.97&&!p.dives){
   const left=((p.lead===1?.49:.99)-p.stride%1+1)%1;
   p.cadence=left>.99999?0:Math.min(3.4,left*18)
  }
  follow(p,'legLead',p.lead,27,dt);
  // The shoulders follow the scissor kick. Starting a cast in the middle
  // of a double jump must not reverse both arms in the same frame.
  follow(p,'armLead',p.lead,18,dt);
  follow(p,'drive',flying?0:Math.sin((p.stride-.04)*tau*2),47,dt);
  follow(p,'rushPose',limit(0,(speed-9)/12,1),20,dt);
  follow(p,'flightY',flying?limit(-1,p.vy*.27,1):0,32,dt);
  // The collar leads the tip. Gravity and changes of speed reach the tip
  // later than the shoulders, including when a slide breaks a jump.
  follow(p,'cloth',p.flightY-.34*p.accel-.35*p.dip,15,dt);
  const launching=flying&&p.jumps===1&&p.age<.105&&p.vy>0;
  follow(p,'driveOff',launching?1:0,launching?42:21,dt);
  const released=flying&&p.hop>0&&p.chain&&!p.hook&&!p.dives;
  follow(p,'fling',released?1:0,released?29:19,dt);
  // Extend the leading leg toward the actual roof or pavement, not the
  // bottom of the screen. Running off an edge is a fall, not a takeoff.
  let reach=0;
  if(flying&&!p.dives&&!p.hook&&p.vy<0){
   const h=p.cam<=.001?track.below(p,track.lapAt(p.m),p.lift):0;
   const gap=p.lift-(p.lift>=h?h:0);
   reach=ease(1.13-gap/(.19*-p.vy+.14))
  }
  follow(p,'reach',reach,35,dt);
  follow(p,'cast',p.hook?1:0,p.hook?25:23,dt);
  follow(p,'angle',p.hook?p.hook.angle:0,p.hook?38:18,dt);
  follow(p,'sweep',p.hook?p.hook.angle:0,14,dt);
  if(p.hook)p.anchor=p.hook.at;
  p.cord=limit(0,p.cord+dt*(p.hook?19:-12),1);
  follow(p,'airPose',flying?1:0,flying?34:38,dt);
  // Maintain the arm swing as the feet find support. Abruptly feeding
  // running elbows into a landing while bracing can whip the wrist back.
  follow(p,'armAir',flying?1:0,flying?32:14,dt);
  follow(p,'dropPose',p.dives?1:0,p.dives?41:29,dt);
  follow(p,'rebound',p.jumps===2&&p.hop>.09&&!p.chain&&!p.dives?1:0,28,dt);
  const slide=p.action==='s';
  // Follow one balance cycle through the dive, contact and recovery.
  // Rewinding to zero on contact flicks the supporting wrist and knee.
  p.slideTime=slide||p.dives||p.tuck>.001?p.slideTime+dt:0;
  const plunge=p.dives&&p.plunge?ease(.16+p.plunge.age/p.plunge.span):0;
  const target=slide?1:p.dives?.15+.85*plunge:0;
  follow(p,'tuck',target,slide?31:p.dives?33:27,dt);
  // The body drops first. The palm follows through and plants behind it.
  follow(p,'brace',target,slide?25:22,dt);
  // Bank into ramps and ease back to an upright pose in the air.
  let grade=0;
  if(p.cam<=.001&&!flying){
   const m=track.lapAt(p.m);
   const a=track.point(m-.46),b=track.point(m+.46);
   const left=p.onDeck&&track.platform(m-.46,p.tier);
   const right=p.onDeck&&track.platform(m+.46,p.tier);
   const dy=b[1]-a[1]-(left&&right?right-left:0);
   const dx=b[0]-a[0]+(p.corner||0)*(track.cutX(m+.46)-track.cutX(m-.46));
   grade=Math.atan2(dy*3.16,Math.abs(dx));
  }
  follow(p,'bank',grade,37,dt);
  follow(p,'pitch',p.hook?-.16+.11*p.angle:p.dives?.19:
    flying?-.13*p.flightY+.10*p.reach:.04*p.drive-.06*p.accel,24,dt)
 }
 // Positions are (forward, down) in a 169-unit standing pose.
 // Flight begins with toe-off, then heel lift, recovery, knee drive and reach.
 // Keeping the heel clear of the hip avoids the folded-knee singularity.
 // The first and last tangents meet the speed of the planted shoe.
 const recovery=[[-47,-18,.50],[-56,-40,1.08],[-46,-55,1.27],[-25,-51,1.04],
  [3,-45,.59],[31,-42,.15],[46,-33,-.12],[43,-18,-.16],[25,-10,0]];
 function recoveryAt(t,q){
  const n=limit(0,t,1)*8,i=Math.min(7,Math.floor(n)),u=n-i;
  const a=recovery[Math.max(0,i-1)],b=recovery[i],c=recovery[i+1],d=recovery[Math.min(8,i+2)];
  const result=[];
  for(let k=0;k<3;k++){
   const l=i?(c[k]-a[k])*.5:(k===0?-9*(1-q)/q:0);
   const r=i<7?(d[k]-b[k])*.5:(k===0?-9*(1-q)/q:0);
   result.push(mix(b[k],c[k],u*u*(3-2*u))+u*(1-u)*(l*(1-u)-r*u))
  }
  return result
 }
 function step(t,q){
  if(t>q)return recoveryAt((t-q)/(1-q),q);
  const f=t/q,roll=ease((f-.50)*2);
  return [25-72*f,-10-8*roll,.50*roll]
 }
 // Solve the knee from hip and ankle. All blended poses share the same
 // 41 + 40 segment lengths. Only the chosen ankle target is interpolated.
 function bend(x,y){
  const len=Math.max(.0001,Math.hypot(x,y)),d=limit(8,len,80.98),vx=x/len,vy=y/len;
  const z=(d*d+81)/(2*d),side=Math.sqrt(Math.max(0,41*41-z*z));
  const k=vx*z+vy*side,h=vy*z-vx*side;
  const f=vx*d,j=vy*d;
  return {k,z:h,f,h:j,a:Math.atan2(k,h),b:Math.atan2(f-k,j-h)}
 }
 function sample(p){
  const phase=p.stride%1,wind=p.rushPose,air=p.airPose,drop=p.dropPose;
  const crouch=p.tuck,second=p.rebound;
  const glide=Math.sin(p.slideTime*6.1),bendIn=Math.sin(Math.min(1,p.slideTime*2.4)*Math.PI);
  const rise=p.flightY,land=p.dip,swing=p.cast,prep=p.prep;
  const release=p.fling,push=p.driveOff,reach=p.reach;
  // The feet trail the catch, overtake the shoulders at the bottom of
  // the arc and travel forward for a beat after the fingers let go.
  const kick=limit(-1,.21+1.52*p.angle+.97*(p.angle-p.sweep),1);
  const cycle=Math.sin(phase*tau*2);
  const runHip=-76+cycle*5.5+land*13+prep*14;
  const airHip=-74+5*rise+5*drop+6*second-4*push+3*release;
  const hip=mix(mix(runHip,airHip,air),-18+1.45*glide+2*land,crouch);
  const runTilt=.262+.158*wind+land*.21+.041*cycle+.39*prep+.095*p.accel;
  const airTilt=.222+.13*rise+.31*drop+.24*second+.125*push-.18*release+.045*p.accel;
  const chest=crouch*(1-.24*push-.18*swing);
  const tilt=mix(mix(runTilt,mix(airTilt,.075-.49*kick,swing),air),
    -1.105-.095*bendIn+.035*glide-.052*land,chest);
  const legs=[],arms=[];
  for(const s of [-1,1]){
   const t=(phase+(s>0?.5:0))%1;
   let [x,y,roll]=step(t,p.contact);
   x=mix(x,s>0?-40:25,prep);y=mix(y,s>0?-18:-10,prep);
   roll=mix(roll,s>0?.43:0,prep);
   const lead=.5+.5*p.legLead*s;
   // The forward knee tucks on ascent. Open the shin before landing,
   // trail both feet through the catch, then kick ahead past the pivot.
   const falling=ease((.24-rise)*.83);
   const peak=1-rise*rise;
   // A long push behind the hip, a folded knee, then a controlled reach.
   // Work in ankle space so the knee can flex without changing bone lengths.
   const backX=-53-13*peak+12*falling+16*second-7*release;
   const frontX=41-27*rise-9*falling-12*second+15*release;
   let ax=mix(backX,frontX,lead),ay=mix(
    31-14*peak+14*falling+14*push-12*second,
    35-14*rise+7*falling-10*second-6*release,lead);
   ax=mix(ax,mix(-40,27,lead),reach);
   ay=mix(ay,mix(44,65,lead),reach);
   ax=mix(ax,mix(-34+30*kick,19+47*kick,lead),swing);
   ay=mix(ay,mix(41+9*kick,44-11*kick,lead),swing);
   ax=mix(ax,mix(-43,40,lead),drop);
   ay=mix(ay,mix(50,52,lead),drop);
   let fx=mix(x,ax,air),fy=mix(y-hip,ay,air);
   fx=mix(fx,s===1?74+4*bendIn:29+7*glide,crouch);
   // Plant the heel before extending the leg. Even mid-recovery
   // the ankle must sweep below the hip as the knee comes forward.
   fy=mix(fy,-12-hip,crouch*(2-crouch));
   const toe=mix(1.04-.36*falling+.22*push,.21-.37*falling-.38*release,lead);
   const boot=mix(mix(roll,mix(toe,mix(.68,-.05,lead),reach),air),
    s===1?-.39-.12*bendIn:-.14,crouch);
   const cs=Math.cos(boot),sn=Math.sin(boot);
   // Constrain the toe and heel, not the centre of the ankle.
   const sole=Math.max(19*sn+9*cs,-6*sn+10*cs);
   fy=Math.min(fy,-hip-sole);
   const leg=bend(fx,fy);
   leg.s=s;leg.boot=boot;
   legs.push(leg);
   const upper=.5+.5*p.armLead*s;
   const run=Math.sin(t*tau-.46);
   const punch=mix(mix(run,.85*s,prep),mix(.93,-.96,upper)+.18*rise,p.armAir);
   let arm=-.24+punch*(1.23+.11*wind)+land*.34;
   arm+=p.armAir*mix(.63+.21*rise-.77*falling+.44*second,-.59+.71*falling,upper);
   let wrist=1.45+1.19*punch+.12*(1-p.armAir)*Math.cos(t*tau);
   wrist+=p.armAir*mix(.14+.32*second-.81*falling,-.56+.86*falling,upper);
   // The raised arm stays ahead of the face. Carry the same bend through
   // release to avoid switching abruptly from an IK wrist back to running.
   arm+=p.armAir*mix(.15*push-.54*release,-.21*push-.28*release,upper);
   wrist+=p.armAir*mix(.13*push-.26*release,-.18*push-.31*release,upper);
   arm=mix(arm,s===1?2.045+.135*kick:-1.63+.56*kick,swing);
   wrist=mix(wrist,s===1?2.79+.21*kick:-.56+.70*kick,swing);
   // Brace with the far palm so the hand that throws the line is already
   // in front. The wrist never has to swing through the road to catch it.
   const shoulder=(1-crouch)*punch*4+s*swing*4;
   // Ease through the midpoint where the hip itself is moving fastest.
   // The wrist turns a fraction before the elbow and both finish together.
   const load=p.brace,shift=s<0?1.45*load*(1-load):0;
   arm=mix(arm,s<0?-2.44-.09*bendIn:1.00+.15*glide+.32*swing,load+shift*(.47-load));
   wrist=mix(wrist,s<0?-1.59+.064*glide:.18+.29*bendIn+.88*swing,load+shift*(.57-load));
   if(s<0){
    const elbow=hip+(shoulder-1)*Math.sin(tilt)-46*Math.cos(tilt)+29*Math.cos(arm-tilt);
    const contact=(-7.6-elbow)/25;
    // Continue the ground constraint along the tangent at 45 degrees.
    // The palm rolls backwards before contact without an acos spike.
    const reach=contact<Math.SQRT1_2?-Math.acos(limit(-1,contact,1))
      :Math.SQRT2*contact-1-Math.PI/4;
    const margin=.74,slack=Math.max(0,margin-Math.abs(wrist-tilt-reach));
    wrist=Math.min(wrist,tilt+reach)-slack*slack/(4*margin);
   }
   arms.push({swing:punch,a:arm,b:wrist,shoulder});
  }
  return {hip,tilt,legs,arms,crouch,look:p.pitch+.115*land+.105*crouch-.065*push};
 }
 return {init,fields,update,sample,remember,smooth};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Stride;

// Keep the animation clock separate: cast, drive and reach have other meanings in gameplay.
function stepPose(g,dt){
 const p=g.motionPose;
 if(g.wall)return;
 Object.assign(p,{speed:g.speed,m:g.m,cam:g.cam,lift:g.lift,action:g.action,onDeck:g.onDeck,
  age:g.age,jumps:g.jumps,hook:g.hook,chain:g.chain,dives:g.dives,vy:g.vy,hop:g.hop,land:g.land});
 if(g.vy<0)p.impact=clamp(.35,-g.vy/5,1);
 p.plunge=g.dives?{age:(p.plunge?.age||0)+dt,span:.095}:null;
 p.rem+=dt;
 while(p.rem>=.01-1e-9){
  for(const k of Stride.fields)p.prior[k]=p[k];
  Stride.remember(p,p.prior);Stride.update(p,.01);p.rem-=.01
 }
 const visual=Object.create(p),u=clamp(0,p.rem*100,1);
 if(p.prior.vel)Stride.smooth(visual,p.prior,p,u,.01);
 visual.stride=p.stride+p.cadence*p.rem;
 g.pose=Stride.sample(visual)
}
