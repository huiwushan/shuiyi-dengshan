'use strict';
// Track endpoints relative to the hips. Whole-body translation can make a
// stationary silhouette look as if it is animated in screen coordinates.
const {chromium,assert,open,errors}=require('./launch.cjs');
function arcs(){
  // Samples are 10ms apart. Keep contact, takeoff and rolling starts out
  // of the window used for the test of continuous motion in mid-air.
  const spans={jump:[57,131],drop:[53,100],double:[91,175],
    slide:[144,217],swing:[92,173],deck:[64,152]};
  return Studio.tapes.map(t=>{
    const id=t.shot.id,[s,e]=spans[id];
    function info(which){
      const points=[],crossings=[[],[],[]];
      const model=which==='before'?Figure:Athlete;
      let last=null,hand=0,foot=0,rest=Infinity,worst=0;
      const distance=([x,y],[u,v])=>Math.hypot(x-u,y-v);
      for(let i=s;i<=e;i++){
        const {arms,legs}=model.geometry(t.frames[i][which]);
        const now=[arms[0][2],arms[1][2],legs[0][2],legs[1][2]];
        const signs=[now[0][0]-now[1][0],legs[0][1][0]-legs[1][1][0],now[2][0]-now[3][0]];
        if(last){
          signs.forEach((v,k)=>{if(v*last[k]<0)crossings[k].push(i)});
          const delta=now.map((p,k)=>distance(p,points.at(-1)[k]));
          hand+=(delta[0]+delta[1])/2;
          foot+=(delta[2]+delta[3])/2;
          worst=Math.max(worst,...delta)
        }
        if(points.length>=10){
          const travel=now.map((p,k)=>distance(p,points.at(-10)[k]));
          rest=Math.min(rest,Math.max(...travel))
        }
        last=signs;points.push(now)
      }
      return {hand,foot,rest,worst,crossings}
    }
    return {id,before:info('before'),after:info('after')}
  })
}
function turnsInFlight(){
 const t=Studio.tapes.find(t=>t.shot.id==='double'),sides=new Set();
 const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 // Sample intermediate display poses as well as the 100 Hz simulation.
 for(const offset of [0,t.shot.length/2]){
   let previous,fold=0,rotation=0,carry=0;
   for(let j=86;j<=182;j+=.5){
     const f=MotionStage.sample(t,offset+j),p=f.after;
     const s=Athlete.project(p),feet=s.legs.map(x=>x[2]),hands=s.arms.map(x=>x[2]);
     const phase=p.turn||0;
     const points=[s.skull,...feet,...hands];
     if(previous){
       const angle=phase-carry;
       const delta=Math.atan2(Math.sin(angle),Math.cos(angle));
       if(delta<-.001||delta>.084)throw Error('Angular step at '+j);
       rotation+=delta;
       points.forEach((v,i)=>{
         if(d(previous[i],v)>(i?8.31:3.72))throw Error('Discontinuous joint '+i+' at '+j)
       })
     }
     if(d(...feet)<20)throw Error('Heel overlap at '+j);
     if(p.fold>.3){
       const clearance=Math.min(...hands.flatMap(x=>s.legs.map(l=>d(x,l[1]))));
       if(d(...hands)<27||clearance<15)throw Error('Crowded tuck at '+j);
     }
     if(s.skull[1]>s.spine[0][1]+20&&p.fold>.73){
       if(Math.min(...hands.map(v=>Math.min(...feet.map(x=>d(v,x)))))>40)throw Error('Detached tuck at '+j);
       fold++
     }
     if(j===176)sides.add(Number(feet[1][0]>feet[0][0]));
     previous=points;carry=phase
   }
   if(Math.abs(rotation-2*Math.PI)>.002||fold<12)throw Error('Missing tuck or extension '+fold)
 }
 return sides.size
}
// Interrupt the original trajectory throughout ascent, apex and descent.
// Check both the hip in world space and joints in the moving hip frame.
// Distances are in rig units (standing height 169), speeds per 10 ms.
function interveningJumps(Hz){
 const dt=1/Hz,below=()=>0;
 const rec={count:0};
 const update=(k,v,j,i)=>{if((rec[k]?.[0]??-1)<v)rec[k]=[+v.toFixed(2),+j.toFixed(2),+i.toFixed(3)]};
 for(let j=.05;j<.968;j+=.022){
  rec.count++;
  const rig=Parkour.newRig();
  const a={action:'',lift:0,land:0,vy:0,jumps:0,speed:10,time:0,m:0,step:0};
  let prior=null;const v0={};
  const dist=(x,y)=>Math.hypot(x[0]-y[0],x[1]-y[1]);
  for(let n=-Math.round((.65+.41*j)*Hz);n<Hz*(j+.29);n++){
    a.time+=dt;a.m+=10*dt;
    if(!n){a.jumps=1;a.action='w';a.vy=4.1}
    if(n===Math.round(j*Hz)){
      // Second impulse depends on remaining headroom in game units.
      a.jumps=2;a.action='w';a.vy=Math.sqrt(16.48*Math.max(.32,1.54-a.lift));
    }
    if(a.action){
      a.lift+=dt*(a.vy-4.12*dt);a.vy-=dt*8.24;
      if(a.lift<=0){a.action='';a.jumps=0;a.lift=a.vy=0}
    }
    const ref=Parkour.update(rig,a,dt,below),p=Gait.update(rig,ref,a,dt,below,47.2);
    const b=Athlete.geometry(p),hip=[p.dx,p.hip-169*a.lift];
    const pos={H:hip,W0:b.arms[0][2],W1:b.arms[1][2],F0:b.legs[0][2],F1:b.legs[1][2],K0:b.legs[0][1],K1:b.legs[1][1]};
    if(prior){
      for(const k in pos){
        const a1=pos[k],a0=prior[k],v=[(a1[0]-a0[0])/(dt*100),(a1[1]-a0[1])/(dt*100)];
        if(n*dt>=j-.005&&n*dt<j+.28){
          update('v'+k[0],dist([0,0],v),j,n*dt-j);
          update('a'+k[0],dist(v,v0[k]),j,n*dt-j);
        }
        v0[k]=v
      }
    }
    if(n*dt>j-.01&&n*dt<j+.27){
      update('overlap',100-dist(pos.F0,pos.F1),j,n*dt-j);
      update('touch',Math.max(...p.legs.map(l=>l.h+Gait.sole(l.boot)+hip[1])),j,n*dt-j);
      update('armFace',100-Math.min(...b.arms.map(arm=>dist(arm[2],b.skull))),j,n*dt-j)
    }
    prior=pos;
  }
 }
 return rec
}
// Split each display frame into the same substeps as the game. Compare
// wrist, ankle and head positions at common times with a 240 Hz run.
function compareRates(){
  const below=()=>0;
  function run(fps,phase){
    const rig=Parkour.newRig(),rows=[];
    const a={action:'',speed:10,step:0,lift:0,time:0,land:0,m:0,vy:0,jumps:0};
    const warm=fps+phase*(fps/30);
    for(let n=-warm;n<1.4*fps;n++){
      if(!n){a.jumps=1;a.action='w';a.vy=4.1}
      let p;
      for(let t=1/fps;t>1e-6;t-=.01){
        const h=Math.min(.01,t);
        a.time+=h;a.m+=h*a.speed;
        if(a.action){
          a.lift+=h*(a.vy-4.12*h);a.vy-=8.24*h;
          if(a.lift<=0){a.action='';a.vy=a.jumps=a.lift=0}
        }
        p=Gait.update(rig,Parkour.update(rig,a,h,below),a,h,below,47.2)
      }
      if(n>=0&&(n+1)%(fps/30)===0){
        const {arms,legs,skull}=Athlete.geometry(p);
        const pts=[skull,arms[0][2],arms[1][2],legs[0][2],legs[1][2]];
        rows.push(pts.map(([x,y])=>[x+p.dx,y+p.hip-169*a.lift]))
      }
    }
    return rows
  }
  const reports=[];
  for(let phase=0;phase<15;phase++){
    const ref=run(240,phase);
    for(const fps of [30,60,90,120]){
      const distances=run(fps,phase).flatMap((t,i)=>t.map(([x,y],k)=>
        Math.hypot(x-ref[i][k][0],y-ref[i][k][1])));
      const mean=distances.reduce((s,v)=>s+v,0)/distances.length;
      reports.push({phase,fps,mean,peak:Math.max(...distances)})
    }
  }
  return reports
}
function wallTurns({delay,hz}){
  selectedTrack=2;selectedRunner=4;start('practice');
  const ctrl=pilot({upper:true}),dt=1/hz;
  ctrl.run(106,705);
  const waits=[0,0,0];
  let prior,lastAngle;
  const report={hands:0,feet:0,head:0,clearance:Infinity,gap:Infinity,frames:0,turns:0};
  const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  while(state==='playing'&&lapAt(g.m)<740&&report.frames<hz*6){
    if(!g.wall||g.wall.moving||waits[g.wall.n]++>=Math.round(delay*hz))ctrl.drive();
    tick(dt);
    const pose=g.pose,dir=g.wall?pose.direction:way(lapAt(g.m));
    // Project the moving limbs to the actual facing on screen first.
    const world=([x,y])=>[dir*x,y+pose.hip];
    const model=Athlete.geometry(pose);
    const frame={hands:model.arms.map(a=>world(a[2])),feet:model.legs.map(l=>world(l[2])),head:[world(model.skull)]};
    if(prior){
      for(const name of Object.keys(frame)){
        for(let i=0;i<frame[name].length;i++){
          const v=d(frame[name][i],prior[name][i])/(100*dt);
          report[name]=Math.max(report[name],v)
        }
      }
      if(lastAngle!==dir)report.turns++
    }
    if(g.wall){
      const [a,b]=frame.feet;
      report.gap=Math.min(report.gap,d(a,b));
      for(const hand of frame.hands)report.clearance=Math.min(report.clearance,d(hand,frame.head[0]))
    }
    if(g.course.retry)throw Error('Miss at tower');
    prior=frame;lastAngle=dir;report.frames++
  }
  report.kicks=ctrl.info().kicks;
  return Object.fromEntries(Object.entries(report).map(([k,x])=>[k,+x.toFixed(2)]))
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    const page=await open(browser,'compare.html');
    const clips=await page.evaluate(arcs);
    assert.equal(clips.length,6);
    for(const {id,after:a} of clips){
      const label=id+' '+JSON.stringify(a);
      // Limit dead spots and frame-to-frame jumps even in the rotating
      // local frame. A tighter tuck deliberately reduces the ankle arc.
      assert(a.rest>12&&a.worst<15,label);
      assert(a.hand>(id==='drop'?100:210)&&a.foot>(id==='drop'?100:175),label);
      if(id==='double'){
        assert.equal(a.crossings[2].length,0,label);
        // Keep each wrist on its side of the tuck as the knees pass.
        assert.equal(a.crossings[1].length,2,label);
        assert.equal(a.crossings[0].length,0,label);
      }else if(id!=='drop'){
        const [[hands],[knees],[feet]]=a.crossings;
        assert(a.crossings.every(group=>group.length===1),label);
        assert(hands<knees&&knees<feet&&feet-hands<=13,label)
      }else assert(a.crossings.every(group=>!group.length),label);
      console.log(id,'minimum 100ms reach, upper/lower limb passes',+a.rest.toFixed(2),a.crossings.flat())
    }
    const turns=await page.evaluate(turnsInFlight);
    assert.deepEqual(turns,2);
    console.log(turns,'front tucks with alternate lead legs, smooth wrist and ankle paths');
    let count=0;
    for(const hz of [100,144,240]){
      const r=await page.evaluate(interveningJumps,hz),msg=hz+'Hz '+JSON.stringify(r);
      count+=r.count;
      assert(r.vH[0]<12&&r.aH[0]<5.5&&r.vW[0]<20&&r.aW[0]<7,msg);
      assert(r.vF[0]<13&&r.vK[0]<12&&r.aF[0]<7&&r.aK[0]<7,msg);
      assert(r.touch[0]<.01&&r.overlap[0]<70&&r.armFace[0]<79,msg)
    }
    console.log(count,'second jumps with variable input timing and simulation rates');
    const rates=await page.evaluate(compareRates);
    assert.equal(rates.length,60);
    for(const r of rates)assert(r.mean<.5&&r.peak<4.5,JSON.stringify(r));
    console.log(rates.length,'phase and frame-rate comparisons at 30, 60, 90 and 120 fps');
    const game=await open(browser,'index.html');
    let runs=0;
    for(const hz of [100,144,240])for(const delay of [0,.06,.2,.45]){
      const r=await game.evaluate(wallTurns,{hz,delay}),msg=JSON.stringify({hz,delay,r});
      assert(r.kicks===3&&r.turns===3&&r.frames<hz*5,msg);
      assert(r.gap>13&&r.clearance>18&&r.head<7,msg);
      assert(r.feet<17&&r.hands<25,msg);
      runs++
    }
    console.log(runs,'tower climbs with immediate and delayed kicks');
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
