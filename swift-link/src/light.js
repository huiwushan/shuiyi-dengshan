'use strict';

// A presentation-only rig. All units below are in the 169-unit local
// runner, with +X forward and +Y down. The game owns lift, speed and hits.
'use strict';
// World-space soft tissue around the existing action pose. The pelvis
// follows gameplay exactly. No points in this renderer influence collisions.
'use strict';
// Side-view animation in the runner's coordinate system (169 units per
// runner height, +x along the road, +y down). Never writes simulation state.
const StrideGait=(()=>{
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
    [0,-41.3,68.2,.76],[.11,-61,45,1.08],[.23,-62.5,21,1.51],
    [.36,-42,11.4,1.574],[.51,-9,20,1.035],[.645,24,29,.47],
    [.775,45.2,39,.095],[.851,46.7,50,-.151],[.957,29,67,-.128],
    [1,20,71.8,-.04]
  ]);
  function pump(t){
    const u=tau*t-.603;
    return arm(-.321+1.447*sin(u),.953+1.843*sin(u-.358))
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
    const lead=clamp(a.distance*p.rate/stride-step,-.096,min(.096,.58*(.5-stance)));
    return phase+lead*(1-ease(stance,.5,step))
  }
  function running(p,g,width,phase=p.phase){
    const speed=max(5.5,abs(g.speed)),stride=width*speed;
    const stance=supportSpan(p.rate,stride),step=phase%.5;
    const span=stance*stride/p.rate;
    const loading=1-ease(stance*.39,stance+.045,step);
    const down=ease(0,stance*.39,step)*loading;
    const lift=ease(stance*.44,stance+.045,step)*(1-ease(stance+.045,.5,step));
    const H=81.8-6.43*down+5.82*lift;
    const body={h:H,tilt:.324+.155*clamp((speed-6)/10)+.037*down-.024*lift+.065*p.accel,
      gaze:.069+.037*down-.028*lift,crouch:0,legs:[],arms:[],grip:1,load:.12*down,open:0};
    for(let i=0;i<2;i++){
      const t=(phase+.5*i)%1;
      let l;
      if(t<=stance){
        const u=t/stance,r=mix(-.04,.76,ease(.40,1,u));
        const x=20-span*u+toe(-.04)-toe(r);
        l=leg(x,H-sole(r),r)
      }else{
        const v=(t-stance)/(1-stance);
        l=swing(v,-span*(1-stance)/stance);
        // On a narrow screen the shoe travels less during stance.
        // Start the swing at that same point, with matching velocity.
        l[0]+=(72-span)*(1-ease(0,.49,v));
        l[1]=min(H-sole(l[2]),l[1]);
      }
      body.legs.push(l);body.arms.push(pump(t))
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
    [.352,   -.899,.274,         .663,1.379],
    [.419,   -.095,1.62,        -.69,.613],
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
  const swingLine=curve([
    // angle  free ankle    grip-side ankle  free arm   gripping arm  trunk, gaze
    [-.74,    4,63,.21,     -53,31,1.19,    -1.39,-.42,   1.35,2.39, .426,-.17],
    [-.569, -27,63,.63,     -63,13,1.72,    -2.02,-1.26,  1.61,2.37, .519,-.14],
    [-.467, -35,66,.70,     -48,12,1.61,    -2.16,-1.53,  1.91,2.33, .49, -.09],
    [-.316, -19,67,.63,     -41,21,1.32,    -1.89,-1.35,  1.96,2.48, .354,-.04],
    [-.143,   6,51,.42,     -45,32,1.13,    -1.51,-.63,   1.94,2.62, .233,-.01],
    [.035,   26,25,.19,     -39,46,.92,     -1.42,-.89,   1.95,2.74, .063,-.07],
    [.231,   45,18,-.14,    -23,57,.64,     -1.66,-1.31,  2.01,2.81,-.136,-.161],
    [.418,   64,26,-.28,      4,54,.35,     -1.91,-1.5,   2.13,2.96,-.296,-.196],
    [.72,    62,37,-.13,     18,31,.14,     -2.04,-1.52,  2.19,3.03,-.345,-.061]
  ]);
  function tension(p,b,g){
    const H=b.grip===1?1:0,F=1-H,angle=g.hook.angle;
    const a=swingLine(angle),t=ease(.024,.137,p.age);
    b.legs[F]=blend(b.legs[F],a.slice(0,3),t);
    b.legs[H]=blend(b.legs[H],a.slice(3,6),t);
    b.arms[F]=blend(b.arms[F],a.slice(6,8),t);
    b.arms[H]=blend(b.arms[H],a.slice(8,10),t);
    b.tilt=mix(.8*b.tilt,a[10],t);
    b.gaze=mix(b.gaze,a[11],t);
    b.open=.87
  }
  // The last grip travels above the shoulder. The feet keep sweeping
  // forward for a beat after release before the shoulder overtakes them.
  const sail=curve([
    [0,   62,26,-.28,  -2,56,.41,    -1.86,-1.44, 2.1,2.92,  -.282,-.171,83,.91],
    [.12, 71,28,-.26, -16,65,.83,    -1.75,-1.62, 2.15,2.28, -.167,-.102,86,1],
    [.245,49,22,.05,  -46,47,1.21,   -1.36,-1.23, 1.32,1.70, .14,-.056,84,.89],
    [.346,24,27,.51,  -49,19,1.85,   -1.27,.02,   .735,1.37, .378,.038,82,.61],
    [.47, 17,51,.62,   -5,21,1.38,    .14,2.07,   -.739,.573,.473,.089,77,.39],
    [.62,-35,23,1.47,  42,25,-.15,   1.13,2.4,   -1.88,-1.58,.239,.14,79,.72]
  ]);
  function leaveRope(p,b,F,T,eta){
    const a=sail(p.arc),t=(1-ease(.336,.613,p.arc))*ease(.012,.153,eta);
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
    [.19,    24,  -1.09,      27,     74,   -.49,   1.26,2.64,-.15],
    [.311,   21,  -1.218,     34,     78.5, -.584,  1.08,2.06,-.12],
    [.482,  22.5, -1.164,     45,     79,   -.335,  1.37,1.55, .024],
    [.647,  24.7, -1.07,      39,     76,   -.229,  1.47,1.91, .069],
    [.812,  23.1, -1.135,     25,     74,   -.36,   1.11,2.51,-.053],
    [.919,  24.4, -1.059,     19,     72,   -.52,    .77,2.66,-.084],
    [1.07,  31.7,  -.82,      13,     65,   -.48,    .93,2.41, .015]
  ]);
  function skim(p,b){
    const u=p.age,w=ease(.111,.219,u);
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
  function prepare(p,g,width){
    const pose=p.prior,legs=pose.legs,dx=pose.dx||0;
    const travel=max(100,g.speed*width);
    // A jump can be buffered while the fast drop still has downward
    // momentum. Let the hip travel through the catch before rebounding.
    // A buffered landing and the next takeoff can share one game tick.
    // Rebase to the actual surface rather than the previous airborne Y.
    const buffered=p.lastVy<0&&g.lift<=p.lastLift&&p.kind!=='slide';
    const base=buffered?g.lift:p.lastLift,rem=169*(p.lastLift-base);
    const start=-pose.hip+rem;
    const down=buffered||p.kind==='slide'?clamp(-p.vertical,0,3100):0;
    const catchDepth=min(max(0,start-36),down*(buffered?.018:.014)+rem);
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
    const l=legs[support];
    p.front=1-support;
    const gap=clearance(l),roll=canRoll(l)?ease(-26,-41,l.f):0;
    const speedy=ease(595,990,travel);
    const catchUp=ease(.1,40,gap);
    const regular=.017+.026*catchUp+.006*speedy*ease(4,32,gap);
    const press=buffered?.039:mix(mix(regular,.012,low),.036,rebound);
    const shortest=.044+.029*ease(1,32,gap)+.032*speedy*ease(6,32,gap);
    const maxTime=.061+.019*ease(4,34,gap)+.026*speedy*ease(3,32,gap);
    const duration=mix(clamp((lever(l)+44)/travel,shortest,maxTime),.045,roll);
    const off=max(mix(duration,.107,low),.044+.065*rebound);
    const capacity=clamp((l.f+54)/56,.35,1);
    p.plant={support,press:min(press,off*(.48+.06*catchUp)),off,speed:travel,travel:0,roll,
      x:l.f+dx,boot:l.boot,gap,start,low,rebound,
      load:start-max(catchDepth,mix((3.34+1.67*capacity)*capacity,4.23,roll)*(1-low)),
      base,lean:pose.tilt}
  }
  function drive(p,g,b,dt){
    // The physical jump starts immediately. In the drawing, hold the
    // support toe in road space while the ankle, knee and hip extend.
    const a=p.plant,t=p.age,i=a.support,k=1-i;
    const carry=followThrough(p,t);
    const rise=max(0,(g.lift-a.base)*169);
    const tip=1.01+.412*a.roll;
    const last=a.x+toe(a.boot)-toe(tip)-a.speed*a.off;
    const step=clamp(last+12,0,16)*ease(1,17,a.gap);
    const align=8*ease(-47,-6,last)+clamp(last+45,-16,0)*(1-ease(2,17,a.gap))
      +clamp(last-step-14,0,9)*(1-ease(3,16,a.gap));
    const shift=mix(align,clamp(last+41.4,-16,0),a.roll);
    const ix=clamp(last-step-shift,-47,6);
    // At the last instant the support hip is behind the other hip.
    // Roll off the toe with this side fully extended.
    const H=sqrt(79.68**2-(ix+2.72*a.roll)**2)+sole(tip)+1.28*a.roll;
    const sink=ease(0,a.press,t),u=clamp((t-a.press)/(a.off-a.press));
    const thrust=u*u*(2-u);
    const weight=ease(a.off,a.off+.108,t);
    const r=mix(a.boot,tip,ease(.02,1,u));
    a.travel+=a.speed*min(dt,max(0,a.off-t+dt));
    const shiftX=mix(p.from.dx||0,-2.15,sink)+(2.15+shift)*smooth(u);
    b.dx=mix(shiftX,mix(p.from.dx||0,shift,ease(0,a.off,t)),a.roll)-shift*ease(a.off,.226,t);
    const approaching=ease(8,18,last)*ease(.6,2,a.gap)*(1-ease(4,12,a.gap));
    const settle=a.press*mix(mix(1,.85,ease(1,16,a.gap)),.55,approaching);
    const pull=(ix+shift-last)*ease(0,settle,t);
    const x=a.x-a.travel+toe(a.boot)-toe(r)+pull-b.dx;
    const absorb=mix(sink,1-max(0,1-t/a.press)**2,a.rebound);
    const height=mix(mix(a.start,a.load,absorb),H,thrust);
    const follow=max(0,t-a.off);
    // Continue along the tangent at toe-off. The departing shoe leaves
    // the ground before it starts swinging forward.
    const tail=min(.014,(58+ix)/a.speed);
    const kick=(a.speed-115)*tail*(1-Math.exp(-follow/tail));
    const lift=46*follow-min(0,ix)*kick/(H-sole(tip));
    const planted=[x-115*follow-kick,height-sole(r)-a.gap*(1-sink)-lift,r+.38*follow];
    if(t<a.press&&p.history&&a.gap>0){
      // Match the airborne foot's incoming velocity. The correction and
      // its first derivative both vanish before the sole bears weight.
      const v=t*max(0,1-t/settle)**2*ease(.6,16,a.gap);
      const prior=p.history.legs[i],toe=p.from.legs[i];
      planted[0]+=v*clamp((toe[0]-prior[0])/p.sample+a.speed,-825,1050);
      planted[1]+=v*clamp((toe[1]-prior[1])/p.sample,-640,680);
      planted[2]+=v*clamp((toe[2]-prior[2])/p.sample,-8,8)
    }
    b.legs[i]=blend(planted,b.legs[i],weight);
    // Fold the heel before it passes the planted knee. Only this
    // recovery leg needs to make room for the foot that bears weight.
    const exchange=ease(.003,a.off+.038,t);
    const lifted=blend(carry.legs[k],b.legs[k],exchange);
    const fling=4*exchange*(1-exchange)*ease(8,61,a.x-p.from.legs[k][0])*(1-a.low);
    lifted[1]-=17.5*fling;lifted[0]+=4.5*fling;lifted[2]+=.35*fling;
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
        const kickSpeed=clamp((H-a.load)/(a.off-a.press),145,627+150*a.low);
        a.release={start:H-origin,slope:clamp(kickSpeed-vy,-447,252),
          span:clamp(.099+.00148*abs(H-origin-82),.117,.235)}
      }
      const {start,slope,span}=a.release,v=clamp(follow/span);
      b.h=mix(start,b.h,smooth(v))+slope*span*v*(1-v)*(1-v)
    }
    // On leaving a slide, bring the chest over the folded leg before
    // straightening it. A second countermovement would lift the hips first.
    const rotate=ease(a.press*(1-a.low),a.off+mix(.069,.016,a.low),t);
    b.tilt=mix(a.lean+.093*sink*(1-a.low),b.tilt,rotate);
    const foldPeak=a.press+.031+.023*ease(.26,1,-a.lean);
    const catchLean=ease(0,foldPeak,t)*(1-ease(foldPeak,a.off+.043,t));
    b.tilt=mix(b.tilt,.435,.91*a.rebound*catchLean);
    b.load=(1-smooth(u))*(.48+.38*sink);
    b.open=ease(a.press,.158,t);
    for(let j=0;j<2;j++){
      const early=j===i;
      const swing=ease(.35,2.22,abs(p.from.arms[j][0]-(early?1.69:-1.74)));
      const weight=ease(early?0:.01,(early?.099:.117)+.051*swing,t);
      const fore=ease(early?.016:.029,(early?.135:.149)+.052*swing,t);
      b.arms[j][0]=mix(carry.arms[j][0],b.arms[j][0],weight);
      b.arms[j][1]=mix(carry.arms[j][1],b.arms[j][1],fore)
    }
    b.gaze=mix(p.from.gaze,b.gaze,ease(.001,.074,t));
    b.crouch=mix(p.from.crouch,0,ease(0,a.off+.055,t));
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
    [.36, 38,12,.16,  -19,16,1.30,     -.46,.77,   .90,.01,  .687,.61,82,.36],
    [.48, 35,10,.44,    6,10,.79,      -.21,1.58,  .72,-.71, .833,.78,79,.21],
    [.59, 31,19,.28,    9,19,.51,      -.39,1.29,  .52,-.96, .727,.68,78,.31],
    [.71, 33,22,-.16, -11,11,.96,      -.87,.37,   .33,-.28, .58,.303,78,.52],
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
  function inFlight(p,g,eta,dt,width){
    const t=p.age,F=p.lead,T=1-F;
    const jump=p.kind==='jump',again=p.kind==='double',release=p.kind==='release';
    // Account for the actual time available on a short release or when a
    // one-way ledge comes into reach. A changing target never runs time back.
    if(release&&t<=dt)p.short=eta+dt<.56;
    const stepOff=p.kind==='fall'||(release&&p.short);
    if(jump&&g.vy>0)p.arc=.5*clamp(1-g.vy/p.kick);
    else{
      const at=jump?max(.5,p.arc):p.arc;
      // If the apex falls inside this tick, only the part after it
      // belongs to the descent. Counting the whole tick rushes the swap.
      const elapsed=jump&&p.arc<.5?clamp(-g.vy/8.24,0,dt):dt;
      p.arc=min(1,at+min((stepOff?4:2.76)*elapsed,(1-at)*elapsed/(eta+elapsed||1)))
    }
    const u=stepOff?p.arc:release?.132+p.arc*.868:again?.072+p.arc*.928:p.arc;
    const frame=stepOff?drop(u):strideFrame(u);
    p.front=!p.spin&&!stepOff&&u>=.50?T:F;
    const b={h:frame[12],tilt:frame[10],gaze:frame[11],legs:[],arms:[],crouch:0,
      load:0,open:frame[13],grip:p.from?.grip||1};
    const A=p.spin?T:F,B=1-A;
    b.legs[A]=frame.slice(0,3);b.legs[B]=frame.slice(3,6);
    b.arms[A]=frame.slice(6,8);b.arms[B]=frame.slice(8,10);
    if(release)leaveRope(p,b,F,T,eta);
    if(again&&p.spin)tumble(p,b);
    else if(again){
      const beat=sin(PI*clamp(p.arc/.364))**2;
      b.tilt-=.067*beat;b.h+=2.6*beat;
      b.legs[F][1]-=5*beat;b.legs[T][0]-=5*beat;
      b.arms[T][0]+=.178*beat;b.arms[F][1]-=.12*beat
    }
    sweep(p,b,g,width,eta);
    const targetHeight=b.h;
    if(p.plant)drive(p,g,b,dt);
    else{
      const turning=again&&p.from.legs[F][0]+17<p.from.legs[T][0];
      const transition=again?(turning?.184:.13):release?.128:.139;
      if(t<transition){
        let source=followThrough(p,t);
        if(p.kind==='fall'&&p.coast){
          const stride=.087*(1-Math.exp(-t/.087));
          source=running(p,g,width,(p.coast.phase+p.coast.rate*stride)%1)
        }
        between(source,b,ease(0,transition,t));
        if(turning){
          // One leg presses down as the other recovers below the hips.
          const z=t/transition,arc=16*z*z*(1-z)*(1-z);
          b.legs[T][1]+=22*arc;b.legs[T][2]+=.24*arc;
          b.legs[F][1]-=12*arc;b.legs[F][0]-=4*arc;
          b.tilt+=.045*arc;
          b.arms[T][0]+=.23*arc;b.arms[T][1]+=.52*arc
        }
      }
    }
    if(p.redirect){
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
    const roll=-.04-.113*ease(0,.079,eta);
    const approach=travel*eta/(1+eta*13.7);
    const x=20+approach+toe(-.04)-toe(roll);
    const target=sqrt(max(0,79.1**2-(x-2.2)**2));
    shoe[0]=mix(shoe[0],x,w);
    shoe[1]=mix(shoe[1],min(target,b.h-sole(roll)),w);
    shoe[2]=mix(shoe[2],roll,w)
  }
  function absorb(p,b){
    if(!p.contact)return b;
    const t=p.age,a=p.contact,force=a.force;
    const strideHeight=b.h;
    const peak=.033+.012*force;
    if(t>peak+.134){p.contact=null;p.from=null;return b}
    // Preserve downward velocity through the first contact. The hip
    // rebounds before the chest and the gaze stays on the next stride.
    const squash=t<peak?1-(1-t/peak)**2.15:1-ease(peak,peak+.082,t);
    const fold=ease(.003,peak+.018,t)*(1-ease(peak+.018,peak+.111,t));
    const base=min(81.8,a.h)-(9.7+4.14*force)*force;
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
        shoe[1]+=b.h-strideHeight
      }else{
        // The lifted heel is already moving below the hip when the
        // other foot strikes. Carry its incoming velocity through.
        const rear=blend(followThrough(p,t).legs[i],b.legs[i],ease(0,.112,t));
        rear[0]+=2.6*fold;rear[1]-=5.5*fold;rear[2]+=.106*fold;
        b.legs[i]=rear
      }
      const settle=1-ease(.001,.11,t),bias=pump(support?0:.5);
      const q=b.arms[i];
      q[0]+=(a.arms[i][0]-bias[0])*settle;
      q[1]+=(a.arms[i][1]-bias[1])*settle;
      q[0]+=(support?-.152:.09)*fold*force;
      q[1]-=(support?.195:.102)*fold*force
    }
    return b
  }
  function legIK(x,y,r,i,ox,oy){
    const X=x-ox,Y=y-oy,len=max(.00001,hypot(X,Y));
    // Soft terminal extension. The two bones themselves remain rigid.
    const d=max(10,len>78?78+2.86*Math.tanh((len-78)/2.86):len);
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
      const room=25*(1-ease(3,31,abs(x)));
      const tuck=20.8*(1-ease(20,48,abs(x)));
      const soft=tuck+.5*(y-tuck+hypot(y-tuck,6.3));
      const free=ease(.25,.9,b.open)*(1-b.crouch);
      // An interrupted jump already contains the previous clearance
      // adjustment. Hand it over gradually to avoid bending twice.
      const adjust=p.kind==='double'?ease(0,.085,p.age):1;
      y=min(clearance-sole(r),mix(y,mix(max(y,room),soft,free),adjust));
      const l=legIK(x,y,r,i,ox,oy),prev=p.prior?.legs[i];
      if(prev){
        const delta=(a,b)=>Math.atan2(sin(a-b),cos(a-b));
        const da=delta(l.a,prev.a),db=delta(l.b,prev.b);
        const rate=max(abs(da),.81*abs(db))/dt;
        // A fast approach needs a little more angular travel to catch
        // the support toe without dragging it over the road.
        const support=p.plant?.support===i?p.plant:null;
        const cap=21+(support?4*ease(480,696,support.speed)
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
    for(const l of legs)b.h=max(b.h,l.h+sole(l.boot)-space,l.z+7.6-space);
    const arms=b.arms.map(([upper,lower])=>{
      const swing=clamp((upper+.24)/1.4,-1,1);
      return {a:tilt+upper,b:tilt+lower,shoulder:1+4.6*swing*(1-b.crouch),swing}
    });
    return {hip:-b.h,dx:b.dx||0,tilt,arms,legs,look:b.gaze-.14*tilt,grip:b.grip,
      crouch:b.crouch,load:b.load,open:b.open,twist:p.twist}
  }
  function special(rig,previous,g,dt){
    const p=rig.previousStride??={},q={...previous,open:0,load:0,twist:0};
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
    q.form=Figure.advance(p,q,g,dt);return q
  }
  function update(rig,reference,g,dt,below,width){
    if(!rig.previousStride){
      const w=rig.exit;
      rig.previousStride={age:w?0:1,phase:w?.5:0,front:1,accel:0,kind:'run',
        prior:w,from:w?read(w):null,lastLift:g.lift,lastSpeed:g.speed,lastVy:g.vy,jumps:0}
    }
    const p=rig.previousStride;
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
    if(prev!==kind||launch){
      p.from=read(p.prior||reference);
      p.spin=kind==='double'?turnRoom(g,below,dt):0;
      // On a slide or a catch, finish turning in the closest direction.
      // Include the pending change of trunk pitch in the choice of path.
      const rotation=p.prior?.turn||0;
      const goal=kind==='slide'?-.752:kind==='rope'?-.14:.31;
      const end=tau*Math.round((rotation+p.from.tilt-goal)/tau);
      const extension=ease(.12,3.15,abs(rotation-end));
      p.exitTurn=abs(rotation-end)>.0001?
        {rotation,end,fold:p.prior.fold,span:kind==='slide'?.085+.029*extension:.095+.033*extension}:null;
      p.history=p.older?read(p.older):null;p.sample=p.lastDt||dt;
      p.coast=kind==='fall'&&prev==='run'&&p.age>.31?
        {phase:(p.phase+1-p.rate*dt)%1,rate:p.rate}:null;
      p.age=0;p.plant=null;p.contact=null;p.strike=null;
      p.fromAir=kind==='rope'&&flying;
      if(kind==='rope'&&p.prior){
        // The running hand which is already reaching catches the cord.
        // On a roll, consider both the current screen position and where
        // that same arm will be as the torso opens out.
        const local=Figure.geometry(p.prior),screen=Figure.project(p.prior,local);
        const distance=([x,y])=>hypot(x-61,y+68);
        const cost=i=>distance(screen.arms[i][2])+.72*distance(local.arms[i][2]);
        p.latch=cost(0)<cost(1)?-1:1
      }
      if(kind==='slide'){
        p.brace=p.from.legs[0][0]<p.from.legs[1][0]?0:1;
        p.palm=p.from.arms[0][0]<p.from.arms[1][0]?0:1
      }
      p.dive=kind==='slide'&&g.dives&&p.lastLift>0?
        {y:169*p.lastLift,time:p.lastLift/max(12,-g.vy)}:null;
      p.kick=max(1,g.vy+dt*8.24);
      // Keep the vertical tangent through the second impulse. A tap on
      // descent can reverse game velocity by an entire jump in one tick.
      p.redirect=kind==='double'||kind==='release'?{
        start:p.from.h,
        slope:clamp(p.vertical-169*(g.lift-p.lastLift)/dt,-1540,600),
        span:.138+min(.119,.0027*abs(82-p.from.h))
      }:null;
      const offLedge=prev==='fall'&&g.lift>p.lastLift;
      if(kind==='jump'&&p.prior&&!offLedge)prepare(p,g,width);
      else if(kind==='double'){
        // Keep the rising knee if the player presses jump during the
        // exchange. Forcing the opposite side here would reverse both arms.
        if(prev==='jump')p.front=p.arc<.30||p.arc>.768?p.lead:1-p.lead;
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
        p.contact={...p.from,foot:point,force:strength,
          off:supportSpan(p.rate,width*max(5.5,speed))/p.rate}
      }else if(kind==='run'){
        p.front=p.from.legs[0][0]>p.from.legs[1][0]?0:1;
        p.phase=.5*p.front
      }
      p.lead=p.front;p.arc=0
    }
    p.age+=dt;p.kind=kind;p.turn=0;p.fold=0;
    let b;
    const wasSpecial=p.from?.crouch>.1;
    if(kind==='run'){
      b=running(p,g,width,roadPhase(p,g,width,dt));
      if(p.contact)absorb(p,b);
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
        tension(p,b,g)
      }
      if(p.fromAir&&p.age<.149){
        // The wrist takes the load first. Allow the heels to follow
        // the change of direction a little later, especially mid-roll.
        const hand=ease(0,.094,p.age),leg=ease(.017,.149,p.age);
        const goal=b.legs.slice();
        between(p.from,b,hand);
        b.legs=goal.map((v,i)=>blend(p.from.legs[i],v,leg))
      }else between(p.from,b,ease(0,kind==='slide'?.086:.094,p.age));
      if(p.dive){
        // Ease into a fast drop, then absorb the final few pixels as
        // the leg folds. The actual dive timing is still instantaneous.
        const {y,time}=p.dive,t=p.age,ramp=min(.032,time*.39,88*time/y);
        const travel=t<ramp?t*t/(2*ramp):t<time?t-.5*ramp:
          time-max(time+ramp-t,0)**2/(2*ramp);
        b.h+=max(0,y*(1-travel/time)-g.lift*169);
        // Sweep the back foot under the pelvis before touching down.
        // This gives both slide and buffered jump a real supporting foot.
        const reach=clamp(time+.004,.055,.094);
        const catchFoot=ease(0,reach,t)*(1-ease(reach+.013,reach+.085,t));
        const forward=ease(reach-.012,reach+.085,t);
        const boot=mix(.12,-.07,forward);
        const brace=[12+24*forward,min(62,b.h-sole(boot)),boot];
        b.legs[p.brace]=blend(b.legs[p.brace],brace,catchFoot);
        if(t>=reach+.085)p.dive=null
      }
    }else b=inFlight(p,g,remaining(g,below),dt,width);
    let space=g.onDeck?0:169*g.lift;
    if(p.plant)space=max(0,(g.lift-p.plant.base)*169);
    const pose=solve(p,b,g,dt,space);
    if(p.exitTurn){
      const r=p.exitTurn,t=clamp(p.age/r.span);
      // Ease at the ends but spend more of a fast drop at a steady
      // angular velocity. This keeps the hands and heels readable.
      const knee=.214,short=min(t,1-t);
      const x=(short<knee?short*short/(2*knee):short-knee/2)/(1-knee);
      const u=t<=.5?x:1-x;
      p.turn=mix(r.rotation,r.end,u);p.fold=r.fold*(1-u);
      if(u>=1)p.exitTurn=null
    }
    pose.turn=p.turn;pose.fold=p.fold;
    if(reference.side!=null){
      const f=clamp(2*Math.atan2(reference.depth,reference.side)/PI);
      Object.assign(pose,Figure.blendPose(pose,reference.hold||reference,f),
        {side:reference.side,depth:reference.depth});
      for(const l of pose.legs)pose.hip=min(pose.hip,-l.h-sole(l.boot))
    }
    pose.form=Figure.advance(p,pose,g,dt);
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
    q.form=Figure.advance({phase:.4+t*1.158},q,{speed:8*push+2,vy:0},.01);
    const pose=start?Figure.interpolate(start,q,weight):q;
    pose.side=cos(PI*yaw*.5);pose.depth=sin(PI*yaw*.5);
    pose.reach=hit;
    return pose
  }
  return {update,special,sole,exchange}
})();

'use strict';
// Deform one silhouette around the animation pose in local coordinates.
// The pelvis can compress or extend without influencing game collisions.
const Figure=(()=>{
  const tau=2*Math.PI, {sin,cos,abs,hypot,sqrt,max,min}=Math;
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const ease=(x,a=0,b=1)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
  function advance(rig,p,g,dt){
    const body=rig.flex??={};
    function damp(k,to,speed){
      if(body[k]==null)body[k]=to;
      const d=body[k]-to,v=body[k+'V']||0,b=v+speed*d,decay=Math.exp(-speed*dt);
      body[k+'V']=(v-b*speed*dt)*decay;
      return body[k]=to+(d+b*dt)*decay
    }
    const a=p.legs[0],b=p.legs[1],slide=p.crouch;
    const load=clamp(p.load??0),extend=clamp(p.open??0);
    const transfer=clamp(p.twist??(b.k-a.k)*.016,-1,1);
    const cycle=clamp((p.arms[0].swing-p.arms[1].swing)*.5,-1,1);
    // Hinge at the hip. The upper chest counter-rotates slightly on
    // extension. The lumbar curve never follows the thigh into a tuck.
    const pelvis=damp('pelvis',p.tilt*.86+.048*transfer+.037*load,59);
    const ribs=damp('ribs',p.tilt-.037*extend+.036*load,41);
    const bend=damp('bend',.126+.29*load-.219*extend+.425*slide+.051*cycle+.29*(p.fold||0),37);
    const curl=clamp(bend+.36*(ribs-pelvis),-.156,.785);
    const yaw=damp('twist',.68*cycle-.26*transfer,32);
    const pitch=damp('pitch',p.tilt,30);
    // The gaze leads the turn. Decouple the nape from the sternum and
    // pivot the face around the base of the skull, just behind the ear.
    const gaze=p.look+.14*p.tilt;
    const head=damp('head',gaze+.035*p.tilt+.085*load-.063*slide,52);
    const impulse=rig.prior&&rig.lastLift!=null?
      clamp((rig.prior.hip-p.hip+169*((g.lift||0)-rig.lastLift))/dt,-920,920):0;
    // Velocity difference between two short time scales, in rig units/s.
    // The bounded response lags a launch and softens the impact without
    // following the complete parabolic motion of a normal flight.
    const fast=damp('neckSpeed',impulse,120);
    const slow=damp('bodySpeed',impulse,46);
    const inertia=Math.tanh((slow-fast)/335);
    const steady=rig.kind==='run'?clamp((p.hip+81.5)/6.1,-1,1):0;
    const settle=damp('level',steady,86);
    const flow=1-.82*slide;
    const reach=clamp((2.48*settle+1.77*inertia+1.34*extend-1.67*load-1.73*(p.fold||0))*flow,-3.5,4.04);
    const neckTilt=damp('neckTilt',.69*p.tilt+.29*gaze+.15*load-.135*extend,37);
    const counter=clamp((pitch-p.tilt)*.58+.103*inertia,-.17,.155)*flow;
    // Eyes acquire the landing sooner than the head. Keep the eyelids
    // and mouth responsive to effort, with no independent idle timer.
    const focus=damp('focus',clamp(load*1.46+.54*(p.fold||0)+.29*slide-.15*extend),46);
    const aim=damp('aim',clamp(3.72*(p.look+.14*p.tilt)-.18,-1,1),65);
    const grin=damp('grin',clamp(.32+.83*extend-.81*load-.58*slide),28);
    const breathe=damp('load',clamp(.63*load+.13*slide),32);
    // Sample the neck's motion, not just the jump flag. Feed its tangent
    // along the scarf so the knot reacts before the ends do.
    const vy=(g.vy||0)*169,pace=abs(g.speed||0);
    const h=p.hip-57*cos(p.tilt);
    const rate=clamp(((body.previousH??h)-h)/max(dt,.0001)+vy,-1060,1020);
    body.previousH=h;
    const flutter=sin((rig.phase??0)*tau*2+.8);
    const air=clamp(rate/720,-1.24,1.24);
    const trail=damp('trail',air,38);
    const hair=damp('hair',.64*air+.24*flutter+.6*clamp((pitch-p.tilt)*3,-1,1),32);
    const locks=damp('locks',hair+.151*flutter,24);
    const delta=(p.turn||0)-(body.lastTurn||0);
    const spin=damp('spin',clamp(Math.atan2(sin(delta),cos(delta))/dt,-19,19),61);
    body.lastTurn=p.turn||0;
    const cloth={};
    let target=.027+.58*trail-.085*extend+.132*slide+.27*flutter;
    for(let k=0;k<7;k++){
      const angle=damp('ribbon'+k,target,88-k*5);
      cloth['ribbon'+k]=angle;
      target=angle+.095*flutter+.046*(cycle-yaw)+.052*(1-clamp(pace/10))
    }
    const spread=damp('flow',clamp(1.1*pace/10,.63,1),32);
    // Small delayed displacements of sleeve, quadriceps and calf. They
    // change each segment's contour while the two bone endpoints stay put.
    const flex={};
    for(let i=0;i<2;i++)for(const part of ['thigh','calf','sleeve','cuff']){
      const key=part+i;
      const angle=part==='thigh'?p.legs[i].a:part==='calf'?p.legs[i].b:
        (part==='sleeve'?p.arms[i].a:p.arms[i].b)-p.tilt;
      const prev=body[key]??angle;
      const continuous=prev+Math.atan2(sin(angle-prev),cos(angle-prev));
      const lag=damp(key,continuous,part==='cuff'||part==='calf'?28:38);
      flex[key]=Math.tanh(1.35*(continuous-lag))
    }
    for(let i=0;i<2;i++){
      const arm=p.arms[i],holding=g.hook&&p.grip===2*i-1;
      const reach=ease(cos(arm.b-arm.a),.26,.98);
      // The palm opens along the swing. A gripping or planted hand
      // stays firm and remains exactly on its contact.
      flex['palm'+i]=damp('palm'+i,holding?0:reach*extend*(1-slide),44)
    }
    return {...flex,...cloth,hair,locks,spin,focus,aim,grin,curl,yaw,head,pitch,reach,neckTilt,counter,breathe,trail,open:0,extend,pelvis,spread,
      sway:clamp((ribs-p.tilt)*.44,-.092,.095),transfer}
  }
  function blendPose(a,b,t){
    const pose=Parkour.interpolate(a,b,t);
    for(let i=0;i<2;i++){
      const l=pose.legs[i],x=a.legs[i],y=b.legs[i];
      l.ox=lerp(x.ox||0,y.ox||0,t);l.oy=lerp(x.oy||0,y.oy||0,t);
      l.k+=l.ox;l.f+=l.ox;l.z+=l.oy;l.h+=l.oy
    }
    const delta=(b.turn||0)-(a.turn||0);
    pose.turn=(a.turn||0)+t*Math.atan2(sin(delta),cos(delta));
    pose.fold=lerp(a.fold||0,b.fold||0,t);
    pose.dx=lerp(a.dx||0,b.dx||0,t);
    return pose
  }
  function interpolate(a,b,t){
    const pose=blendPose(a,b,t),form={};
    for(const k of Object.keys(a.form))form[k]=lerp(a.form[k],b.form[k],t);
    pose.form=form;return pose
  }
  const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
  const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
  const unit=v=>{const n=hypot(v[0],v[1])||1;return [v[0]/n,v[1]/n]};
  const normal=v=>[-v[1],v[0]];
  const mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];
  const step=(a,v,r)=>add(a,[sin(v),cos(v)],r);
  function geometry(p){
    const f=p.form,hip=[0,0],v=p.tilt;
    const side=p.side??1,depth=p.depth??0;
    // At a turnaround each limb must pass the other at a different
    // height. Let one knee tuck while the other foot reaches for the wall.
    const pass=depth<0?ease(side,0,.43)*(1-ease(side,.52,1)):0;
    const chest=side*(1-.32*depth*depth);
    // Integrate the changing tangent along an inextensible chain. Signed
    // curvature is distributed between lumbar and thoracic vertebrae.
    const spine=[hip],angles=[],length=(57-2.6*f.breathe)/12;
    for(let i=0;i<=12;i++){
      const t=i/12;
      const angle=(v+f.sway+f.curl*(t-.47)+.059*sin(t*tau-.8)+.029*f.yaw*(1-2*t)+.41*(f.pelvis-v)*(1-t)**2)*chest;
      angles.push(angle);
      if(i<12)spine.push(add(spine[i],[sin(angle),-cos(angle)],length))
    }
    const at=(t,w=0)=>{
      const x=t*12,i=clamp(Math.floor(x),0,11),u=x-i;
      const angle=lerp(angles[i],angles[i+1],u);
      return add(mix(spine[i],spine[i+1],u),[cos(angle),sin(angle)],w)
    };
    const neck=at(.881,.21*side);
    // Place the nape, the base of the skull and the jaw in sequence.
    // The two cervical tangents blend the chest into the ear pivot.
    const low=.63*angles[11]+(.39*f.neckTilt+.10+.49*f.counter)*side;
    const high=(.80*f.neckTilt+.17+.33*f.head+f.counter)*side;
    const nape=add(neck,[sin(low),-cos(low)],7.95+.38*f.reach);
    const ear=add(nape,[sin(high),-cos(high)],7.33+.62*f.reach);
    const angle=f.head*side;
    const skull=add(ear,[5.32*cos(angle)*side+8.31*sin(angle),5.32*sin(angle)*side-8.31*cos(angle)]);
    const arms=p.arms.map((arm,i)=>{
      const sign=i*2-1;
      const S=at(.814+.027*sign*f.yaw,arm.shoulder-1-1.5*sign*f.yaw);
      const A=arm.a-v,B=arm.b-v;
      if(depth){
        const socket=at(.81,(arm.shoulder-1)*side+sign*depth*12.7);
        const elbow=add(socket,[29*sin(A)*side+sign*depth*9,29*cos(A)]);
        const hand=add(elbow,[25*sin(B)*side+sign*depth*6,25*cos(B)]);
        if(depth<0){
          // The entering hand passes under the chin before driving up.
          // Keep the other arm low until both shoulders have turned.
          const ahead=pass*(i?8:5);
          elbow[0]+=.66*ahead;hand[0]+=ahead;
          const sweep=i?(1-ease(abs(hand[0]-skull[0]),3,30))*ease(-depth,0,.31)
            *max(0,skull[1]+26-hand[1]):19*pass*ease(socket[1]-hand[1],-8,18);
          elbow[1]+=.49*sweep;hand[1]+=sweep
        }
        return [socket,elbow,hand]
      }
      const E=step(S,A,29),F=step(E,B,25);
      // Restore the physical palm on a braced slide. Solve the hand and
      // elbow together so the wrist cannot break away from the sleeve.
      const tap=i&&p.target&&p.reach;
      const anchor=tap?p.target:step(step([46*sin(v)+(arm.shoulder-1)*cos(v),
        -46*cos(v)+(arm.shoulder-1)*sin(v)],A,29),B,25);
      const weight=tap||ease(p.crouch,.10,.76)*ease(anchor[1]+p.hip,-36,-12);
      if(!weight)return [S,E,F];
      if(!tap){
        const rest=ease(p.crouch,.88,.982);
        anchor[1]=lerp(anchor[1],-p.hip-7.57,rest);
        const dy=anchor[1]-S[1];
        const span=sqrt(max(0,53.5**2-dy*dy));
        anchor[0]=max(anchor[0],S[0]-span)
      }
      const tip=mix(F,anchor,weight),d=clamp(dist(S,tip),4.01,53.99);
      const dir=unit(sub(tip,S)),L=(d*d+216)/(2*d),offset=sqrt(Math.max(0,841-L*L));
      const flex=(sin(B-A)<0?1:-1);
      const elbow=add(add(S,dir,L),normal(dir),-flex*offset);
      return [S,elbow,add(S,dir,d)]
    });
    const legs=p.legs.map(l=>depth?
      [[(l.ox||0)*side+depth*l.s*5.8,l.oy||0],[l.k*side+depth*l.s*12,l.z-(l.s>0?10:1)*pass],
        [l.f*side+depth*l.s*13,l.h+(l.s>0?-15:13)*pass]]:
      [[l.ox||0,l.oy||0],[l.k,l.z],[l.f,l.h]]);
    return {spine,at,skull,neck,nape,ear,arms,legs}
  }
  // Approximate the centre of mass from the pose, so that pulling in the
  // feet changes the axis of the roll. The same transform is available to
  // the rope anchor and the tests as to the canvas.
  function pivot(q){
    const axis=add(add([0,0],q.spine[7],.31),q.skull,.142);
    for(let k=0;k<2;k++)for(let i=0;i<2;i++){
      axis[k]+=.087*q.legs[i][1][k]+.044*q.legs[i][2][k]+.042*q.arms[i][1][k]+.026*q.arms[i][2][k]
    }
    return axis
  }
  function project(p,q=geometry(p)){
    if(!p.turn)return q;
    const [x,y]=pivot(q),c=cos(p.turn),s=sin(p.turn);
    const turn=([a,b])=>[x+c*(a-x)-s*(b-y),y+s*(a-x)+c*(b-y)];
    return {spine:q.spine.map(turn),at:(...args)=>turn(q.at(...args)),skull:turn(q.skull),neck:turn(q.neck),nape:turn(q.nape),ear:turn(q.ear),
      arms:q.arms.map(a=>a.map(turn)),legs:q.legs.map(l=>l.map(turn))}
  }
  // Ink, key light, jacket, its shadow, band, lining, trim, stripe.
  const colors=[
    ['#25172c','#fff4dd','#fc5732','#b32043','#ffbd29','#ee521d','#ffc540','#ffe774'],
    ['#102538','#f0ffde','#55dc7b','#057367','#ffca34','#f97919','#3cf4d3','#dbff79'],
    ['#182340','#fbfcff','#b3d9ff','#586aab','#0ddccc','#048dc7','#78edff','#ccfaff'],
    ['#221740','#fff2ff','#bd90ff','#7041ce','#fe4285','#a52281','#7bfbff','#ffa9de'],
    ['#101730','#fff9e9','#31dcd7','#14619c','#ff512c','#cf2338','#50ffed','#ffe368']
  ];
  // Each teammate keeps their original colour. Matching hair, a
  // headband and a different profile tie the five couriers together.
  const hairColors=[
    ['#401a2f','#86263f','#d04d43'],
    ['#112637','#15465a','#178270'],
    ['#283455','#627ca1','#bddeec'],
    ['#311938','#642454','#ad4986'],
    ['#101631','#23335b','#365389']
  ];
  // On a dark course a narrow rim around the complete silhouette keeps
  // it legible, without tracing or separating the internal joints.
  let layer,rim;
  function draw(c,g,X,Y,H,simple=false){
    const p=g.pose,shape=geometry(p),pal=colors[g.runner??4]||colors[4];
    X+=(p.dx||0)*H/169;
    if(g.socket){
      const wrist=project(p,shape).arms[p.grip===-1?0:1][2];
      c.save();c.translate(X,Y);c.scale(H/169,H/169);c.translate(0,p.hip);
      const u=c.getTransform().inverse().transformPoint(g.socket);
      const end=mix(wrist,[u.x,u.y],eased(g.motionPose.cord));
      c.lineCap='round';c.beginPath();c.moveTo(...wrist);c.lineTo(...end);
      for(const [width,color] of [[8,'#0c162c'],[4,g.hook?.flame?'#ff9443':pal[6]],[1.25,'white']]){
        c.lineWidth=width;c.strokeStyle=color;c.stroke()
      }
      c.restore()
    }
    if(!g.course||simple||g.bump)return skin(c,g,X,Y,H,simple,shape,pal);
    if(!layer){
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=348;layer=canvas.getContext('2d')
    }
    layer.clearRect(0,0,348,348);
    skin(layer,g,174,248,169,false,shape,pal);
    const ratio=H/169;
    c.save();c.translate(X,Y);
    const px=c.getTransform(),density=Math.hypot(px.a,px.b);
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
    // Render a narrow outside rim at the final display size, so dark
    // shoes and hair remain visible when the whole figure is 40px tall.
    if(!rim){
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=220;rim=canvas.getContext('2d')
    }
    const d=clamp(1/(H*density)*106,.84,2.81);
    rim.clearRect(0,0,220,220);
    for(const [x,y] of [[d,0],[0,d],[-d,0],[0,-d]])rim.drawImage(layer.canvas,x,y,220,220);
    rim.globalCompositeOperation='source-in';
    rim.fillStyle='#ceffffe1';rim.fillRect(0,0,220,220);
    rim.globalCompositeOperation='source-over';
    const small=H*density<68;
    if(small)rim.drawImage(layer.canvas,0,0,220,220);
    c.drawImage(rim.canvas,-174*ratio,-248*ratio,348*ratio,348*ratio);
    if(!small)c.drawImage(layer.canvas,-174*ratio,-248*ratio,348*ratio,348*ratio);
    c.restore()
  }
  function skin(c,g,X,Y,H,simple,shape,pal){
    const p=g.pose,f=p.form,id=g.runner??4;
    const {at,skull,neck,nape,ear,arms,legs,spine}=shape;
    const [ink,white,key,shade,fire,ember,ice,lemon]=pal;
    const far='#374b74',navy='#182343',soft='#7399bd';
    const side=p.side??1,depth=p.depth??0;
    c.save();c.translate(X,Y);c.scale(H/169,H/169);c.translate(0,p.hip);
    if(p.turn){
      const [x,y]=pivot(shape);
      c.translate(x,y);c.rotate(p.turn);c.translate(-x,-y)
    }
    c.lineCap=c.lineJoin='round';
    function paint(fill,stroke=null,w=1){
      if(fill){c.fillStyle=fill;c.fill()}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
    }
    function dot(a,r,col){
      c.beginPath();c.arc(...a,r,0,tau);paint(col)
    }
    function grad(a,b,...list){
      const k=c.createLinearGradient(...a,...b);
      list.forEach((color,i)=>k.addColorStop(i/(list.length-1),color));return k
    }
    function line(points,color,width){
      c.beginPath();for(const pt of points)c.lineTo(...pt);
      paint(null,color,width)
    }
    function curve(A,B,C,D,color,width){
      c.beginPath();c.moveTo(...A);c.bezierCurveTo(...B,...C,...D);paint(null,color,width)
    }
    const path=(fill,edge,w,...parts)=>{
      c.beginPath();
      for(const a of parts){
        if(a.length===2)c.lineTo(...a);
        else if(a.length===4)c.quadraticCurveTo(...a);
        else c.bezierCurveTo(...a)
      }
      c.closePath();paint(fill,edge,w)
    };
    const offset=(v,x,y)=>[v[0]+x,v[1]+y];
    // A pants silhouette grows continuously from the pelvis. The
    // join turns through the outside of each bent knee and elbow.
    function member(points,leg,near){
      const [A,B,C]=points,d=unit(sub(B,A)),e=unit(sub(C,B)),n=normal(d),m=normal(e);
      const cross=d[0]*e[1]-d[1]*e[0],cosine=clamp(d[0]*e[0]+d[1]*e[1],-1,1);
      const fold=sqrt((1-cosine)*.5),tone=leg?1:.84;
      const root=(simple?4.8:leg?10.18:7.8)*(near?1:.96);
      const joint=(simple?3.85:leg?6.35:5.44)*(near?1:.965);
      const tip=simple?2.85:leg?4.36:4.1;
      const strain=.76*fold+.24*f.breathe;
      const nJoint=unit(add(n,m));
      const sa=dist(A,B),sb=dist(B,C);
      const inertia=leg?f['thigh'+(+near)]:f['sleeve'+(+near)];
      const drag=leg?f['calf'+(+near)]:f['cuff'+(+near)];
      // A loaded knee thickens the outside of the thigh, and fabric
      // follows each bone with its own delay. Avoid bowing a straight
      // planted leg enough to change its apparent support point.
      const broad=leg?3.7+fold*.83:3.96+fold*.66;
      const r=(sign)=>add(A,n,root*sign);
      const t=(sign)=>add(C,m,tip*sign);
      // A single pair of contours goes from jacket hem all the way
      // through the hip, thigh and shin to the ankle. The outer seam
      // follows the gluteal arc. The inner seam yields at the hip crease.
      const integrated=leg&&near&&!simple;
      const waist=sign=>sign>0?at(.232,-11.85):at(.228,10.6);
      function upperSide(sign,D,reverse,inner){
        const W=waist(sign),start=unit(sub(at(.10),at(.27)));
        const outward=(start[0]*d[1]-start[1]*d[0])*sign<0;
        const turn=sqrt(max(0,(1-start[0]*d[0]-start[1]*d[1])*.5));
        const l=clamp(dist(A,D)*.51,8,18);
        const width=10.06+(outward?.63:-.9)*turn+.79*strain;
        const P=add(add(A,d,l),n,sign*width+inertia*1.86);
        const reach=dist(P,W);
        const u=outward?8+10*turn:min(8.7,reach*.39);
        const v=outward?6+11*turn:min(8.2,reach*.42);
        const C=add(W,start,u),J=add(P,d,-v);
        const tail=dist(D,P);
        const A1=add(add(P,d,.34*tail),n,.24*inertia);
        const A2=add(add(D,d,-.35*tail),n,sign*(1.05+.92*strain)+.55*inertia);
        if(!reverse){
          c.bezierCurveTo(...C,...J,...P);
          c.bezierCurveTo(...A1,...A2,...D)
        }else{
          c.bezierCurveTo(...A2,...A1,...P);
          c.bezierCurveTo(...J,...C,...W)
        }
      }
      function side(sign,reverse){
        const inner=sign*cross>0;
        const inset=inner?Math.min(sa*.58,sb*.62,5+joint*fold/Math.max(.23,sqrt(.5+.5*cosine))):4.2;
        const D=add(add(B,d,-inset),n,sign*joint),E=add(add(B,e,inset),m,sign*joint);
        const k=inner?Math.max(inset*.54,1.9):inset+4.3*fold;
        const A1=add(mix(A,D,.25),n,sign*(root*.45+tone*strain*.82)+inertia*broad);
        const A2=add(mix(A,D,.67),n,sign*((inner?1.44:2.02)*tone+.84*strain)+inertia*broad);
        const B1=add(D,d,k),B2=add(E,e,-k);
        const C1=add(mix(E,C,.37),m,sign*(tone*(leg?(sign>0?3.2:.25):1.7)+strain*.67)+drag*broad);
        const C2=add(mix(E,C,.71),m,sign*(leg?.48:1.12)+drag*broad*.84);
        if(!reverse){
          if(integrated)upperSide(sign,D,false,inner);
          else c.bezierCurveTo(...A1,...A2,...D);
          c.bezierCurveTo(...B1,...B2,...E);
          c.bezierCurveTo(...C1,...C2,...t(sign))
        }else{
          c.bezierCurveTo(...C2,...C1,...E);c.bezierCurveTo(...B2,...B1,...D);
          if(integrated)upperSide(sign,D,true,inner);
          else c.bezierCurveTo(...A2,...A1,...r(sign))
        }
      }
      c.beginPath();c.moveTo(...(integrated?waist(-1):r(-1)));side(-1,false);
      c.quadraticCurveTo(...add(C,e,tip*1.4),...t(1));side(1,true);
      if(integrated){
        // Carry the same outer contour up to the shoulders. Nothing is
        // stroked across the hip when the leading thigh folds up.
        c.bezierCurveTo(...at(.395,-11.76),...at(.62,-14.3),...at(.85,-11.55));
        c.bezierCurveTo(...at(1.033,-10),...at(1.036,8),...at(.88,11.5));
        c.bezierCurveTo(...at(.74,14.7),...at(.405,11.1),...waist(-1))
      }
      else c.bezierCurveTo(...add(r(1),d,-root*1.15),...add(r(-1),d,-root*1.15),...r(-1));
      c.closePath();
      if(simple){paint(near?ink:far);return}
      const outline=leg||!near?ink:grad(A,mix(A,B,.45),'#10173000','#10173044',ink);
      paint(leg?(near?navy:far):(near?white:shade),outline,near?2.21:1.79);
      c.save();c.clip();
      if(leg){
        // The light plane follows the shin. One broad graphic on the
        // thigh is readable from the normal playing camera.
        const hip=integrated?at(.19,-10.6):add(A,n,9);
        const end=add(mix(A,B,.81),n,6.8);
        const mid=add(mix(A,B,.48),n,5.2+inertia);
        path(near?'#253258':'#445d84',null,0,hip,
          [...add(hip,d,14),...mid,...end],add(B,nJoint,14),
          add(A,n,22),add(add(A,n,17),d,-12));
        const calf=add(B,nJoint,-5.4),toe=add(C,m,-2.9);
        const along=unit(add(d,e));
        curve(add(mix(A,B,.61),n,-8.5),add(add(A,d,.77*sa),n,-7+inertia*2),
          add(calf,along,-5.4),calf,near?'#41527a':'#617da1',2.8);
        curve(calf,add(calf,along,.30*sb),add(add(toe,e,-sb*.43),m,drag*2.5),
          toe,near?'#41527a':'#617da1',2.38);
        if(near){
          const start=add(add(A,d,4),n,4.5);
          const tip=add(mix(A,B,.71),n,4.1+inertia*1.3);
          path(key,null,0,at(.19,-7.4),at(.18,-11.1),
            [...add(A,d,-1),...add(start,n,7),...tip],
            [...add(tip,d,-7),...start],at(.045,-5.24))
        }
        const sock=add(C,e,-8.4);
        line([add(sock,m,-9),add(add(sock,e,2.8),m,9)],near?key:soft,4.05)
      }else{
        const outside=add(B,nJoint,cross>0?-5:5);
        const q=add(mix(A,B,.59),n,4.9+inertia*2.3);
        const b=add(B,nJoint,2);
        const end=add(C,m,1);
        path(near?key:navy,null,0,
          add(A,n,6.8),[...q,...b,...end],add(C,m,16),add(B,nJoint,22),add(A,n,13));
        // Pull the cuff down the forearm without drawing a ring at the elbow.
        const cuff=add(C,e,-8.4);
        line([add(cuff,m,-8),add(cuff,m,8)],ink,8);
        line([add(cuff,m,-7),add(cuff,m,7)],near?fire:key,4.13);
        if(near){
          const bar=add(mix(A,B,.25),n,-.4+inertia*2.4);
          line([add(add(bar,n,-6.3),d,-2.2),add(add(bar,n,-2),d,1.87),add(bar,n,3)],shade,2.43)
        }
      }
      c.restore()
    }
    function foot(i){
      const near=i===1,l=p.legs[i];
      c.save();c.translate(...legs[i][2]);c.rotate(l.boot*side);
      if(depth)c.scale(.55+.45*side,1);
      if(simple){
        path(near?ink:far,null,0,[-5,-4],[4,-4],[17,2,18.72,6],[15,10.1,-5,9.5]);
        c.restore();return
      }
      // Curved outsole and a slightly raised toe. The bottom edge stays
      // on the same rocker used by StrideGait.sole in the contact solve.
      path(near?white:'#b4d5ed',ink,1.88,[-6.5,-5.5],
        [-3,-5.6,.94,-5.14,4.57,-7.57],[7.2,-3.7,11.5,-.75,15.8,.38],
        [18.4,.92,19.86,3.1,19.22,5.73],[16.1,9.53,10.5,9.69,-5.58,9.14],
        [-7.28,7,-7.9,.8,-6.5,-5.5]);
      path(near?shade:far,null,0,[-6.5,-4.53],[-2.5,-2.2,2.3,-2.27,5.05,-5.03],
        [9,.95],[3.9,4.4],[-6.55,2.8]);
      path(near?fire:ice,null,0,[-6.17,-1.97],[-1.63,.8],[.67,5.2],[-6.3,4.8]);
      line([[-6.24,5.68],[6.25,6.51],[15.25,5.6],[18.41,4.3]],ink,1.56);
      line([[2.77,2.33],[8.49,-.88]],near?ice:white,2.24);
      c.restore()
    }
    function arm(i){
      const near=i===1;
      member(arms[i],false,near);
      const [,E,W]=arms[i],a=unit(sub(W,E)),b=normal(a);
      const held=g.hook&&p.grip===2*i-1;
      const open=held?0:clamp(f['palm'+i]*(1-p.crouch));
      const wrist=(held?0:1-p.crouch)*(.28*f['cuff'+i]-.061*f['sleeve'+i]);
      c.save();c.translate(...W);c.rotate(Math.atan2(a[1],a[0])+wrist);
      if(simple){dot([1,0],4,near?ink:far);c.restore();return}
      const x=6.4+5.9*open;
      path(near?navy:far,ink,1.27,[-4.9,-3.71],[.36,-5.35,3,-5.07],
        [x,-4.64+2.1*open,x+.75,-1.27],[x+.34,3.67-open,x-1.63,4.39-2.28*open],
        [1.19,5.55,-4.8,4]);
      path(near?white:'#a3c3d8',null,0,[-2.97,-3.63],[2.86,-4.65,x-.77,-2.32],
        [x-3.56,.5],[-2.52,-.26]);
      path(near?ink:navy,null,0,[0,1.12],[4.65,4.67+1.34*open,1,5.4+.79*open],[-3.87,2.67]);
      if(held&&g.hook.flame)dot([1,0],3.84,'#ff8b4a');
      c.restore()
    }
    function jacket(){
      // Sleeveless colour blocks on a windbreaker. All control points
      // share the changing spine and follow both the shoulder and hem.
      const swing=f.yaw,flap=3.87+2.19*f.trail+2.01*f.calf0;
      const L=at(.116,-13.15-flap),R=at(.145,11.81);
      path(shade,ink,2.24,L,at(.32,-11.2-flap),
        [...at(.59,-16.72),...at(.76,-21.55),...at(.947,-12.1)],
        [...at(1.087,.1),...at(1,11.18),...at(.812,14.55)],
        [...at(.61,19.12),...at(.41,10.06),...at(.29,11.99)],
        R,[...at(.024,3.5),...at(.063,-5.33),...L]);
      c.save();c.clip();
      path(key,null,0,L,[...at(.30,1+swing*5),...at(.42,1-swing*4),...at(.46,17)],
        at(1.26,22),at(1.26,-25),at(.55,-22));
      path(white,null,0,at(.954,-24),at(.53,-19),
        [...at(.51,-5),...at(.64,4-swing*2.8),...at(.73,18)],
        at(1.29,24),at(1.28,-20));
      path(white,null,0,at(.406,-18),[...at(.321,-4),...at(.687,.7),...at(.605,16.6)],
        at(.55,16.3),[...at(.65,0),...at(.2,-3),...at(.23,-17)]);
      curve(at(.088,-16),at(.081,-8),at(.091,4),at(.199,15),navy,4.24);
      c.restore()
    }
    function scarf(){
      const root=at(.942,-13*side);
      if(side<.03)return;
      // Cubic segments with a shared tangent at every knot. Keeping the
      // centreline inextensible prevents the scarf turning into a rigid
      // triangle or stretching during a sharp change of direction.
      function streamer(length,shift,band,border,base){
        const left=[],right=[],center=[];
        let next=offset(root,1,shift*4);
        for(let i=0;i<=length;i++){
          const t=i/length;
          // Let the tip lag behind the collar in a roll and arc just
          // above the pavement during a low, braced slide.
          const limit=clamp((-p.hip-next[1]-9)*.05-.125,-.68,1.63);
          const a=min(limit,f['ribbon'+min(i,6)]-.19+.241*t+shift*(.59-.49*t)+f.spin*i*.009);
          const n=[sin(a)*side,cos(a)],w=(base-.87*sin(tau*t*.81)+.17*t)*(.61+.39*side);
          center.push(next);left.push(add(next,n,-w));right.push(add(next,n,w));
          const span=10.25*(.73+.27*f.spread);
          next=add(next,[-cos(a)*side,.91*sin(a)+.259*(1-side)],span)
        }
        const trace=pts=>{
          for(let j=1;j<pts.length-1;j++)
            c.quadraticCurveTo(...pts[j],...mix(pts[j],pts[j+1],.5));
          c.lineTo(...pts.at(-1))
        };
        c.beginPath();c.moveTo(...left[0]);trace(left);
        c.lineTo(...offset(center[length-1],-1,1.35));c.lineTo(...right[length]);
        trace(right.slice().reverse());c.closePath();paint(band,border,1.87);
        if(!shift){
          const pen=left.at(-3);
          path(lemon,null,0,offset(pen,1.38,2.01),
            [...offset(left.at(-2),.3,1.03),...offset(left.at(-1),1.76,1.12)],
            offset(center[length-1],.19,-.35),offset(center[length-2],2,.33))
        }
      }
      streamer(5,.63,ember,ink,3.4);streamer(7,0,fire,ink,5.16)
    }
    function collar(){
      // The back of the collar follows the trapezius. Leave a sliver of
      // lit neck below the jaw that opens and closes with the head turn.
      const root=at(.852),v=unit(sub(nape,root)),w=unit(sub(ear,nape));
      const left=normal(v),right=normal(w);
      const tip=mix(ear,skull,.49);
      const L=add(root,left,-10.3),R=add(root,left,12.35);
      const hollow=add(mix(nape,ear,.38),right,6.63);
      const jaw=add(tip,right,8.7);
      const lip=add(ear,right,5.55);
      const throat=add(hollow,sub(hollow,lip));
      // The sternomastoid sweeps behind the jaw. Widen back into
      // the shoulder at the collar instead of two parallel outlines.
      path('#df7149',ink,1.86,L,
        [...add(nape,left,-9.52),...add(ear,right,-6.91),...add(tip,right,-7.25)],
        jaw,[...lip,...hollow],[...throat,...R]);
      path('#ffbe78',null,0,add(ear,right,-1.65),add(ear,right,6.13),
        [...add(hollow,right,-1.07),...add(throat,right,-1.2),...add(R,left,-1.55)],
        add(root,left,2.54),[...add(nape,left,2.87),...add(ear,right,-1.65)]);
      const shadow=add(ear,right,-7.81);
      path('#b6473a',null,0,shadow,add(tip,right,1.91),add(ear,right,6.02),
        [...add(nape,left,2.94),...add(nape,left,-3.03),...add(ear,right,-7.81)]);
      const fold=.028*f.breathe+.015*f.yaw;
      // A soft hem, anchored higher behind the ear, cups the base
      // of the neck. Its lit edge turns with the nearer shoulder.
      const dip=1.002-.013*f.breathe-.003*f.reach;
      path(ember,ink,2.03,at(.78,-13.7),
        [...at(.798,-18.73),...at(1.037+fold,-20.44),...at(1.099+fold,-9.9)],
        [...at(dip,-4.19),...at(dip-.048,4.77),...at(1.042-fold,10.83)],
        at(.972,14.32),at(.73,10.68),
        [...at(.743,.35),...at(.89,-3.38),...at(.78,-13.7)]);
      path(fire,null,0,at(.878,-15),
        [...at(.966,-5.25),...at(.717,5),...at(.823,12.39)],
        at(1.002-fold,12),
        [...at(dip-.081,4.77),...at(dip-.023,-4.19),...at(1.078+fold,-10.3)]);
      curve(at(.941,-15),at(.979+fold,-8),at(.88,-6),at(.879,3.61),lemon,1.82)
    }
    function courier(behind=false){
      c.save();c.translate(...skull);c.rotate(f.head*side);
      const s=ease(side,0,.925),turn=(u,v)=>lerp(u,v,s);
      const tan='#ffbf80',sun='#ffda98',rose='#e37c53',chestnut='#592540';
      const [jet,indigo,sheen]=hairColors[id]||hairColors[4];
      const bend=clamp(6.05*f.locks+f.cuff0-f.cuff1,-7.5,7.3)*s;
      const crest=(id===0?7:id===1?3:id===2?1:0)+1.83*f.hair*s;
      const flick=1.49*f.hair*s-.17*f.focus;
      const point=turn(-21,id===0?-30:id===1?-28:id===3?-32:-36);
      // Hair, face and collar overlap the same neck point. The fringe
      // breaks the front line of the face and sweeps out in the wind.
      if(behind){
        if(id===3){
          const bow=turn(-3,-15),tip=turn(-5,-51);
          path(jet,ink,1.85,[bow,-12],[bow-6,-27,tip+12,-22+bend,tip,-5+1.42*bend],
            [tip+9,-8+bend],[tip+11,3+bend,tip+2,7+bend],
            [tip+24,7+bend,bow-11,-12,bow,-4]);
          curve([bow-2,-15],[bow-12,-21],[tip+6,-12+bend],[tip+5,-10+bend],sheen,2.81);
          dot([bow,-11],5.05,fire)
        }
        path(jet,ink,2,[-16,12],[-19,5],[turn(-19,-24),9+bend],[-20,-2],[point+2,-5+bend],
          [turn(-19,-26),-9],[point+3,-17+bend],[-16,-17],[-3,-24,15,-20,15,-6],[7,10],[-6,14]);
        c.restore();return
      }
      path(tan,ink,2.24,[-15,-7],[-11,-20,11,-20,16,-7],
        [turn(16,15.84),-1.52],[turn(16,19.72),3.04],[turn(15.3,16),4.48],
        [turn(15.1,15.54),9.86,turn(11.7,14.33),14.7,turn(0,9.36),14.91],
        [turn(-9.45,3.64),14.9,turn(-14.6,-4),10.35,-15.73,4.61]);
      path(rose,null,0,[-15,-6],[9.5,-12.7],[10.1,-6.33],[turn(-12,1.9),-1.46],[turn(-12,-3.4),7.11],
        [turn(0,8),14.05],[turn(-6,1.84),13.55,-14.8,5.69]);
      path(sun,null,0,[8,-8.24],[14,-9,14.65,-3.45],[15.7,-.6],[13.3,3.1],
        [14.4,8,turn(8.45,11),13.42],[turn(2.65,5.72),11.4],[2.28,-2.2]);
      // The brow changes with the load. A slant survives at game scale.
      function eye(x,y,k,dir){
        c.save();c.translate(x,y+.36*f.focus);c.scale(k*dir,1-.31*f.focus);
        const lift=-1.15*f.focus-.33*f.grin;
        path(white,null,0,[-4.8,-2.18],[.94,-2.49,4.59,-1.08],
          [4.18,4.94,.26,4.98,-3.49,3.29]);
        c.save();c.clip();c.translate(-.43*Math.abs(f.aim),1.48*f.aim-.29*f.grin);
        path(jet,null,0,[.77,-3.77],[3.81,-3.1],[3.72,3.42,2.34,4.37,-.03,3.36],[-1.81,1.26,.77,-3.77]);
        dot([2.05,.37],.95,white);c.restore();
        path(ink,null,0,[-6.71,-5.91+lift],[.77,-4.92+lift,5.75,-1.95+.58*f.focus],
          [4.31,-.25+.87*f.focus],[-2.64,-1.89,-6.71,-5.91+lift]);c.restore()
      }
      eye(turn(7.65,10.45),-.01,1,1);
      if(s<.83)eye(turn(-7.65,2.1),0,1-ease(s,.19,.83),-1);
      const smirk=turn(0,11.27),joy=f.grin,press=f.focus;
      const mouth=[smirk-3.12-1.26*joy,9.16-1.47*joy+.66*press];
      const lip=[smirk+2.21,8.61-.55*joy+.37*press];
      path(chestnut,chestnut,1.11,mouth,
        [smirk-1.04,9.33+.39*joy-.89*press,...lip],
        [smirk-.62,9.74+2.82*joy,...mouth]);
      if(joy>.43){
        const w=ease(joy,.43,.96);
        path(white,null,0,offset(mouth,1.15,.97),
          [smirk-.49,9.14,smirk+1.22,8.63],[smirk-.42,9.42+w,...offset(mouth,1.15,.97)])
      }
      if(s>.45)line([[2.02,5.29],[5.75,6.32]],white,1.5);
      // Long locks have more lag than the forelock. Split the lower
      // edge into tapers rather than outlining the head with a circle.
      path(jet,ink,1.4,[turn(-17,-16.1),7.4],[-20.2,-1.78],[point+3,-3.77+bend],
        [turn(-19,-25),-7.26],[point,-18.12+bend-crest],[point+7,-14.15-crest,-18,-16.14,-11,-20.68],
        [turn(-8,-17),-23+bend-crest],[-9.3,-25.21-crest,0,-21.72,3,-21.18],
        [11.81,-27.36+flick*.56,19.66,-18.72,21.6,-13.09+flick],
        [19.02,-15.12,16.78,-14.82],[19.84,-10.81,18.92,-6.3+flick,16.25-.53*flick,-4.11+flick],
        [14.8,-10.12,10.42,-10.76],[10.65,-8.88,7.68,-6.82],
        [7.09,-9.6,4.23,-10.92],[1.03,-6.54,turn(-1,-1.46),turn(-3.7,-5.8)],
        [turn(-5.2,-1.8),turn(-9.4,1.83)],[turn(-13.18,-10.08),turn(-9.8,-.81)],
        [turn(-14.1,-6.3),turn(-1.5,5.21)],[-15.03,4.61]);
      path(indigo,null,0,[point+4.82,-15.02+bend-crest],[-9,-12.4-crest,0,-23.71,7.48,-22.23],
        [2.34,-18.98],[9.88,-21.66,16.07,-19.68,18.96,-14.92],
        [13.29,-16.41,7.32,-16.39,1.12,-13.48],[-8.26,-9.19,-17.21,-8.42],[-13.03,-11.54]);
      path(sheen,null,0,[-15.71,-13.6],[-7.27,-14.99,-2.43,-20.59,3.85,-21.1],[-2.5,-17.6],[-1.68,-17.03]);
      if(s>.01){
        c.save();c.translate(turn(-16,-7.01),.52);c.scale(s,1);
        path(key,null,0,[-19.54,-9.82+bend],[-10.11,-4.16,-3.93,-7.21,4.8,-8.86],
          [4.83,-5.12],[-1.56,-2.16,-10.63,-1.6,-19.54,-9.82+bend]);
        path(tan,ink,1.37,[2.03,.12],[-4.14,-5.34,-6.73,.88,-4.37,4.06],[-2.46,7.39,.82,6.67,1.41,4.12]);
        dot([-2.29,2.05],2.41,fire);dot([-2.4,2.05],1.17,lemon);c.restore()
      }
      c.restore()
    }
    if(!simple)scarf();
    arm(0);member(legs[0],true,false);foot(0);
    if(simple)line([...spine.slice(0,11),neck,nape,ear,skull],ink,10);
    member(legs[1],true,true);foot(1);
    if(!simple){jacket();courier(true);collar()}
    arm(1);
    if(simple){dot(skull,14.2,ink);line([offset(skull,7*side,-4),offset(skull,14*side,-4)],ice,3.7)}
    else courier();
    c.restore()
  }
  function portrait(c,id){
    const pose=StrideGait.exchange(null,.44,0,true);
    const shape=geometry(pose),scale=c.canvas.width/61;
    c.save();c.scale(scale,scale);
    skin(c,{pose,runner:id},35-shape.skull[0],27.4-pose.hip-shape.skull[1],169,false,shape,colors[id]);
    c.restore()
  }
  function handoff(c,g,X,Y,H,yaw){
    const pose=StrideGait.exchange(g.pose,g.bump.age,yaw,g.runner===g.bump.from);
    const point=c.getTransform().inverse().transformPoint(g.grabPoint);
    pose.target=[(point.x-X)*169/H-(pose.dx||0),(point.y-Y)*169/H-pose.hip];
    draw(c,{...g,pose,socket:null},X,Y,H)
  }
  return {advance,interpolate,blendPose,draw,geometry,project,portrait,handoff}
})();
