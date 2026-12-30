// Adapted from iyoyovo / swift-link @ 27a8916
'use strict';
// Side-view animation in the runner's coordinate system (169 units per
// runner height, +x along the road, +y down). Never writes simulation state.
const Gait=(()=>{
  const {sin,cos,PI,hypot,abs,min,max,sqrt}=Math;
  const tau=2*PI,hipLength=41,shinLength=40;
  const clamp=(v,a=0,b=1)=>min(b,max(a,v));
  const mix=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
  const ease=(a,b,x)=>smooth((x-a)/(b-a));
  function curve(keys){
    // Monotone cubic through authored poses, with continuous velocity.
    const tangent=keys.map((row,i)=>row.map((v,k)=>{
      if(!i||i+1===keys.length)return 0;
      const a=keys[i-1],b=keys[i+1],m=(v-a[k])/(row[0]-a[0]),n=(b[k]-v)/(b[0]-row[0]);
      return m*n>0?2*m*n/(m+n):0
    }));
    return (t,edgeSlope=0)=>{
      let i=1;
      while(i<keys.length-1&&t>keys[i][0])i++;
      const a=keys[i-1],b=keys[i],h=b[0]-a[0],u=clamp((t-a[0])/h),f=smooth(u);
      return a.slice(1).map((v,j)=>mix(v,b[j+1],f)+h*u*(1-u)*
        ((1-u)*(j===0&&i===1?edgeSlope:tangent[i-1][j+1])-u*(j===0&&i===keys.length-1?edgeSlope:tangent[i][j+1])))
    }
  }
  // Ankle contact is measured at the sole, including toe rotation.
  const sole=r=>max(17.6*sin(r)+8.0*cos(r),19.1*sin(r)+6*cos(r),-5.7*sin(r)+9.8*cos(r),10*cos(r)+5*sin(r));
  const toe=r=>17.6*cos(r)-8.0*sin(r);
  const leg=(x,y,r)=>[x,y,r];
  const arm=(a,b)=>[a,b];
  const blend=(u,v,w)=>u.map((a,i)=>mix(a,v[i],w));
  const legPos=l=>[l.f,l.h,l.boot];
  const armPos=(p,i)=>[p.arms[i].a-p.tilt,p.arms[i].b-p.tilt];
  const swing=curve([
    // Phase, ankle X, ankle Y, boot angle in hip space.
    // Keep extending past toe-off, then let the knee lead the heel back in.
    [0,-41.34,68.2,.76],[.187,-64,37.7,1.34],[.276,-57,19.5,1.51],
    [.36,-42,11.4,1.574],[.51,-9,20,1.035],[.645,24,29,.47],
    [.775,45.2,39,.095],[.851,46.7,50,-.151],[.957,29,67,-.128],
    [1,20,71.8,-.04]
  ]);
  function pump(t,stance){
    // When contact time shortens, the wrist must clear the hip
    // sooner. Keep the elbow bent as the hand passes the belt.
    const fast=ease(.318,.142,stance);
    const u=tau*(t+.055*fast)-.603;
    return arm(-.321+1.447*sin(u),1.04+1.805*sin(u-.31)+.16*cos(2*u))
  }
  const supportSpan=(rate,stride)=>clamp(72*rate/stride,.125,.38);
  // Integrate the distance actually run on the support foot. Two
  // equally long strides can have different speed profiles after a
  // hook release. Let the airborne half return to the gait clock.
  function roadPhase(p,g,width,dt){
    const stride=width*max(5.5,abs(g.speed));
    const phase=p.phase,step=phase%.5;
    let a=p.strike;
    if(!a||step<a.step){
      a=p.strike={distance:step*stride/p.rate}
    }else a.distance+=stride*dt;
    a.step=step;
    const stance=supportSpan(p.rate,stride);
    const lead=a.lead??clamp(a.distance*p.rate/stride-step,-.096,min(.096,.58*(.5-stance)));
    // On a decelerating stride the toe leaves the road ahead of the
    // normal beat. Stop accumulating the offset there. Give it the
    // whole flight, including that head start, to rejoin the clock.
    if(a.lead==null&&lead>.002&&step+lead>=stance){
      a.lead=lead;a.off=stance-lead
    }
    // Accelerating downhill can shorten the computed stance before
    // the traction foot has actually travelled the full stride.
    const release=lead<0?min(.402,stance-lead):stance;
    return phase+lead*(1-ease(a.off??release,.5,step))
  }
  function running(p,g,width,phase=p.phase){
    const speed=max(5.5,abs(g.speed)),stride=width*speed;
    const stance=supportSpan(p.rate,stride),step=phase%.5;
    const span=stance*stride/p.rate;
    // On a very short stance, give the hip a little longer to settle
    // and keep its drop shallow enough for the shin to follow the road.
    const fastStep=ease(820,1450,stride);
    const settle=stance*(.39+.068*fastStep);
    const loading=1-ease(settle,stance+.045,step);
    const down=ease(0,settle,step)*loading;
    const lift=ease(stance*.44,stance+.045,step)*(1-ease(stance+.045,.5,step));
    const H=81.8-(6.43-2.8*fastStep)*down+5.82*lift;
    const body={h:H,tilt:.324+.155*clamp((speed-6)/10)+.037*down-.024*lift+.065*p.accel,
      gaze:.069+.037*down-.028*lift,crouch:0,legs:[],arms:[],grip:1,load:.12*down,open:0};
    for(let i=0;i<2;i++){
      const t=(phase+.5*i)%1;
      let l;
      if(t<=stance){
        // Roll over the toe without stopping the boot at toe-off.
        const u=t/stance,f=clamp((u-.38)/.62);
        const r=mix(-.04,.76,smooth(f))-.744*f*f*(1-f);
        const x=20-span*u+toe(-.04)-toe(r);
        l=leg(x,H-sole(r),r)
      }else{
        const v=(t-stance)/(1-stance);
        const travel=span*(1-stance)/stance;
        l=swing(v,-travel);
        // Continue the ankle rotation at 1.2 radians per unit of
        // stance, under exactly the same toe as the grounded step.
        const early=v*max(0,1-v/.126)**2*travel;
        const roll=early*1.2/span;
        l[0]+=toe(l[2])-toe(l[2]+roll);
        l[2]+=roll;
        l[1]-=.20*early;
        // On short, fast strides, give the heel room to travel
        // under the pelvis before flicking the shin forward.
        const fast=ease(2.68,4.32,p.rate/(1-stance));
        l[1]+=9*fast*ease(.28,.50,v)*(1-ease(.50,.79,v));
        l[0]+=(72-span)*(1-ease(0,.49,v));
        if(v>.823){
          // Draw the foot back before touchdown. At contact the
          // sole is already moving at the speed of the road.
          const w=ease(.823,.976,v);
          const distance=(1-t)*stride/p.rate;
          const reach=33*(1-Math.exp(-distance/33));
          const dx=20+reach+toe(-.04)-toe(l[2]);
          const y=H-sole(l[2])-18*ease(1,.84,v);
          l[0]=mix(l[0],dx,w);
          l[1]=mix(l[1],min(y,sqrt(max(0,78.6**2-(dx-2.1)**2))),w)
        }
        l[1]=min(H-sole(l[2]),l[1])
      }
      body.legs.push(l);body.arms.push(pump(t,stance))
    }
    return body
  }
  // From the toe to the reaching hand, then through the knee drive.
  // The forefoot keeps turning under the hip as the second knee passes.
  const strideArc=curve([
    // u     leading thigh, shin, shoe       support thigh, shin, shoe
    [0,      1.27,-.79,.58,                 -.19,-.55,.75],
    [.078,   1.93,-.66,.95,                 -.36,-.69,1.12],
    [.132,   2.139,-.403,.68,               -.62,-.93,1.18],
    [.19,    2.086,.026,.188,               -.765,-1.085,1.33],
    [.264,   1.986,.501,-.14,               -.756,-1.50,1.51],
    [.338,   2.066,.269,-.062,              -.38,-2.116,1.747],
    [.396,   1.758,-.125,.234,               .352,-2.215,1.91],
    [.462,   1.07,-.773,.655,               1.41,-1.429,1.02],
    [.526,    .192,-1.63,1.173,             2.166,-.474,.525],
    [.584,   -.124,-1.99,1.68,              2.165,.105,.005],
    [.65,    -.083,-2.12,1.766,            1.892,.435,-.137],
    [.721,    .274,-1.843,1.357,           1.442,.788,-.293],
    [.792,    .39,-1.393,.829,             1.047,.722,-.327],
    [.877,    .118,-1.215,.72,              .715,.363,-.156],
    [.937,   -.163,-1.594,1.153,            .641,.151,-.115],
    [.978,   -.058,-1.888,1.317,            .675,-.053,-.078],
    [1,       .02,-1.952,1.35,              .657,-.128,-.049]
  ]);
  // Stagger the throw, elbow reversal, wrist pass and foot exchange.
  // At the apex the mass is still moving forward as the heels close.
  const armArc=curve([
    [0,      -.79,.35,          .584,2.18],
    [.081,  -1.402,-.39,        1.324,2.652],
    [.132,  -1.623,-.663,       1.774,2.638],
    [.201,  -1.854,-1.347,      2.036,2.392],
    [.285,  -1.549,-1.027,      1.492,1.708],
    [.352,  -1.03,.698,          .678,.84],
    [.419,   -.202,1.908,       -.675,.444],
    [.482,    .902,2.51,       -1.49,-.145],
    [.542,   1.415,2.479,      -1.823,-.767],
    [.612,   1.309,1.914,      -1.619,-1.225],
    [.699,    .603,1.428,      -1.263,-1.106],
    [.768,    .357,1.873,       -.985,-.356],
    [.864,    .81,2.463,       -1.36,-.635],
    [.947,    .96,2.678,       -1.51,-.441],
    [1,       .633,2.281,      -1.061,-.159]
  ]);
  const lineOfAction=curve([
    // u     pitch, gaze, pelvis height, extension
    [0,      .409,.023,82,.45],
    [.079,   .526,-.161,85,.88],
    [.146,   .504,-.177,86,1],
    [.226,   .355,-.087,84.3,1],
    [.307,   .245,-.04,81,.86],
    [.406,   .462,.027,79.6,.46],
    [.474,   .442,.096,81.8,.336],
    [.557,   .274,.139,83.1,.615],
    [.65,    .127,.171,81.9,.89],
    [.73,    .148,.128,81,.91],
    [.813,   .239,.096,82,.98],
    [.925,   .359,.026,83,.75],
    [1,      .377,.036,82,.49]
  ]);
  function strideFrame(u){
    const [a,b,r,c,d,s]=strideArc(u);
    const legAt=(m,n,angle)=>[hipLength*sin(m)+shinLength*sin(n),
      hipLength*cos(m)+shinLength*cos(n),angle];
    const front=legAt(a,b,r);
    front[1]+=9.51*ease(.38,.453,u)*(1-ease(.453,.518,u));
    return [...front,...legAt(c,d,s),...armArc(u),...lineOfAction(u)]
  }
  // Stepping off a roof has no second push. Let the last stride unfold,
  // with the hands lifting for balance and the heel trailing the knee.
  const drop=curve([
    // The forward heel stays under its knee at the edge. First the
    // far arm rises, then the front elbow opens to find the next ledge.
    [0,    31,50,.06,  -44,53,.84,   -1.31,-.14,  .94,2.36, .352,.051,82,.64],
    [.119, 27,28,.39,  -63,37,1.30,  -1.56,-.63, 1.45,2.43, .371,.167,84,.81],
    [.230, 11,19,.84,  -52,18,1.61,  -1.91,-1.27,1.05,1.94, .406,.283,81,.59],
    [.345, 28,15,.49,  -37,12,1.52,  -2.19,-1.47, .43,1.41, .319,.288,78,.49],
    [.462, 53,26,-.17, -18,26,1.04,  -2.03,-1.33, .84,1.89, .165,.225,79,.83],
    [.578, 67,38,-.30, -26,40,.65,   -1.67,-1.12,1.37,2.17, .058,.131,81,.99],
    [.708, 54,57,-.14, -43,44,.81,   -1.16,-.83, 1.08,1.65, .09, .086,83,.94],
    [.844, 40,65,-.08, -51,35,1.04,  -1.46,-.28,  .65,1.82, .212,.033,83,.69],
    [1,    20,72,-.04, -34,28,1.18,  -1.03,.31,   .68,2.07, .337,.054,82,.42]
  ]);
  // On the cord the anchor hand drives the shoulder. The loose arm
  // sweeps wide while the trailing heel rises and the free knee kicks
  // through the low point. Index by rope angle to handle varying speeds.
  // The approach can last twice as long when the runner catches a
  // ring early. Use the time to the bottom, then the loaded rope angle.
  const swingLine=curve([
    // phase  free heel     grip heel      free arm    torso   gaze    h  reach
    [0,       21,41,.15,   -37,57,.96,    -1.11,-.13, .313,-.13,77,.55],
    // Lead with the elbow under the scarf. The back heel folds first,
    // then the other foot passes below it as the open hand swings forward.
    [.132,    13,39,.35,   -55,48,1.12,   -1.58,-.298, .443,-.185,75,.72],
    [.244,    -7,64,.61,   -61,23,1.65,  -1.235,-.525, .551,-.095,78,.94],
    [.371,   -36,65,.93,   -56,8,1.93,    -1.26,-1.064,.483,-.03,82,1],
    [.507,   -46,49,1.21,  -66,16,1.63,    -.48,.461,  .369,.041,82,.91],
    [.674,    -7,66,.52,   -53,29,1.41,    .787,1.802, .242,.043,80,.68],
    [.806,    11,54,.28,   -56,47,1.29,    -.41,.726,  .177,-.066,77,.59],
    [.950,    22,30,.21,   -42,55,1.03,   -1.57,-.61, .044,-.183,74,.63],
    [1.066,   34,19,.08,   -31,63,.78,    -1.86,-1.22,-.126,-.215,73,.79],
    [1.182,   49,16,-.12,   -19,67,.57,    -1.96,-1.42,-.276,-.194,74,.93],
    [1.323,   67,24,-.28,   -5,65,.49,    -1.62,-1.18,-.384,-.154,76,1],
    [1.481,   71,32,-.22,   10,62,.19,    -1.14,-.43, -.336,-.048,79,.83],
    [1.71,    33,48,.05,     6,18,.64,     -.64,.57,  -.193,.014,81,.63]
  ]);
  // Reach while finishing the step that was already underway.
  // The hand accelerates first. The ankle stays on the moving road
  // until the forefoot rolls off, and then joins the pendulum.
  function carryStep(p,g,width,b){
    const t=p.age,a=p.haul,from=p.from;
    const loaded=a.low||a.relay;
    if(t>=(loaded?.222:.184)){p.haul=null;return}
    const H=b.grip===1?1:0,F=1-H,carry=followThrough(p,t);
    const hand=ease(0,a.early?.093:loaded?.115:.11,t);
    const draw=a.low?ease(.003,.143,t):ease(.012,.132,t);
    const goal=b.legs.slice(),arms=b.arms.slice(),hip=b.h;
    between(carry,b,draw);
    b.arms[H]=blend(carry.arms[H],arms[H],hand);
    b.arms[F]=blend(carry.arms[F],arms[F],ease(.004,loaded?.152:.136,t));
    const flow=a.early?ease(.009,a.dive?.12:.128,t):ease(.026,.157,t);
    const span=a.dive?.029:.034,drift=span*(1-Math.exp(-t/span));
    b.h=mix(from.h+a.slope*drift,hip,flow);
    // A catch as soon as the fall ends still has to absorb the drop.
    // Fold only as far as the incoming speed hasn't already taken us.
    const under=a.dive&&a.early?ease(0,.048,t)*(1-ease(.048,.118,t)):0;
    if(under)b.h-=clamp(from.h+.02*a.slope-68,0,27)*under;
    const fold=a.early?ease(0,.112,t):ease(a.low?.014:.012,a.low?.17:.146,t);
    for(let i=0;i<2;i++)b.legs[i]=blend(carry.legs[i],goal[i],fold);
    // A slide interrupted during the first step has no fixed brace.
    // Carry the higher heel around the other knee without pinning it.
    if(a.early){
      const i=from.legs[0][1]<from.legs[1][1]?0:1;
      const hop=ease(0,.048,t)*(1-ease(.048,.114,t));
      const step=ease(-2,21,abs(from.legs[0][1]-from.legs[1][1]));
      // If the catching arm and the high heel share a side, that
      // heel has to travel past the supporting shoe on its way back.
      b.legs[i][1]-=(a.second&&i===H?22:13)*hop*step;
      b.legs[i][0]+=(i===F?7:-6)*hop*step;
      if(under){
        const shoe=b.legs[1-i];
        const ground=b.h+g.lift*169-sole(shoe[2]);
        shoe[1]=mix(shoe[1],max(shoe[1],ground+(a.second?10:4)),.6*under);
        const gap=ground-shoe[1],band=a.second?12*ease(0,.01,t)*(1-ease(.012,.026,t)):0;
        if(abs(gap)<band)shoe[1]-=(band-gap)**2/(4*band)
      }
    }
    if(a.foot==null)return;
    // Let the free leg finish passing even on a short lead-in.
    const free=1-a.foot;
    const lift=ease(.004,.098,t)*(1-ease(.098,.182,t));
    const forward=ease(10,-34,from.legs[free][0]);
    b.legs[free][0]+=(a.low?7:free===F?2+15*forward:-2)*lift;
    // Lift the free heel over the foot that is pushing off.
    if(a.relay&&free===H){
      const pass=ease(.007,.084,t)*(1-ease(.084,.166,t));
      b.legs[free][1]-=13*pass;
      b.legs[free][0]-=8*pass
    }
    const i=a.foot,shoe=from.legs[i],off=a.off,u=clamp(t/off);
    const rise=169*(g.lift-a.height),tipAngle=a.low?.913:.967;
    const roll=mix(shoe[2],tipAngle,smooth(u)),tail=max(0,t-off);
    let distance=(g.m-a.mark)*width;
    if(a.low){
      // The loaded foot is still skimming. Brake it over actual road
      // distance before rotating onto the toe and pulling the hip ahead.
      const stop=a.pace*a.brake,ramp=min(stop,a.pace*.021);
      distance-=stop;
      if(distance<ramp)distance=max(0,distance+ramp)**2/(4*ramp);
      const press=ease(0,off,t)*(1-ease(off,.206,t));
      b.crouch=from.crouch*(1-ease(.011,.123,t));
      b.dx+=6.5*press;
      distance-=(carry.legs[i][0]-shoe[0])*(1-ease(0,.032,t));
      b.gaze=mix(carry.gaze,b.gaze,ease(0,.068,t))
    }
    const x=shoe[0]+from.dx+toe(shoe[2])-toe(roll)-distance-b.dx;
    const pace=a.low?a.pace:width*g.speed;
    if(!a.kick){
      // Aim the hips over the sole. End with the pelvis still rising
      // so the cord can take the load without interrupting the push.
      const tip=shoe[0]+from.dx+toe(shoe[2])-toe(tipAngle)-pace*(a.low?off-a.brake:off*1.064);
      const limit=sqrt(max(0,(a.low?78.4:76.4)**2-(tip+1.5)**2))+sole(tipAngle);
      const fill=a.relay?min(7,max(0,a.slope)*off*.72):0;
      const ceiling=a.low?86:min(94.5,from.h+off*316);
      const peak=clamp(limit,from.h+fill,ceiling);
      a.kick={peak,vy:clamp((peak-from.h)/off,155,a.low?448:405)}
    }
    const {peak,vy}=a.kick;
    const y=mix(from.h,peak,smooth(u))+off*u*(1-u)*((1-u)*a.slope-u*vy);
    if(t<off){
      b.h=y-rise;
      // The catch can land between the collision and the actual
      // foot plant. Close that gap at the incoming speed.
      const gap=a.low&&a.second?max(0,from.h-shoe[1]-sole(shoe[2])):0;
      const press=clamp(2*gap/max(520,-a.slope),.009,.044);
      b.legs[i]=leg(x,y-sole(roll)-gap*(1-clamp(t/press))**2,roll)
    }else{
      if(!a.offPose){
        const speed=169*g.vy;
        a.offPose={x:x+pace*tail,h:peak-rise+speed*tail,slope:vy-speed,pace}
      }
      const end=a.offPose,v=clamp(tail/(loaded?.106:.098));
      b.h=mix(end.h,hip,smooth(v))+end.slope*tail*(1-v)**2;
      const coast=loaded?.022:.015;
      const travel=113*tail+coast*(end.pace-113)*(1-Math.exp(-tail/coast));
      // Preserve extension for the first instant of flight, before
      // the ankle curls back and the knee joins the swing.
      const up=(vy+215)*(loaded?.015:.0083)*(1-Math.exp(-tail/.015));
      const ankle=leg(end.x-travel,peak-sole(roll)-215*tail+up,roll+.38*tail);
      b.legs[i]=blend(ankle,goal[i],ease(off,loaded?.206:.174,t))
    }
  }
  // Let the hand catch while the rest of the body finishes its arc.
  function catchInAir(p,g,b,dt){
    const a=p.airCatch,t=p.age;
    if(t>=.253&&!a.push?.plant){p.airCatch=null;return}
    const carry=followThrough(p,t),H=b.grip===1?1:0,F=1-H;
    const hip=b.h,legs=b.legs.slice(),arms=b.arms.slice();
    const coast=.038*(1-Math.exp(-t/.038));
    between(carry,b,ease(.004,.12,t));
    b.arms[H]=blend(carry.arms[H],arms[H],ease(.001,.105,t));
    b.arms[F]=blend(carry.arms[F],arms[F],ease(.005,.124,t));
    const fold=ease(.008,.159,t);
    b.legs=legs.map((l,i)=>blend(carry.legs[i],l,fold));
    // If the hands or feet must change order in the side view, fold
    // the catching elbow and give the high heel a separate path.
    const swing=ease(-.22,.98,p.from.arms[F][0]-p.from.arms[H][0])
      *ease(0,.058,t)*(1-ease(.058,.118,t));
    const wrist=p.from.arms[H][1],free=p.from.arms[F][0];
    const foldHand=ease(2.65,2.03,wrist)*ease(1.23,1.89,wrist)*ease(-.72,.04,free);
    b.arms[H][1]+=.64*swing+.32*foldHand*ease(.001,.028,t)*(1-ease(.029,.091,t));
    const pass=ease(-10,64,p.from.legs[H][0]-p.from.legs[F][0])*4*fold*(1-fold);
    // With the opposite toe still driving, the raised heel crosses
    // above it. In a free leap the leg under the grip sweeps down.
    b.legs[H][1]+=(a.push?.plant?.support===F?-19:20)*pass;
    b.legs[F][1]-=8*pass;
    b.legs[F][2]+=.21*pass;
    b.h=a.push?hip:mix(p.from.h+a.slope*coast,hip,ease(0,.14,t));
    // The new hand is already pulling. Brake the approaching shoe
    // against road travel, roll over the toe, then sweep it back.
    if(a.skim&&t<.174){
      const {i,gap,load,mark,width,pace,contact:hit,drift}=a.skim;
      const l=p.from.legs[i],boot=b.legs[i],off=.063;
      const tail=max(0,t-off),roll=mix(l[2],.88,ease(hit*.5,off+.006,t));
      const leave=ease(off,.174,t),distance=(g.m-mark)*width;
      const slip=.02*(1-Math.exp(-tail/.02));
      const approach=min(hit,t);
      const travel=distance-pace*(tail-slip)-drift*approach*(1-.5*approach/hit);
      const soleGap=gap*(1-clamp(t/hit))**2;
      const x=l[0]+p.from.dx+toe(l[2])-travel-toe(roll)-b.dx;
      const y=b.h+g.lift*169-sole(roll)-soleGap;
      b.legs[i]=blend(boot,[x,y,roll],load*(1-leave));
      b.legs[1-i][1]-=9*load*ease(.007,.079,t)*(1-ease(.079,.174,t))
    }
    if(a.push?.plant){
      // The rope may engage before the pushing shoe has rolled off.
      // Finish that stroke while the shoulders already follow the rope.
      const step=a.push,i=step.plant.support;
      const start=p.from.legs[1-i];
      const space=p.from.h+step.rise-start[1]-sole(start[2]);
      const roll=ease(-18,-43,start[0])*(1-ease(.3,11,space));
      const lift=roll*ease(-.003,.044,t)*(1-ease(.044,.134,t));
      b.legs[1-i][0]-=7*lift;
      b.legs[1-i][1]-=14*lift;
      carryPush(step,g,b,dt,t,hip,legs)
    }
  }
  // A jump can span both the catch and the release. Keep its support
  // foot on the original clock and correct for travel under the rope.
  function carryPush(step,g,b,dt,elapsed,hip,legs){
    const support=step.plant,i=support.support;
    const take={...b,h:hip,arms:b.arms.map(v=>v.slice()),legs};
    step.age+=dt;
    drive(step,g,take,dt);
    const drift=(g.m-step.mark)*step.width-support.speed*elapsed;
    const leave=1-ease(support.off,support.off+.094,step.age);
    take.legs[i][0]-=drift*leave;
    b.dx=take.dx;b.h=take.h;
    b.legs[i]=take.legs[i];
    if(support.slide)b.crouch=take.crouch
  }
  // Late catches leave less time before the low point. The loose arm
  // folds closer to the ribs and rejoins the wide sweep overhead.
  const compactArm=curve([
    [0,-1.11,-.13],[.135,-1.52,-.31],[.273,-1.39,-.675],
    [.376,-1.179,-.428],[.516,-.47,.592],[.66,.293,1.348],
    [.802,-.405,.696],[.95,-1.57,-.61],[1.066,-1.86,-1.22]
  ]);
  function tension(p,b,g,width){
    const r=g.hook,H=b.grip===1?1:0,F=1-H;
    if(p.arc===0)p.startAngle=min(-.31,r.angle);
    const approach=r.duration?r.age/r.duration:1-r.angle/p.startAngle;
    const u=p.arc=r.angle<0?clamp(approach):1+.72*r.angle;
    const a=swingLine(u);
    b.legs[F]=a.slice(0,3);b.legs[H]=a.slice(3,6);
    const short=r.duration?ease(.77,.422,r.duration)*(1-ease(.935,1.063,u)):0;
    b.arms[F]=short?blend(a.slice(6,8),compactArm(u),short):a.slice(6,8);
    b.tilt=a[8];b.gaze=a[9];b.h=a[10];b.open=a[11];
    b.crouch=0;b.load=.29*ease(.56,.972,u)*(1-ease(.972,1.3,u));
    // Measure in the projected plane of the course. As the pin passes
    // overhead, the forearm follows the line and the elbow straightens.
    const dx=(r.at-g.m)*(r.duration?width:169*.235)-50*sin(b.tilt);
    const dy=169*((r.duration?4.09:4.54)-g.lift)-b.h-52*cos(b.tilt);
    const line=PI-Math.atan2(dx,max(110,dy));
    // Keep the elbow clear of the face approaching the pin. As the
    // body moves past the wrist, extend through the top and fold back.
    const pass=ease(.884,1.106,u);
    const front=mix(1.62,1.91,ease(.153,.79,u));
    const back=line+.48-.20*ease(1.34,1.62,u);
    const wrist=mix(2.39,line+.043,ease(.17,.839,u));
    b.arms[H]=[mix(front,back,pass),wrist-.083*pass]
  }
  // The last grip travels above the shoulder. The feet keep sweeping
  // forward for a beat after release before the shoulder overtakes them.
  // The front arm swings past the waist before the hand that held
  // the rope sweeps down through the scarf. The hips follow the kick.
  const cast=curve([
    // u    kicking leg     folded leg      free arm      throwing arm    pitch, eyes, height, reach
    [0,      67,27,-.27,     1,61,.33,     -1.68,-1.22,  -2.31,-2.82,  -.375,-.164,76,.94],
    [.091,   72,31,-.23,   -12,57,.19,     -1.72,-.85,   -2.08,-2.35,  -.274,-.103,81,1],
    [.179,   54,59,-.119,    4,25,.38,       -.4,1.34,   -1.963,-2.06,  -.026,-.044,84,.85],
    [.264,   16,65,.14,     36,22,.41,       .88,2.69,   -1.53,-.839,    .242,.063,81,.62],
    [.347,   -8,50,.84,     42,13,.03,      1.27,2.76,   -1.29,-.52,    .359,.117,78,.53],
    [.447,  -43,25,1.47,    45,13,-.114,    1.71,2.519,  -1.68,-.984,  .253,.073,81,.84],
    [.549,  -60,12,1.78,    55,23,-.11,    1.284,1.916,  -1.55,-1.322, .122,.1,83,.97],
    [.648,  -48,29,1.34,    68,30,-.23,      .84,1.41,   -1.38,-.78,   .088,.123,82,1],
    [.750,  -24,42,.88,     62,46,-.204,    .197,1.861,  -1.04,-.217,  .173,.094,81,.93],
    [.853,  -48,49,.861,    52,58,-.124,    .669,2.44,   -1.76,-1.09,  .278,.059,83,.74],
    [.939,  -56,38,1.21,    40,70,-.093,    1.03,2.6,    -1.37,-.467,  .356,.041,83,.61]
  ]);
  // With little air time, send the raised hand round the back but
  // exchange legs close to the hip. No extra kick before touchdown.
  const quickCast=curve([
    [0,      31,21, .1,   -33,64,.78,   -1.82,-1.16,  -3.02,-3.11, -.10,-.192,74,.76],
    [.118,   46,28,-.12,  -14,63,.59,   -1.42,-.12,   -2.46,-2.75, -.048,-.103,78,.9],
    [.215,   39,52, .07,   13,37,.52,    -.131,1.896, -2.19,-1.908,  .102,-.032,81,.87],
    [.332,    3,54, .39,   33,17,.30,     .8,2.53,   -1.556,-.944,   .281, .076,80,.72],
    [.448,  -37,36,1.07,   45,21,-.03,   1.37,2.66,   -1.62,-1.04,  .326, .115,79,.67],
    [.571,  -56,17,1.64,   58,30,-.18,   1.49,2.27,   -1.88,-1.24,  .183, .176,81,.91],
    [.693,  -45,19,1.39,   64,43,-.29,    .97,1.82,   -1.52,-.72,   .114, .14, 82,.98],
    [.812,  -32,36,.79,    51,56,-.14,    .50,1.94,   -1.17,-.42,   .211, .09, 83,.86],
    [.916,  -38,51,.76,    37,67,-.12,    .82,2.45,   -1.37,-.53,   .331, .04, 83,.66]
  ]);
  // Letting go in front of the pin: bring the front knee through
  // while the same arm is still reaching. No reversal of the wrist.
  const sail=curve([
    [0,     -8,49,.55,  -49,36,1.43,  -1.47,-.67,   1.77,2.51,  .31, -.09,78,.82],
    [.142,  17,39,.34,  -57,28,1.46,  -1.82,-.98,   2.02,2.52,  .23, .014,82,.98],
    [.251,  37,23,.16,  -53,27,1.46,  -2.03,-1.36,  1.69,2.24,  .27, .086,83,1],
    [.387,  53,19,-.14, -36,52,.94,   -1.79,-1.08,   .94,2.18,  .32, .195,80,.81],
    [.517,  46,33,-.21, -10,56,.56,   -1.17,-.27,    .36,1.86,  .274,.18, 78,.56],
    [.659,  65,38,-.27, -33,35,.97,   -1.44,-.46,   1.19,2.22,  .082,.086,81,.84],
    [.766,  57,54,-.19, -53,20,1.41,  -1.74,-.76,   1.27,2.02,  .128,.076,83,.95],
    [.884,  39,65,-.12, -47,25,1.18,  -1.25,-.32,    .90,1.95,  .255,.037,83,.8],
    [1,     20,72,-.04, -34,28,1.18,  -1.03,.31,     .68,2.07,  .337,.054,82,.42]
  ]);
  // Preserve the velocity with which each joint leaves the swing.
  // Match both position and tangent at its own point in the flight.
  function launchPlan(p,F,T,flight){
    const amount=ease(.555,.724,flight);
    const high=ease(.831,1.065,flight)*ease(50,70,p.from.legs[F][0]);
    const arc=u=>{
      if(!amount)return quickCast(u);
      const q=cast(u),offset=ease(.32,.60,u)*(1-ease(.76,.98,u));
      if(offset){
        // Lead with the arm that let go. The other wrist and trailing
        // heel turn later, so the four limbs never reverse in unison.
        const follow=cast(u-.014*offset),swing=cast(u+.025*offset);
        for(let i=0;i<3;i++)q[i]=follow[i];
        q[6]=follow[6];q[7]=follow[7];
        q[8]=swing[8];q[9]=swing[9]
      }
      if(amount<1)return blend(quickCast(u),q,amount);
      // On a high release the front shoe has already kicked out.
      // Sweep it down, tuck the opposite heel and let the free arm
      // start its return without repeating the end of the swing.
      if(high&&u<.33){
        const beat=high*(1-ease(.146,.33,u));
        q[0]-=7*beat;q[1]+=12*beat;q[2]+=.22*beat;
        q[3]-=19*beat;q[4]-=4*beat;q[5]-=.08*beat;
        q[6]+=.16*beat;q[7]+=.436*beat;q[8]+=.19*beat;q[9]+=.168*beat;
        q[10]+=.026*beat
      }
      return q
    };
    const pace=mix(max(.532,flight),clamp(flight,.748,.886),amount);
    const values=z=>[...z.legs[F],...z.legs[T],...z.arms[F],...z.arms[T],z.tilt,z.gaze,z.h,z.open];
    const source=values(p.from),history=p.history?values(p.history):source;
    const lanes=[];
    const join=(start,end,u)=>{
      const goal=arc(u),a=arc(u-.002),b=arc(u+.002);
      for(let j=start;j<=end;j++){
        const limit=j<6&&j%3!==2?568:j===12?208:j===11?3.4:11;
        const v0=clamp((source[j]-history[j])/p.sample,-limit,limit);
        const v1=(b[j]-a[j])/.004;
        lanes[j]=[u,source[j],goal[j],v0*pace*u,v1*u]
      }
    };
    // Preserve the two wrist tangents until the hands take separate
    // paths. The loose arm leads the exchange and clears the high knee.
    join(0,2,.125);join(3,5,.164);join(6,7,.195);
    join(8,9,.181);join(10,11,.157);join(12,13,.141);
    return {lanes,pace,flight,arc}
  }
  function launchFrame(p){
    const {lanes,pace,flight}=p.cast;
    // Let a short swing finish its first beat before shortening the
    // rest. On a high launch let the extra time out gradually.
    const coast=flight>pace?(1-p.arc)**3:1-ease(.174,.64,p.arc);
    const u=p.arc*(1+(flight/pace-1)*coast);
    const pose=p.cast.arc(u);
    for(let i=0;i<lanes.length;i++){
      const [span,from,to,v0,v1]=lanes[i];
      if(u>=span)continue;
      const k=u/span;
      pose[i]=mix(from,to,smooth(k))+k*(1-k)*((1-k)*v0-k*v1)
    }
    return pose
  }
  function leaveRope(p,b,F,T,eta){
    const a=launchFrame(p);
    // Keep the opposite arm and heel moving into a long descent.
    // On a short flight leave room for a complete landing stride.
    const span=ease(.666,.828,p.cast.flight);
    const t=(1-ease(mix(.683,.9,span),mix(.869,1,span),p.arc))
      *ease(mix(.012,.009,span),mix(.153,.088,span),eta);
    b.legs[F]=blend(b.legs[F],a.slice(0,3),t);
    b.legs[T]=blend(b.legs[T],a.slice(3,6),t);
    b.arms[F]=blend(b.arms[F],a.slice(6,8),t);
    b.arms[T]=blend(b.arms[T],a.slice(8,10),t);
    b.tilt=mix(b.tilt,a[10],t);b.gaze=mix(b.gaze,a[11],t);
    b.h=mix(b.h,a[12],t);b.open=mix(b.open,a[13],t)
  }
  // Press the rear palm to the ground, extend the leading heel while
  // sliding under the gate, then tuck the planted foot back under the hip.
  const slideLine=curve([
    // age   hip   pitch   bent ankle  heel   boot   free arm    gaze
    [.09,    30,   -.81,      21,     64,   -.24,    .99,2.28, .06],
    [.19,    24,  -1.09,      24,     74,   -.49,   1.26,2.64,-.15],
    [.311,   21,  -1.218,     26,     78.5, -.584,  1.19,2.29,-.12],
    [.482,  22.5, -1.164,     36,     79,   -.335,  1.48,1.93, .024],
    [.647,  24.7, -1.07,      31,     76,   -.229,  1.51,2.12, .069],
    [.812,  23.1, -1.135,     20,     74,   -.36,   1.11,2.51,-.053],
    [.919,  24.4, -1.059,     12,     72,   -.52,    .77,2.66,-.084],
    [1.07,  31.7,  -.82,      14,     65,   -.48,    .93,2.41, .015]
  ]);
  function skim(p,b){
    const u=p.age,w=p.slip||p.dive?.swing||p.dive?.drop?1:ease(.111,.219,u);
    if(!w)return;
    const a=slideLine(u),r=p.brace,f=1-r,i=1-p.palm;
    b.h=mix(b.h,a[0],w);b.tilt=mix(b.tilt,a[1],w);
    b.gaze=mix(b.gaze,a[7],w);b.load=.17+.48*ease(-1.02,-1.212,b.tilt);
    const soleAt=(x,v)=>[x,a[0]-sole(v),v];
    b.legs[r]=blend(b.legs[r],soleAt(a[2],-.072+.23*ease(.86,1.04,u)),w);
    b.legs[f]=blend(b.legs[f],soleAt(a[3],a[4]),w);
    b.arms[i]=blend(b.arms[i],a.slice(5,7),w);
    b.arms[p.palm]=blend(b.arms[p.palm],[-1.08,-.56-.17*sin(7.2*u)],w)
  }
  // A grounded slide starts with the current step. Lower the hips
  // ahead of the reclining chest, and move the rear heel underneath
  // before the free leg extends. Keep an incoming shoe on the floor.
  function slip(p,b){
    const t=p.age,a=p.from,s=p.slip;
    if(t>=.202)return;
    const carry=followThrough(p,t);
    const tuck=ease(-.006,.156,t),lean=ease(.012,.162,t);
    const press=ease(0,.035,t)*(1-ease(.035,.078,t));
    // Keep the last part of a fall or rebound on the first step
    // after a swing. Spend the extra speed as the knees bend.
    const drift=clamp(s.speed,-235,135);
    const extra=s.touchdown?clamp(s.speed,-684,420)-drift:0;
    const sink=extra?extra*.015*(1-Math.exp(-t/.015)):0;
    b.h=mix(a.h+(drift*t+sink)*(1-tuck),b.h,tuck);
    b.dx=mix(a.dx,0,tuck)+2.84*press;
    b.tilt=mix(carry.tilt+.062*press,b.tilt,lean);
    b.crouch=mix(a.crouch,1,ease(.01,.202,t));
    b.gaze=mix(carry.gaze,b.gaze,ease(.006,.139,t));
    b.load=mix(a.load,b.load,tuck)+.32*press;
    // Send the leading heel forward before gathering the other foot.
    // A long trailing leg needs more time to travel under the hip.
    const stretch=ease(-25,-58,a.legs[p.brace][0]);
    const swing=a.arms[p.palm][0]-a.arms[1-p.palm][0];
    const cross=ease(-.46,.45,swing);
    // When the shoe in stance goes forward, hold the following heel
    // back a beat. Otherwise the elbows are exchanging places. Draw
    // one past the ribs as the opposite hand clears the lifting knee.
    const reach=s.touchdown&&p.brace===s.planted?ease(-.95,.05,swing):0;
    const pass=reach*ease(0,.045,t)*(1-ease(.045,.115,t));
    const back=s.touchdown&&p.brace!==s.planted?ease(-32,-13,a.legs[p.brace][0]):0;
    const heel=12*back*ease(0,.056,t)*(1-ease(.078,.137,t));
    const adjust=.017*cross;
    const wave=cross*ease(.002,.047,t)*(1-ease(.069,.127,t));
    // The forward knee rises under the free hand during the first
    // part of the slide. Give the two elbows separate paths over it.
    const arc=ease(.007,.069,t)*(1-ease(.069,.135,t));
    for(let n=0;n<2;n++){
      const bent=n===p.brace,anchor=n===s.planted;
      const shoe=b.legs[n],v=carry.legs[n];
      const glide=ease(bent?mix(.02,.007,stretch):.002,bent?mix(.171,.15,stretch):.122,t);
      const roll=mix(v[2],shoe[2],ease(0,bent?.132:.161,t));
      const d=mix(v[0],shoe[0],glide)-(bent?heel:0);
      const contact=anchor?s.touch:bent?.103:.12;
      const low=max(0,a.h-v[1]-sole(v[2])+(anchor?0:min(0,sink)));
      // A rising shoe can finish its upswing. A loaded one stays down.
      const gap=(anchor?mix(min(s.gap,low),low,.75*ease(2,10,s.gap)):low)*(1-ease(0,contact,t));
      b.legs[n]=leg(d,b.h-sole(roll)-gap,roll);
      const arm=b.arms[n],palm=n===p.palm;
      // Open the bracing elbow while the other hand clears the chest.
      const clear=arc*(palm?cross:ease(-2,-17,a.legs[p.palm][0]));
      const shift=wave*(palm?.19:-.385);
      arm[0]=mix(carry.arms[n][0],arm[0],ease(palm?0:.013,palm?.113+adjust:.167,t))
        +shift+(palm?-.235:.2)*clear+(palm?-.29:.475)*pass;
      arm[1]=mix(carry.arms[n][1],arm[1],ease(palm?.016:.033,palm?.126+adjust:.181,t))
        -.94*shift+(palm?.06:.5)*clear+(palm?-.169:.27)*pass+(palm?0:.265*reach*arc)
    }
  }
  // A drop from an upper lane may be over twice as long as a drop
  // from a jump. Predict the contact from the *incoming* vertical speed
  // and gravity. A late S can cross the ground within this very tick.
  function beginDive(p,prev,g,dt,cancelled){
    const lift=p.lastLift;
    if(!cancelled&&!(lift>0))return null;
    const swing=cancelled||prev==='rope'||prev==='release';
    const hop=prev==='jump'&&lift<=1.08,again=prev==='double';
    const y=169*lift,speed=clamp(-p.vertical||0,again?-1400:hop?-1280:-470,830);
    if(swing)return {y,speed,time:lift/max(12,-g.vy),swing,low:cancelled||(prev==='rope'?p.arc<1:!p.overhead)};
    const v=max(12,-g.vy-8.24*dt),time=2*lift/(sqrt(v*v+16.48*lift)+v);
    const fast=ease(2300,3900,y/max(.01,time));
    // Leave the knee enough time to travel under the hip even on
    // short drops. Keep the long drop's support close to true contact.
    // The incoming hip may still be moving up as the player presses
    // down. Allow the push to finish before reversing its velocity.
    const rising=hop||again?ease(0,570,-speed):0;
    const foot=max(hop?.03:0,.014+.06*clamp(y/130)**.68,time+.007+.021*fast)+.015*rising;
    const first=min(.042+.004*rising,foot*.403),last=min(.048,foot*.365),slow=.082;
    const top=y+p.from.h,base=slideLine(foot)[0];
    const land=min(72,(top-.5*speed*foot+base*foot/slow)/(1+foot/slow));
    const stop=2*(land-base)/slow;
    // Integrate the incoming velocity, a steady fall, then the brake.
    // Both speed and height match as the knee takes the weight.
    const pace=(top-land-.5*(speed*first+stop*last))/(foot-.5*(first+last));
    const kick=hop&&p.lastVy>0&&lift<.555;
    const cross=hop&&p.lastVy>0&&lift>.65;
    // If the player interrupts the second push just above the road,
    // gather the lower heel sooner, before the higher knee opens up.
    const short=again?ease(135,64,y):0;
    return {y,speed,time,drop:{hop,again,short,kick,cross,foot,first,last,slow,top,land,stop,pace}}
  }
  function descendingHeight(a,start,b,finish,t){
    if(a.drop){
      const {foot,first,last,slow,top,land,stop,pace}=a.drop;
      if(t>=foot)return mix(b.h,land,(1-clamp((t-foot)/slow))**2);
      const approach=min(t,first),brake=max(0,t-foot+last);
      return top-pace*t+(pace-a.speed)*approach*(1-.5*approach/first)
        +.5*(pace-stop)*brake**2/last
    }
    if(a.swing&&!a.low){
      const u=clamp(t/finish);
      // Let the overhead swing finish rising before gravity pulls
      // the pelvis through. Ease into the low brace without a stop.
      const weight=smooth(u)+.215*u*u*(1-u)**2;
      return mix(a.y+start.h,b.h,weight)-a.speed*t*(1-u)**2
    }
    // A swing release already carries the load through one arm.
    const first=.034,last=.059;
    const span=finish-.5*(first+last);
    const progress=t<first?t*t/(2*first):t<finish-last?t-first/2:
      span-max(0,finish-t)**2/(2*last);
    const lead=min(t,first);
    const extra=a.speed*lead*(1-.5*lead/first);
    return mix(a.y+start.h,b.h+.5*a.speed*first,progress/span)-extra
  }
  function airSlide(p,b,g){
    const a=p.dive,t=p.age,start=p.from,carry=followThrough(p,t);
    const {time:hit,drop}=a,high=a.swing&&!a.low?ease(88,349,a.y):0;
    const finish=drop?drop.foot+drop.slow:a.low?max(.158,hit+.058):.158+.022*high;
    // On an interrupted takeoff the raised heel can still be behind
    // the supporting shoe. Keep the weight over the lower foot and
    // leave room for the other shoe to pass beneath the hip.
    const rear=start.legs[p.brace],front=start.legs[1-p.brace];
    const planted=rear[1]+sole(rear[2])>front[1]+sole(front[2]);
    const step=drop?.kick?ease(-14,10,rear[0]-front[0]):0;
    const up=step*ease(0,.048,t)*(1-ease(.067,.151,t));
    const room=up?21*up*(1-ease(71,99,drop.top)):0;
    const h=descendingHeight(a,start,b,finish,t)+room;
    b.h=h-169*g.lift;
    const curl=ease(.006,finish+.017,t);
    b.dx=mix(start.dx,b.dx,curl);
    b.crouch=mix(start.crouch,1,ease(.012,finish+.048,t));
    b.tilt=mix(carry.tilt,b.tilt,curl);
    b.gaze=mix(carry.gaze,b.gaze,ease(.008,finish,t));
    b.open=mix(start.open,0,ease(0,finish,t));
    b.load=mix(start.load,b.load,curl)+.46*ease(.013,hit+.03,t)*(1-ease(hit+.03,finish+.077,t));
    if(high){
      const brace=high*ease(.003,.091,t)*(1-ease(.091,.201,t));
      b.gaze+=.056*brace;b.tilt+=.069*brace;
      b.load+=.1*high*ease(.108,.152,t)*(1-ease(.152,.219,t))
    }
    const pad=drop?.hop?mix(3.4,20,ease(16,94,a.y)):drop?mix(20,2.4,drop.short):24+4*high;
    const band=pad*ease(0,.052,t)*(1-ease(finish-(drop?.054:.051),finish,t));
    // A heel tucked behind the hip has a longer path to the skid.
    const trail=ease(-39,-62,start.legs[p.brace][0]);
    const tight=a.low?ease(49,14,front[0]-rear[0]):0;
    const gather=drop?clamp(drop.foot+.014-.004*drop.short,mix(.104+.014*trail,.089,drop.short),.154):
      clamp(hit+.004,.095+.014*trail,.113)+.03*tight;
    const extend=ease(gather+.016*high,finish+.057,t);
    for(let i=0;i<2;i++){
      const bent=i===p.brace,heel=carry.legs[i],shoe=b.legs[i];
      const reach=ease(0,bent?gather:drop?.12:finish+.006,t);
      const x=bent?mix(12,shoe[0],extend):shoe[0];
      const y=bent?mix(drop?63:60+12*high,shoe[1],extend):shoe[1]+16*(1-extend);
      const roll=bent?mix(.12,shoe[2],extend):shoe[2];
      const leg=b.legs[i]=blend(heel,[x,y,roll],reach);
      if(high){
        // Point the leading toe into the drop. Keep the other
        // boot forward while the knee folds to take the load.
        const fall=ease(0,.098,t)*(1-ease(.098,.183,t));
        if(bent){
          leg[2]+=.68*high*fall;
          leg[0]-=4*high*fall
        }else{
          leg[0]+=7*high*fall;
          leg[1]-=3*high*fall
        }
        const narrow=ease(38,6,front[0]-rear[0])*ease(0,.067,t)*(1-ease(.067,.14,t));
        leg[0]+=(bent?-5:7)*narrow*high
      }
      if(step&&bent!==planted){
        leg[1]=mix(leg[1],min(leg[1],22),up);
        leg[2]=mix(leg[2],.13,up);
        leg[0]+=(bent?-13:6)*up;
      }else if(step){
        leg[1]=mix(leg[1],h-sole(leg[2]),.9*step*ease(0,.031,t)*(1-ease(.048,.096,t)))
      }
      if(!bent&&!drop){
        // Even a shallow drop can begin with the front knee raised.
        const gap=max(0,start.h+a.y-front[1]-sole(front[2]));
        const time=max(hit,.036+.052*ease(3,65,gap));
        const quick=ease(.071,.023,hit)*ease(0,time,t);
        leg[1]=mix(leg[1],h-sole(leg[2]),quick)
      }
      // The heel has to clear the other ankle before ground contact
      // is resolved. Reversing that order snaps a high heel down on
      // the frame it passes the edge of the soft landing range.
      const gap=a.low?max(0,start.h+a.y-start.legs[i][1]-sole(start.legs[i][2])):0;
      if(tight){
        const space=tight*ease(0,.062,t)*(1-ease(.062,.146,t));
        leg[0]+=(bent?-10:9)*space;
        if(bent)leg[1]-=9*space*ease(3,30,gap)
      }
      const floor=h-sole(leg[2]),room=floor-leg[1];
      if(bent&&abs(room)<band)leg[1]-=(band-room)**2/(4*band);
      if(a.low){
        const hold=ease(10,.4,gap)*(1-ease(.008,.091,t));
        leg[1]=mix(leg[1],floor-gap*(1-ease(0,.037,t)),hold)
      }
      const raw=carry.arms[i],dest=b.arms[i];
      const big=ease(.5,2.72,abs(start.arms[i][0]-dest[0]));
      const u=ease(i===p.palm?0:.006,.12+.068*big,t);
      const hinge=4*u*(1-u)*big;
      b.arms[i]=blend(raw,dest,u);
      b.arms[i][1]+=.55*hinge;
      if(a.low){
        // The free wrist folds past the palm before it braces.
        const lead=start.arms[1-p.palm],back=start.arms[p.palm];
        const close=ease(1.12,.18,lead[0]-back[0])
          *ease(2.36,1.66,lead[1])*ease(1.83,.65,lead[1]-back[1]);
        const clear=close*ease(0,.033,t)*(1-ease(.033,.108,t));
        b.arms[i][0]+=(i===p.palm?-.115:.015)*clear;
        b.arms[i][1]+=(i===p.palm?-.146:.43)*clear;
        if(i===p.palm){
          const guard=ease(1.51,.87,back[1])
            *ease(1,2.12,lead[1])*ease(0,.047,t)*(1-ease(.047,.131,t));
          b.arms[i][0]-=.257*guard;b.arms[i][1]+=.154*guard
        }
      }
      if(drop?.again&&i===p.palm){
        const fold=ease(1.28,.86,start.arms[i][1])*ease(-.39,.4,start.arms[i][0]);
        b.arms[i][0]-=.27*fold*ease(0,.041,t)*(1-ease(.041,.126,t))
      }
      // Lift the free wrist just as the forward knee comes through.
      if(drop&&i!==p.palm){
        b.arms[i][0]+=.12*ease(.006,.053,t)*(1-ease(.053,.12,t));
        if(drop.cross){
          const pass=ease(1.3,.53,start.arms[i][0])*ease(-.5,-.94,start.arms[p.palm][0])
            *ease(.001,.038,t)*(1-ease(.038,.109,t));
          b.arms[i][0]+=.55*pass;b.arms[i][1]-=.15*pass
        }
        if(drop.kick)b.arms[i][1]-=.28*ease(2.37,2.835,start.arms[i][1])*ease(0,.026,t)*(1-ease(.026,.079,t))
      }
    }
    if(t>=max(.24,finish+.08))p.dive=null
  }
  // Rejoin the stride under a very short grip. The lowered arm and
  // the heel it has lifted need longer to get round the passing limbs
  // than the toe that is still pressed into the road.
  function resumeStride(p,b,carry,w){
    const t=p.age,H=p.from.grip===1?1:0,F=1-H;
    const held=b.arms[H],free=b.arms[F],stride=b.legs[H];
    between(carry,b,w);
    if(p.tap.early||t>=.145)return;
    if(t<.132){
      const hand=b.arms[H]=blend(carry.arms[H],held,ease(0,.13,t));
      b.arms[F]=blend(carry.arms[F],free,ease(0,.111,t));
      const pass=ease(.1,.82,carry.arms[H][0]-held[0])*ease(2.85,1.55,hand[1]);
      const fold=pass*ease(0,.045,p.tap.duration)*ease(0,.061,t)*(1-ease(.061,.132,t));
      hand[0]-=.155*fold;hand[1]+=.86*fold
    }
    // A heel folded up behind the hip takes the lower route to the
    // next step. Avoid chasing the foot all the way out to full reach.
    const shoe=p.from.legs[H],high=ease(54,24,shoe[1])*ease(14,-33,shoe[0]);
    const fold=ease(0,.044,p.tap.duration)*high;
    if(fold){
      const v=mix(w,ease(0,.145,t),fold);
      const foot=b.legs[H]=blend(carry.legs[H],stride,v);
      foot[1]+=12*fold*ease(0,.054,t)*(1-ease(.054,.145,t))
    }
  }
  // A brief grab during a fast drop often ends before the sliding
  // pose has formed. Finish the incoming step under the short arc.
  function recoverStep(p,b,g,width,target,w,rest){
    const a=p.tap,t=p.age,from=p.from,i=1-p.front;
    const shoe=from.legs[i],other=from.legs[1-i],prev=p.history?.legs[i]||shoe;
    const start=from.h+a.height,toe0=shoe[0]+from.dx+toe(shoe[2]);
    const gap0=max(0,start-shoe[1]-sole(shoe[2]));
    // Keep the downward velocity through compression. Spread the
    // recoil across the pelvis, spine and gaze with decreasing amplitude.
    const drop=clamp(a.speed,-2600,490)*t*max(0,1-t/.114)**2;
    const soft=ease(0,.04,t)*(1-ease(.04,.109,t)),amount=ease(0,.046,t)*(1-ease(.051,.121,t));
    const low=start+.016*a.speed,back=ease(-19,-39,toe0-from.dx);
    const force=ease(.37,.02,from.tilt)*amount;
    const h=mix(start,target,w)+drop-(clamp(low-73,0,26)+4*back)*soft+clamp(62-low,0,14)*amount;
    b.dx=(b.dx||0)-6.5*force;b.tilt+=.25*force;b.gaze-=.07*force;
    b.h=h-rest;

    // Carry the current toe velocity into a road-relative roll, then
    // let the heel lift as the passing foot takes the next step.
    const roll=b.legs[i],front=b.legs[1-i],pace=width*max(abs(g.speed),5.5);
    const toeV=(toe0-(prev[0]+(p.history?.dx||0)+toe(prev[2])))/p.sample;
    const softness=.0055+.02*ease(1,26,gap0);
    const drift=softness*(1-Math.exp(-t/softness));
    const seat=ease(39,14,other[0]+toe(other[2])+from.dx-toe0)*ease(2,24,gap0);
    const pinch=seat*ease(0,.031,t);
    const base=toe0+clamp(toeV+pace,-560,1620)*drift-9*pinch;
    const off=clamp((30+base)/pace,.026,.061),lock=1-ease(off,.112,t);
    const angle=mix(shoe[2]+clamp((shoe[2]-prev[2])/p.sample,-9,9)*drift,.8,ease(0,off+.016,t));
    roll[2]=mix(roll[2],angle,lock);
    roll[0]=mix(roll[0],base-(g.m-a.mark)*width-toe(roll[2])-b.dx,lock);
    const speed=a.speed-(shoe[1]+sole(shoe[2])-prev[1]-sole(prev[2]))/p.sample;
    const until=clamp(2*gap0/max(420,-speed),.008,.032),f=clamp(t/until);
    const left=gap0*(1-smooth(f))+clamp(speed*until,-2.25*gap0,gap0)*f*(1-f)**2;
    roll[1]=mix(roll[1],h-sole(roll[2])-left,lock);

    const gap=h-sole(front[2])-front[1],margin=12*ease(0,.036,t)*(1-ease(.055,.117,t));
    const band=8*ease(0,.01,t)*(1-ease(.08,.136,t));
    if(gap<margin+band)front[1]-=gap<=margin-band?margin-gap:(margin-gap+band)**2/(4*band);
    front[0]+=14*pinch*(1-ease(.039,.093,t));
    // A trailing toe already at full extension needs an earlier transfer.
    const extended=ease(-34,-51,toe0);
    if(extended){
      const load=extended*ease(.002,.035,t)*(1-ease(.051,.106,t));
      const land=clamp(pace*.037,15,34),pull=clamp((t-.035)*pace,-16,53);
      const x=mix(front[0],land-pull,.24),ankle=mix(front[2],.21,load);
      const lower=h-sole(ankle),bound=sqrt(max(0,75.6**2-lower**2))-1;
      front[0]=mix(front[0],min(x,bound),load);
      front[1]=mix(front[1],lower,load);front[2]=ankle
    }

    // Release the elbow last, leaving room for the rising knee.
    const draw=ease(0,.049,t)*(1-ease(.056,.14,t));
    const cross=ease(.046,.11,t)*(1-ease(.11,.145,t));
    const held=b.arms[i],free=b.arms[1-i];
    const tight=ease(-.93,-.14,from.arms[1-i][0]),open=ease(2.73,1.63,from.arms[i][1]);
    free[0]-=(.152+tight*.55)*draw;free[1]-=(.18+.17*tight)*draw;
    held[0]-=.18*draw;held[1]+=.285*draw*open+.34*cross*ease(2.32,1.37,held[1])
  }
  // Pull the folded shoe underneath the pelvis. The palm releases
  // before the pushing knee straightens, leaving the long leg free
  // to swing forward on the first running step.
  function stand(p,b){
    const t=p.age,{delay}=p.stand;
    if(t>=.218){p.stand=null;p.from=null;return}
    const a=p.from,carry=followThrough(p,t),i=p.brace,j=1-i;
    const h=b.h,reach=ease(-.007,.158,t);
    const push=ease(.032,.125,t)*(1-ease(.125,.218,t));
    b.h=mix(a.h,mix(82,h,ease(.06,.165,t)),reach);
    if(p.tap?.low){
      const a=p.tap;
      b.h+=clamp(a.speed,a.dive?-1000:-216,657)*t*max(0,1-t/(a.dive?.104:.125))**2
    }
    b.dx=mix(a.dx,0,reach)+3.7*push;
    b.tilt=mix(carry.tilt,b.tilt,ease(-.004,.137,t))+.129*push;
    b.gaze=mix(carry.gaze,b.gaze,ease(0,.091,t));
    b.crouch=a.crouch*(1-ease(0,.126,t));
    b.load=mix(a.load,b.load,reach)+.26*push;
    const shoe=b.legs[i],foot=a.legs[i],roll=mix(foot[2],-.04,ease(0,.04,t));
    // Start braking on the skidding foot even if it is ahead of the
    // normal contact point. The toe stops on the same road coordinate
    // as the first running stride, without a one-frame correction.
    const dt=t-p.stand.touch,ramp=.016;
    const carryDist=p.stand.pace*(dt<ramp?max(0,dt+ramp)**2/(4*ramp):dt);
    const x=foot[0]+toe(foot[2])+a.dx-toe(roll)-carryDist-b.dx;
    const planted=leg(x,b.h-sole(roll),roll);
    shoe[0]-=b.dx;shoe[1]+=b.h-h;
    const take=ease(delay,max(delay+.027,p.stand.touch+.015),t);
    b.legs[i]=blend(planted,shoe,take);
    const boot=mix(a.legs[j][2],.285,ease(.008,.129,t));
    const sweep=mix(carry.legs[j][0],26,ease(0,.117,t));
    const fold=leg(sweep,b.h-sole(boot)-31*ease(.013,.129,t),boot);
    if(p.tap?.low){
      const from=a.legs[j];
      const lift=a.h-from[1]-sole(from[2]);
      fold[1]-=lift*(1-ease(0,.097,t))
    }
    b.legs[j]=blend(fold,b.legs[j],ease(.111,.192,t));
    for(let n=0;n<2;n++){
      const back=n===p.palm;
      const drive=blend(carry.arms[n],back?arm(-1.61,-.84):arm(.736,2.59),ease(.005,.083,t));
      const w=ease(.085,back?.19:.193,t);
      b.arms[n]=blend(drive,b.arms[n],w)
    }
  }
  function read(p){
    return {dx:p.dx||0,h:-p.hip,tilt:p.tilt,gaze:p.look+.14*p.tilt,crouch:p.crouch,
      legs:p.legs.map(legPos),arms:[armPos(p,0),armPos(p,1)],grip:p.grip,
      load:p.load??0,open:p.open??0}
  }
  function between(from,b,k){
    if(!from||k>=1)return b;
    b.dx=mix(from.dx||0,b.dx||0,k);
    for(const key of ['h','tilt','gaze','load','open','crouch'])b[key]=mix(from[key],b[key],k);
    for(let i=0;i<2;i++){
      b.legs[i]=blend(from.legs[i],b.legs[i],k);
      b.arms[i]=blend(from.arms[i],b.arms[i],k)
    }
    return b
  }
  // Predict contact with one-way upper lanes as well as the street.
  function remaining(g,below){
    const y=max(0,g.lift),v=g.vy;
    const street=(v+sqrt(v*v+16.48*y))/8.24;
    if(!below||v>.02||g.dives||y<.23)return street;
    const d=t=>y+v*t-4.12*t*t-below(g.m+g.speed*t);
    let prev=d(0);
    for(let t=.025;t<min(street,.36);t+=.025){
      const a=d(t);
      if(prev>=0&&a<=0&&a-prev>-.62){
        let lo=t-.025,hi=t;
        for(let i=0;i<5;i++){const z=(lo+hi)/2;if(d(z)>0)lo=z;else hi=z}
        return hi
      }
      prev=a
    }
    return street
  }
  function prepare(p,g,width,skidding,touchdown,landing,vault){
    const pose=p.prior,legs=pose.legs,dx=pose.dx||0;
    const travel=max(100,g.speed*width);
    // A jump can be buffered while the fast drop still has downward
    // momentum. Let the hip travel through the catch before rebounding.
    // A buffered landing and the next takeoff can share one game tick.
    // Rebase to the actual surface rather than the previous airborne Y.
    const buffered=p.lastVy<0&&g.lift<=p.lastLift&&p.kind!=='slide';
    const base=buffered?g.lift:p.lastLift,rem=169*(p.lastLift-base);
    const start=-pose.hip+rem;
    const down=buffered||touchdown||p.kind==='slide'?clamp(-p.vertical,0,vault?3900:3100):0;
    // From a high swing complete the descent before extending. Even
    // an instant rebound needs a loaded knee below full leg length.
    const catchDepth=landing?max(vault?start-61:0,min(max(0,start-35),down*.018)):
      min(max(0,start-36),down*(buffered?.018:.014)+rem);
    const rebound=ease(180,1050,down)*ease(27,43,start);
    const low=ease(61,26,start-catchDepth);
    const clearance=l=>max(0,-pose.hip-l.h-sole(l.boot));
    const lever=l=>l.f+dx+toe(l.boot)-toe(1.01);
    // A heel that has already swung behind the hip cannot take a
    // fresh load. At higher speeds prefer the incoming foot sooner.
    const score=l=>{
      const gap=clearance(l),late=max(0,travel*.052-lever(l)-40);
      return 1.38*gap+.18*abs(l.f-4)+2.27*late+1.15*max(0,-l.f-34)
    };
    let support=score(legs[0])<=score(legs[1])?0:1;
    // In the final instant of a stride the outgoing toe can still
    // deliver the jump. Avoid resetting the raised knee to the ground.
    const last=legs[1-support],run=p.kind==='run'&&!buffered;
    const heel=l=>l.f+dx+toe(l.boot)-toe(1.422);
    const canRoll=l=>run&&clearance(l)<5.1&&l.f< -26&&heel(l)-travel*.045> -59;
    if(canRoll(last)&&clearance(legs[support])>20)support=1-support;
    // When the runner reverses a slide very early, a loaded rear
    // shoe can keep moving under the pelvis. Leave the other leg
    // raised instead of jerking it down to take a second step.
    const back=legs[p.brace];
    // At walking pace the extended foot has travelled too far to
    // support a quick push. The other shoe is coming under the hip.
    // At speed let a heel already leaving the road finish its arc.
    const lead=skidding?ease(27,36,legs[p.palm].f)*(1-ease(220,380,travel)):0;
    const late=skidding&&travel>571&&back.f< -46&&clearance(back)>4;
    const heelIn=skidding&&!late&&back.f> -60&&clearance(back)<11+15*lead;
    if(heelIn||vault&&back.f>-64)support=p.brace;
    // On a fast landing the second knee can be close to the waist.
    // Push from the contacting toe while it is still within reach.
    // Only exchange feet once it can no longer support that push.
    const stance=legs[p.front];
    if(touchdown&&clearance(stance)<3.4&&heel(stance)+59>travel*.032)support=p.front;
    const l=legs[support];
    p.front=1-support;
    // Estimate where the planted shoe would be at full extension.
    // Start rolling the toe sooner when it would lag behind the hip.
    const gap=clearance(l);
    const pressure=run?ease(620,820,travel)*(1-ease(1,6,gap))*ease(55,63,travel*.044-lever(l)):0;
    const tail=touchdown?ease(-20,-32,l.f)*(1-ease(0,6,gap)):0;
    const roll=max(canRoll(l)?ease(-26,-41,l.f):0,pressure,tail);
    const speedy=ease(595,990,travel);
    const catchUp=ease(.1,40,gap);
    // A running jump may start between footfalls. Follow the lifted
    // shoe a little farther forward before loading it, without giving
    // a grounded jump or a slide any extra preparation.
    const stepping=run||skidding&&pose.crouch<.04;
    const airStep=stepping?ease(9,33,gap):0;
    const regular=mix(.017,.011,pressure)+.026*catchUp+.006*speedy*ease(4,32,gap)+.01*airStep;
    const slide=p.kind==='slide'&&!buffered&&pose.crouch>.9&&start<36&&down<200;
    const brakeTime=vault?.023+.015*ease(27,52,start)+.037*ease(52,196,start):.036;
    const press=slide?.004:landing?brakeTime:buffered?.039:mix(mix(regular,.012,low),.036,rebound);
    const shortest=.044+.029*ease(1,32,gap)+.032*speedy*ease(6,32,gap);
    // On a short stride the shoe lands farther ahead of the hip.
    // Spend a few more milliseconds pushing over it before leaving.
    const maxTime=.061+.014*ease(280,144,travel)+.019*ease(4,34,gap)+.026*speedy*ease(3,32,gap);
    const duration=mix(clamp((lever(l)+44)/travel,shortest,maxTime),.044,roll);
    const stroke=skidding?.059+.044*ease(88,42,start-catchDepth):0;
    let off=slide?.117:max(mix(duration,.107,low),.044+.065*rebound,stroke)+.01*airStep;
    if(vault)off=max(off,press+.058);
    if(touchdown)off=max(off,(.053+.041*ease(60,770,down))*ease(50,0,gap));
    const capacity=clamp((l.f+54)/56,.35,1);
    // A low, fast slide keeps travelling until the tucked shoe can
    // take the load under the rising pelvis. Integrate a short,
    // rounded transition from skid to a planted forefoot.
    const block=skidding&&support===p.palm?ease(14,38,lever(l)-travel*off):0;
    const tip=slide?.77+.35*speedy:1.01+(heelIn?.412*ease(-28,-58,l.f):.46*roll)-.27*block;
    // On a wide view, leave before the travelling road pulls the leg
    // beyond its reach. This clock only changes the drawn pose.
    if(pressure>0||tail>0)off=min(off,max(.035,(l.f+dx+toe(l.boot)-toe(tip)+64)/travel));
    const limit=slide?26:vault?37:41;
    const brake=slide||heelIn||vault?clamp(off-(l.f+dx+toe(l.boot)-toe(tip)+limit)/travel,0,off-.015):0;
    // A quick jump can interrupt the sliding shoe before the rear
    // foot is ready. Let the leading shoe finish braking instead.
    const reverse=skidding&&support===p.palm?1-ease(.21,.49,p.from.crouch):0;
    let glide=null;
    if((reverse||heelIn&&!slide)&&p.history){
      const z=p.history.legs[support],foot=l.f+dx+toe(l.boot);
      const speed=(foot-z[0]-p.history.dx-toe(z[2]))/p.sample;
      if(reverse){
        const v=clamp(travel+speed,0,2200)*reverse*.964*(1-ease(2,10,gap));
        const room=max(0,travel*off+26-foot+toe(tip));
        const span=min(.035,off*.58,2*room/max(1,v));
        if(span>.0001)glide={v,span}
      }else{
        // A recovering foot can be moving in either direction when
        // jump is pressed. Let that motion decay before pushing off.
        const drift=clamp(speed+(brake?0:travel),-1480,1320);
        const scale=ease(20,32,start)*(1-ease(4,14,gap));
        const v=(drift>0?.89:.87*ease(-52,-30,l.f))*drift*scale;
        const room=max(0,travel*(off-brake)+5-foot+toe(tip));
        const span=v<0?min(.022,.5*off):min(.026,.349*off,2*room/max(1,v));
        if(v&&span>.0001)glide={v,span}
      }
    }
    // A buffered input can start exactly on the landing tick.
    const cast=touchdown||buffered&&p.kind==='release'&&p.overhead;
    const spring=touchdown?1-ease(2,14,gap):0;
    p.plant={landing,vault,down,surface:cast?width:0,offset:0,spring,vy:clamp(p.vertical||0,-876,465),
      support,slide,tip,brake,reverse,glide,skidding,off,speed:travel,travel:0,roll,
      press:min(press,off*(.48+.06*catchUp+.035*airStep)),
      x:l.f+dx,boot:l.boot,gap,start,low,rebound,airStep,
      load:start-max(catchDepth,mix((3.34+1.67*capacity)*capacity,4.23-1.73*pressure,roll)*(1-low)),
      base,lean:pose.tilt}
  }
  function drive(p,g,b,dt){
    // The physical jump starts immediately. In the drawing, hold the
    // support toe in road space while the ankle, knee and hip extend.
    const a=p.plant,t=p.age,i=a.support,k=1-i;
    const carry=followThrough(p,t);
    const rise=max(0,(g.lift-a.base)*169);
    const tip=a.tip;
    const stop=a.glide ? .5*a.glide.v*a.glide.span : 0;
    const last=a.x+toe(a.boot)-toe(tip)-a.speed*(a.off-a.brake)+stop;
    const step=clamp(last+12,0,16-8*a.airStep)*ease(1,17,a.gap);
    const align=(8+1.5*a.airStep)*ease(-47,-6,last)+clamp(last+45,-16,0)*(1-ease(2,17,a.gap))
      +clamp(last-step-14,0,9)*(1-ease(3,16,a.gap));
    const shift=a.slide?clamp(last+23,5,14):mix(align,clamp(last+41.4,-19,0),a.roll);
    const ix=clamp(last-step-shift,-47,a.slide?22:8+10*a.reverse);
    // At the last instant the support hip is behind the other hip.
    // Roll off the toe with this side fully extended.
    // The twisting hip takes up a little of the final reach on a
    // low launch. Leave room for the knee without pulling up the toe.
    const H=sqrt(79.68**2-(ix+2.72*a.roll)**2)+sole(tip)+1.28*a.roll
      -(a.skidding?1.06*a.low:0);
    const sink=ease(0,a.press,t),u=clamp((t-a.press)/(a.off-a.press));
    const thrust=u*u*(a.slide?1.78-.78*u:2-u);
    const weight=ease(a.off,a.off+(p.tapped?.135:.108),t);
    const turning=mix(ease(0,a.off,t),clamp(t/a.off),.23);
    const r=mix(a.boot,tip,mix(ease(.02,1,u),turning,a.roll));
    const ramp=min(.017,a.brake),clock=min(t,a.off)-a.brake;
    const ground=ramp&&clock<ramp?max(0,clock+ramp)**2/(4*ramp):max(0,clock);
    a.travel=a.speed*ground;
    if(a.glide){
      const {v,span}=a.glide,skid=min(t,span);
      a.travel-=v*skid*(1-skid/(2*span))
    }
    // The rush of speed from a swing fades during this same step.
    // Account for the distance actually travelled up to toe-off.
    // A new catch applies its own road correction in catchInAir.
    if(a.surface){
      if(!g.hook&&!p.tapped)a.offset+=clamp(g.speed*a.surface-a.speed,-105,105)*clamp(a.off+dt-t,0,dt);
      a.travel+=a.offset
    }
    const shiftX=a.slide?mix(p.from.dx,shift,ease(0,a.off,t)):
      mix(p.from.dx||0,-2.15,sink)+(2.15+shift)*smooth(u);
    b.dx=mix(shiftX,mix(p.from.dx||0,shift,ease(0,a.off,t)),max(a.roll,a.spring))-shift*ease(a.off,.226,t);
    const approaching=ease(8,18,last)*ease(.6,2,a.gap)*(1-ease(4,12,a.gap));
    const settle=a.press*mix(mix(1,.85+.08*a.airStep,ease(1,16,a.gap)),.55,approaching);
    const pull=(ix+shift-last)*ease(0,settle,t);
    const x=a.x-a.travel+toe(a.boot)-toe(r)+pull-b.dx;
    const absorb=mix(sink,1-max(0,1-t/a.press)**2,a.rebound);
    let height=mix(mix(a.start,a.load,absorb),H,thrust);
    if(a.landing&&t<a.press){
      // Start with the full speed left in the falling hip. Lose it
      // at the bottom of the bend, not on the key-down frame.
      const v=t/a.press;
      height=mix(a.start,a.load,smooth(v))-a.down*t*(1-v)**2
    }
    // Use the incoming velocity and the push at toe-off to describe
    // one continuous rebound. A rising hip needs no second squat.
    const spring=a.spring,u0=clamp(t/a.off);
    const takeOff=spring?clamp((H-a.start)/a.off+.63*max(0,-a.vy),145,613):0;
    if(spring){
      const jump=mix(a.start,H,smooth(u0))+
        a.off*u0*(1-u0)*(a.vy*(1-u0)-takeOff*u0);
      height=mix(height,jump,spring)
    }
    const follow=max(0,t-a.off);
    // Continue along the tangent at toe-off. The departing shoe leaves
    // the ground before it starts swinging forward.
    const tail=min(.014,(58+ix)/a.speed);
    const kick=(a.speed-115)*tail*(1-Math.exp(-follow/tail));
    const lift=46*follow-min(0,ix)*kick/(H-sole(tip));
    const planted=[x-115*follow-kick,height-sole(r)-a.gap*(1-sink)-lift,r+.38*follow];
    // Finish extending the knee as the ankle rolls off the road. The
    // remaining vertical velocity falls to zero with the follow-through.
    if(a.airStep>0&&follow>0&&follow<.078){
      const extension=(H-a.load)/(a.off-a.press)+46-min(0,ix)*(a.speed-115)/(H-sole(tip));
      planted[1]+=a.airStep*clamp(extension,0,540)*follow*(1-follow/.078)**2
    }
    if(t<a.press&&p.history&&a.gap>0){
      // Match the airborne foot's incoming velocity. The correction and
      // its first derivative both vanish before the sole bears weight.
      const v=t*max(0,1-t/settle)**2*ease(.6,16,a.gap);
      const prior=p.history.legs[i],toe=p.from.legs[i];
      planted[0]+=v*clamp((toe[0]-prior[0])/p.sample+a.speed,-825,a.landing?1300:1050+910*a.airStep);
      planted[2]+=v*clamp((toe[2]-prior[2])/p.sample,-8,8);
      if(a.landing){
        // An ankle that is still above the road has its own downward
        // velocity. Round it into contact before the knee springs back.
        const fall=a.down+(toe[1]+sole(toe[2])-prior[1]-sole(prior[2]))/p.sample;
        const span=min(a.press,2.6*a.gap/max(1,fall));
        const q=clamp(t/span);
        // Keep a little more clearance halfway through the catch.
        const gap=a.gap*(1-smooth(q)+.96*a.vault*q*q*(1-q)**2)-fall*t*(1-q)**2;
        planted[1]=height-sole(planted[2])-gap
      }else planted[1]+=v*clamp((toe[1]-prior[1])/p.sample,-640,680)
    }
    b.legs[i]=blend(planted,b.legs[i],weight);
    if(p.tapped)b.legs[i][1]+=16*weight*(1-weight);
    // Fold the heel before it passes the planted knee. Only this
    // recovery leg needs to make room for the foot that bears weight.
    const exchange=ease(.003+.009*a.reverse,a.off+.038+.012*a.reverse,t);
    const lifted=blend(carry.legs[k],b.legs[k],exchange);
    const fling=4*exchange*(1-exchange)*ease(8,61,a.x-p.from.legs[k][0])*(1-a.low);
    lifted[1]-=(17.5-3*a.reverse)*fling;lifted[0]+=4.5*fling;lifted[2]+=.35*fling;
    // Delay the heel exchange until there is space above the
    // loaded shoe. A fast skid has more distance to make up.
    const brisk=a.landing?ease(295,545,a.speed):ease(855,1270,a.speed);
    const pass=a.reverse*brisk*ease(0,.042,t)*(1-ease(.042,.095,t));
    lifted[1]-=9*pass;lifted[0]-=7*pass;
    if(a.vault)lifted[1]-=10*a.vault*ease(0,.044,t)*(1-ease(.044,.121,t))*ease(21,60,a.start);
    b.legs[k]=lifted;
    // The pelvis leaves the road at the speed of the push, then catches
    // up to the unaltered game arc. Blend the position error with Hermite
    // tangents, retaining both the release velocity and the flight velocity.
    if(t<=a.off){
      a.lastRise=rise;b.h=height-rise
    }else{
      if(!a.release){
        const vy=(rise-(a.lastRise||0))/dt;
        const origin=rise-follow*vy;
        const kickSpeed=clamp(mix((H-a.load)/(a.off-a.press),takeOff,spring),145,627+150*a.low);
        a.release={start:H-origin,slope:clamp(kickSpeed-vy,-447,252),
          span:clamp(.099+.00148*abs(H-origin-82),.117,.235)}
      }
      const {start,slope,span}=a.release,v=clamp(follow/span);
      b.h=mix(start,b.h,smooth(v))+slope*span*v*(1-v)*(1-v)
    }
    // On leaving a slide, bring the chest over the folded leg before
    // straightening it. A second countermovement would lift the hips first.
    const rotate=a.slide?ease(.001,a.off+.024,t):
      ease(a.press*(1-a.low)*(1-.39*a.vault),a.off+mix(.069,.016,a.low),t);
    const liftThrough=spring*ease(-600,10,a.vy);
    const lean=a.slide?carry.tilt:mix(a.lean,carry.tilt,a.skidding?.84:.86*spring);
    const arcTarget=b.tilt;
    b.tilt=mix(lean+.093*sink*(1-a.low)*(a.skidding?.38:1-.93*liftThrough),b.tilt,rotate);
    // Keep the last part of the recline in the chest while the
    // pelvis starts to rise. Blend to the incoming jump with a
    // continuous angular velocity at both ends.
    if(a.skidding&&!a.slide&&p.history){
      const span=a.off+.055,f=clamp(t/span);
      const v=clamp((a.lean-p.history.tilt)/p.sample,-15,9);
      const arc=mix(a.lean,arcTarget,smooth(f))+v*span*f*(1-f)**2.6;
      b.tilt=mix(b.tilt,max(-1.19,arc),ease(.232,-.395,a.lean))
    }
    const foldPeak=a.press+.031+.023*ease(.26,1,-a.lean);
    const catchLean=ease(0,foldPeak,t)*(1-ease(foldPeak,a.off+.043,t));
    b.tilt+=.058*a.vault*ease(0,.068,t)*(1-ease(.068,.166,t));
    b.tilt=mix(b.tilt,.435,(a.landing?.32:.91)*a.rebound*catchLean);
    b.load=mix((1-smooth(u))*(.48+.38*sink),p.from.load*(1-u0),liftThrough);
    b.open=ease(a.press,.158,t);
    const sweep=a.surface?ease(.15,-.72,p.from.arms[i][0]):0;
    const swingTime=t-.01*ease(0,30,a.gap);
    const reach=sweep*(1-.41*ease(9,32,a.gap))*ease(.007,.064,swingTime)*(1-ease(.064,.139,swingTime));
    // When reversing an early skid, pass the waist ahead of the
    // rising knee and keep the trailing fist clear of the chin.
    const move=t+(.233-.16*ease(5,26,a.gap))*a.reverse*t*(1-ease(.048,.164,t));
    for(let j=0;j<2;j++){
      const early=j===i;
      const swing=ease(.35,2.22,abs(p.from.arms[j][0]-(early?1.69:-1.74)));
      const weight=ease(early?0:.01,(early?.099:.117)+.051*swing,move);
      const fore=ease(early?.016:.029,(early?.135:.149)+.052*swing,move);
      // A driving arm folds at the elbow as it passes the waist.
      // The other hand travels higher and closer to the chest.
      const arm=b.arms[j],raw=carry.arms[j],big=mix(ease(.44,.98,swing)*(1-a.low),.94,a.reverse);
      const x=mix(raw[0],arm[0],weight),y=mix(raw[1],arm[1],fore);
      if(early){
        // With a short approach the knee arrives at the waist early.
        // Send the opposite hand through first, on the same forward arc.
        const quick=.55*ease(1100,1510,a.speed)*ease(.091,.059,a.off);
        const lead=(ease(355,158,a.speed)+quick)*(1-a.low);
        const u=ease(0,.174-.035*lead,move);
        const lift=mix(raw[0],arm[0],u);
        const hinge=mix(mix(raw[1]-raw[0],arm[1]-arm[0],u),1.37+.166*a.reverse,4*u*(1-u));
        arm[0]=mix(x,lift,big);arm[1]=mix(y,lift+hinge,big);
        if(a.skidding&&!a.slide){
          const draw=a.reverse*ease(-.48,-.1,p.from.arms[i][0])*ease(-.42,-.92,p.from.arms[k][0])
            *ease(0,.026,t)*(1-ease(.026,.084,t));
          arm[0]-=.14*draw;arm[1]+=.25*draw;
          const clear=ease(.18,-.75,p.from.arms[i][0])*(1-a.reverse);
          arm[1]+=(.55+.19*ease(2,14,a.gap))*clear*ease(0,.057,t)*(1-ease(.057,.128,t))
        }
      }else{
        arm[0]=x;arm[1]=mix(y,x+2.185+.27*a.reverse,3.9*big*weight*(1-weight));
        arm[1]-=.3*a.reverse*ease(.71,1.084,p.from.arms[k][0])*ease(0,.035,t)*(1-ease(.035,.079,t))
      }
      // Fold the wrist above the returning knee as the free elbow
      // opens behind the ribs. Keep the hands on separate arcs.
      if(a.vault&&i===p.palm){
        // The low hand passes outside the knee. The opposite elbow
        // is already folding behind the jacket as the leg drives up.
        const cross=a.vault*ease(.018,.093,t)*(1-ease(.093,.155,t));
        arm[0]+=(early?.47:-.46)*cross;
        arm[1]-=(early?.71:.105)*cross
      }
      arm[0]+=(early?.37:-.295)*reach;
      arm[1]+=(early?.481:-.091)*reach
    }
    b.gaze=mix(p.from.gaze,b.gaze,ease(.001,.074,t));
    b.crouch=mix(p.from.crouch,0,ease(0,a.slide?.135:a.off+.055,t));
    if(a.landing&&p.history){
      // Preserve the shoulder and neck response to the interrupted
      // compression. The arm swing can reverse ahead of the chest.
      const v=.02*(1-Math.exp(-t/.02))/p.sample;
      const w=ease(0,.054,t);
      b.load=mix(p.from.load+v*(p.from.load-p.history.load),b.load,w);
      b.open=mix(p.from.open+v*(p.from.open-p.history.open),b.open,w);
      b.crouch=clamp(b.crouch+v*(p.from.crouch-p.history.crouch)*(1-w))
    }
    if(t>=a.off+max(a.release?.span??.242,.147))p.plant=null
  }
  // Preserve the tangent of the arriving motion through a change of
  // action. The short inertial carry is measured in seconds, not frames.
  function followThrough(p,t){
    const a=p.from,b=p.history;
    if(!b)return a;
    const k=.034*(1-Math.exp(-t/.034))/p.sample;
    const drift=(x,y,limit)=>x+limit*Math.tanh((x-y)*k/limit);
    return {...a,
      tilt:drift(a.tilt,b.tilt,.126),
      gaze:drift(a.gaze,b.gaze,.063),
      arms:a.arms.map((v,j)=>v.map((x,i)=>drift(x,b.arms[j][i],.63))),
      legs:a.legs.map((v,j)=>v.map((x,i)=>drift(x,b.legs[j][i],i===2?.32:14)))}
  }
  // A long second impulse has time for a front tuck. On a short approach
  // to a platform, keep the feet below the body for the early contact.
  // This is strictly a pose choice. The course and inputs never wait for it.
  function turnRoom(g,below,dt){
    const y=g.lift,v=g.vy;
    if(g.course&&typeof reduceMotion!=='undefined'&&reduceMotion.matches)return 0;
    const flight=dt+(v+sqrt(v*v+16.48*y))/8.24;
    if(flight<.86||v<2.58||y>1.19)return 0;
    const span=clamp(flight*.731,.625,.752);
    for(let t=.02;below&&t<span+.073;t+=.034){
      if(below(g.m+g.speed*t)>.14)return 0
    }
    return span
  }
  // Articulate the roll in the trunk frame. The arms lead, both heels
  // follow. The leading knee stays ahead all the way through the roll.
  const vault=curve([
    // u  leading heel    trailing heel     elbow & wrist     pitch, gaze, hip, extension
    [0,   12,44,.62,  -48,57,1.01,    -1.12,-.30, 1.43,2.27, .29,-.08,84,.84],
    [.14, 29,26,.28,  -63,43,1.26,    -1.84,-1.22,1.69,2.53, .30,-.16,87,.98],
    [.23, 34,15,.04,  -57,18,1.68,    -1.36,-.77, 1.49,1.99, .51,.087,86,.79],
    // Each wrist follows a separate shin. Release the leading leg
    // before the trailing arm sweeps out for balance.
    [.36, 38,12,.16,  -19,16,1.30,    -1.14,-.08, .77,.83,   .687,.61,82,.36],
    [.48, 35,10,.44,    6,10,.79,      -.94,.06,  .14,.87,   .833,.78,79,.21],
    [.59, 31,19,.28,    8,23,.51,      -.715,.59, .175,.877, .727,.68,78,.31],
    [.71, 36,34,-.16, -15,12,.96,     -1.09,.015, .68,1.41,  .58,.303,78,.52],
    [.82, 54,24,-.21, -35,19,1.68,    -1.54,-1.06, .73,.52,  .34,.115,81,.92],
    [1,   70,36,-.32, -22,31,1.1,     -1.61,-1.48,1.03,1.51, .17,.12,84,.86]
  ]);
  function tumble(p,b){
    const t=p.age/p.spin;
    if(t>=1)return;
    const u=ease(.069,.995,t),fold=ease(.15,.473,t)*(1-ease(.5,.887,t));
    p.turn=tau*u;
    p.fold=fold;
    const r=vault(t),F=p.lead,T=1-F;
    const w=1-ease(.667,1,t);
    b.legs[F]=blend(b.legs[F],r.slice(0,3),w);
    b.legs[T]=blend(b.legs[T],r.slice(3,6),w);
    b.arms[F]=blend(b.arms[F],r.slice(6,8),w);
    b.arms[T]=blend(b.arms[T],r.slice(8,10),w);
    b.tilt=mix(b.tilt,r[10],w);b.gaze=mix(b.gaze,r[11],w);
    b.h=mix(b.h,r[12],w);b.open=mix(b.open,r[13],w);
    b.load=.58*fold
  }
  // After a short grab, the leg exchange may still be in progress.
  // Complete it on two arcs, carrying the free elbow past the knee.
  function releaseStep(p,b,F,T,t,beat){
    const {weight,support}=p.shortGrip;
    const cross=ease(-6,56,p.from.legs[T][0]-p.from.legs[F][0]);
    const pass=4*beat*(1-beat)*cross*weight;
    if(support===F){
      b.legs[F][1]+=18*pass;b.legs[T][1]-=7*pass
    }else{
      b.legs[T][1]+=23*pass;b.legs[T][2]+=.213*pass;
      b.legs[F][1]-=6*pass
    }
    const free=p.from.arms[F][0],held=p.from.arms[T][1];
    const reach=ease(.88,1.58,held)*ease(-.54,.17,free)*ease(2.52,1.96,held);
    const flex=.47*reach-.16*ease(2.41,2.81,held);
    b.arms[T][1]+=flex*ease(0,.037,t)*(1-ease(.04,.105,t))*weight;
    b.arms[F][1]-=.21*ease(.12,.84,free)*ease(0,.044,t)*(1-ease(.044,.116,t))*cross*weight
  }
  function inFlight(p,g,eta,dt,width){
    const t=p.age,F=p.lead,T=1-F;
    const jump=p.kind==='jump',again=p.kind==='double',release=p.kind==='release';
    // Account for the actual time available on a short release or when a
    // one-way ledge comes into reach. A changing target never runs time back.
    if(release&&t<=dt){
      p.overhead=eta+dt>=.435&&p.from.arms[T][0]>2.63;
      const flight=eta+dt;
      // On a very low release, start the approach to contact immediately.
      p.brief=p.shortGrip?p.shortGrip.weight*ease(.395,.267,flight):0;
      p.dropStart=mix(.422*(1-ease(.194,.395,flight)),clamp(1-1.09*flight,.63,.98),p.brief);
      if(p.overhead){
        // Crossing twelve o'clock changes the numeric branch of both
        // angles. Rebase the last two samples together to keep velocity.
        for(const pose of [p.from,p.history]){
          if(pose)pose.arms[T]=pose.arms[T].map(a=>a-tau)
        }
        p.cast=launchPlan(p,F,T,eta+dt)
      }
    }
    const stepOff=p.kind==='fall'||(release&&!p.overhead);
    if(jump&&g.vy>0)p.arc=.5*clamp(1-g.vy/p.kick);
    else{
      const at=jump?max(.5,p.arc):p.arc;
      // If the apex falls inside this tick, only the part after it
      // belongs to the descent. Counting the whole tick rushes the swap.
      const elapsed=jump&&p.arc<.5?clamp(-g.vy/8.24,0,dt):dt;
      p.arc=min(1,at+min((stepOff?4:2.76)*elapsed,(1-at)*elapsed/(eta+elapsed||1)))
    }
    const u=stepOff?p.arc:release?.132+p.arc*.868:again?.072+p.arc*.928:p.arc;
    const descent=release&&p.brief?mix(u,t/(t+eta),p.brief):u;
    const frame=release&&!p.overhead?sail(mix(p.dropStart,1,descent)):stepOff?drop(u):strideFrame(u);
    p.front=!p.spin&&!stepOff&&u>=.50?T:F;
    const b={h:frame[12],tilt:frame[10],gaze:frame[11],legs:[],arms:[],crouch:0,
      load:0,open:frame[13],grip:p.from?.grip||1};
    const A=p.spin?T:F,B=1-A;
    b.legs[A]=frame.slice(0,3);b.legs[B]=frame.slice(3,6);
    b.arms[A]=frame.slice(6,8);b.arms[B]=frame.slice(8,10);
    if(release&&p.overhead)leaveRope(p,b,F,T,eta);
    if(again&&p.spin)tumble(p,b);
    else if(again){
      const beat=sin(PI*clamp(p.arc/.364))**2;
      b.tilt-=.067*beat;b.h+=2.6*beat;
      b.legs[F][1]-=5*beat;b.legs[T][0]-=5*beat;
      b.arms[T][0]+=.178*beat;b.arms[F][1]-=.12*beat
    }
    sweep(p,b,g,width,eta);
    const targetHeight=b.h,step=release?p.airCatch?.push:null;
    const planted=step?.plant,goal=planted&&b.legs[planted.support];
    if(p.plant)drive(p,g,b,dt);
    else{
      const turning=again&&p.from.legs[F][0]+17<p.from.legs[T][0];
      const transition=again?(turning?.184:.13):release?(p.overhead?0:.156-.121*p.dropStart):.139;
      if(t<transition){
        let source=followThrough(p,t);
        if(p.kind==='fall'&&p.coast){
          const stride=.087*(1-Math.exp(-t/.087));
          source=running(p,g,width,(p.coast.phase+p.coast.rate*stride)%1)
        }
        const beat=ease(0,transition,t);
        between(source,b,beat);
        if(release&&p.shortGrip)releaseStep(p,b,F,T,t,beat);
        if(turning){
          // One leg presses down as the other recovers below the hips.
          const z=t/transition,arc=16*z*z*(1-z)*(1-z);
          b.legs[T][1]+=22*arc;b.legs[T][2]+=.24*arc;
          b.legs[F][1]-=12*arc;b.legs[F][0]-=4*arc;
          b.tilt+=.045*arc;
          b.arms[T][0]+=.23*arc;
          b.arms[T][1]+=.52*arc*(1-.5*ease(1.45,2.13,p.from.arms[T][1]))
        }
        if(again){
          // The leading elbow can start below or above the rising
          // knee. A low elbow pulls back first. A high wrist passes
          // over the incoming arm while the elbow starts its drive.
          const [elbow,wrist]=p.from.arms[F];
          const low=ease(1.38,.89,wrist)*ease(.03,.48,elbow);
          const tuck=low*ease(0,.044,t)*(1-ease(.044,.119,t));
          const high=ease(1.18,2.38,wrist)*ease(-.3,.49,elbow);
          const pass=high*ease(.013,.074,t)*(1-ease(.074,transition,t));
          b.arms[F][0]-=.28*tuck+.275*pass;
          b.arms[F][1]+=.75*pass-.132*tuck
        }
      }
    }
    if(planted){
      const legs=b.legs.slice(),i=planted.support;
      legs[i]=blend(goal,legs[i],ease(.084,.148,t));
      carryPush(step,g,b,dt,t+step.tapped,mix(82,targetHeight,ease(0,.102,t)),legs)
    }else if(p.redirect){
      const {start,slope,span}=p.redirect,v=clamp(t/span);
      b.h=mix(start,targetHeight,smooth(v))+span*slope*v*(1-v)**3
    }
    return b
  }
  // Bring the striking shoe back at road speed before it touches. Match
  // the velocity at contact as well as the final position of the ankle.
  function sweep(p,b,g,width,eta){
    if(eta>=.112||g.vy>=0||p.plant)return;
    const shoe=b.legs[p.front],w=ease(.112,.006,eta);
    const travel=clamp(g.speed*width,190,995);
    const cast=p.kind==='release'&&p.overhead;
    // Reach with the ball of the foot. Round the change from nearly
    // full extension into a flexed knee at first contact.
    const roll=-.04-.113*ease(0,.079,eta)+(cast?.325*ease(.091,.002,eta):0);
    const approach=travel*eta/(1+eta*13.7);
    const x=20+approach+toe(-.04)-toe(roll);
    const target=sqrt(max(0,79.1**2-(x-2.2)**2));
    shoe[0]=mix(shoe[0],x,w);
    const soleY=b.h-sole(roll);
    const flex=cast?max(0,6-abs(soleY-target))**2/24:0;
    shoe[1]=mix(shoe[1],min(target,soleY)-flex,w);
    shoe[2]=mix(shoe[2],roll,w);
    if(cast){
      // Start the recovery step in the air and carry its velocity
      // through the first few frames of the loaded stride.
      const rear=b.legs[1-p.front],drive=clamp(1-eta/.07)**2;
      rear[0]+=4.4*drive;rear[2]-=.05*drive
    }
  }
  function absorb(p,b){
    if(!p.contact)return b;
    const t=p.age,a=p.contact,force=a.force;
    // Include the airborne fraction of the touchdown tick. Otherwise
    // both wrists would stop as the ground phase wraps back to zero.
    const strideHeight=b.h,carry=followThrough(p,t+a.tail);
    // A fast release carries the chest forward through contact.
    // Preserve the full cushioning of a vertical drop or a high jump.
    const hard=a.cast?ease(.78,1.14,force):0;
    const cast=a.cast&&p.overhead;
    const peak=.033+.012*force-.00465*hard;
    const arc=1-.985*Math.exp(-t/.033)*(1-ease(.02,.14,t));
    if(t>peak+.134){p.contact=null;p.from=null;return b}
    // Preserve downward velocity through the first contact. The hip
    // rebounds before the chest and the gaze stays on the next stride.
    const squash=t<peak?1-(1-t/peak)**2.15:1-ease(peak,peak+.075,t);
    const fold=ease(.003,peak+.018,t)*(1-ease(peak+.018,peak+.111,t));
    const base=min(81.8,a.h)-(9.7+4.14*force)*force+2.48*hard;
    b.h=mix(t<peak?a.h:b.h,base,squash);
    b.dx=-3.85*force*ease(0,.041,t)*(1-ease(.041,.119,t));
    b.tilt=mix(a.tilt,b.tilt,ease(.006,.092,t))+.135*fold*force;
    b.gaze=mix(a.gaze,b.gaze,ease(.006,.135,t))+.017*fold*force;
    b.load=.83*squash*force;b.open=a.open*(1-ease(0,.066,t));
    for(let i=0;i<2;i++){
      const support=i===p.front;
      if(support){
        const shoe=b.legs[i];
        shoe[0]+=(a.foot-20)*(1-ease(a.off*.75,a.off+.042,t))-b.dx;
        // Preserve the outgoing step's clearance above the road while
        // the pelvis is still rebounding from a high-speed landing.
        shoe[1]+=b.h-strideHeight;
        // Rotate about the contacting toe instead of sliding the
        // boot when the heel comes down under the runner's weight.
        if(cast&&t<.047){
          const roll=mix(shoe[2],a.legs[i][2],(1-t/.047)**2);
          shoe[0]+=toe(shoe[2])-toe(roll);
          shoe[1]+=sole(shoe[2])-sole(roll);shoe[2]=roll
        }
      }else{
        // The lifted heel is already moving below the hip when the
        // other foot strikes. Carry its incoming velocity through.
        const rear=blend(carry.legs[i],b.legs[i],ease(0,.112,t));
        rear[0]+=2.6*fold;rear[1]-=5.5*fold;rear[2]+=.106*fold;
        // A short, loaded stance gives the trailing leg less time
        // to swing through. Start under the pelvis, and join the new
        // stride before the foot reaches full extension.
        const drive=max(ease(.16,.117,a.off),ease(1.95,2.16,a.rate))*ease(.35,.8,force);
        if(drive>0){
          const beat=min(peak+.125,.164+.62*(a.off-.102));
          const advance=mix(carry.legs[i][0],39,ease(0,beat,t));
          const spread=ease(.003,.067,t)*(1-ease(.067,.148,t));
          rear[0]=mix(rear[0],advance,drive*(1-ease(.65*beat,beat,t)));
          rear[1]+=14*drive*spread
        }
        if(cast)rear[1]+=4.5*ease(.023,.079,t)*(1-ease(.079,.149,t));
        b.legs[i]=rear
      }
      const settle=1-ease(.001,.11,t),bias=pump(support?0:.5,a.off*p.rate);
      const q=b.arms[i];
      q[0]+=(a.arms[i][0]-bias[0])*settle;
      q[1]+=(a.arms[i][1]-bias[1])*settle;
      q[0]+=(support?-.152:.09)*fold*force;
      q[1]-=(support?.195:.102)*fold*force;
      // The open hand stays high while the low arm starts the drive.
      q[0]=mix(carry.arms[i][0],q[0],arc);
      // The first hand must still clear the second on a shallow
      // landing. The elbow folds sooner even with little knee load.
      const flick=(support?-.125:.69)*max(0,1-force);
      q[1]=mix(carry.arms[i][1],q[1],arc)+fold*((support?-.018:.435)*force+flick);
      // The returning hand folds ahead of the rising knee.
      if(cast){q[0]-=.092*fold;q[1]+=(support?.195:.36)*fold}
      else if(a.fall){
        const pass=fold*ease(.225,.116,a.off);
        q[0]+=(support?-.015:.052)*pass;
        q[1]+=(support?-.07:.26)*pass
      }else if(a.brief){
        const pass=fold*a.brief;
        q[0]-=.125*pass;
        if(!support)q[1]+=.65*pass
      }
    }
    return b
  }
  function legIK(x,y,r,i,ox,oy,edge){
    const X=x-ox,Y=y-oy,len=max(.00001,hypot(X,Y));
    // Soft terminal extension. The two bones themselves remain rigid.
    const span=80.86-edge;
    const d=max(10,len>edge?edge+span*Math.tanh((len-edge)/span):len);
    const along=(d*d+81)/(2*d),cross=sqrt(max(0,hipLength**2-along**2));
    const u=X/len,v=Y/len,k=u*along+v*cross,z=v*along-u*cross;
    const f=u*d,h=v*d;
    return {s:2*i-1,ox,oy,k:ox+k,z:oy+z,f:ox+f,h:oy+h,boot:r,
      a:Math.atan2(k,z),b:Math.atan2(f-k,h-z)}
  }
  function solve(p,b,g,dt,space){
    const tilt=b.tilt;
    const clearance=b.h+space;
    const twist=clamp((b.legs[1][0]-b.legs[0][0])/73,-1,1);
    p.twist=(p.twist??twist)+(twist-(p.twist??twist))*(1-Math.exp(-dt*39));
    const legs=b.legs.map(([x,y,r],i)=>{
      const sign=2*i-1;
      const ox=2.8*p.twist*sign,oy=-1.3*p.twist*sign;
      y=min(y,clearance-sole(r));
      // Guide the recovery ankle around the hip. Take the shortest
      // angular path through an interrupted foot exchange.
      // A rising ankle can reach the back of the hip in a single
      // tick. Round off this clearance limit while it passes the pelvis.
      const rising=p.plant||p.airCatch?.push;
      const room=rising?24*(1-ease(5,42,abs(x))):25*(1-ease(3,31,abs(x)));
      const cushion=rising&&abs(room-y)<13?y+(room-y+13)**2/52:max(y,room);
      const tuck=20.8*(1-ease(20,48,abs(x)));
      const soft=tuck+.5*(y-tuck+hypot(y-tuck,6.3));
      const free=ease(.25,.9,b.open)*(1-b.crouch);
      // An interrupted jump already contains the previous clearance
      // adjustment. Hand it over gradually to avoid bending twice.
      const adjust=p.kind==='double'||p.kind==='release'?ease(0,.085,p.age):1;
      y=min(clearance-sole(r),mix(y,mix(cushion,soft,free),adjust));
      const offset=p.redirect?.knee?.[i];
      const edge=offset?78+offset*(1-ease(0,.058,p.age)):78;
      const l=legIK(x,y,r,i,ox,oy,edge),prev=p.prior?.legs[i];
      if(prev){
        const delta=(a,b)=>Math.atan2(sin(a-b),cos(a-b));
        const da=delta(l.a,prev.a),db=delta(l.b,prev.b);
        const rate=max(abs(da),.81*abs(db))/dt;
        // A fast approach needs a little more angular travel to catch
        // the support toe without dragging it over the road.
        const plant=p.plant||p.airCatch?.push?.plant;
        const support=plant?.support===i?plant:null;
        const planting=p.stand&&i===p.brace?7*ease(550,1050,p.stand.pace):0;
        // Give the heel under a descending hip just enough turn to
        // clear the knee before it takes the runner's weight.
        const sliding=p.slip&&p.age<.17&&i===p.brace?2.75:0;
        const push=support?.skidding?4.4*support.low:p.haul?.low&&p.haul.foot===i?
          5.7*(1-ease(p.haul.off,p.haul.off+.038,p.age)):0;
        const reach=p.dive?.swing&&!p.dive.low&&i===p.brace?6*ease(155,350,p.dive.y):0;
        const spring=support?.vault?4*support.vault*ease(34,54,support.start):0;
        const cap=21+reach+spring+planting+sliding+push+(support?4*ease(480,696,support.speed)
          +9*ease(1120,1490,support.speed)
          +6*ease(9,33,support.gap)*(1-ease(720,985,support.speed)):0);
        if(rate>cap){
          const w=(cap+4*Math.tanh((rate-cap)/4))/rate;
          l.a=prev.a+da*w;l.b=prev.b+db*w;
          l.k=l.ox+hipLength*sin(l.a);l.z=l.oy+hipLength*cos(l.a);
          l.f=l.k+shinLength*sin(l.b);l.h=l.z+shinLength*cos(l.b)
        }
      }
      return l
    });
    // Keep the sole and knee clear of a supporting surface even if an
    // input redirects a rapidly moving leg halfway through a stride.
    for(const l of legs){
      const knee=l.z+7.6-space;
      b.h=max(b.h,l.h+sole(l.boot)-space);
      // Round out the rapid knee pass in a cancelled push.
      b.h=p.dive?.drop?.kick&&abs(knee-b.h)<7?b.h+(knee-b.h+7)**2/28:max(b.h,knee)
    }
    const arms=b.arms.map(([upper,lower])=>{
      const facing=Math.atan2(sin(upper),cos(upper));
      const swing=abs(facing)<2.31?clamp((facing+.24)/1.4,-1,1):clamp(1.5*sin(facing),-1,1);
      return {a:tilt+upper,b:tilt+lower,shoulder:1+4.6*swing*(1-b.crouch),swing}
    });
    return {hip:-b.h,dx:b.dx||0,tilt,arms,legs,look:b.gaze-.14*tilt,grip:b.grip,
      crouch:b.crouch,load:b.load,open:b.open,twist:p.twist}
  }
  function special(rig,previous,g,dt){
    const p=rig.natural??={},q={...previous,open:0,load:0,twist:0};
    const {u,n}=g.wall;
    if(n===0&&(p.enter!=null||previous.depth<0)){
      // Turn into the first push even if the player waits on the wall.
      p.enter=(p.enter||0)+dt;
      if(p.enter<.114){
        const turn=(1-ease(0,.114,p.enter))*PI/2;
        q.side=cos(turn);q.depth=-sin(turn)
      }
    }
    if(u>0&&u<.69){
      // The hand leads the reach. At the top, the rear heel rises as
      // the free shin swings out. Return to the exact wall holds.
      const beat=(a,b,c)=>ease(a,b,u)*(1-ease(b,c,u));
      const drive=beat(.06,.24,.44),lift=beat(.19,.445,.68),reach=beat(.29,.512,.69);
      q.open=beat(.013,.263,.655);
      const lean=-.095*lift;
      q.tilt+=lean;
      q.arms=previous.arms.map((a,i)=>({
        ...a,
        a:a.a+lean+(i?.242*drive-.40*reach:-.59*lift),
        b:a.b+lean+(i?-.68*reach:-.21*drive-1.14*lift)
      }));
      q.legs=previous.legs.map((l,i)=>{
        const a=l.a+(i?.185*drive-.07*reach:-.148*drive+.082*reach);
        const b=l.b+(i?.52*reach:-.186*drive-.364*lift);
        const k=hipLength*sin(a),z=hipLength*cos(a);
        const boot=l.boot+(i?-.24*reach:.42*lift);
        return {...l,boot,a,b,k,z,f:k+shinLength*sin(b),h:z+shinLength*cos(b)}
      })
    }
    q.form=Athlete.advance(p,q,g,dt);return q
  }
  function update(rig,reference,g,dt,below,width){
    if(!rig.natural){
      const w=rig.exit;
      rig.natural={age:w?0:1,phase:w?.5:0,front:1,accel:0,kind:'run',
        prior:w,from:w?read(w):null,lastLift:g.lift,lastSpeed:g.speed,lastVy:g.vy,jumps:0}
    }
    const p=rig.natural;
    dt=max(.000001,dt);
    const speed=abs(g.speed);
    p.rate=clamp(1.39+.061*speed,1.39,2.72);
    p.phase=(p.phase+p.rate*dt)%1;
    p.accel+=(clamp((speed-p.lastSpeed)/(38*dt),-1,1)-p.accel)*(1-Math.exp(-dt*15));
    const prev=p.kind,air=g.action==='w'&&!g.onDeck;
    const flying=prev==='jump'||prev==='double'||prev==='fall'||prev==='release';
    let kind='run';
    if(g.hook)kind='rope';
    else if(g.dives||g.action==='s')kind='slide';
    else if(air){
      if(prev==='rope')kind='release';
      else if(g.jumps===2&&p.jumps===1&&flying&&g.vy>0)kind='double';
      else if(flying&&!(g.jumps===1&&p.lastVy<=0&&g.vy>0))kind=prev;
      else kind=g.vy>0?'jump':'fall'
    }
    const launch=kind==='jump'&&g.jumps===1&&p.lastVy<=0&&g.vy>0;
    // A tap can end while the same shoe is still in stance. Keep
    // the running clock alive through these few airborne samples.
    const touching=p.tap&&prev==='release'&&kind==='run'&&!launch;
    if(!touching&&(prev!==kind||launch)){
      // S can arrive just after the tap returns to the ground.
      const cancelled=kind==='slide'&&p.tap&&!p.tap.early&&!p.tap.low&&p.age<=.115;
      p.tap=prev==='rope'&&p.haul&&
        (kind==='run'||kind==='release'&&remaining(g,below)<.147)?{
          duration:p.age,speed:p.vertical,low:p.haul.low,early:p.haul.early,dive:p.haul.dive,
          height:169*p.lastLift,mark:g.m-g.speed*dt
        }:null;
      const next=kind==='rope'&&flying&&(prev!=='double'||p.age>=p.spin&&p.arc>.82);
      const push=next&&p.plant&&p.age<p.plant.off?
        {plant:p.plant,width,mark:g.m-g.speed*dt,rise:max(0,169*(p.lastLift-p.plant.base)),
          from:p.from,history:p.history,sample:p.sample,age:p.age}:null;
      const step=p.airCatch?.push;
      const weight=kind==='release'&&p.airCatch?ease(.225,.115,p.age):0;
      p.shortGrip=weight?{weight,support:step?.plant?.support}:null;
      if(weight&&step?.plant&&step.age<step.plant.off)step.tapped=p.age;
      else p.airCatch=next?{push,slope:clamp(p.vertical-169*g.vy,-890,740)}:null;
      p.from=read(p.prior||reference);
      // If a descending toe is about to touch, preserve its approach
      // and brush the road before the line picks up the runner.
      if(next&&!push&&p.lastVy<0){
        const i=p.front,l=p.from.legs[i],y=p.lastLift*169+p.from.h;
        const gap=max(0,y-l[1]-sole(l[2]));
        const load=ease(30,9,gap)*ease(230,640,-p.vertical);
        if(load){
          const before=p.older||p.prior,prior=before.legs[i];
          const vx=(l[0]+p.from.dx+toe(l[2])-prior.f-(before.dx||0)-toe(prior.boot))/(p.lastDt||dt);
          const pace=width*g.speed;
          const contact=clamp(2*gap/max(360,-p.vertical),.009,.058);
          p.airCatch.skim={i,gap,load,mark:g.m-g.speed*dt,width,pace,contact,drift:clamp(vx+pace,-170,720)}
        }
      }
      p.spin=kind==='double'?turnRoom(g,below,dt):0;
      // On a slide or a catch, finish turning in the closest direction.
      // Include the pending change of trunk pitch in the choice of path.
      const rotation=p.prior?.turn||0;
      const rolling=kind==='slide'&&prev==='double';
      const goal=rolling?-.42:kind==='slide'?-.752:kind==='rope'?-.14:.31;
      const end=tau*Math.round((rotation+p.from.tilt-goal)/tau);
      const distance=abs(rotation-end),extension=ease(.12,3.15,distance);
      // Carry the remaining turn through a buffered jump or a rope
      // catch, even though that input starts a new local action clock.
      if(!p.exitTurn?.rolling){
        const span=rolling?min(.114,.044+.13*distance):
          kind==='slide'?.085+.029*extension:.095+.05*extension;
        const omega=rolling?(rotation-(p.older?.turn??rotation))/(p.lastDt||dt):0;
        p.exitTurn=distance>.0001?{rotation,end,fold:p.prior.fold,span,rolling,omega,elapsed:0}:null
      }
      p.history=p.older?read(p.older):null;p.sample=p.lastDt||dt;
      p.coast=kind==='fall'&&prev==='run'&&p.age>.31?
        {phase:(p.phase+1-p.rate*dt)%1,rate:p.rate}:null;
      p.haul=null;
      const second=!!p.dive?.drop?.again;
      const diving=second||!!p.dive?.drop?.hop;
      const skimming=prev==='slide'&&p.lastLift<.003;
      const seated=skimming&&p.from.crouch>.375;
      if(kind==='rope'&&seated){
        const pace=width*max(5.5,speed);
        const roll=p.from.legs[p.brace],x=roll[0]+toe(roll[2])-toe(.913);
        const off=.112,brake=max(.029,off*1.135-(x+30)/pace);
        p.haul={low:true,second,foot:p.brace,off,brake,pace,mark:g.m-g.speed*dt,
          height:p.lastLift,dive:diving,rest:p.prior.palmRest,slope:clamp(p.vertical,diving?-1020:-437,114)}
      }else if(kind==='rope'&&skimming){
        p.haul={early:true,second,dive:diving,foot:null,height:p.lastLift,slope:clamp(p.vertical,diving?-2600:-360,160)}
      }else if(kind==='rope'&&prev==='run'&&(p.age>.18||p.contact)){
        const a=p.from,feet=a.legs;
        const gap=feet.map(l=>a.h-l[1]-sole(l[2]));
        const foot=min(...gap)<.8?(gap[0]<gap[1]?0:1):null;
        const boot=feet[foot];
        // The next rope may engage during the previous landing.
        // Finish the loaded stance without planting the foot twice.
        const relay=!!p.contact;
        const off=boot?clamp((boot[0]+a.dx+toe(boot[2])-toe(.967)+39)/(width*max(5.5,speed)),.026,relay?.089:.078):0;
        const remainingStance=relay?p.contact.off-p.age:off;
        const carry=relay&&remainingStance<=0?null:foot;
        // The pin is already close on a late grab. Let the ankle leave
        // earlier so the leg has time to fold before the low point.
        const liftOff=min(off,max(.017,remainingStance),.131*(g.hook.duration||1));
        p.haul={foot:carry,off:liftOff,relay,mark:g.m-g.speed*dt,height:p.lastLift,
          slope:relay?clamp(p.vertical,-940,390):clamp(p.vertical,-235,210)}
      }
      const touchdown=prev==='run'&&p.contact?.cast&&p.overhead;
      // The collision has already registered, but a fast swing can
      // still leave the drawn shoe up in the air on the next W.
      const vault=p.dive?.swing&&!p.dive.low?1-ease(.158,.233,p.age):0;
      const landing=!!(p.dive?.drop||vault);
      const skidding=prev==='slide'&&!!(p.slip||p.dive?.drop);
      p.age=0;p.plant=null;p.contact=null;p.strike=null;p.stand=null;p.slip=null;
      p.fromAir=kind==='rope'&&flying;
      p.untuck=kind==='rope'?.148+.039*extension:.148;
      if(kind==='rope'&&p.prior){
        // The running hand which is already reaching catches the cord.
        // On a roll, consider both the current screen position and where
        // that same arm will be as the torso opens out.
        const local=Athlete.geometry(p.prior),screen=Athlete.project(p.prior,local);
        const distance=([x,y])=>hypot(x-61,y+68);
        const aim=(p.haul||p.airCatch)&&p.older?Athlete.project(p.older).arms:null;
        const cost=i=>{
          const wrist=screen.arms[i][2];
          if(!aim)return distance(wrist)+.72*distance(local.arms[i][2]);
          const reach=wrist.map((x,n)=>x+clamp((x-aim[i][2][n])*(p.airCatch?.027:.04)/p.sample,-33,33));
          return distance(reach)+.08*distance(wrist)
        };
        // The low hand still bears weight on a settled slide.
        const hand=p.haul?.low?1-p.palm:cost(0)<cost(1)?0:1;
        p.latch=2*hand-1
      }
      if(kind==='slide'){
        const grip=p.from.grip===1?1:0;
        if(prev==='rope'&&p.from.arms[grip][0]>2.63){
          for(const pose of [p.from,p.history]){
            if(pose)pose.arms[grip]=pose.arms[grip].map(a=>a-tau)
          }
        }
        p.brace=p.from.legs[0][0]<p.from.legs[1][0]?0:1;
        p.palm=p.from.arms[0][0]<p.from.arms[1][0]?0:1;
        if(!cancelled&&prev==='run'&&!g.dives){
          // Look a little past the ankle exchange. Prefer the arm that
          // is already moving back unless its opposite foot has passed.
          if(touchdown){
            // In the first step after a swing the high hand is still
            // coming down. Let its elbow pass the other before asking
            // that leg to lead the slide.
            const arms=p.from.arms;
            p.palm=arms[1-p.front][0]-arms[p.front][0]<.544?1-p.front:p.front
          }else{
            const step=followThrough(p,.06).legs;
            if(step[p.palm][0]+6<step[1-p.palm][0])p.palm=1-p.palm
          }
          p.brace=1-p.palm;
          const d=p.from.legs.map(l=>p.from.h-l[1]-sole(l[2]));
          p.slip={touchdown,speed:p.vertical||0,planted:d[0]<d[1]?0:1,
            gap:min(...d),touch:.031+.032*ease(2,20,min(...d))}
        }
      }
      p.dive=kind==='slide'?beginDive(p,prev,g,dt,cancelled):null;
      // At the instant the feet pass, keep the leg opposite the
      // trailing hand ready to support either a skid or a quick jump.
      if(p.dive?.low){
        // Choose sides by ankle travel and wrist direction.
        const a=p.from.arms,step=followThrough(p,.028).legs;
        p.brace=step[0][0]<step[1][0]?0:1;
        p.palm=a[0][0]+.53*a[0][1]<a[1][0]+.53*a[1][1]?0:1
      }
      if(p.dive?.drop){
        // Late in the rise the high arm has already begun sweeping
        // back. Let the exchange complete instead of reversing twice.
        if(p.dive.drop.cross&&p.history){
          const i=p.palm,j=1-i;
          if(p.from.arms[j][0]-p.from.arms[i][0]<1.39&&p.from.arms[j][0]<p.history.arms[j][0])p.palm=j
        }
        // On an interrupted leg exchange the leading elbow is
        // already on its way back but the opposite heel hasn't passed.
        const arm=p.from.arms[p.lead];
        if(prev==='double'&&arm[1]<1.15&&arm[0]>-.6&&p.from.arms[1-p.lead][1]>-.29)p.palm=p.lead;
        p.brace=1-p.palm
      }
      p.kick=max(1,g.vy+dt*8.24);
      // Keep the vertical tangent through the second impulse. A tap on
      // descent can reverse game velocity by an entire jump in one tick.
      p.redirect=(kind==='double'||kind==='release'&&!p.airCatch?.push)?{
        start:p.from.h,
        // A second jump inherits a solved pose. Preserve a straight
        // knee on the first frames. When a bent knee is opening fast,
        // start easing into full extension earlier instead.
        knee:kind==='double'?p.prior.legs.map((l,i)=>{
          const last=p.older?.legs[i],angle=abs(l.a-l.b);
          const speed=last?(abs(last.a-last.b)-angle)/p.sample:0;
          return 1.7*ease(.46,.23,angle)-2.95*ease(.23,.84,angle)*ease(8,31,speed)
        }):null,
        slope:clamp(p.vertical-169*(g.lift-p.lastLift)/dt,-1540,600),
        span:.138+min(.119,.0027*abs(82-p.from.h))
      }:null;
      const offLedge=prev==='fall'&&g.lift>p.lastLift;
      if(p.tap?.low||kind==='run'&&prev==='slide'&&p.from.crouch>.74){
        // Rejoin the same planted step after a brief hook from a
        // slide. Keep the full ground-relative hip height at release.
        if(p.tap){
          p.tap.arm=p.prior.palmRest??0;
          p.from.h+=169*p.lastLift
        }
        const shoe=p.from.legs[p.brace],anchor=shoe[0]+toe(shoe[2])-toe(-.04)+p.from.dx;
        const pace=width*max(5.5,speed),touch=.043+.044*ease(452,1060,pace);
        p.stand={delay:clamp(touch+(anchor-20)/pace,.01,.115),touch,pace};
        p.front=p.brace;
        p.phase=(1+.5*p.front+p.rate*(dt-p.stand.delay))%1
      }else if(p.tap?.early){
        p.front=p.from.grip===1?0:1;
        p.phase=(1+.5*p.front+p.rate*(dt-.073))%1
      }else if(kind==='jump'&&p.prior&&!offLedge){
        prepare(p,g,width,skidding,touchdown,landing,vault);
        // If the next footfall would be past the edge, continue the
        // last running push. Never reach down to an imaginary step.
        const edge=rig.ramp?.exit,step=p.plant;
        if(edge?.jump&&step&&(step.x+toe(step.boot))*cos(edge.bank)>edge.room){
          const legs=p.from.legs;
          p.front=legs[0][0]>legs[1][0]?0:1;
          p.redirect={start:p.from.h,slope:clamp(p.vertical-169*g.vy,-1010,0),span:.119};
          p.plant=null;edge.jump=false
        }
      }
      else if(kind==='double'){
        // Keep the rising knee if the player presses jump during the
        // exchange. Forcing the opposite side here would reverse both arms.
        if(prev==='jump')p.front=p.arc<.346||p.arc>.768?p.lead:1-p.lead;
        else p.front=1-p.front
      }
      else if(kind==='release')p.front=p.from.grip===1?0:1;
      else if(kind==='fall'){
        const [a,b]=p.coast?running(p,g,width,(p.coast.phase+.059*p.rate)%1).legs:p.from.legs;
        p.front=a[0]>b[0]?0:1
      }else if(kind==='run'&&flying){
        const f=p.front,shoe=p.from.legs[f];
        const strength=clamp(-p.lastVy/4.08,.11,1.14);
        const penetration=max(0,p.lastLift-g.lift);
        p.age=-clamp(penetration/(max(.001,-p.lastVy)+4.12*dt),0,dt);
        p.phase=f*.5+p.rate*(p.age+dt);
        const point=shoe[0]+p.from.dx+toe(shoe[2])-toe(-.04)+p.age*speed*width;
        p.contact={...p.from,foot:point,rate:p.rate,force:strength,tail:-p.age,cast:prev==='release',fall:prev==='fall',
          brief:prev==='release'?p.brief:0,off:supportSpan(p.rate,width*max(5.5,speed))/p.rate}
      }else if(kind==='run'&&!p.tap){
        p.front=p.from.legs[0][0]>p.from.legs[1][0]?0:1;
        p.phase=.5*p.front
      }
      p.lead=p.front;p.arc=0
    }
    p.age+=dt;p.kind=kind;p.turn=0;p.fold=0;
    let b;
    const wasSpecial=p.from?.crouch>.1;
    if(kind==='run'||p.tap){
      b=running(p,g,width,roadPhase(p,g,width,dt));
      if(p.tap?.low){
        if(p.stand)stand(p,b);
        if(kind==='release')b.h-=169*max(0,g.lift);
        else if(!p.stand)p.tap=null
      }else if(p.tap){
        const t=p.age,w=ease(0,p.tap.early?.143:.079,t),carry=followThrough(p,t);
        const rest=kind==='release'?max(0,g.lift)*169:0;
        const target=b.h;
        resumeStride(p,b,carry,w);
        if(p.tap.dive)recoverStep(p,b,g,width,target,w,rest);
        else b.h=mix(p.from.h+clamp(p.tap.speed,-210,240)*min(.038,t),target-rest,w);
        if(t>=.148&&kind==='run'){p.tap=null;p.from=null}
      }else if(p.contact)absorb(p,b);
      else if(p.stand)stand(p,b);
      else if(p.from)between(p.from,b,ease(0,wasSpecial?.176:.143,p.age))
    }else if(kind==='slide'||kind==='rope'){
      b=read(reference);
      if(kind==='slide'){
        // Match the existing lead side before interpolating, otherwise
        // a brace can swing through the chest twice during a fast drop.
        if(p.brace!==(rig.front===1?0:1))b.legs.reverse();
        if(p.palm!==rig.brace)b.arms.reverse();
        skim(p,b)
      }
      if(kind==='rope'){
        if(p.latch&&p.latch!==b.grip){
          b.grip=p.latch;b.arms.reverse();b.legs.reverse()
        }
        tension(p,b,g,width)
      }
      if(p.dive)airSlide(p,b,g);
      else if(p.haul)carryStep(p,g,width,b);
      else if(p.slip){
        b.crouch=1;slip(p,b)
      }else if(p.airCatch)catchInAir(p,g,b,dt);
      else if(p.fromAir&&p.age<p.untuck){
        // The wrist takes the load first. Allow the heels to follow
        // the change of direction a little later, especially mid-roll.
        const hand=ease(0,.094,p.age),leg=ease(.017,p.untuck,p.age);
        const goal=b.legs.slice();
        between(p.from,b,hand);
        b.legs=goal.map((v,i)=>blend(p.from.legs[i],v,leg))
      }else between(p.from,b,ease(0,kind==='slide'?.086:.094,p.age));
    }else b=inFlight(p,g,remaining(g,below),dt,width);
    let space=g.onDeck?0:169*g.lift;
    const launching=p.plant||p.airCatch?.push?.plant;
    if(launching)space=max(0,(g.lift-launching.base)*169);
    const pose=solve(p,b,g,dt,space);
    // Both heels and the supporting palm refer to the actual
    // road, even if a jump interrupts an unfinished slide.
    const pushOff=launching?.slide||launching?.skidding;
    if((pushOff||p.haul?.low||p.tap?.low)&&pose.crouch>0)pose.supportRise=space;
    // A fast pull leaves the ground hand just after the cord takes
    // up slack. Give it its own release time, independent of hip pitch.
    // The palm peels from the road before the toe. Use the original
    // takeoff clock even when a hook takes over during this push.
    if(pushOff){
      const step=p.airCatch?.push??p,t=step.age,h=step.from.crouch;
      const k=.008*(1-Math.exp(-t/.008))/step.sample;
      const carry=h+.57*(h-(step.history?.crouch??h))*k;
      pose.palmRest=ease(.88,.982,carry)*(1-ease(.004,.058,t))
    }
    if(p.tap?.low)pose.palmRest=p.tap.arm*(1-ease(0,.039,p.age));
    if(p.haul?.low)pose.palmRest=(p.haul.rest??ease(.88,.982,p.from.crouch))*(1-ease(0,.049,p.age));
    if(p.dive?.drop?.hop)pose.palmRest=ease(.71,.997,pose.crouch)*ease(49,24,-pose.hip);
    if(p.exitTurn){
      const r=p.exitTurn;
      r.elapsed+=dt;
      const t=clamp(r.elapsed/r.span),start=r.span*r.omega;
      // Integrate angular speed from the last two airborne frames.
      // Pull the limbs in as the turn accelerates, then open out
      // while braking. A partial turn can reverse smoothly as well.
      const first=r.rolling?.265:.214,last=r.rolling?.28:.214;
      const v=(r.end-r.rotation-.5*start*first)/(1-.5*(first+last));
      const rise=min(t,first),brake=max(0,t+last-1);
      p.turn=r.rotation+v*t+(start-v)*rise*(1-.5*rise/first)-.5*v*brake*brake/last;
      p.fold=r.fold*(1-smooth(t));
      if(t>=1){p.turn=0;p.fold=0;p.exitTurn=null}
    }
    pose.turn=p.turn;pose.fold=p.fold;
    if(reference.side!=null){
      const f=clamp(2*Math.atan2(reference.depth,reference.side)/PI);
      Object.assign(pose,Athlete.blendPose(pose,reference.hold||reference,f),
        {side:reference.side,depth:reference.depth});
      for(const l of pose.legs)pose.hip=min(pose.hip,-l.h-sole(l.boot))
    }
    pose.form=Athlete.advance(p,pose,g,dt);
    if(p.turn&&p.exitTurn?.rolling&&space-pose.hip<103){
      // Near contact, use the sole after rotation around the centre
      // of mass. A level ankle alone can let the tip cut the road.
      const shape=Athlete.project(pose);
      for(let i=0;i<2;i++){
        const foot=shape.legs[i][2][1]+sole(pose.legs[i].boot+p.turn);
        pose.hip=min(pose.hip,space-foot)
      }
    }
    if(p.dive?.swing&&!p.dive.low)pose.skid=slideContact(p.dive,pose,g,space);
    p.vertical=p.prior?(169*(g.lift-p.lastLift)+p.prior.hip-pose.hip)/dt:0;
    p.lastLift=g.lift;p.lastVy=g.vy;p.lastSpeed=speed;p.jumps=g.jumps;
    p.older=p.prior;p.lastDt=dt;
    return p.prior=pose
  }
  // The practice hand-off runs on its own clock while movement is
  // paused. Return to the exact stride where the runner left off.
  function exchange(start,t,yaw,outgoing){
    const up=ease(.032,.426,t),down=ease(1.21,1.708,t);
    const weight=up*(1-down);
    const ready=ease(.28,.525,t)*(1-ease(.525,.74,t));
    const hit=ease(.485,.757,t)*(1-ease(.884,1.157,t));
    const echo=ease(.767,.85,t)*(1-ease(.85,1.087,t));
    const push=ease(.994,1.265,t)*(1-ease(1.265,1.60,t));
    const pitch=.159-.116*ready+.113*hit-.057*echo+(outgoing?-.21:.28)*push;
    const h=78.54-5.6*ready+1.87*hit-3.48*echo-7.45*push;
    const boot=.327+.29*ready+.33*push;
    const A=outgoing?1:-1;
    const b={h,tilt:pitch,gaze:.011+.084*ready+.069*echo-.125*push,crouch:0,
      legs:[[22-13*push*A,h-sole(0),0],[-31+10*push*A,h-sole(boot),boot]],
      arms:[[-1.07-.49*hit+.72*ready-.34*push,.237-.61*hit+.64*ready],
        [.26-.92*ready+.68*hit,2.14+.46*ready+.15*hit-.43*push]],
      grip:1,load:.18+.45*ready+.33*echo+.34*push,open:.14+.38*hit};
    const q=solve({},b,null,.01,0);
    q.form=Athlete.advance({phase:.4+t*1.158},q,{speed:8*push+2,vy:0},.01);
    const pose=start?Athlete.interpolate(start,q,weight):q;
    pose.side=cos(PI*yaw*.5);pose.depth=sin(PI*yaw*.5);
    pose.reach=hit;
    return pose
  }
  // The game can already accept a jump while the feet finish the
  // quick drop. Place the skid marks at the drawn sole. The collision
  // clock and the input window remain those of the original game.
  function slideContact(a,pose,g,space){
    const gap=l=>space-pose.hip-l.h-sole(l.boot);
    const [left,right]=pose.legs;
    const foot=gap(left)<gap(right)?left:right;
    const height=max(0,gap(foot));
    if(g.land>0&&height<1.4&&!a.contact){
      a.contact={start:g.land,x:clamp((pose.dx+foot.f+.36*toe(foot.boot))/169,-.15,.25)}
    }
    const mark=a.contact;
    return {gap:height/169,pulse:mark?.16*g.land/mark.start:0,x:mark?.x||0}
  }
  // Sample the wake at a fixed 100 Hz in road coordinates. The live
  // endpoint stays on the waist even on a faster screen or a steep
  // descent. Keep the simulation's position history untouched.
  function followWaist(state,g,p,dt,width,origin){
    if(!(g.flow>.04)||g.cam>.1){state.wake=null;return}
    const [x,y]=origin,c=cos(p.bank),s=sin(p.bank);
    const a=p.dx+16*sin(p.tilt)-12,b=p.hip-16*cos(p.tilt);
    const end=[x+(c*a-s*b)/width,y-g.lift+(s*a+c*b)/169];
    let w=state.wake;
    if(!w||abs(end[0]-w.last[0])>6)w=state.wake={trail:[end],last:end,age:0};
    else{
      w.age+=dt;
      while(w.age>=.01-1e-9){
        w.age-=.01;
        const k=clamp(1-w.age/dt);
        w.trail.push([mix(w.last[0],end[0],k),mix(w.last[1],end[1],k)]);
        if(w.trail.length>24)w.trail.shift()
      }
      w.last=end
    }
    return {x,y,trail:w.age>1e-6?w.trail.concat([end]):w.trail.slice()}
  }
  // Match the drawn road. A metre of horizontal motion may cover a
  // much longer distance along an upper lane, especially in portrait.
  // Leave the solver's history in the runner's own coordinates. The
  // projected pose must never be used as the next takeoff's reference.
  function coursePose(rig,reference,g,dt,below,width,m,point){
    dt=max(.000001,dt);
    const state=rig.ramp??={};
    const air=g.lift>0&&!g.onDeck,eta=air?remaining(g,below):0;
    const ahead=eta*g.speed/STRETCH;
    const high=g.onDeck||air&&eta<.18&&g.lift>.8&&g.vy<=0&&!g.dives;
    const deck=high&&g.course?.map.decks.find(d=>m+ahead>=d.x&&m+ahead<=d.end);
    const top=(lane,x)=>g.course.map.height(clamp(x,lane.x,lane.end));
    const height=x=>169*(point(x)[1]-(deck?top(deck,x):0));
    // The first bend is foreshortened in the camera. Start tipping
    // the shoes along its tangent while the runner is still in flight.
    const bend=m>216&&m<264;
    const at=m+(bend?.72:.61)*ahead+.012*g.speed;
    const reach=bend?ease(.232,.021,eta):ease(.156,.016,eta);
    // The automatic bend and the stairwell have their own projection.
    const straight=reference.side!=null?0:ease(1.31,1.46,abs(point(m+.73)[0]-point(m-.73)[0]));
    const spanX=bend&&reach?abs(point(at+.73)[0]-point(at-.73)[0]):1.46;
    const grade=reach?Math.atan2(height(at+.73)-height(at-.73),spanX*width):0;
    const limit=bend?Math.atan(Math.tan(1.08)*169/(3.16*width)):PI;
    const target=min(limit,grade)*reach;
    // Carry the angular velocity over the lip. Floating down has a
    // longer recovery than tracking the tangent during a ground step.
    const angle=state.bank??target,rate=state.rate||0;
    const landing=bend?(g.dives||g.action==='s'?.039:.016):.010;
    const lag=reach?landing:.046;
    const t=dt/lag,s=Math.exp(-t),d=angle-target,v=rate*lag+d;
    let bank=target+(d+v*t)*s;
    const y=height(m);
    const stride=g.onDeck&&state.deck?hypot(width,(y-state.height)/max(.001,dt*g.speed)):
      deck?width/cos(target):width;
    if(state.deck&&!g.onDeck&&rig.natural?.prior){
      const jump=g.vy>0,span=g.dives?clamp(eta+dt,.083,.116):jump?.319:.152;
      state.exit={age:0,span,dive:g.dives,jump,bank:angle,rate,hip:rig.natural.prior.hip,
        room:(state.deck.end-m+g.speed*dt)*width,
        deck:state.deck,start:rig.natural.lastLift,stride:state.stride,dy:state.dy,dx:state.dx}
    }
    if(g.onDeck)state.exit=null;
    const out=state.exit;
    if(out){
      out.age+=dt;
      // A jump immediately after the drop should let the current
      // bank unwind. Its new flight has no landing tangent yet.
      if(out.dive&&g.vy>0)out.dive=false;
      if(out.dive||out.jump){
        const delay=out.jump?.68*(out.off||.063):0;
        const u=clamp((out.age-delay)/(out.span-delay));
        const follow=out.jump?Math.exp(-out.age/.029):1;
        bank=mix(out.bank,target,smooth(u))+out.rate*out.age*(1-u)**3*follow
      }
      if(out.age>max(out.span,.144))state.exit=null
    }
    state.rate=out&&(out.dive||out.jump)?(bank-angle)/dt:(rate-v*t/lag)*s;
    state.bank=bank;state.deck=g.onDeck&&deck;state.height=y;state.stride=stride;
    const pace=out?mix(out.stride,width,ease(0,.144,out.age)):stride;
    const p=Gait.update(rig,reference,g,dt,below,pace);
    const support=bend?mix(.198,1,straight):straight;
    const light=support*(1-ease(.015,.72,p.crouch));
    const u=cos(bank),v0=sin(bank);
    let dx=0,dy=0;
    if(deck&&reach&&light){
      // Solve the contact on the actual curve. Use both foot heights
      // through flight so the hip never jumps from one anchor to the other.
      const gaps=p.legs.map(b=>max(0,-(b.h+sole(b.boot)+p.hip)));
      const mass=gaps.map(x=>x*x+.32);
      for(let i=0;i<2;i++){
        const weight=mass[1-i]/(mass[0]+mass[1])*(1-ease(2,56,gaps[i]))*reach*light;
        if(!weight)continue;
        const b=p.legs[i],tip=b.f+toe(b.boot)+p.dx;
        const reachX=abs(tip)<36?tip:Math.sign(tip)*(36+6*Math.tanh((abs(tip)-36)/6));
        let x=reachX*u;
        for(let j=0;j<3;j++){
          const rise=height(m+x/width)-y;
          x=reachX*abs(x)/max(.001,hypot(x,rise))
        }
        const rise=height(m+x/width)-y;
        dx+=(u*x+v0*rise-reachX)*weight;
        dy+=(u*rise-v0*x)*weight
      }
    }
    if(out){
      // During a launch the simulation has risen but the pushing toe
      // still belongs to the deck. Pivot about that surface until it
      // leaves, then let the angle and the pivot travel on separate arcs.
      const time=out.age,carry=1-ease(0,.087,time);
      const off=out.off??=rig.natural.plant?.off||.06;
      const weight=out.dive?1-ease(.3*out.span,out.span,time):out.jump?1-ease(off,off+.233,time):0;
      const tail=clamp((time-off)/.027);
      const push=min(time,off)+.027*tail*(1-tail*.5);
      const at=m-(time-push)*g.speed;
      const rise=out.jump?169*(push/time)*(g.lift-out.start):p.hip-out.hip;
      const drop=out.jump?169*(out.start-top(out.deck,at)):0;
      dy+=out.dy*carry+weight*(rise*(u-1)+drop*u);
      dx+=out.dx*carry+weight*(rise+drop)*v0;
      // At a change of grade the shoe is already on the next tangent.
      // Remove the residual height error only while it is bearing weight.
      const foot=out.jump&&rig.natural.plant;
      if(foot&&time<off+.076){
        const b=p.legs[foot.support];
        const tx=p.dx+b.f+toe(b.boot),ty=p.hip+b.h+sole(b.boot);
        const x=m+(u*(tx+dx)-v0*(ty+dy))/width;
        const floor=169*(point(x)[1]-point(m)[1]+g.lift-top(out.deck,x));
        const gap=169*(g.lift-out.start)-ty;
        const miss=floor-v0*(tx+dx)-u*(ty+dy)-gap;
        const onset=mix(.015,.044,ease(0,17,foot.gap));
        const adjust=(miss>0?6*Math.tanh(miss/6):miss)*ease(0,onset,time)*(1-ease(off,off+.076,time));
        dx+=v0*adjust;dy+=u*adjust
      }
    }
    state.dx=dx;state.dy=dy;
    // Let the legs take the slope. The waist, collar and eyes follow
    // by different amounts and the uphill wrist clears the raised knee.
    const slope=bank*light,spine=slope*(.764+.386*ease(-.27,.29,slope));
    const uphill=ease(.15,.84,-slope),downhill=ease(.28,.91,slope);
    const arms=uphill||downhill?p.arms.map(arm=>{
      const a=arm.a-p.tilt,b=arm.b-p.tilt;
      const bend=ease(.13,1.17,b)*(1-ease(1.74,2.47,b))*ease(-.83,.06,a);
      return {...arm,b:arm.b+.441*uphill*bend-.207*downhill*ease(1.81,2.63,b)}
    }):p.arms;
    const f=p.form;
    const form={...f,head:f.head-(.745+.06*smooth(slope))*slope,
      neckTilt:f.neckTilt-.88*spine,pelvis:f.pelvis-.54*spine};
    const pose={...p,arms,dx:p.dx+dx,hip:p.hip+dy,form,tilt:p.tilt-spine,bank:bend?bank:mix(rig.bank,bank,straight)};
    // The road renderer changes the sign of its x axis at the far
    // bend. Carry a somersault in the direction it started in, even
    // if the tuck finishes after the camera has turned around.
    const dir=way(m);
    if(pose.turn){
      state.roll??=dir;
      pose.turn*=dir*state.roll
    }else state.roll=null;
    // Turn the display pose only. The next stride, planted foot and
    // jump impulse still start from the unprojected pose in rig.natural.
    const span=4.8;
    if(abs(m-240)<span){
      const yaw=PI*ease(240-span,240+span,m),depth=sin(yaw);
      const side=dir*cos(yaw);
      pose.bank*=side*(1-.28*depth*depth);
      pose.dx*=side;
      pose.side=side;pose.depth=-dir*depth;
      pose.corner={dir,yaw,depth}
    }
    if(g.flow>.04||state.wake)pose.wake=followWaist(state,g,pose,dt,width,point(m));
    return pose
  }
  return {update,coursePose,special,sole,exchange}
})();
