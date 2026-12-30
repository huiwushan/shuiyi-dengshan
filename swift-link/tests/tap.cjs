'use strict';
// Interrupt a jump or a front tuck with a fast drop, then briefly
// catch the first ring. The player should step through the release.
const {chromium,assert,open,errors}=require('./launch.cjs');
function shortCatch({hz,length,wait,hold,again=0}){
  selectedTrack=2;selectedRunner=4;start('practice');
  const dt=1/hz,ctl=pilot({upper:true,dt}),air=length+again;
  const {min,max,round,hypot,abs}=Math;
  const slow=air>.52;
  const begin=max(61.95,slow?67.89-8.05*air:67.18-10.5*air);
  ctl.run(116,begin);
  const original=Gait.update,phases=[],stats={};
  let rig;
  Gait.update=function(...args){
    const p=original(...args);
    if(args[2]===g)rig=args[0].natural;
    return p
  };
  const twice=round(again*hz),down=twice+max(1,round(length*hz));
  let ground=-1,catchAt=Infinity,off=Infinity,run=-1,heel=-1,pos=-1;
  let prev,before,kind='',tapped=false;
  const record=(k,x)=>{
    if(!Number.isFinite(x))throw Error('Failed '+k);
    if(stats[k]==null||stats[k]<x)stats[k]=x
  };
  const d=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
  try{
    for(let i=0;i<(air+.81)*hz&&state==='playing'&&!g.course.retry;i++){
      if(!i&&slow)ctl.press('A',true);
      if(!i||twice&&i===twice)ctl.tap('W');
      if(i===down)ctl.tap('S');
      if(i===catchAt){
        if(slow)ctl.press('A',false);
        ctl.press('X',true);pos=lapAt(g.m)
      }
      if(i===off)ctl.press('X',false);
      tick(dt);
      const p=g.pose,q=Athlete.project(p);
      if(phases.at(-1)!==rig.kind)phases.push(rig.kind);
      if(i>=down&&ground<0&&g.lift===0&&g.action==='s'){
        ground=i;
        catchAt=ground+1+round(wait*hz);
        off=catchAt+max(1,round(hold*hz))
      }
      if(i===off){
        tapped=!!rig.tap?.dive;
        kind=rig.tap?.early?'early':rig.tap?.low?'low':'arc'
      }
      if(i>=off&&run<0&&rig.kind==='run')run=i;
      const height=169*g.lift-p.hip;
      const sole=min(...p.legs.map((l,j)=>height-q.legs[j][2][1]-Gait.sole(l.boot+p.turn)));
      const hip=[q.spine[0][0]+p.dx,q.spine[0][1]-height],head=[q.skull[0]+p.dx,q.skull[1]-height];
      if(ground>=0&&heel<0&&sole<.75)heel=i;
      if(i>=off){
        const delta=(x,y,z)=>hypot(x[0]-2*y[0]+z[0],x[1]-2*y[1]+z[1])*(hz/100)**2;
        record('hip',delta(hip,prev.hip,before.hip));
        record('head',delta(head,prev.head,before.head));
        record('floor',-sole);
        record('hand',30-d(q.arms[0][2],q.arms[1][2]));
        record('shoe',30-d(q.legs[0][2],q.legs[1][2]));
        for(const j of [0,1]){
          const wrist=q.arms[j][2],foot=q.legs[j][2];
          record('speed',d(wrist,prev.q.arms[j][2])*.01*hz);
          record('ankle',d(foot,prev.q.legs[j][2])*.01*hz);
          record('face',40-d(wrist,q.skull));
          record('palm',wrist[1]+5-height);
          for(const l of q.legs)record('knee',25-d(wrist,l[1]))
        }
      }
      before=prev;prev={hip,head,q};
      if(i>=off+round(.235*hz))break
    }
    const elapsed=+((heel-ground)/hz).toFixed(4);
    return {hz,length,wait,hold,again,ground,catchAt,off,run,kind,tapped,elapsed,heel,pos,phases,stats,problem:g.course.retry||ctl.info().problem}
  }finally{Gait.update=original;ctl.press('X',false);ctl.press('A',false)}
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  const cases=[];
  for(const length of [.01,.025,.048,.085,.149,.24,.31,.35,.478,.622,.795,.897,.926,.97]){
    for(const [wait,hold] of [[0,.0045],[0,.022],[.022,.01],[.012,.033],[.053,.007],[.081,.02]]){
      cases.push({length,wait,hold})
    }
  }
  const pairs=[
    [.053,.015],[.05,.06],[.18,.086],[.335,.02],[.35,.025],[.35,.055],
    [.45,.063],[.45,.154],[.45,.23],[.45,.275],[.45,.295],[.45,.31],
    [.45,.345],[.45,.398],[.45,.447],[.45,.519],[.45,.59],[.45,.68],
    [.45,.742],[.72,.025],[.775,.079],[.91,.045],[.97,.07],[.965,.13]
  ];
  for(const [again,length] of pairs){
    for(const [wait,hold] of [[0,.0045],[.017,.021],[.054,.015]])cases.push({again,length,wait,hold})
  }
  try{
    for(const [w,h,hz] of [[1280,720,100],[390,844,120],[844,390,144],[1600,900,240]]){
      const page=await open(browser,'index.html',w,h);
      let contact=0,early=0,low=0;
      for(const test of cases){
        const a=await page.evaluate(shortCatch,{...test,hz});
        const m=a.stats,tag=w+' '+JSON.stringify(a);
        const path=test.again?'jump double slide rope release run':'jump slide rope release run';
        assert(a.tapped&&a.phases.join(' ')===path&&!a.problem,tag);
        assert(a.ground>=0&&a.heel>=a.ground&&a.run>a.off&&a.elapsed<=.051,tag);
        assert(m.floor<.05&&m.palm<0&&m.hip<12&&m.head<12,tag);
        assert(m.hand<14&&m.shoe<15&&m.face<14&&m.knee<10&&m.speed<18&&m.ankle<16,tag);
        contact=Math.max(contact,a.elapsed);
        if(a.kind==='early')early++;
        if(a.kind==='low')low++
      }
      assert(early&&low&&early+low===cases.length);
      console.log(w,cases.length,'short grabs. Early',early,'low',low,'longest time to contact',
        Math.round(contact*1000),'ms');
      await page.close()
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
