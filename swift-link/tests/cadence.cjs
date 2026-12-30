'use strict';
// Simulate the same inputs at the rate of a display, recording the visible
// pose once after all physics ticks. Include the short tail at 99 Hz.
const {chromium,assert,open,errors}=require('./launch.cjs');
function play({frames,keys}){
  selectedTrack=2;selectedRunner=4;start('practice');
  const controls=pilot({upper:true,dt:.01,position:.42,angle:.423});
  controls.run(150,59);
  let rig,w;
  const original=Gait.update,rows=[];
  Gait.update=function(...args){
    const pose=original(...args);
    if(args[2]===g){rig=args[0].natural;w=args[5]}
    return pose
  };
  let time=0,event=0,j=0;
  try{
    while(time<3.63){
      const dt=frames[j++%frames.length];
      while(event<keys.length&&time>=keys[event][0]-1e-7){
        const k=keys[event++][1];
        if(k==='X'||k==='off')controls.press('X',k==='X');
        else controls.tap(k)
      }
      for(let left=dt;left>1e-6;left-=.01)tick(Math.min(.01,left));
      time+=dt;
      if(g.course.retry||state!=='playing')throw Error('Interrupted at '+time);
      if(time<.42)continue;
      const p=rig.prior,q=Athlete.project(p),y=p.hip-169*g.lift;
      const pts=[q.skull,...q.arms.map(l=>l[2]),...q.legs.map(l=>l[2]),...q.legs.map(l=>l[1])];
      const toes=p.legs.map(l=>g.m*w+p.dx+l.f+17.6*Math.cos(l.boot)-8*Math.sin(l.boot));
      const gaps=p.legs.map(l=>-y-l.h-Gait.sole(l.boot));
      rows.push({toes,gaps,front:rig.front,dt,key:rig.kind,age:rig.age,hip:[p.dx,y],pts})
    }
  }finally{
    Gait.update=original;
    controls.press('X',false)
  }
  const seq=[],peak={};
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const velocity=(a,b,t)=>[(a[0]-b[0])/t,(a[1]-b[1])/t];
  const check=(k,v,low=false)=>{
    if(!Number.isFinite(v))throw Error('Invalid '+k);
    if(peak[k]==null||(low?v<peak[k]:v>peak[k]))peak[k]=v
  };
  let landing=null;
  for(let j=2;j<rows.length;j++){
    const a=rows[j],b=rows[j-1],c=rows[j-2],t=a.dt*100,h=b.dt*100;
    if(seq.at(-1)!==a.key)seq.push(a.key);
    if(a.key==='run'&&b.key==='release')landing=a;
    // Use relative joint movement so that catching a rope is separable
    // from the speed of the character along the physical arc.
    function motion(u,v,z,label){
      const s=velocity(u,v,t),r=velocity(v,z,h);
      check(label,distance(u,v)/t);
      check(label+'Change',distance(s,r)/Math.max(1,(t+h)/2))
    }
    motion(a.hip,b.hip,c.hip,'hip');
    for(let n=0;n<5;n++)motion(a.pts[n],b.pts[n],c.pts[n],n===0?'head':n<3?'hand':'foot');
    check('hands',distance(a.pts[1],a.pts[2]),true);
    check('feet',distance(a.pts[3],a.pts[4]),true);
    if(landing&&a.age<.17){
      const k=landing.front,i=3+1-k;
      motion(a.pts[i],b.pts[i],c.pts[i],'heel');
      for(const hand of [1,2])check('knee',distance(a.pts[hand],a.pts[i+2]),true);
      if(a.age<.08){
        check('slide',Math.abs(a.toes[k]-landing.toes[k]));
        check('lift',Math.abs(a.gaps[k]))
      }
    }
  }
  return {peak,sequence:seq.join('-')}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  const timing=[...[30,60,90,99,100,120,144,240].map(hz=>[1/hz]),
    [.0167,.01993,.01431,.0201,.01093,.0171],[.0096,.0104,.01008,.00992,.01003,.00997]];
  try{
    for(const [width,height] of [[1280,720],[390,844],[844,390]]){
      const page=await open(browser,'index.html',width,height);
      for(const [entry,exit] of [['jump','run'],['slide','run'],['jump','slide']]){
        const keys=[[.64,entry==='jump'?'W':'S'],[1.05,'X'],[1.97,'off']];
        if(exit==='slide')keys.push([2.58,'S']);
        const limits={hip:exit==='run'?11:22,hipChange:5,head:entry==='slide'?10:6.5,headChange:3.8,
          hand:15,handChange:5.6,foot:17.5,footChange:9,hands:-15,feet:-21};
        if(exit==='run')Object.assign(limits,{heel:8.5,heelChange:4,knee:-19,slide:.25,lift:.2});
        let rebound=0;
        for(const frames of timing){
          const {peak,sequence}=await page.evaluate(play,{frames,keys});
          const label=[width,entry,exit,Math.round(1/frames[0])].join(' ');
          assert.equal(sequence,'run-'+entry+'-rope-release-'+exit,label);
          for(const [k,v] of Object.entries(limits)){
            assert(v<0?peak[k]>=-v:peak[k]<=v,label+' '+k+' '+peak[k])
          }
          rebound=Math.max(rebound,peak.heelChange??0)
        }
        console.log(width,entry,'to hook to',exit,timing.length,'frame schedules',
          exit==='run'?'peak heel velocity change '+rebound.toFixed(2):'')
      }
      await page.close()
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
