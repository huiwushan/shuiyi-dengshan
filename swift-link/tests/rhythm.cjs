'use strict';
const {chromium,assert,open,errors}=require('./launch.cjs');

// Measure physical events instead of fixed display poses. All distances
// are in rig coordinates, where the reference height is 169.
function replay(){
  const dist=([x,y],[a,b])=>Math.hypot(x-a,y-b);
  const range=xs=>Math.max(...xs)-Math.min(...xs);
  const measurements=(t,key)=>{
    const model=key==='after'?Athlete:Figure;
    return t.frames.map(frame=>{
      const pose=frame[key],q=model.geometry(pose);
      const hip=frame.lift*169-pose.hip,end=q.spine.at(-1),p=q.at(.94);
      return {hip,head:hip-q.skull[1],angle:Math.atan2(end[0],-end[1]),
        radius:dist(q.skull,q.neck),root:[q.skull[0]-p[0],q.skull[1]-p[1]],
        neck:dist(q.skull,p),face:pose.form.head,ankle:pose.legs.map(l=>l.f)}
    })
  };
  let maxStep=0,maxAngle=0,samples=0,neckMotion=0;
  const landings=[];
  const jump=Studio.tapes[0];
  const compare=['before','after'].map(key=>{
    const a=measurements(jump,key);
    const run=a.slice(180,230),push=a.slice(40,73),arc=a.slice(54,126);
    return {bounce:range(run.map(x=>x.head)),hip:range(run.map(x=>x.hip)),
      reach:range(push.map(x=>x.neck)),pitch:range(arc.map(x=>x.face))}
  });
  for(const t of Studio.tapes){
    const current=measurements(t,'after'),old=measurements(t,'before');
    neckMotion=Math.max(neckMotion,range(current.map(x=>x.radius)));
    for(let i=1;i<current.length;i++){
      const a=current[i-1],b=current[i];
      samples++;
      maxStep=Math.max(maxStep,dist(b.root,a.root));
      maxAngle=Math.max(maxAngle,Math.abs(a.face-b.face)*180/Math.PI);
      if(t.frames[i-1].action!=='w'||t.frames[i].action!=='')continue;
      const hit=frames=>{
        const slice=frames.slice(i,i+13);
        const at=(k,sign=1)=>slice.reduce((j,x,n)=>sign*x[k]<sign*slice[j][k]?n:j,0);
        const hip=at('hip'),head=at('head'),lean=at('angle',-1);
        const side=slice[0].ankle[0]<slice[0].ankle[1]?0:1;
        return {hip,head,lean,side,sink:slice[0].head-slice[head].head,
          heel:slice[4].ankle[side]-frames[i-4].ankle[side],
          recovery:slice[12].hip-slice[hip].hip}
      };
      landings.push([t.shot.id,i,hit(current),hit(old)])
    }
  }
  return {compare,samples,maxStep,maxAngle,neckMotion,landings}
}

// Follow the same physical point on the support shoe, expressed in
// road coordinates. This includes actual acceleration and deceleration.
function landingsInPlay(upper){
  selectedTrack=2;selectedRunner=4;start('practice');
  const ctrl=pilot({upper}),original=Gait.update;
  let anchor,low,high,count=0,worst=0,fastest=0;
  const scale=view.w/(view.w<view.h?36:55),size=Math.min(view.h*.116,view.w*.151);
  let distance=0,previous;
  const feet=new Set();
  Gait.update=function(rig,ref,sim,dt,below,width){
    const pose=original(rig,ref,sim,dt,below,width);
    // Measure travel independently from the drawing's local stride.
    // The deck changes elevation under a planted foot, so a single
    // scale factor cannot be applied to the whole race distance.
    const y=169*(coursePoint(lapAt(sim.m))[1]-sim.lift);
    if(previous){
      const step=(sim.m-previous.m)*169*scale/size;
      distance+=sim.onDeck&&previous.high?Math.hypot(step,y-previous.y):step
    }
    previous={m:sim.m,y,high:sim.onDeck};
    const r=rig.natural;
    if(!r?.contact||r.kind!=='run')return pose;
    const {f,h,boot}=pose.legs[r.front];
    if(-pose.hip-h-Gait.sole(boot)>1.02)return pose;
    const toe=distance+pose.dx+f+17.6*Math.cos(boot)-8*Math.sin(boot);
    if(r.contact!==anchor){
      anchor=r.contact;low=high=toe;
      count++;feet.add(r.front)
    }
    low=Math.min(low,toe);high=Math.max(high,toe);
    fastest=Math.max(fastest,sim.speed);
    worst=Math.max(worst,high-low);
    return pose
  };
  try{
    ctrl.run(160);
    if(state!=='trained')throw Error(JSON.stringify(ctrl.info()));
    return {count,worst,fastest,feet:feet.size}
  }finally{Gait.update=original}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    const viewer=await open(browser,'compare.html');
    const r=await viewer.evaluate(replay);
    const [a,b]=r.compare;
    // The reference now includes the flexible neck and progressive
    // landing of Swift Flow. Verify the motion in rig units and keep
    // the established damping when adding other transitions.
    assert(b.hip>10&&b.hip<14&&b.bounce<10.7&&b.bounce<=a.bounce+.22);
    assert(r.neckMotion>4&&r.neckMotion<8&&b.reach>3&&b.reach<6&&b.pitch>.26);
    assert(r.maxStep<2&&r.maxAngle<4.5);
    console.log(r.samples,'intervals; steady running head bounce',a.bounce.toFixed(2),'to',b.bounce.toFixed(2));
    assert.equal(r.landings.length,9);
    // Both W > S > W strides must run through to opposite contacts.
    const exits=r.landings.filter(([id])=>id==='slide');
    assert.deepEqual(exits.map(([,i])=>i),[227,512]);
    assert.notEqual(exits[0][2].side,exits[1][2].side);
    for(const [id,i,now,old] of r.landings){
      const note=JSON.stringify([id,i,now,old]);
      assert(now.hip>=3&&now.hip<=5&&now.hip<=old.hip,note);
      assert(now.head>=now.hip&&now.head<now.lean&&now.lean<=9,note);
      if(id!=='swing')assert(now.head>now.hip,note);
      assert(now.sink>10&&now.sink<=old.sink+.45&&now.sink<21,note);
      assert(now.heel>9&&now.recovery>12,note)
    }
    console.log(r.landings.length,'contacts; jump head sink',r.landings[0][3].sink.toFixed(2),'to',r.landings[0][2].sink.toFixed(2));
    await viewer.close();
    for(const [w,h] of [[1280,720],[390,844],[844,390]]){
      const page=await open(browser,'index.html',w,h);
      let total=0,drift=0;
      for(const upper of [true,false]){
        const q=await page.evaluate(landingsInPlay,upper);
        assert(q.count>=24&&q.worst<1.15&&q.fastest>15&&q.feet===2,JSON.stringify(q));
        total+=q.count;drift=Math.max(drift,q.worst)
      }
      console.log(w,h,total,'landings across both routes, max toe drift',drift.toFixed(2));
      await page.close()
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
