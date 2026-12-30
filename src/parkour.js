// Adapted from iyoyovo / swift-link @ 27a8916
const Parkour = (() => {
  const tau = Math.PI * 2;
  const cap = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = x => { x = cap(x); return x * x * (3 - 2 * x) };
  const ease = (a,b,x) => smooth((x-a)/(b-a));

  // Shape-preserving cubic. A maximum is a real change of direction,
  // rather than a momentary acceleration past the wrist or ankle target.
  function spline(rows) {
    const slopes = rows.map((r,i) => r.map((v,k) => {
      const l=rows[i-1], h=rows[i+1];
      if (!h || !l) return 0;
      const u=(v-l[k])/(r[0]-l[0]), w=(h[k]-v)/(h[0]-r[0]);
      return u*w > 0 ? 2*u*w/(u+w) : 0;
    }));
    return (t, out) => {
      let j=1;
      while (j+1 < rows.length && t>rows[j][0]) ++j;
      const a=rows[j-1], b=rows[j], dt=b[0]-a[0];
      const u=cap((t-a[0])/dt), f=u*u*(3-2*u), z=dt*u*(1-u);
      for (let k=1;k<a.length;k++) out[k-1]=mix(a[k],b[k],f)+z*((1-u)*slopes[j-1][k]-u*slopes[j][k]);
    }
  }

  // Time, pelvis, chest, gaze, then the forward-knee side and the other
  // side. Each side has an ankle (x,y), boot roll and two arm angles.
  // The raised knee and the raised arm are on OPPOSITE sides of the body.
  const flight = spline([
    [0,  -75,.52,.09,    17,33, .53, -1.67,-.42,   -32,70,.62,  .85,2.49],
    [.11,-82,.39,-.04,   24,19, .19, -2.02,-1.09,  -46,64,.97, 1.57,2.78],
    [.23,-81,.23,-.10,   47,14,-.16, -2.19,-1.40,  -69,35,1.25,1.95,2.63],
    [.34,-83,.48, .08,   43, 3,-.27, -2.33,-1.68,  -58,12,1.32,1.47,2.28],
    [.49,-91,.92, .33,   32,13,-.12, -2.41,-1.84,   -7,25,.94,  .14,1.11],
    [.58,-88,.67, .31,   40,14,-.15, -2.01,-1.64,  -23,29,.77,  .08,1.04],
    [.71,-79,.23, .22,   70,23,-.39, -1.72,-1.40,  -55,22,1.10, .86,1.58],
    [.81,-78,.03, .17,   62,44,-.35, -2.08,-1.68,  -59,31,1.21,1.45,2.09],
    [.93,-78,.19, .21,   38,64,-.21, -2.19,-1.29,  -48,41,.99, 1.10,1.93],
    [1,  -76,.32, .21,   25,65,-.05, -1.92, -.65,  -33,29,1.10, .89,2.25]
  ]);
  // Running over an edge starts with the old running stride still visible.
  // With no upward impulse there is no artificial second takeoff.
  const drop = spline([
    [0,  -74,.41,.22,   40,38,-.06, -1.33, -.29,   -51,36,1.09, .83,2.18],
    [.21,-76,.26,.37,   31,36, .26, -2.14,-1.51,   -63,10,1.20,1.36,2.09],
    [.43,-77,.01,.25,   54,31,-.17, -2.58,-1.99,   -49,24,1.11,2.05,2.61],
    [.80,-78,.12,.21,   48,50,-.22, -2.03,-1.42,   -44,34,1.15,1.31,2.02]
  ]);
  const recovery = spline([
    [-.12,-29,-10,.20], [0,-47,-20,.56], [.13,-61,-42,1.19],
    [.29,-52,-56,1.35], [.45,-23,-49,1.03], [.61,14,-43,.39],
    [.78,48,-36,-.12], [.90,46,-19,-.20], [1,25,-10,0],[1.10,6,-10,0]
  ]);

  // First derivative as well as position survives an interruption. Filter
  // Cartesian targets, solve the bones only after all overlaps are blended.
  function follow(p,k,target,rate,dt) {
    const v=p.v[k], d=p.q[k]-target, b=v+rate*d, decay=Math.exp(-rate*dt);
    const goal=target+(d+b*dt)*decay;
    p.v[k]=(v-rate*b*dt)*decay;
    if(k===7||k===8||k===12||k===13){
      const limit=k===7||k===12?23:27,step=goal-p.q[k];
      p.q[k]+=cap(step,-limit*dt,limit*dt);
      p.v[k]=cap(p.v[k],-limit,limit)
    }else p.q[k]=goal
  }
  function newRig() {
    return {
      phase:0, q:new Float64Array(14), v:new Float64Array(14),
      goal:new Float64Array(14), key:new Float64Array(13), foot:new Float64Array(3),
      first:true, front:1, grip:1, brace:0, lastLift:0, air:false, rope:false, low:false, jumps:0,
      from:new Float64Array(14), blendTime:1, blendSpan:0, fromHeel:0,
      kick:0, vy:0, since:0, groundTime:1, slideTime:0,
      release:false, pendulum:0, oldSpeed:0, tiltDrive:0,
      fall:false, edge:0, heel:0, landStrength:0, plant:null
    }
  }
  function copySide(p,frame) {
    const dst=p.goal;
    dst[0]=frame[0]; dst[1]=frame[1]; dst[2]=frame[2];
    for (let i=0;i<2;i++) {
      const k=4+5*i, o=3+5*(p.front===2*i-1 ? 0 : 1);
      for(let j=0;j<5;j++)dst[k+j]=frame[o+j];
    }
  }
  function run(p,rate,speed,dt) {
    const a=p.goal, q=cap(72*rate*3.45/(169*Math.max(6,speed)),.14,.30);
    const cycle=p.phase*tau*2;
    a[0]=-76+5.9*Math.sin(cycle+.08);
    a[1]=.26+.16*cap((speed-8)/15)+.047*Math.sin(cycle-.28)+.10*p.tiltDrive;
    a[2]=.01+.035*Math.sin(cycle-1.1);
    for(let i=0;i<2;i++){
      const k=4+i*5,t=(p.phase+.5*i)%1;
      const swing=-Math.cos(t*tau+1.18);
      if(t<q){
        const u=t/q, roll=ease(.43,1,u);
        a[k]=25-72*u; a[k+1]=-10-10*roll-a[0]; a[k+2]=.56*roll
      }else{
        recovery((t-q)/(1-q),p.foot);
        a[k]=p.foot[0]; a[k+1]=p.foot[1]-a[0]; a[k+2]=p.foot[2]
      }
      a[k+3]=-.43+1.62*swing;
      a[k+4]=.96-1.94*Math.cos(t*tau+.87)
    }
  }
  // Predict the first surface that can be landed on. Only the pose sees
  // this value. One-way decks cannot catch a runner dropping through them.
  function timeLeft(g,below) {
    const v=g.vy, y=Math.max(0,g.lift);
    const street=(v+Math.sqrt(v*v+16.48*y))/8.24;
    if(!below||v>0||g.dives||y<.22)return street;
    for(let t=0;t<Math.min(.31,street);t+=.034){
      const h=below(g.m+g.speed*t);
      if(!h||h>y+.01)continue;
      const hit=(v+Math.sqrt(Math.max(0,v*v+16.48*(y-h))))/8.24;
      if(Math.abs(hit-t)<.043)return hit
    }
    return street
  }
  function lifted(p,g,eta){
    const a=p.goal,b=p.key;
    const rise=cap(1-g.vy/Math.max(1.3,p.kick));
    const descend=cap(-g.vy/4.12);
    const reach=(g.vy<=0?1:0)*ease(.30,.025,eta);
    const u=g.vy>0 ? rise*.5 : mix(.50+.325*descend,.995,reach);
    flight(u,b);
    if(p.fall){
      const d=p.dropKeys||(p.dropKeys=new Float64Array(13));
      drop(p.since,d);
      for(let i=0;i<b.length;i++)b[i]=mix(d[i],b[i],reach)
    }
    if(p.jumps===2&&!p.fall&&!p.release){
      const thrust=1-ease(.025,.23,p.since);
      b[0]+=5*thrust; b[1]+=.24*thrust;
      b[3]-=11*thrust; b[4]-=9*thrust;
      b[8]-=6*thrust; b[9]-=21*thrust;
      b[11]+=.23*thrust
    }
    copySide(p,b);
    if(p.release&&p.since<.29){
      const f=(1-ease(.045,.29,p.since))*(1-reach);
      a[1]=mix(a[1],-.25,f);
      const hand=p.grip===1?12:7,free=19-hand;
      a[free]=mix(a[free],-1.82,f);a[free+1]=mix(a[free+1],-.77,f);
      a[hand]=mix(a[hand],2.15,f);a[hand+1]=mix(a[hand+1],2.57,f);
      a[free-3]+=14*f;a[hand-2]-=7*f
    }
  }
  function hang(p,g,dt) {
    const a=p.goal,theta=g.hook.angle;
    p.pendulum+=(theta-p.pendulum)*(1-Math.exp(-dt*9));
    const swing=Math.tanh(1.8*p.pendulum+1.15*(theta-p.pendulum)+.27);
    const hand=p.grip===1?12:7,free=19-hand;
    const back=hand-3,lead=free-3;
    a[0]=-76+5*swing;
    a[1]=.14-.70*swing; a[2]=-.12-.17*swing;
    a[back]=-34+36*swing;a[back+1]=34+12*swing;a[back+2]=1.12-.36*swing;
    a[lead]=18+57*swing;a[lead+1]=51-27*swing;a[lead+2]=.23-.65*swing;
    a[free]=-1.96+.53*swing;a[free+1]=-.83+.62*swing;
    // Carry the gripping arm and the opposite knee through the swing.
    a[hand]=2.05+.52*theta;a[hand+1]=2.63+.76*theta
  }
  function slide(p,g,dt){
    const a=p.goal;
    const deep=g.dives?ease(0,.087,p.slideTime):1;
    const f=Math.sin(Math.min(1,p.slideTime/.47)*Math.PI);
    const curve=Math.sin(6.1*p.slideTime);
    a[3]=deep;
    a[0]=mix(-61,-24+curve,deep);
    a[1]=mix(.28,-1.064-.12*f,deep);a[2]=mix(.18,-.02,deep);
    const lead=p.front===1?9:4,back=13-lead;
    a[back]=mix(-15,31+6*curve,deep);a[back+1]=mix(38,15,deep);a[back+2]=.38-.46*deep;
    a[lead]=mix(56,74+3*f,deep);a[lead+1]=mix(41,13,deep);a[lead+2]=-.44-.10*f;
    const palm=7+p.brace*5,free=19-palm;
    a[palm]=-1.04-.045*f;a[palm+1]=-.56+.1*curve;
    a[free]=.82+.26*deep;a[free+1]=2.32-.34*f
  }
  // Solve 41 and 40 unit leg segments. The end stop approaches full
  // extension gradually, keeping the knee from popping straight.
  function leg(x,y,roll,s) {
    const n=Math.max(.001,Math.hypot(x,y)), d=Math.max(9,n>75 ? 75+5.78*Math.tanh((n-75)/5.78) : n);
    const u=x/n,v=y/n,along=(d*d+81)/(2*d),side=Math.sqrt(Math.max(0,1681-along*along));
    const k=u*along+v*side,z=v*along-u*side,f=u*d,h=v*d;
    return {s,k,z,f,h,boot:roll,a:Math.atan2(k,z),b:Math.atan2(f-k,h-z)}
  }
  // During a scissor kick, each foot sweeps away from the hip before
  // passing the other foot. This avoids the singularity of a folded knee.
  function cross(p,dt) {
    const span=p.blendSpan,t=p.blendTime+=dt;
    if(t>=span)return;
    for(let k=0;k<p.goal.length;k++){
      const j=k<9 ? k:k-5,limb=j>=4;
      const u=p.low ? (limb?(j<7?.60:.83):1)
        : limb ? (j===8?.99:j===7?.85:.93) : (j===2?.94:.62);
      const w=ease(0,u*span,t);
      p.goal[k]=mix(p.from[k],p.goal[k],w)
    }
  }
  // Cap the angular excursion of the whole leg, not the displacement
  // of the tip. A short folded leg can otherwise turn by half a radian
  // in a single tick when a hook interrupts a scissor kick.
  function sweep(l,prev,dt){
    if(!prev)return;
    const da=l.a-prev.a,db=l.b-prev.b;
    const speed=Math.max(Math.abs(da),Math.abs(db)*.82)/dt;
    if(speed<=19)return;
    const f=(19+5*Math.tanh((speed-19)/5))/speed;
    l.a=prev.a+da*f;l.b=prev.b+db*f;
    l.k=41*Math.sin(l.a);l.z=41*Math.cos(l.a);
    l.f=l.k+40*Math.sin(l.b);l.h=l.z+40*Math.cos(l.b)
  }
  function soleAt(roll){
    const sn=Math.sin(roll),cs=Math.cos(roll);
    return Math.max(18*sn+9*cs,20*sn+6*cs,-6*sn+10*cs)
  }
  function pushOff(p){
    const {hip,legs}=p.pose;
    const gap=legs.map(l=>Math.max(0,-hip-l.h-soleAt(l.boot)));
    const slot=p.low||Math.abs(gap[0]-gap[1])<6 ? (p.front===1?0:1) : (gap[0]<gap[1]?0:1);
    const leg=legs[slot];
    // A grounded shoe carries the push. If both feet were already
    // airborne in the running stride, only trail the rear toe.
    if(gap[slot]<7||p.low)p.front=-leg.s;
    p.plant={slot,gap:gap[slot],x:leg.f,boot:leg.boot,base:p.lastLift,travel:0,rise:0,
      duration:p.low?.098:.086}
  }
  function pose(p,dt) {
    const a=p.q;
    const height=a[0]+p.heel;
    let hip=height;
    const tilt=a[1];
    const legs=[],arms=[];
    for(let i=0;i<2;i++){
      const k=4+i*5,plant=p.plant?.slot===i?p.plant:null;
      const support=plant?1-ease(.012,plant.duration,p.since):0;
      const roll=plant?mix(a[k+2],plant.boot+.70*ease(0,.057,p.since),support):a[k+2];
      const sole=soleAt(roll),floor=plant?plant.rise:0;
      const x=plant?mix(a[k],plant.x-plant.travel,support):a[k];
      const room=31*(1-ease(1,38,Math.abs(x)));
      const ankle=a[k+1]-p.heel*cap((a[k+1]-18)/42);
      const round=Math.max(0,7-Math.abs(ankle-room));
      const free=Math.min(Math.max(room,ankle)+round*round/28,-height-sole);
      const y=plant?mix(free,floor-height-sole-plant.gap,support):free;
      const l=leg(x,y,roll,2*i-1);
      sweep(l,p.pose?.legs[i],dt);
      legs.push(l);
      hip=Math.min(hip,floor-9.2-l.z,floor-sole-l.h)
    }
    for(let i=0;i<2;i++){
      const k=4+i*5,upper=a[k+3],swing=cap((upper+.45)/1.55,-1,1);
      const shoulder=1+4.9*swing*(1-a[3]);
      let lower=a[k+4];
      {
        // Keep the back palm on the road through the slide, even when
        // the shoulder swings down past the elbow. The tangent makes
        // the angular bound smooth near full extension.
        const elbow=hip-46*Math.cos(tilt)+(shoulder-1)*Math.sin(tilt)+29*Math.cos(upper);
        const clearance=(-7.4-elbow)/25;
        const limit=clearance<.72 ? -Math.acos(cap(clearance,-1,1))
            : (clearance-.72)/Math.sqrt(1-.72*.72)-Math.acos(.72);
        const dir=i===p.brace?1:-1;
        const zone=Math.max(0,.40-Math.abs(dir*lower-limit));
        lower=dir*(Math.min(dir*lower,limit)-zone*zone/1.60)
      }
      arms.push({a:tilt+upper,b:tilt+lower,shoulder,swing})
    }
    return {hip,tilt,grip:p.grip,look:a[2]-.14*tilt,legs,arms,crouch:cap(a[3])}
  }
  function update(p,g,dt,below){
    if(!(dt>0)){if(p.pose)return p.pose;dt=.000001}
    const a=p.goal, rope=!!g.hook, air=(g.action==='w'&&!g.onDeck)||rope;
    const dive=!!g.dives, low=g.action==='s'||dive;
    const kick2=air&&!rope&&g.jumps===2&&p.jumps===1&&!g.chain&&!dive;
    // Grace jumps and buffered land-and-jump inputs can both start
    // another flight without a single grounded animation sample.
    const launch=air&&(!p.air||(!rope&&g.jumps===1&&g.vy>0&&p.vy<=0));
    const landing=!air&&p.air;
    const speed=Math.abs(g.speed);
    const rate=cap(1.07+speed*.079,1.25,2.86);
    const acceleration=cap((speed-p.oldSpeed)/(30*dt),-1,1);
    p.tiltDrive+=(acceleration-p.tiltDrive)*(1-Math.exp(-dt*14));
    p.oldSpeed=speed;
    p.phase=(p.phase+dt*rate)%1;
    p.groundTime+=dt;
    p.slideTime=low?p.slideTime+dt:0;
    p.since+=dt;
    const relay=launch||kick2||rope!==p.rope||low!==p.low;
    if(!p.first&&relay){
      p.from.set(p.q);p.blendTime=0;
      p.blendSpan=low?(dive?.064:.087):p.low?.126:kick2?.128:rope?.092:.060;
      p.fromHeel=p.heel
    }
    // Support the slide with the trailing hand. Keep the leading foot
    // in front instead of forcing a scissor change just above the road.
    if(low&&!p.low){
      p.front=p.q[4]>p.q[9]?-1:1;
      p.brace=(p.q[7]+p.q[8])<(p.q[12]+p.q[13])?0:1
    }
    if(!air&&!low&&p.low)p.phase=p.front===1?.5:0;
    if(rope&&!p.rope){
      // Project the two wrists onto the cable. Pick once, never swap
      // hands halfway through a swing.
      const angle=p.pendulum=g.hook.angle;
      const reach=k=>-29*Math.cos(p.q[k]-angle)-25*Math.cos(p.q[k+1]-angle);
      p.grip=reach(7)>reach(12)?-1:1
    }
    if(!low&&(launch||kick2||(!rope&&p.rope))){
      const ahead=p.q[4]-p.q[9]+.022*(p.v[4]-p.v[9]);
      p.front=kick2?-p.front:p.rope?-p.grip:(ahead>0?-1:1);
      p.since=dt;p.fall=g.vy<=.05;
      p.kick=p.fall?0:g.vy+8.24*dt;
      p.release=p.rope&&!dive;
      p.edge=p.rope||kick2||dive||p.fall||p.low?0:Math.min(1230,196*p.kick);
      if(launch&&!p.air&&p.pose&&!p.fall&&!rope)pushOff(p);
      if(p.rope)p.pendulum=0
    }
    if(landing){
      // A deck catch clears action and never sets the street's land flag.
      // Trigger from contact itself so roofs absorb weight as well.
      const gap=Math.max(0,p.lastLift-g.lift);
      p.groundTime=cap(dt-gap/Math.max(.001,-p.vy+4.12*dt),0,dt);
      p.phase=(p.front===1?.5:0)+rate*p.groundTime;
      p.landStrength=low?0:cap(-p.vy/4.1,.12,1.24);
      p.edge=0
    }
    if(p.plant){
      if(!air||rope||low||kick2||p.since>=p.plant.duration)p.plant=null;
      else{
        p.plant.rise=169*Math.max(0,g.lift-p.plant.base);
        p.plant.travel+=speed*dt*169/3.45
      }
    }
    p.jumps=g.jumps;
    p.air=air; p.rope=rope;p.low=low;
    a[3]=0;
    if(rope)hang(p,g,dt);
    else if(low)slide(p,g,dt);
    else if(air)lifted(p,g,timeLeft(g,below));
    else{
      run(p,rate,speed,dt);
      const t=p.groundTime,strength=p.landStrength;
      const yieldBody=strength*(1-ease(.028,.17,t));
      a[1]+=.48*yieldBody;a[2]+=.28*yieldBody;
      for(const k of [4,9]){
        const plant=(k===4?-1:1)===p.front;
        a[k+3]-=(plant?.16:.85)*yieldBody;
        a[k+4]-=(plant?.21:.60)*yieldBody
      }
    }
    if(!rope&&!low&&air){
      p.heel=p.edge*p.since*Math.exp(-19*p.since);
    }else{
      const t=p.groundTime;
      p.heel=air||low?0:Math.sin(19*t)*Math.exp(-13.3*t)*34*p.landStrength
    }
    cross(p,dt);
    if(p.blendTime<p.blendSpan)p.heel+=p.fromHeel*(1-ease(0,p.blendSpan,p.blendTime));
    if(p.first){p.q.set(a);p.first=false}
    const rates=low?[46,43,34,49,48,43,39,36,31]:[55,39,30,45,51,56,38,36,29];
    for(let k=0;k<14;k++){
      const j=k<9?k:k-5;
      follow(p,k,a[k],!air&&!low&&j>=4&&j<=6?76:rates[j],dt)
    }
    p.vy=g.vy;p.lastLift=g.lift;
    return p.pose=pose(p,dt)
  }
  function interpolate(a,b,t){
    const read=k=>mix(a[k],b[k],t);
    // Both skeletons use the same segment lengths. Interpolate the joint
    // angles, so a foot in a slow-motion arc never shortens the shin.
    const legs=a.legs.map((leg,i)=>{
      const next=b.legs[i];
      const angle=k=>{
        const d=next[k]-leg[k];
        return leg[k]+t*Math.atan2(Math.sin(d),Math.cos(d))
      };
      const u=angle('a'),v=angle('b'),k=41*Math.sin(u),z=41*Math.cos(u);
      return {s:leg.s,a:u,b:v,k,z,f:k+40*Math.sin(v),h:z+40*Math.cos(v),boot:angle('boot')}
    });
    const arms=a.arms.map((arm,i)=>{
      const v=k=>mix(arm[k],b.arms[i][k],t);
      return {a:v('a'),b:v('b'),shoulder:v('shoulder'),swing:v('swing')}
    });
    return {hip:read('hip'),grip:(t<.5?a:b).grip,look:read('look'),tilt:read('tilt'),crouch:read('crouch'),legs,arms}
  }
  return {newRig,update,interpolate,leg}
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Parkour;
