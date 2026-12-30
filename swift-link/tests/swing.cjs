'use strict';
// Use the playable camera scales and keyboard controls. Check both
// long and short windows so a brief pose hold cannot be hidden by
// the total distance an arm or foot travels during a whole jump.
const {chromium,assert,open,errors}=require('./launch.cjs');
function castRun({hz,position,angle,speed}){
  selectedTrack=2;selectedRunner=4;start('practice');
  const dt=1/hz,ctl=pilot({upper:true,position,angle,dt,speed});
  ctl.run(110,64);
  const update=Gait.update,flight=[],phases=[];
  const {max,min,round,hypot,cos,sin}=Math;
  const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
  let active,at=0,held=0,wrist=Infinity,mid=Infinity,reach=Infinity,brief=Infinity;
  Gait.update=function(...args){
    const p=update(...args);
    if(args[2]===g)active=args[0].natural;
    return p
  };
  // Estimate distance to the two ribbon centrelines in pose space.
  // Measure the wrist and forearm after the hand has swept past the collar.
  function clearance(p,q,hand){
    const f=p.form,root=q.at(.942,-13);
    const [,elbow,palm]=q.arms[hand],middle=palm.map((v,i)=>(v+elbow[i])*.5);
    for(const [shift,length] of [[0,7],[.63,5]]){
      let x=root[0]+1,y=root[1]+shift*4;
      for(let i=0;i<length;i++){
        const t=i/length,limit=min(1.63,max(-.68,(-p.hip-y-9)*.05-.125));
        const dir=min(limit,f['ribbon'+i]-.19+.241*t+shift*(.59-.49*t)+f.spin*i*.009);
        const span=10.25*(.73+.27*f.spread),dx=-cos(dir)*span,dy=.91*sin(dir)*span;
        const gap=([u,v])=>{
          const k=min(1,max(0,((u-x)*dx+(v-y)*dy)/(dx*dx+dy*dy)));
          return hypot(u-x-k*dx,v-y-k*dy)
        };
        wrist=min(wrist,gap(palm));mid=min(mid,gap(middle));
        x+=dx;y+=dy
      }
    }
  }
  let touchdown=0;
  try{
    for(let i=0;i<hz*6&&!g.course.retry&&state==='playing';i++){
      ctl.drive();tick(dt);
      if(phases.at(-1)!==active.kind)phases.push(active.kind);
      if(active.kind==='rope'){
        if(!at)at=lapAt(g.m);
        held=g.hook.angle
      }
      if(active.kind==='release'){
        const p=active.prior,q=Athlete.project(p),f=active.arc;
        const points=[...q.arms,...q.legs].map(j=>j[2]);
        if(f>=.32&&f<=.92)clearance(p,q,p.grip===1?1:0);
        if(f>.31&&f<.98){
          const travel=span=>max(...points.map((point,j)=>dist(point,flight[flight.length-round(hz*span)][j])));
          reach=min(reach,travel(.10));brief=min(brief,travel(.06))
        }
        flight.push(points)
      }else if(flight.length&&active.kind==='run'){
        touchdown=lapAt(g.m);
        if(active.age>.13)break
      }
    }
    return {phases:phases.join(' '),at,held,touchdown,wrist,mid,reach,brief,n:flight.length,retry:!!g.course.retry}
  }finally{Gait.update=update;ctl.press('X',false);if(speed)ctl.press(speed,false)}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    for(const [w,h,hz] of [[1280,720,100],[390,844,120],[844,390,144],[1600,900,240]]){
      const page=await open(browser,'index.html',w,h);
      let count=0,wrist=Infinity,forearm=Infinity,reach=Infinity,brief=Infinity;
      for(const position of [.08,.42,.9])for(const speed of [null,'A','D']){
        for(const angle of [.16,.23,.31,.423,.525,.61,.68]){
          const opt={position,angle,speed,hz};
          const m=await page.evaluate(castRun,opt);
          const tag=JSON.stringify([w,opt,m]);
          assert(!m.retry&&m.phases==='run rope release run'&&m.touchdown>95&&m.n>hz*.5,tag);
          assert(m.held>=angle&&m.held<angle+.023&&m.at>66&&m.at<76,tag);
          assert(Number.isFinite(m.wrist+m.mid+m.reach+m.brief),tag);
          assert(m.wrist>11&&m.mid>6.5&&m.reach>16&&m.brief>9,tag);
          wrist=Math.min(wrist,m.wrist);forearm=Math.min(forearm,m.mid);
          reach=Math.min(reach,m.reach);brief=Math.min(brief,m.brief);count++
        }
      }
      console.log(w,count,'swings. Minimum wrist and forearm clearance, limb travel over 100 and 60 ms',
        [wrist,forearm,reach,brief].map(v=>v.toFixed(2)).join(' '));
      await page.close()
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
