'use strict';
// Live jump > fast drop > hook > free flight > run on Yun Gang's first gap.
// Drive both the initial jump and a second impulse through the public input
// path. For longer arcs, slow down before the gap so the ring stays in reach.
const {chromium,assert,open,errors}=require('./launch.cjs');
function chain({hz,air,wait,second=0}){
  selectedTrack=2;selectedRunner=4;start('practice');
  const dt=1/hz,ctl=pilot({upper:true,dt});
  const approach=second?Math.max(62.18,69.86-10.6*(air+second)):air<.48?66.82:62.53;
  ctl.run(120,approach);
  const original=Gait.update,steps=[],stats={};
  let rig,p;
  Gait.update=function(...args){
    const pose=original(...args);
    if(args[2]===g){p=pose;rig=args[0].natural}
    return pose
  };
  const again=Math.round(second*hz),down=again+Math.max(1,Math.round(air*hz));
  let catchAt=-1,land=-1,heel=-1,release=-1,run=-1,drop=false,hold=false;
  let first,last;
  const {sin,cos,min,max,hypot,abs}=Math;
  const next=(k,x)=>{
    if(!Number.isFinite(x))throw Error(k);
    if(stats[k]==null||stats[k]<x)stats[k]=x
  };
  try{
    for(let i=-3;i<4*hz&&state==='playing'&&!g.course.retry;i++){
      if(i===0&&second&&air+second>1.02)ctl.press('A',true);
      if(i===0||second&&i===again)ctl.tap('W');
      if(i===down)ctl.tap('S');
      if(i===catchAt&&land>=0){
        if(second&&air+second>1.02)ctl.press('A',false);
        ctl.press('X',true)
      }
      if(g.hook?.angle>=.423){
        ctl.press('X',false);release=i
      }
      tick(dt);
      if(i<0)continue;
      const pose=g.pose,q=Athlete.project(pose);
      if(steps.at(-1)!==rig.kind)steps.push(rig.kind);
      if(second?rig.dive?.drop?.again:rig.dive?.drop?.hop)drop=true;
      if(second&&i>=again&&i<down){
        const d=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
        next('turn',p.turn);
        next('cross',30-d(q.arms[0][2],q.arms[1][2]));
        for(const a of q.arms)for(const l of q.legs)next('path',25-d(a[2],l[1]));
      }
      if(rig.haul?.dive)hold=true;
      if(land<0&&i>=down&&g.lift===0&&g.action==='s'){
        land=i;catchAt=i+1+Math.round(wait*hz)
      }
      if(release>=0&&rig.kind==='run'&&run<0)run=i;
      const base=169*(coursePoint(lapAt(g.m))[1]-g.lift),u=cos(pose.bank),v=sin(pose.bank);
      const world=([x,y])=>[(x+pose.dx)*u-(y+pose.hip)*v,base+(x+pose.dx)*v+(y+pose.hip)*u];
      const hip=world(q.spine[0]),head=world(q.skull);
      if(i>=down&&(land<0||i<=catchAt+.238*hz)){
        const sole=min(...p.legs.map((l,j)=>169*g.lift-p.hip-q.legs[j][2][1]-Gait.sole(l.boot+p.turn)));
        if(land>=0&&heel<0&&sole<.75)heel=i;
        next('floor',-sole);
        const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
        for(const a of q.arms){
          next('face',40-dist(q.skull,a[2]));
          for(const l of q.legs)next('knee',25-dist(a[2],l[1]))
        }
        next('hands',30-dist(q.arms[0][2],q.arms[1][2]));
        next('feet',30-dist(q.legs[0][2],q.legs[1][2]));
        if(first&&last){
          const change=(a,b,c)=>hypot(a[0]-2*b[0]+c[0],a[1]-2*b[1]+c[1])*(hz/100)**2;
          const key=i>=catchAt&&catchAt>=0?'hold':'drop';
          next(key+'Hip',change(hip,last.hip,first.hip));
          next(key+'Head',change(head,last.head,first.head))
        }
      }
      first=last;last={head,hip};
      if(run>0&&i>=run+.177*hz)break
    }
    return {second,air,wait,drop,hold,steps,land,catchAt,release,run,heel,stats,d:lapAt(g.m),problem:ctl.info().problem}
  }finally{ctl.press('X',false);ctl.press('A',false);Gait.update=original}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    for(const [w,h,hz]of [[1280,720,100],[390,844,120],[844,390,144],[1600,900,240]]){
      const page=await open(browser,'index.html',w,h);
      const best={},phases=[.019,.04,.068,.082,.101,.14,.19,.248,.296,.34,.369,.39,.42,.462,.55,.717,.927];
      const waits=[0,.028,.093];
      for(const air of phases)for(const wait of waits){
        const a=await page.evaluate(chain,{hz,air,wait});
        const m=a.stats,tag=w+' '+JSON.stringify(a);
        assert(a.drop&&a.hold&&!a.problem&&a.steps.join(' ')==='jump slide rope release run',tag);
        assert(a.land>=0&&a.catchAt===a.land+1+Math.round(wait*hz),tag);
        assert(a.heel>=a.land&&(a.heel-a.land)/hz<=.05&&m.floor<.1,tag);
        assert(a.run>a.release&&a.release>a.catchAt&&a.d>100,tag);
        assert(m.dropHip<11.5&&m.dropHead<12&&m.holdHip<9&&m.holdHead<12.5,tag);
        assert(m.knee<12&&m.face<13&&m.hands<13&&m.feet<15,tag);
        for(const [k,v]of Object.entries({...m,touch:(a.heel-a.land)/hz})){
          if(!best[k]||v>best[k][0])best[k]=[+v.toFixed(3),air,wait]
        }
      }
      console.log(w,phases.length*waits.length,'chains through release and run. Peak head change at drop and catch',
        best.dropHead[0],best.holdHead[0],'longest time to contact',Math.round(best.touch[0]*1000),'ms');
      const pairs=[
        [.053,.015],[.05,.06],[.18,.086],[.335,.02],[.35,.025],[.35,.055],
        [.45,.063],[.45,.154],[.45,.23],[.45,.275],[.45,.295],[.45,.31],
        [.45,.345],[.45,.398],[.45,.447],[.45,.519],[.45,.59],[.45,.68],
        [.45,.742],[.72,.025],[.775,.079],[.91,.045],[.97,.07],[.965,.13]
      ];
      let contact=0,entry=0,head=0,rotation=0,count=0;
      for(const [second,air] of pairs)for(const wait of [0,.012,.047]){
        const a=await page.evaluate(chain,{hz,air,wait,second});
        const m=a.stats,tag=w+' '+JSON.stringify(a);
        assert(a.drop&&a.hold&&!a.problem&&a.steps.join(' ')==='jump double slide rope release run',tag);
        assert(a.land>=0&&a.catchAt===a.land+1+Math.round(wait*hz)&&a.heel>=a.land,tag);
        assert(a.run>a.release&&a.release>a.catchAt&&a.d>100,tag);
        assert(m.floor<.01&&(a.heel-a.land)/hz<=.055,tag);
        // The pelvis here includes rotation around the centre of mass.
        assert(m.dropHip<18&&m.dropHead<15&&m.holdHip<9&&m.holdHead<12.5,tag);
        assert(m.path<11&&m.cross<15&&m.knee<12&&m.face<13&&m.hands<14&&m.feet<15,tag);
        entry=Math.max(entry,m.dropHead);
        head=Math.max(head,m.holdHead);
        contact=Math.max(contact,(a.heel-a.land)/hz);
        rotation=Math.max(rotation,m.turn);count++
      }
      assert(rotation>6.25);
      console.log(w,count,'second jumps into slide and hook. Peak head change at drop and catch',
        +entry.toFixed(3),+head.toFixed(3),'longest time to contact',Math.round(contact*1000),'ms');
      await page.close()
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
