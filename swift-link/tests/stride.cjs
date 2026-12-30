'use strict';
// Animation-only regression checks. The test pilot is loaded by the test
// harness, never by either of the pages supplied to players.
const {chromium,assert,open,errors}=require('./launch.cjs');
const path=require('node:path');
function testPhase([width,speed,hz]){
  const phases=60,dt=1/hz,below=()=>0;
  const errors=[];
  let maxTilt=0,peak=0,toe=0,shortest=200,worst=0,drift=0,clearance=Infinity;
  for(let phase=0;phase<phases;phase++){
    const rig=Parkour.newRig();
    const sim={action:'',speed,step:0,lift:0,time:0,land:0,m:0,vy:0,jumps:0};
    const warm=Math.ceil(1.1/dt)+Math.round(phase/((1.39+.061*speed)*phases*dt));
    let planted=0,pressed=0,toeOff=0,contact=null,extension=0,prior=0,maxDrop=0,start;
    for(let i=-warm;i<=Math.ceil(1.39/dt);i++){
      if(i===0){sim.action='w';sim.jumps=1;sim.vy=4.1}
      sim.time+=dt;sim.m+=speed*dt;
      if(sim.action==='w'){
        sim.lift+=sim.vy*dt-4.12*dt*dt;sim.vy-=8.24*dt;
        if(sim.lift<=0){sim.action='';sim.jumps=0;sim.lift=sim.vy=0}
      }
      const base=Parkour.update(rig,sim,dt,below);
      const p=Gait.update(rig,base,Object.freeze({...sim}),dt,below,width);
      const height=169*sim.lift-p.hip;
      if(i>=0){
        const t=(i+1)*dt;
        if(i===0)start=prior;
        peak=Math.max(peak,Math.abs(height-prior)/dt);
        if(t>=.23&&t<.88)maxTilt=Math.max(maxTilt,Math.abs(p.tilt));
        // Both wrists should pass the rising knee, even on a short
        // approach where the knee and hand reach the waist together.
        if(t<.17){
          const {legs,arms}=Athlete.project(p);
          for(const leg of legs)for(const arm of arms){
            const [x,y]=leg[1],[u,v]=arm[2];
            clearance=Math.min(clearance,Math.hypot(x-u,y-v))
          }
        }
        const knee=p.legs[1-rig.natural.front];
        const gap=height-knee.h-Gait.sole(knee.boot);
        if(t<=.11){
          if(gap<1.6){
            // Measure the front of the shoe in road coordinates, not
            // in the moving character's local coordinate system.
            const toeX=sim.m*width+p.dx+knee.f+17.6*Math.cos(knee.boot)-8*Math.sin(knee.boot);
            contact??=toeX;
            drift=Math.max(drift,Math.abs(toeX-contact));
            planted+=dt
          }
          pressed=Math.max(pressed,start-height)
        }
        if(t>.046&&t<.28)extension=Math.max(extension,Math.cos(knee.a-knee.b));
        if(t>=.17&&t<=.245)toeOff=Math.max(toeOff,gap);
        if(t>=1&&t<1.16)maxDrop=Math.max(maxDrop,82-height);
        for(const l of p.legs)toe=Math.max(toe,l.h+Gait.sole(l.boot)-height)
      }
      prior=height
    }
    shortest=Math.min(shortest,planted);
    worst=Math.max(worst,Math.acos(extension)*180/Math.PI);
    if(!planted||toeOff<25||extension<.73||pressed<.65||maxDrop<13)
      errors.push({phase,planted,toeOff,extension,pressed,maxDrop})
  }
  return {width,speed,hz,drift,clearance,count:phases,errors:errors.length,first:errors[0],peak,maxTilt,toe,shortest,worst}
}
function slidePhases(samples){
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const stats={count:0,hands:Infinity,feet:Infinity,cross:0,hip:0,clearance:Infinity,ground:0};
  for(const [width,speed,hz] of samples){
    const dt=1/hz,below=()=>0;
    // Start at a range of footfall times, including a very short stride
    // where the arm can overtake the opposite foot.
    for(let k=0;k<24;k++){
      const rig=Parkour.newRig();
      const sim={speed,action:'',time:0,m:0,step:0,lift:0,vy:0,land:0,jumps:0};
      const start=Math.round(hz*(.85+k/(48*(1.39+.061*speed))));
      let prev=0,before=0,overlap=0;
      for(let n=-start;n<.21*hz;n++){
        if(!n)sim.action='s';
        sim.m+=speed*dt;sim.time+=dt;
        const ref=Parkour.update(rig,sim,dt,below);
        const p=Gait.update(rig,ref,sim,dt,below,width),h=-p.hip;
        if(n>=0){
          const q=Athlete.project(p),time=(n+1)*dt;
          const gaps=p.legs.map(l=>h-l.h-Gait.sole(l.boot));
          stats.hands=Math.min(stats.hands,distance(q.arms[0][2],q.arms[1][2]));
          stats.feet=Math.min(stats.feet,distance(q.legs[0][2],q.legs[1][2]));
          if(time>.04&&time<.15&&distance(q.legs[0][1],q.legs[1][1])<7)overlap+=dt;
          stats.clearance=Math.min(stats.clearance,h-q.legs[rig.natural.brace][1][1]);
          stats.hip=Math.max(stats.hip,Math.abs(h-2*prev+before)/(100*dt));
          if(time>.065)stats.ground=Math.max(stats.ground,Math.min(...gaps))
        }
        before=prev;prev=h
      }
      stats.count++;
      stats.cross=Math.max(stats.cross,overlap)
    }
  }
  return stats
}
function interruptedSlides(){
  // Branch from each moving slide, so even the shortest tap inherits
  // the velocity of the last real step and the correct hand on the road.
  const stats={count:0,braced:0,hands:Infinity,feet:Infinity,knee:Infinity,face:Infinity,
    floor:Infinity,sole:Infinity,wrist:0,elbow:0,back:0,ankle:0,kneeChange:0,press:0,exit:0};
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const point=(q,i,j,h,dx)=>[q.arms[i][j][0]+dx,h-q.arms[i][j][1]];
  const change=(a,b,c)=>Math.hypot(a[0]-2*b[0]+c[0],a[1]-2*b[1]+c[1]);
  const below=()=>0,durations=[.01,.03,.04,.05,.06,.066,.07,.09,.105,.12,.14,.152,.16,.17,.203,.34,.62,.88];
  const samples=[[26.5,5.5,100],[31.1,7,100],[31.1,11,144],[47,9.5,100],[47.1,11,120],[47.1,13,240],
    [57.3,11,100],[57.3,17,144],[57.3,20,120],[63,19,144],[76,20,144]];
  for(const [width,speed,hz] of samples)for(const offset of [0,1,3,5,8,9,10]){
    const dt=1/hz,rig=Parkour.newRig();
    const run={speed,action:'',time:0,m:0,step:0,lift:0,vy:0,land:0,jumps:0};
    const warm=Math.round(1.1*hz+(.004+offset/24)*hz/(1.39+.061*speed));
    const steps=new Set(durations.map(t=>Math.max(1,Math.round(t*hz))));
    const last=Math.max(...steps);
    let prev;
    for(let i=-warm;i<last;i++){
      if(!i)run.action='s';
      run.time+=dt;run.m+=dt*speed;
      const ref=Parkour.update(rig,run,dt,below);
      const pose=Gait.update(rig,ref,run,dt,below,width);
      if(steps.has(i+1)){
        const g={...run,action:'w',vy:4.1,jumps:1},copy=structuredClone(rig);
        const palm=copy.natural.palm;
        function trace(p,h){
          const q=Athlete.project(p);
          const toe=p.legs.map(l=>[l.f+p.dx+17.6*Math.cos(l.boot)-8*Math.sin(l.boot),h-l.h-Gait.sole(l.boot)]);
          return {q,toe,wrist:point(q,palm,2,h,p.dx),elbow:point(q,palm,1,h,p.dx)}
        }
        let before=trace(prev,-prev.hip),current=trace(pose,-pose.hip),braced;
        for(let j=1;j*dt<.18;j++){
          g.time+=dt;g.m+=dt*speed;
          g.lift+=g.vy*dt-4.12*dt*dt;g.vy-=8.24*dt;
          const r=Parkour.update(copy,g,dt,below);
          const p=Gait.update(copy,r,g,dt,below,width),h=169*g.lift-p.hip;
          const plan=copy.natural.plant;
          if(j===1)braced=plan.slide;
          const next=trace(p,h),{arms,legs,skull}=next.q;
          if(j*dt<.132){
            stats.hands=Math.min(stats.hands,distance(arms[0][2],arms[1][2]));
            stats.feet=Math.min(stats.feet,distance(legs[0][2],legs[1][2]));
            for(const [,,hand] of arms){
              stats.knee=Math.min(stats.knee,...legs.map(l=>distance(l[1],hand)));
              stats.face=Math.min(stats.face,distance(skull,hand))
            }
            stats.floor=Math.min(stats.floor,next.wrist[1]);
            stats.sole=Math.min(stats.sole,...p.legs.map(l=>h-l.h-Gait.sole(l.boot)))
          }
          // World-relative toe slip and joint velocity changes per
          // 10 ms. Isolate the initial push from the airborne leg.
          const foot=plan.support;
          if((i+1)*dt<.13&&j*dt<.09){
            const leg=k=>change(legs[foot][k],current.q.legs[foot][k],before.q.legs[foot][k])*hz/100;
            stats.ankle=Math.max(stats.ankle,leg(2));stats.kneeChange=Math.max(stats.kneeChange,leg(1));
            const [x,y]=next.toe[foot],[u,v]=current.toe[foot];
            if(y<1&&v<1&&speed*width<380&&j*dt<plan.off){
              stats.press++;
              stats.back=Math.max(stats.back,(u-x-speed*width*dt)*hz/100)
            }
          }
          // Interrupt just before the hand would take the load.
          if((i+1)*dt>=.125&&(i+1)*dt<.17){
            stats.exit=Math.max(stats.exit,change(next.elbow,current.elbow,before.elbow)*hz/100)
          }
          if(braced)for(const k of ['wrist','elbow']){
            stats[k]=Math.max(stats[k],change(next[k],current[k],before[k])*hz/100)
          }
          before=current;current=next
        }
        stats.count++;
        if(braced)stats.braced++
      }
      prev=pose
    }
  }
  return stats
}
function checkClips(){
  const tape=id=>Studio.tapes.find(t=>t.shot.id===id).frames;
  const jump=tape('jump'),drop=tape('drop'),slide=tape('slide'),cross=tape('double');
  const pose=(shot,i)=>shot[i].after;
  const height=(shot,i)=>169*shot[i].lift-pose(shot,i).hip;
  const back=(shot,i)=>{
    const a=Athlete.geometry(pose(shot,i)),end=a.spine.at(-1);
    return Math.atan2(end[0],-end[1])*180/Math.PI
  };
  const check=(ok,label)=>{if(!ok)throw Error(label)};
  const knee=(shot,i,k)=>{
    const l=pose(shot,i).legs[k];
    return (l.a-l.b)*180/Math.PI
  };
  // The trailing toe can now launch directly on either side. Measure
  // the compress/extend sequence relative to contact on both passes.
  const sides=new Set();
  for(const start of [40,40+(jump.length-1)/2]){
    const gap=(i,k)=>height(jump,i)-pose(jump,i).legs[k].h-Gait.sole(pose(jump,i).legs[k].boot);
    const pressed=start+2;
    const support=pose(jump,pressed).legs.findIndex((_,k)=>gap(pressed,k)<.2);
    check(support>=0&&height(jump,pressed)<height(jump,start)-3.5,'No first contact');
    sides.add(support);
    let release=pressed;
    while(release<start+10&&gap(release,support)<.3)release++;
    check(release>=start+4&&release<=start+6,'Unexpected toe-off');
    const flex=knee(jump,release-2,support);
    check(flex-knee(jump,release+1,support)>12&&knee(jump,release,support)<26,'No extension');
    check(gap(pressed,1-support)>24&&gap(release,1-support)>40,'Lost the leading knee');
    check(height(jump,start+8)>height(jump,start)+18,'Hip did not rise')
  }
  check(sides.size===2,'One-sided jumps');
  // Measure bending independently of the intended forward lean. A
  // straight back can point diagonally in the direction of travel.
  for(const [clip,from,to,limit] of [[jump,57,130,31],[drop,56,103,24]]){
    for(let i=from;i<=to;i++){
      const q=Athlete.geometry(pose(clip,i)),L=q.spine;
      const arc=L.slice(1).reduce((s,v,j)=>s+Math.hypot(v[0]-L[j][0],v[1]-L[j][1]),0);
      check(Math.hypot(...L.at(-1))>.993*arc,'Curved spine at '+i);
      check(back(clip,i)>-2&&back(clip,i)<limit,'Body pitch at '+i)
    }
  }
  check(back(jump,90)>22&&back(jump,107)<9,'The trunk did not open into the descent');
  check(pose(drop,67).form.head>pose(drop,99).form.head+.08,'Lost the downward glance');
  // Absorption is staggered. The pelvis reaches its low point before
  // the torso reaches its deepest inclination, then both recover.
  for(const [shot,hit] of [[jump,140],[drop,106],[cross,182]]){
    let low=hit,lean=hit;
    for(let i=hit;i<hit+24;i++){
      if(height(shot,i)<height(shot,low))low=i;
      if(back(shot,i)>back(shot,lean))lean=i
    }
    check(low>=hit+3&&low<=hit+6&&lean>low,'Torso and hips stopped together');
    const foot=pose(shot,hit).legs[0].f>pose(shot,hit).legs[1].f?0:1;
    // The first grounded sample may already be several ms into the
    // catch. Compare knee flex to the last aerial sample and hip to contact.
    const sink=height(shot,hit)-height(shot,low);
    check(knee(shot,low,foot)>knee(shot,hit-1,foot)+22,'Stiff lead leg');
    check(sink>10&&sink<16,'Underdamped or stiff landing');
    check(height(shot,hit+12)>height(shot,low)+12,'Did not recover')
  }
  for(let i=128;i<=150;i++){
    const delta=height(slide,i)-height(slide,i-1);
    check(delta>=-.5&&delta<12,'Broken slide takeoff at '+i)
  }
  for(let i=89;i<171;i++){
    const [a,b]=pose(cross,i).legs;
    check(Math.hypot(a.f-b.f,a.h-b.h)>20,'Feet overlapped in double jump')
  }
  return [jump[90].before.tilt*180/Math.PI,jump[90].after.tilt*180/Math.PI,
    back(jump,90),back(drop,76)].map(n=>+n.toFixed(1))
}
function quickChanges(){
 const stats={};let trials=0;
 for(const f of [0,11,22,33])for(const d of [2,7,13,25,48,69,83])for(const w of [0,2,5,7,10,15,25]){
   start('practice');
   const ctl=pilot({}),key=''+f+'-'+d+'-'+w;
   const check=(k,v,i)=>{if(!stats[k]||stats[k][0]<v)stats[k]=[+v.toFixed(2),key,i]};
   let prev,z=0,prior=null;
   for(let i=-f-3;i<d+w+28;i++){
     if(i===0)ctl.tap('W');
     if(i===d)ctl.tap('S');
     if(i===d+w&&w>0)ctl.tap('W');
     tick(.01);
     if(g.course.retry)throw Error('Unexpected obstacle');
     const p=g.pose,form=Athlete.geometry(p),y=g.lift*169-p.hip;
     if(!Number.isFinite(y))throw Error('Invalid pose');
     if(prior&&i>=0){
       const v=y-prev;
       if(g.action==='w'&&!g.dives&&i>d){
         check('up',Math.abs(v),i);
         check('upJerk',Math.abs(v-z),i);
         check('angleChange',Math.abs(p.tilt-prior.tilt)*57,i);
         if(g.lift>.38&&g.vy>1.5)check('back',-p.tilt*57,i)
       }
       if(i>=d&&i<d+12)check('fastDrop',Math.abs(v),i);
       check('hand',Math.max(...form.arms.map(a=>a[2][1]-y)),i);
       check('floor',Math.max(...p.legs.map(l=>l.h+Gait.sole(l.boot)-y)),i);
       check('foot',Math.max(...p.legs.map((l,k)=>Math.hypot(l.f-prior.legs[k].f,l.h-prior.legs[k].h))),i);
       z=v
     }
     prior=p;prev=y
   }
   trials++
 }
 return [stats,trials]
}
function bufferedTrials(){
 const rows=[];
 for(const dt of [.01,1/120,1/144,1/240])for(const at of [.06,.15,.26,.39]){
   start('practice');const ctl=pilot({});
   let issued=0,second=false,queued=false,jump=null,highest=0,lowest=1e3,ground=0,worst=0;
   for(let i=0;i*dt<1.78;i++){
     if(!issued&&i*dt>=.03){ctl.tap('W');issued++}
     if(!second&&i*dt>=.43){ctl.tap('W');second=true}
     if(second&&!queued&&g.jumps===2&&g.vy<0&&g.lift<at){ctl.tap('W');queued=true}
     tick(dt);
     if(g.course.retry)throw Error('Unexpected collision');
     if(queued&&jump==null&&g.jumps===1)jump=i;
     if(jump!=null){
       const t=(i-jump)*dt;
       const a=g.pose,H=g.lift*169-a.hip;
       const gap=Math.min(...a.legs.map(l=>H-l.h-Gait.sole(l.boot)));
       if(t<=.062){
         worst=Math.max(worst,gap);lowest=Math.min(lowest,H);
         if(gap<1.5)ground+=dt
       }
       if(t>=.13){highest=H;break}
     }
   }
   rows.push([1/dt,at,jump,+ground.toFixed(3),+worst.toFixed(1),Math.round(lowest),Math.round(highest)])
 }
 return rows
}
// Check the heel from the last supporting samples until the knee
// comes forward. Scale velocities to 10 ms in the 169-unit drawing.
function runCycles(){
  const result={count:0,steps:0,slip:0,ankle:0,knee:0,change:0,gain:100};
  const below=()=>0;
  for(const width of [31.1,47.1,57.3])for(const speed of [7,9.5,11.5,14,17,20]){
    const rate=1.39+.061*speed,stance=Math.min(.38,Math.max(.125,72*rate/(width*speed)));
    for(const hz of [100,120,144,240]){
      const dt=1/hz,scale=hz/100,rig=Parkour.newRig();
      const sim={action:'',speed,step:0,lift:0,time:0,land:0,m:0,vy:0,jumps:0};
      const last=[null,null];
      result.count++;
      for(let i=0;i<(.71+1.32/rate)*hz;i++){
        sim.time+=dt;sim.m+=speed*dt;
        const base=Parkour.update(rig,sim,dt,below);
        const p=Gait.update(rig,base,sim,dt,below,width);
        if(sim.time<.71)continue;
        for(const n of [0,1]){
          const phase=(rig.natural.phase+.5*n)%1,off=phase-stance;
          const l=p.legs[n],prev=last[n],gap=-p.hip-l.h-Gait.sole(l.boot);
          const toe=sim.m*width+p.dx+l.f+17.6*Math.cos(l.boot)-8*Math.sin(l.boot);
          const dx=prev?l.f-prev.l.f:0,dy=prev?l.h-prev.l.h:0;
          if(prev&&phase>rate*dt&&off<=0){
            result.slip=Math.max(result.slip,Math.abs(toe-prev.toe),Math.abs(gap))
          }
          if(prev?.ready&&off>-.01&&off<=.34*(1-stance)){
            result.steps++;
            result.ankle=Math.max(result.ankle,scale*Math.hypot(dx,dy));
            result.knee=Math.max(result.knee,scale*Math.hypot(l.k-prev.l.k,l.z-prev.l.z));
            result.change=Math.max(result.change,scale*Math.hypot(dx-prev.dx,dy-prev.dy));
            if(off>.01)result.gain=Math.min(result.gain,scale*(gap-prev.gap))
          }
          last[n]={l,gap,toe,dx,dy,ready:!!prev}
        }
      }
    }
  }
  return result
}
function trajectory(upper){
  selectedTrack=2;selectedRunner=4;start('practice');
  const pilotRun=pilot({upper}),rows=[];
  let wall=false,lastFoot=null;
  for(let i=0;state==='playing'&&i<12000;i++){
    pilotRun.drive();tick(.01);
    const x=g.pose?.legs[1];
    if(wall&&!g.wall&&g.pose?.form?.open&&Math.hypot(x.f-lastFoot.f,x.h-lastFoot.h)>20)
      throw Error('Foot snapped on wall exit');
    wall=!!g.wall;lastFoot=x;
    if(g.course.retry)throw Error(JSON.stringify(pilotRun.info()));
    rows.push([g.m,g.speed,g.lift,g.vy,g.action,g.jumps,!!g.onDeck,g.wall?.n??-1,g.hook?.angle??null,g.coins,g.seals])
  }
  if(state!=='trained')throw Error('Could not finish the lap');
  return rows
}
(async()=>{
  const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    const page=await open(b,'compare.html');
    const samples=[[31,7,100],[47,10,100],[47,11,120],[58,12,144],[39,14,120],[47,10,240],[58,17,100],[76,15,100],[48,13,240],
      [26.5,5.5,100],[31.1,5.5,144],[37,6.7,120],[47,5.5,240],[57.3,20,120],[63,19,144],[70,17,144],[76,20,144],[76,20,240]];
    const cycle=await page.evaluate(runCycles);
    assert(cycle.count===72&&cycle.steps>1000&&cycle.slip<.01&&cycle.gain>0,JSON.stringify(cycle));
    assert(cycle.ankle<10&&cycle.change<5&&cycle.knee<11.2,JSON.stringify(cycle));
    console.log(cycle.count,'running cycles, toe contact and heel recovery. Peak change',cycle.change.toFixed(2));
    let count=0,drift=0;
    for(const sample of samples){
      const r=await page.evaluate(testPhase,sample);
      assert(r.errors===0&&r.peak<1100&&r.maxTilt>.45&&r.maxTilt<.545&&r.toe<1e-6&&r.shortest>=.03&&r.worst<32,JSON.stringify(r));
      assert(r.clearance>15,JSON.stringify(r));
      assert(r.drift<(sample[0]===47&&sample[1]===10?1.10:1.6),JSON.stringify(r));
      drift=Math.max(drift,r.drift);
      count+=r.count
    }
    console.log(count,'takeoffs, stable support, extension and sole clearances. Max toe drift',+(100*drift/169).toFixed(2),'% of body height');
    const slide=await page.evaluate(slidePhases,samples);
    assert(slide.hands>15&&slide.feet>21&&slide.cross<.045,JSON.stringify(slide));
    assert(slide.clearance>11&&slide.ground<.05&&slide.hip<4,JSON.stringify(slide));
    console.log(slide.count,'slide entries, hand and foot spacing and grounded support');
    const exits=await page.evaluate(interruptedSlides);
    assert(exits.count===1316&&exits.braced>300,JSON.stringify(exits));
    assert(exits.press>1400&&exits.back<.55&&exits.ankle<11,JSON.stringify(exits));
    assert(exits.kneeChange<12&&exits.exit<7,JSON.stringify(exits));
    assert(exits.hands>15&&exits.feet>20&&exits.knee>14&&exits.face>25,JSON.stringify(exits));
    assert(exits.floor>7&&exits.sole>-.01&&exits.wrist<8&&exits.elbow<8,JSON.stringify(exits));
    console.log(exits.count,'slide interruptions into jumps, including',exits.braced,'palm releases');
    console.log('Toe reversal, ankle, knee and elbow changes',
      ...[exits.back,exits.ankle,exits.kneeChange,exits.exit].map(n=>n.toFixed(2)));
    console.log('Torso at apex (old/new); spine direction at apex and on drop',await page.evaluate(checkClips));
    await page.close();
    const current=await open(b,'index.html');
    const [limits,total]=await current.evaluate(quickChanges);
    assert(limits.floor[0]<.01&&limits.hand[0]<-5&&limits.foot[0]<18,JSON.stringify(limits));
    assert(limits.upJerk[0]<16&&limits.back[0]<4,JSON.stringify(limits));
    const buffers=await current.evaluate(bufferedTrials);
    for(const row of buffers){
      const [,,hit,contact,worst,min,max]=row;
      assert(hit!=null&&contact>.059&&worst<1&&min<71&&max>104,JSON.stringify(row))
    }
    console.log(total,'rapid input sequences and',buffers.length,'buffered landing/takeoff checks');
    // Recorded with this pilot on the unmodified V3.2 light-jump build.
    // Keep an independent reference without requiring a second checkout.
    const {createHash}=require('node:crypto');
    const baseline=[
      [8206,'44a6c1b1effd7079862769801c863cbc57e692e254d7949749b8ef483c9e4822'],
      [8115,'7bc2fa6829e3989d465b99d080542330a1b01a2612bf9e7c114087a5a4a15468']
    ];
    let steps=0;
    for(const upper of [false,true]){
      const rows=await current.evaluate(trajectory,upper);
      const [length,digest]=baseline[Number(upper)];
      const values=JSON.stringify(rows,(_,v)=>typeof v==='number'?+v.toFixed(6):v);
      assert.equal(rows.length,length);
      assert.equal(createHash('sha256').update(values).digest('hex'),digest,'Changed trajectory, upper='+upper);
      steps+=rows.length
    }
    console.log(steps,'steps match the V3.2 baseline on both routes');
    assert.deepEqual(errors,[])
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
