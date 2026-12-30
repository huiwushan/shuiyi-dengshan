// Adapted from iyoyovo / swift-link @ 27a8916
'use strict';
// Deform one silhouette around the animation pose in local coordinates.
// The pelvis can compress or extend without influencing game collisions.
const Athlete=(()=>{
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
    // As the cord takes the load the trailing cloth streams into the
    // slipstream. Let the running flutter return after release.
    const pull=damp('pull',g.hook?1:0,32);
    // Ease off the running flutter while the shoulders open in flight.
    // The cloth lifts clear of the returning forearm, then settles
    // from the collar out towards the tips on the way down.
    const glide=rig.kind==='release'&&rig.overhead?ease(rig.arc,.07,.28)*(1-ease(rig.arc,.57,.80)):0;
    const coast=damp('coast',glide,48);
    const wave=flutter*(1-.46*pull-.71*coast);
    let target=.027+.58*trail-.085*extend+.132*slide+.27*wave-.18*pull-.28*coast;
    for(let k=0;k<7;k++){
      const angle=damp('ribbon'+k,target,88-k*5);
      cloth['ribbon'+k]=angle;
      target=angle+.095*wave+.046*(cycle-yaw)+.052*(1-clamp(pace/10))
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
      // The shoulder blade travels up with the loaded arm and settles
      // after the hand lets go. Both the sleeve and the wrist follow it.
      const lift=holding?ease(abs(Math.atan2(sin(arm.a-p.tilt),cos(arm.a-p.tilt))),1.17,2.78):0;
      flex['raise'+i]=damp('raise'+i,lift,holding?67:42);
      const reach=ease(cos(arm.b-arm.a),.26,.98);
      // The palm opens along the swing. A gripping or planted hand
      // stays firm and remains exactly on its contact.
      flex['palm'+i]=damp('palm'+i,holding?0:reach*extend*(1-slide),44)
    }
    return {...flex,...cloth,hair,locks,spin,focus,aim,grin,curl,yaw,head,pitch,reach,neckTilt,counter,breathe,trail,open:1,extend,pelvis,spread,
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
    if(a.palmRest!=null||b.palmRest!=null){
      const rest=p=>p.palmRest??ease(p.crouch,.88,.982);
      pose.palmRest=lerp(rest(a),rest(b),t)
    }
    if(a.supportRise||b.supportRise)pose.supportRise=lerp(a.supportRise||0,b.supportRise||0,t);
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
  // Project the current stride through the bend. Keep the original
  // joint heights, especially the palm support in a sliding launch.
  // Gaze leads the collar, while the hips finish the turn last.
  function across(p,q){
    const {dir,yaw,depth}=p.corner;
    const hips=yaw-.136*depth,shoulders=yaw+.133*depth;
    const scale=t=>dir*cos(lerp(hips,shoulders,t)),armScale=scale(1),hipScale=scale(0);
    const chest=-dir*sin(shoulders),waist=-dir*sin(hips);
    const point=([x,y],k=p.side)=>[x*k,y];
    const at=(t,w=0)=>{
      const a=scale(t),root=q.at(t),o=point(root,a);
      if(!w)return o;
      const side=q.at(t,1),n=unit([side[0]-root[0],(side[1]-root[1])*a]);
      return add(o,n,w)
    };
    const head=dir*cos(yaw+.24*depth),face=point(q.skull,head);
    // Flatten the arm toward the camera without stretching its sleeve.
    const limit=(a,b,l)=>{
      const L=dist(a,b);
      if(L>l){const u=l/L;b[0]=lerp(a[0],b[0],u);b[1]=lerp(a[1],b[1],u)}
    };
    const arms=q.arms.map((arm,i)=>{
      const fan=(2*i-1)*chest,dip=depth*(1-.9*p.crouch);
      const out=arm.map(([x,y],j)=>{
        if(!j)return [x*armScale+fan*12.7,y];
        const front=x-arm[0][0],weight=ease(y-arm[0][1],33,9);
        const bend=(j===1?.302:.34)*abs(front)*weight;
        const drop=j===1?0:1;
        return [x*armScale+fan*(j===1?24:30),y+dip*(bend+drop)]
      });
      const [s,e,w]=out;
      const front=ease(dist(face,w),36,17);
      w[1]+=front*depth*16;
      // When the upper arm points at the lens, show the elbow below
      // the shoulder and pass the fist under the chin, not across it.
      const foreshorten=ease(abs(e[0]-s[0]),25,6)*depth*(1-.88*p.crouch);
      const forward=ease(arm[2][0]-arm[0][0],-26,24);
      const pull=.83*ease(abs(w[0]-e[0]),21,6)*depth*(1-.96*p.crouch);
      w[1]=lerp(w[1],s[1]+lerp(38,6,forward),pull);
      e[1]=lerp(e[1],s[1]+lerp(20,23,forward),foreshorten);
      e[0]+=fan*3*foreshorten;
      limit(s,e,29.35);limit(e,w,25.74);
      return out
    });
    const legs=q.legs.map((leg,i)=>{
      const fan=(2*i-1)*waist;
      const out=leg.map(([x,y],j)=>[x*hipScale+fan*[5.8,13,15][j],y]);
      const [s,k,b]=out;
      // Keep the supporting toe on its original arc. The forward heel
      // clears the other shoe as the legs cross in a slide.
      const room=ease(abs(k[0]-s[0]),22,5)*ease(abs(k[1]),24,1);
      k[1]+=7*depth*room;
      if(!i)b[1]-=11*depth*depth*p.crouch;
      return out
    });
    return {at,neck:point(q.neck,armScale),nape:point(q.nape,lerp(armScale,head,.47)),ear:point(q.ear,head),skull:face,
      spine:q.spine.map((p,i)=>point(p,scale(i/12))),arms,legs}
  }
  function geometry(p){
    const f=p.form,hip=[0,0],v=p.tilt;
    const side=p.corner?1:p.side??1,depth=p.corner?0:p.depth??0;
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
      const A=arm.a-v,B=arm.b-v;
      // The loaded shoulder rotates around the collar. Keep the
      // shoulder attached as the elbow passes the top of the arc.
      const raised=f['raise'+i]||0;
      const travel=8.7*raised*Math.tanh(1.8*sin(A));
      const S=at(min(1,.814+.027*sign*f.yaw+.201*raised),
        arm.shoulder-1-1.5*sign*f.yaw+travel);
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
      // On a slide jump the simulated runner has already left the
      // ground. Keep the palm on the same surface as the pushing toe.
      const floor=(p.supportRise||0)-p.hip;
      const weight=tap||ease(p.crouch,.10,.76)*ease(anchor[1]-floor,-36,-12);
      if(!weight)return [S,E,F];
      if(!tap){
        const rest=p.palmRest??ease(p.crouch,.88,.982);
        anchor[1]=lerp(anchor[1],floor-7.57,rest);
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
    const pose={spine,at,skull,neck,nape,ear,arms,legs};
    return p.corner?across(p,pose):pose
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
      for(const [width,color] of [[8,'#0c162c'],[3+3*(g.hook?.tension||0),g.hook?.flame?'#ff9443':Career.rope(g)],[1.25,'white']]){
        c.lineWidth=width;c.strokeStyle=color;c.stroke()
      }
      ReleaseGuide.draw(c,g,wrist,end);c.restore()
    }
    if(!g.course||simple||g.bump)return skin(c,g,X,Y,H,simple,shape,pal);
    if(!layer){
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=348;layer=canvas.getContext('2d')
    }
    layer.clearRect(0,0,348,348);
    // Fast drops and early jumps can move the feet's simulation
    // origin a whole body length ahead of the pelvis. Move the
    // temporary buffer with it and undo that offset on the road.
    const anchor=248+Math.round(clamp(p.hip,-98,-38)-p.hip);
    skin(layer,g,174,anchor,169,false,shape,pal);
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
    c.drawImage(rim.canvas,-174*ratio,-anchor*ratio,348*ratio,348*ratio);
    if(!small)c.drawImage(layer.canvas,-174*ratio,-anchor*ratio,348*ratio,348*ratio);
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
      if(p.corner)c.translate(-5.9*(1-side),0);
      if(simple){
        path(near?ink:far,null,0,[-5,-4],[4,-4],[17,2,18.72,6],[15,10.1,-5,9.5]);
        c.restore();return
      }
      // Curved outsole and a slightly raised toe. The bottom edge stays
      // on the same rocker used by Gait.sole in the contact solve.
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
      const corner=p.corner;
      if(side<.03&&!corner)return;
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
          const drift=corner?corner.dir*cos(corner.yaw-.84*t*corner.depth):side;
          const n=[sin(a)*drift,cos(a)],w=(base-.87*sin(tau*t*.81)+.17*t)*(.61+.39*abs(drift));
          center.push(next);left.push(add(next,n,-w));right.push(add(next,n,w));
          const span=10.25*(.73+.27*f.spread);
          next=add(next,[-cos(a)*drift,.91*sin(a)+.259*(1-abs(drift))],span)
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
    else{
      courier();
      // The forearm can pass between the ear and the trailing locks.
      // Only this part of the hair changes depth. The face, front
      // fringe and expression keep their normal drawing order.
      for(let i=0;i<2;i++){
        const raised=f['raise'+i]||0;
        if(raised<=.095||depth)continue;
        c.save();
        const angle=f.head*side;
        c.translate(...skull);c.rotate(angle);
        c.beginPath();c.moveTo(-62,-36);c.lineTo(25,-36);c.lineTo(18,-23);
        c.bezierCurveTo(4,-22,-7,-18,-8,-4);
        c.bezierCurveTo(-8,6,-11,12,-16,13);
        c.lineTo(-62,18);c.closePath();c.clip();
        c.rotate(-angle);c.translate(-skull[0],-skull[1]);
        c.globalAlpha*=ease(raised,.095,.48);
        arm(i);c.restore()
      }
    }
    c.restore()
  }
  function portrait(c,id){
    const pose=Gait.exchange(null,.44,0,true);
    const shape=geometry(pose),scale=c.canvas.width/61;
    c.save();c.scale(scale,scale);
    skin(c,{pose,runner:id},35-shape.skull[0],27.4-pose.hip-shape.skull[1],169,false,shape,colors[id]);
    c.restore()
  }
  function handoff(c,g,X,Y,H,yaw){
    const pose=Gait.exchange(g.pose,g.bump.age,yaw,g.runner===g.bump.from);
    const point=c.getTransform().inverse().transformPoint(g.grabPoint);
    pose.target=[(point.x-X)*169/H-(pose.dx||0),(point.y-Y)*169/H-pose.hip];
    draw(c,{...g,pose,socket:null},X,Y,H)
  }
  return {advance,interpolate,blendPose,draw,geometry,project,portrait,handoff}
})();
