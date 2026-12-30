'use strict';
// A normal release followed by a buffered jump, or a fresh input on
// any part of the first step. The pilot sends standard keyboard events.
const {chromium,assert,open,errors}=require('./launch.cjs');
function capture({hz,angle,key,delay}){
  selectedTrack=2;selectedRunner=4;start('practice');
  const dt=1/hz,ctl=pilot({upper:true,position:.42,dt,angle});
  ctl.run(150,64);
  const update=Gait.update,dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const result={finger:Infinity,hands:Infinity,feet:Infinity,floor:Infinity,
    brake:0,head:0,dip:0,rear:0,overlap:0,travel:0,contact:0};
  let sent=false,away=false,steps=0,active=false,finished=false,anchor;
  let oldHead,prevHead,origin;
  Gait.update=function(rig,ref,obj,h,below,w){
    if(obj!==g||finished)return update(...arguments);
    const s=rig.natural,v=s.vertical;
    if(!active&&sent&&(key==='S'?g.action==='s':g.action==='w'&&g.jumps===1&&g.vy>0)){
      active=true;
      result.previous=s.kind;
      origin=169*s.lastLift-s.prior.hip;
      const head=(pose,H)=>{
        const q=Athlete.project(pose).skull;
        return [q[0]+pose.dx,H-q[1]]
      };
      prevHead=head(s.prior,origin);oldHead=head(s.older,origin-v*h)
    }
    const p=update(...arguments);
    if(s.kind==='release')away=true;
    if(away&&s.kind==='run')steps++;
    if(!active)return p;
    const a=s.plant,H=169*g.lift-p.hip,q=Athlete.project(p);
    const head=[q.skull[0]+p.dx,H-q.skull[1]];
    const r=result;
    r.brake=Math.max(r.brake,Math.abs(s.vertical-v)/100);
    r.head=Math.max(r.head,Math.hypot(...head.map((x,i)=>x-2*prevHead[i]+oldHead[i]))/(h*100));
    oldHead=prevHead;prevHead=head;
    r.finger=Math.min(r.finger,...q.arms.flatMap(arm=>q.legs.map(l=>dist(arm[2],l[1]))));
    r.hands=Math.min(r.hands,dist(q.arms[0][2],q.arms[1][2]));
    r.feet=Math.min(r.feet,dist(q.legs[0][2],q.legs[1][2]));
    const gap=p.legs.map(l=>H-l.h-Gait.sole(l.boot));
    r.floor=Math.min(r.floor,...gap);
    if(dist(q.legs[0][1],q.legs[1][1])<9)r.overlap+=h;
    if(key==='W'){
      if(s.kind!=='jump'||!a)throw Error('Missed jump');
      if(s.age<a.off){
        r.dip=Math.max(r.dip,origin-H);
        const l=p.legs[a.support];
        if(gap[a.support]<1)r.contact+=h;
        if(s.age>=a.press&&s.age<a.off-.008){
          const x=g.m*w+l.f+p.dx+17.6*Math.cos(l.boot)-8*Math.sin(l.boot);
          anchor??=x;
          r.travel=Math.max(r.travel,Math.abs(x-anchor))
        }
      }
      r.rise=H-origin
    }else{
      if(s.kind!=='slide')throw Error('Missed slide');
      if(s.age>.17)r.rear=Math.max(r.rear,q.legs[1-s.brace][2][0]-q.legs[s.brace][2][0])
    }
    finished=s.age>=.183;
    return p
  };
  try{
    for(let i=0;i<5*hz&&!finished&&state==='playing'&&!g.course.retry;i++){
      if(!away)ctl.drive();
      const ready=delay<0?g.vy<0&&g.lift/Math.max(.1,-g.vy)<=-delay:steps>=Math.max(1,Math.round(delay*hz));
      if(away&&ready&&!sent){ctl.tap(key);sent=true}
      tick(dt)
    }
  }finally{Gait.update=update}
  if(!finished||g.course.retry)throw Error('Incomplete follow-up '+JSON.stringify({hz,angle,key,delay}));
  result.planted=anchor!==undefined;
  return result
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    for(const [w,h,hz] of [[1280,720,100],[390,844,120],[844,390,144],[1600,900,240]]){
      const page=await open(browser,'index.html',w,h);
      for(const key of ['W','S']){
        const stats=[];
        for(const angle of [.198,.423,.65]){
          const delays=[0,.018,.041,.064,.096,.125];
          if(key==='W')delays.unshift(-.092);
          for(const delay of delays){
            const spec={hz,angle,key,delay},r=await page.evaluate(capture,spec);
            stats.push(r);
            const detail=JSON.stringify({spec,r});
            assert.equal(r.previous,delay<0?'release':'run',detail);
            assert(r.floor>=-.001&&r.hands>16&&r.feet>21&&r.finger>17,detail);
            assert(r.head<5&&r.brake<4.5&&r.overlap<.065,detail);
            if(key==='W'){
              assert(r.planted&&r.contact>.022&&r.travel<.85&&r.rise>45,detail);
              if(delay<=0)assert(r.dip>7,detail);
              if(delay===.096)assert(r.dip<6,detail)
            }else assert(r.rear>36,detail)
          }
        }
        const peak=k=>Math.max(...stats.map(s=>s[k])).toFixed(2);
        console.log(w,hz,key,stats.length,'follow-ups, peak hip and head change',peak('brake'),peak('head'))
      }
      await page.close()
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
