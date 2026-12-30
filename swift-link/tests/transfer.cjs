'use strict';
// Catch from a running step, a ledge, a jump or a previous release.
// Only keyboard inputs are allowed to change the player's motion.
const {chromium,assert,open,errors}=require('./launch.cjs');
function transfer({hz,angle=.327,position,speed,mode='pair'}){
  selectedTrack=2;selectedRunner=4;start('practice');
  const opt={dt:1/hz,speed,upper:true,position:.42,angle:r=>r.n===2?angle:.423};
  const ctl=pilot(opt);
  const {max,min,sin,cos,hypot,abs}=Math;
  const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
  const sole=p=>p.legs.map(l=>-p.hip-l.h-Gait.sole(l.boot));
  const toe=(p,i)=>p.dx+p.legs[i].f+17.6*cos(p.legs[i].boot)-8*sin(p.legs[i].boot);
  function points(p,height){
    const q=Athlete.project(p);
    return [[0,0],q.skull,...q.arms.map(a=>a[2]),...q.legs.map(a=>a[2])]
      .map(([x,y])=>[x+p.dx,y-height])
  }
  let phase,prev,older,plant,first=false,skim=false,caught=false,landed=false;
  let change=0,hip=0,drift=0,feet=Infinity,hands=Infinity,face=Infinity,step=0;
  const update=Gait.update;
  const pair=mode==='pair',ledge=mode==='ledge',again=mode==='double';
  const ring=pair?3:ledge?2:0,finish=pair||ledge?540:105;
  if(ring||mode==='run'){
    ctl.run(125,pair?467:ledge?455:64);
    opt.position=position
  }else{
    // Vary the grab around the predicted touchdown of W or W twice.
    ctl.run(125,again?58.3:57);
    if(!again){
      for(let j=0;j<2*hz&&g.action&&state==='playing'&&!g.course.retry;j++)tick(opt.dt);
      if(lapAt(g.m)<61.55)ctl.run(50,61.55)
    }else if(g.action!=='w')throw Error('Missed first jump');
    ctl.tap('W');
    const end=(g.vy+Math.sqrt(g.vy*g.vy+16.48*g.lift))/8.24;
    for(let j=0;j<Math.round((end+position/1000)*hz)&&!g.course.retry;j++)tick(opt.dt);
    opt.position=0
  }
  Gait.update=function(rig,ref,actor,dt,below,width){
    const r=rig.natural;
    const active=actor===g&&g.hook?.ring.n===ring;
    if(active&&!phase){
      first=true;
      const h=169*r.lastLift-r.prior.hip;
      prev=points(r.prior,h);older=points(r.older,h-dt*r.vertical);
      phase=r.kind!=='run'?'flight':r.contact?'landing':'run';
      if(ledge)opt.position=.42;
      if(phase==='landing'&&r.age<r.contact.off){
        const gap=sole(r.prior),i=gap[0]<gap[1]?0:1;
        if(gap[i]<.8)plant={i,x:toe(r.prior,i),m:g.m-g.speed*dt}
      }
    }
    const p=update(rig,ref,actor,dt,below,width);
    if(active&&r.age<.26){
      const pts=points(p,169*g.lift-p.hip);
      const impulse=i=>hypot(...pts[i].map((x,j)=>x-2*prev[i][j]+older[i][j]))*hz/100;
      if(first){
        caught=phase==='flight'?!!r.airCatch:phase==='landing'?!!r.haul?.relay:true;
        skim=!!r.airCatch?.skim;
        change=max(impulse(2),impulse(3));hip=impulse(0);first=false
      }
      if(plant&&r.age<.021&&(pair||sole(p)[plant.i]+169*g.lift<.35))
        drift=max(drift,abs(toe(p,plant.i)+(g.m-plant.m)*width-plant.x));
      feet=min(feet,dist(pts[4],pts[5]));hands=min(hands,dist(pts[2],pts[3]));
      face=min(face,dist(pts[1],pts[2]),dist(pts[1],pts[3]));
      step=max(step,...pts.map((pt,i)=>dist(pt,prev[i])*hz/100));
      older=prev;prev=pts
    }
    if(phase&&r.kind==='run'&&lapAt(g.m)>finish-10)landed=true;
    return p
  };
  try{
    const end=ctl.run(145,finish);
    return {finish,phase,plant:!!plant,caught,skim,landed,end:end.d,problem:end.problem,
      change,hip,drift,feet,hands,face,step}
  }finally{
    Gait.update=update;ctl.press('X',false);if(speed)ctl.press(speed,false)
  }
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    for(const [w,h,hz] of [[1280,720,100],[390,844,120],[844,390,144],[1600,900,240]]){
      const page=await open(browser,'index.html',w,h);
      const counts={flight:0,landing:0,run:0,plant:0,skim:0};
      let wrist=0,hip=0,drift=0,feet=Infinity;
      const paths=[[.23,.27],[.28,.27],[.307,.27],[.329,.27],[.344,.27],[.366,.42],
        [.378,.42],[.42,.42],[.423,.68],[.46,.15],[.48,.69],[.565,.97],[.595,.93]];
      for(const speed of [null,'A','D'])for(const [angle,position] of paths){
        const opt={hz,speed,angle,position},m=await page.evaluate(transfer,opt);
        const ref=JSON.stringify([w,opt,m]);
        assert(m.end>=540&&!m.problem&&m.caught&&m.landed,ref);
        assert(m.hands>14&&m.feet>13&&m.face>23&&m.step<17,ref);
        if(m.phase!=='run'){
          assert(m.change<6.5&&m.hip<3.6&&m.drift<1.2,ref);
          wrist=Math.max(wrist,m.change);hip=Math.max(hip,m.hip);drift=Math.max(drift,m.drift)
        }
        counts[m.phase]++;if(m.plant)counts.plant++;if(m.skim)counts.skim++;
        feet=Math.min(feet,m.feet)
      }
      assert(counts.flight&&counts.landing&&counts.plant&&counts.skim,JSON.stringify(counts));
      console.log(w,counts,'peak wrist, hip velocity change, toe drift, min ankle spacing',
        [wrist,hip,drift,feet].map(x=>x.toFixed(2)).join(' '));
      const cases={run:[.02,.42,.68,.86,.97,.993],ledge:[.245,.31,.35,.37,.42,.48],
        jump:[-84,-16,-4,0,7,33,66],double:[-84,-16,-4,0,7,33,66,114]};
      for(const [mode,positions] of Object.entries(cases)){
        const count={flight:0,landing:0,run:0,plant:0,skim:0};
        let hand=0,hip=0,drift=0,peak=0;
        for(const speed of [null,'A','D'])for(const position of positions){
          const opt={mode,hz,speed,position},m=await page.evaluate(transfer,opt);
          const ref=JSON.stringify([w,opt,m]);
          assert(m.end>=m.finish&&!m.problem&&m.caught&&m.landed,ref);
          assert(m.hands>14&&m.feet>18&&m.face>23&&m.step<18,ref);
          assert(m.change<5.6&&m.hip<3.4&&m.drift<1.2,ref);
          count[m.phase]++;if(m.plant)count.plant++;if(m.skim)count.skim++;
          hand=Math.max(hand,m.change);hip=Math.max(hip,m.hip);
          drift=Math.max(drift,m.drift);peak=Math.max(peak,m.step)
        }
        assert(mode==='run'?count.run:count.flight&&count.landing&&count.plant,JSON.stringify(count));
        console.log(w,mode,count,[hand,hip,drift,peak].map(x=>x.toFixed(2)).join(' '))
      }
      await page.close()
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
