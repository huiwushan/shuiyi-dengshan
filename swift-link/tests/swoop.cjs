'use strict';
// Drop from the first swing, then slide or jump at once. Use the
// inputs from the side-by-side clip on every device.
const {chromium,assert,open,errors}=require('./launch.cjs');
const path=require('node:path');

function diveRun(spec){
  const {hz,jump,inspect}=spec,dt=1/hz;
  const {min,max,hypot}=Math;
  const fn=Gait.update;
  let rig,s,prior,older,hit=Infinity,low=Infinity,pressed=false,feet=Infinity,hands=Infinity;
  let gap,shadow=0,smoke=0,step=0,ring=0,frames=0,delay=0;
  const peak={hip:0,head:0,heel:0,wrist:0};
  const rel=(p,h)=>{const q=Athlete.project(p);
    return [q.spine[0],q.skull,...q.arms.map(k=>k[2]),...q.legs.map(k=>k[2])]
      .map(([x,y])=>[x+p.dx,y-h])
  };
  const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
  Gait.update=function(r,ref,o,...rest){
    const p=fn(r,ref,o,...rest);
    if(o===g)rig=r.natural;
    return p
  };
  // Inspect the composited layer itself. Projected joints can still
  // be correct when a sprite has been cut off by its drawing buffer.
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=540;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const draw=ctx.drawImage;
  ctx.drawImage=function(image,...args){
    if(image.width===348){
      const px=image.getContext('2d');
      for(const y of [0,342]){
        const edges=px.getImageData(0,y,348,6).data;
        for(let j=3;j<edges.length;j+=4)if(edges[j])throw Error('Clipped silhouette at '+step+' / '+y)
      }
      frames++
    }
    return draw.call(this,image,...args)
  };
  function inspectPose(){
    const old=view.c,dust=view.dust,ellipse=ctx.ellipse;
    view.c=ctx;
    let dusts=0,rings=0;
    view.dust=()=>dusts++;
    ctx.ellipse=function(...args){
      if(this.strokeStyle.startsWith('#fffae1')&&args[3]>7)rings++;
      return ellipse.apply(this,args)
    };
    try{
      ctx.clearRect(0,0,540,540);
      view.hero(g,255,468,135,0)
    }finally{view.c=old;view.dust=dust;ctx.ellipse=ellipse}
    if(g.pose.skid&&gap>=1.6&&(dusts||rings))throw Error('Effect before contact at '+step+' / '+gap);
    ring+=rings;smoke+=dusts
  }
  try{
    s=dropRoute(spec);
    for(step=0;step<6*hz&&!g.course.retry;step++){
      const q=s.advance(step);
      if(q.slip<0)continue;
      const t=(step-q.slip+1)*dt;
      if(t>.425)break;
      const p=rig.prior,H=169*g.lift-p.hip,pts=rel(p,H);
      gap=min(...p.legs.map(l=>H-l.h-Gait.sole(l.boot)));
      if(gap<1.4)hit=min(hit,t);
      if(H<low)low=H;
      if(t<.21&&gap<-1e-4)throw Error('Below road '+gap);
      if(q.hit>=0&&gap>=1.4&&!isFinite(hit))delay=(step-q.hit+1)*dt;
      if(g.pose.skid){
        const {gap:y,pulse}=g.pose.skid;
        if(Math.abs(gap-169*y)>.001||gap>1.4&&pulse>0)throw Error('Visible impact above the road');
        if(pulse>0)shadow++
      }
      if(g.pose.wake){
        const {x,y,trail}=g.pose.wake;
        const [a,b]=trail.at(-1);
        if(trail.length>25||Math.abs(a-x)>3||Math.abs(b-y+g.lift-p.hip/169)>.35)
          throw Error('Detached wake at '+step+' / '+JSON.stringify(trail.at(-1)))
      }
      if(inspect&&t<.23)inspectPose();
      if(q.push===step){
        if(!(rig.kind==='jump'&&rig.plant?.vault))throw Error('Lost the initial push');
        pressed=true
      }
      feet=min(feet,dist(pts[4],pts[5]));hands=min(hands,dist(pts[2],pts[3]));
      if(older)pts.forEach(([x,y],j)=>{
        const name=['hip','head','wrist','wrist','heel','heel'][j];
        const dd=hypot(x-2*prior[j][0]+older[j][0],y-2*prior[j][1]+older[j][1]);
        peak[name]=max(peak[name],dd*.01/dt)
      });
      older=prior;prior=pts
    }
    return {pressed,low,hit,feet,hands,peak,shadow,frames,ring,smoke,delay,problem:s.ctl.info().problem}
  }finally{
    Gait.update=fn;
    for(const key of ['A','D','X'])s?.ctl.press(key,false)
  }
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    const moves=[[.23,.465],[.31,.62],[.36,.365],[.422,.313],[.547,.283],
      [.679,.22],[.72,.23],[.68,.57],[.68,.87],[.57,.9]];
    for(const [w,h,hz,at] of [[1280,720,100,.42],[390,844,120,.93],[844,390,144,.09],[1600,900,240,.65]]){
      const p=await open(browser,'index.html',w,h);
      await p.addScriptTag({path:path.join(__dirname,'ramp.js')});
      let total=0,frames=0,latest=0;
      const peak={hip:0,head:0,heel:0,wrist:0};
      for(const speed of [null,'D','A'])for(const [angle,delay] of moves)for(const recover of [null,0,.029,.082]){
        const jump=recover!=null,inspect=angle===.72&&!speed;
        const args={angle,delay,recover,hz,at,speed,jump,inspect};
        const r=await p.evaluate(diveRun,args);
        const msg=JSON.stringify([w,args,r]);
        assert(!r.problem&&r.pressed===jump&&r.hit<.18&&r.low<63,msg);
        assert(r.hands>15&&r.feet>19,msg);
        if(!jump){
          assert(r.low<25&&r.shadow>0,msg);
          if(inspect)assert(r.smoke>0&&r.ring>0,msg)
        }
        if(inspect)assert(r.frames>=.2*hz,msg);
        for(const [k,v] of Object.entries(r.peak))peak[k]=Math.max(peak[k],v);
        for(const [key,limit] of Object.entries({hip:11,head:12,wrist:14,heel:16}))
          assert(r.peak[key]<limit,msg);
        frames+=r.frames;latest=Math.max(latest,r.delay);total++
      }
      console.log(w,total,'drops,',frames,'silhouettes, longest delay',Math.round(latest*1000)+'ms',
        Object.entries(peak).map(([k,v])=>k+'='+v.toFixed(2)).join(' '));
      await p.close()
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
