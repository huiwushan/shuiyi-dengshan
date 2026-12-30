'use strict';
// Take the first ring, let go within a stride and keep running or
// slide. A late double jump still makes it over the first gap.
const {chromium,assert,open,errors}=require('./launch.cjs');
function escapeRoute({hz,pos,hold,delay,speed}){
  selectedTrack=2;selectedRunner=4;start('practice');
  const dt=1/hz,ctl=pilot({dt,upper:true,speed,angle:3,position:pos});
  const {min,max,hypot,round}=Math;
  const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
  const points=(p,h)=>{
    const q=Athlete.project(p);
    return [q.skull,...q.arms.map(l=>l[2]),...q.legs.map(l=>l[2])]
      .map(([x,y])=>[x+p.dx,y-h])
  };
  const low={feet:Infinity,hands:Infinity,face:Infinity};
  const peak={ankle:0,wrist:0,head:0,kick:0,pull:0};
  let first=-1,off=-1,slide=-1,run=false,twice=false;
  let prev,before,pressed=false,skim=false;
  const trace=[];
  ctl.run(125,64);
  const original=Gait.update;
  Gait.update=function(rig,ref,o,dt,...rest){
    const r=rig.natural;
    const active=o===g&&off>=0&&first<0;
    if(active&&!prev){
      const h=169*r.lastLift-r.prior.hip;
      prev=points(r.prior,h);before=points(r.older,h-dt*r.vertical)
    }
    const p=original(rig,ref,o,dt,...rest);
    if(o!==g)return p;
    if(trace.at(-1)!==r.kind)trace.push(r.kind);
    if(r.kind==='double')twice=true;
    if(r.kind==='run'&&twice&&lapAt(g.m)>93)run=true;
    if(active){
      pressed||=!!r.tap;skim||=!!r.dive?.low;
      const a=points(p,169*g.lift-p.hip),v=i=>dist(a[i],prev[i])*hz/100;
      const change=i=>hypot(...a[i].map((x,j)=>x-2*prev[i][j]+before[i][j]))*hz/100;
      peak.wrist=max(peak.wrist,v(1),v(2));peak.ankle=max(peak.ankle,v(3),v(4));
      peak.head=max(peak.head,change(0));peak.kick=max(peak.kick,change(3),change(4));
      peak.pull=max(peak.pull,change(1),change(2));
      low.feet=min(low.feet,dist(a[3],a[4]));
      low.hands=min(low.hands,dist(a[1],a[2]));
      low.face=min(low.face,dist(a[0],a[1]),dist(a[0],a[2]));
      before=prev;prev=a
    }
    return p
  };
  try{
    for(let n=0;n<hz*6&&state==='playing'&&!g.course.retry&&lapAt(g.m)<102;n++){
      if(off<0){
        if(g.hook&&g.hook.age>=hold-1e-7){
          off=n;
          if(delay!==0)ctl.press('X',false)
        }else ctl.drive()
      }
      if(off>=0&&delay!=null&&n-off===round(hz*delay)){
        slide=n;ctl.tap('S');ctl.press('X',false)
      }
      if(first<0&&lapAt(g.m)>=74.93){
        first=n;
        if(speed==='A'){ctl.press('A',false);ctl.press('D',true)}
        ctl.tap('W')
      }
      if(first>=0&&n-first===round(hz*.918))ctl.tap('W');
      tick(dt)
    }
    return {trace,run,slide,pressed,skim,peak,low,end:lapAt(g.m),problem:ctl.info().problem}
  }finally{
    Gait.update=original;
    for(const k of ['A','D','X'])ctl.press(k,false)
  }
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    const keys=[[.02,.012],[.055,.047],[.055,.058],[.2,.047],[.37,.024],[.4,.061],
      [.02,.083,0],[.013,.155,0],[.14,.173,0],[.26,.062,0],
      [.055,.047,.041],[.2,.047,.022],[.2,.017,.068],[.18,.036,.058],
      [.04,.041,.047],[.135,.017,.069],[.26,.033,.069],[.34,.047,.088]];
    for(const [w,h,hz] of [[1280,720,100],[390,844,120],[844,390,144],[1600,900,240]]){
      const page=await open(browser,'index.html',w,h);
      const totals={tap:0,slide:0,early:0,passes:0};
      const limits={wrist:21,ankle:20,kick:12,pull:12,head:7};
      const min={feet:14,hands:14,face:24};
      const result={};
      for(const speed of [null,'D','A'])for(const [pos,hold,delay] of keys){
        const args={hz,pos,hold,delay,speed},r=await page.evaluate(escapeRoute,args);
        const msg=JSON.stringify([w,args,r]);
        assert(r.end>=102&&!r.problem&&r.run&&r.trace.includes('rope'),msg);
        if(delay!=null)assert(r.slide>=0&&r.trace.includes('slide'),msg);
        for(const [k,v] of Object.entries(limits)){
          assert(r.peak[k]<v,msg);result[k]=Math.max(result[k]||0,r.peak[k])
        }
        for(const [k,v] of Object.entries(min)){
          assert(r.low[k]>v,msg);result[k]=Math.min(result[k]||Infinity,r.low[k])
        }
        if(r.pressed)totals.tap++;if(r.skim)totals.early++;
        if(r.slide>=0)totals.slide++;
        totals.passes++
      }
      assert(totals.early>8&&totals.tap>6,JSON.stringify(totals));
      console.log(w,totals,Object.entries(result).map(([k,v])=>k+'='+v.toFixed(2)).join(' '));
      await page.close()
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
