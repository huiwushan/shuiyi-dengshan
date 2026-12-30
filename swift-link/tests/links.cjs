'use strict';
// Replay real keyboard sequences at the first ring. Only the draw rig is
// observed. Course position, height and the timing of inputs belong to the game.
const {chromium,assert,open,errors}=require('./launch.cjs');
function sampleLinks(spec){
  const {before,hold,after,frame,rate=100}=spec;
  const dt=1/rate,tickAt=n=>Math.round(n*rate/100),at=tickAt(frame);
  const off=at+(hold==null?Infinity:Math.max(1,tickAt(hold)));
  const slide=off+(after==null?Infinity:tickAt(after));
  const key=spec.key;
  const jump=at-tickAt(before??0);
  const startSlide=spec.skid?jump-tickAt(spec.skid):-1;
  selectedTrack=2;selectedRunner=4;start('practice');
  const controls=pilot({upper:true,dt,position:.42,angle:.423});
  const brief=spec.brief,slow=brief&&before>=47;
  // Adjust the approach, not the launch or the length of the swing.
  // The short grab and recovery must fit before the first gap.
  const approach=spec.skid?62.1:Math.max(61.12,66.46-(slow?8:10.55)*(before||0)/100);
  controls.run(120,brief?approach:frame===105?59:64);
  const poses=[];
  const update=Gait.update;
  let rig,width;
  Gait.update=function(...args){
    const result=update(...args);
    if(args[2]===g){rig=args[0].natural;width=args[5]}
    return result
  };
  const stop=slide<Infinity?slide+tickAt(31):off<Infinity?off+tickAt(brief?32:34):at+tickAt(25);
  try{
    for(let i=0;i<=stop;i++){
      if(i===startSlide)controls.tap('S');
      if(slow&&i===jump)controls.press('A',true);
      if(slow&&i===at)controls.press('A',false);
      if(key&&i===jump)controls.tap(key);
      if(i===at)controls.press('X',true);
      if(i===off)controls.press('X',false);
      if(i===slide)controls.tap('S');
      tick(dt);
      if(g.course.retry||state!=='playing')throw Error('Interrupted '+JSON.stringify({spec,i,state,position:lapAt(g.m)}));
      if(i<(spec.skid?jump:at)-3)continue;
      const p=rig.prior,q=Athlete.project(p),height=169*g.lift-p.hip;
      const toes=p.legs.map(l=>g.m*width+p.dx+l.f+17.6*Math.cos(l.boot)-8*Math.sin(l.boot));
      const gap=p.legs.map(l=>height-l.h-Gait.sole(l.boot));
      poses.push({i,kind:rig.kind,age:rig.age,height,grip:p.grip===1?1:0,brace:rig.brace,
        foot:rig.plant?.support,off:rig.plant?.off,gap,toes,
        locked:rig.plant&&Math.max(rig.plant.glide?.span??0,rig.plant.brake+Math.min(.017,rig.plant.brake)),
        planted:rig.plant&&(rig.plant.glide?.span??rig.plant.brake+Math.min(.017,rig.plant.brake)),tilt:p.tilt,q})
    }
  }finally{
    if(slow)controls.press('A',false);
    controls.press('X',false);
    Gait.update=update
  }
  const j=poses.findIndex(f=>f.i===at);
  const get=i=>poses[i-at+j];
  if(spec.skid&&get(jump-1).kind!=='slide')throw Error('Slide did not start '+JSON.stringify(spec));
  if(j<2||get(at).kind!=='rope'||key&&get(at-1).kind!==(key==='S'?'slide':'jump')||
      off<Infinity&&get(off).kind!=='release'||slide<Infinity&&get(slide).kind!=='slide'){
    throw Error('Wrong transition '+JSON.stringify({spec,states:poses.filter((e,i)=>!i||e.kind!==poses[i-1].kind).map(e=>[e.i,e.kind])}))
  }
  let anchor;
  const marks={},point=(key,v,low=false)=>{
    if(!Number.isFinite(v))throw Error('Non-finite '+key);
    if(marks[key]==null||(low?marks[key]>v:marks[key]<v))marks[key]=v
  };
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const last=get(at-1),low=key==='S'&&before>=14;
  const begin=slide<Infinity?slide:off<Infinity?off:at;
  for(let i=begin;i<=stop;i++){
    const a=get(i),b=get(i-1),c=get(i-2);
    const step=100*dt;
    point('height',Math.abs(a.height-b.height)/step);
    point('brake',Math.abs(a.height-2*b.height+c.height)/step);
    point('head',distance(a.q.skull,b.q.skull)/step);
    point('hands',distance(a.q.arms[0][2],a.q.arms[1][2]),true);
    point('feet',distance(a.q.legs[0][2],a.q.legs[1][2]),true);
    for(const k of [0,1]){
      const w=a.q.arms[k][2];
      point('face',distance(w,a.q.skull),true);
      point('palm',a.height-w[1],true);
      point('ground',a.gap[k],true);
      for(const [name,limb] of [['wrist','arms'],['ankle','legs']]){
        const u=a.q[limb][k][2],v=b.q[limb][k][2],z=c.q[limb][k][2];
        point(name,distance(u,v)/step);
        point(name+'Change',Math.hypot(u[0]-2*v[0]+z[0],u[1]-2*v[1]+z[1])/step)
      }
    }
    if(brief){
      for(const arm of a.q.arms)for(const leg of a.q.legs)point('clear',distance(arm[2],leg[1]),true);
      const k=last.foot;
      const elapsed=last.age+(i-at+1)*dt;
      if(k!=null&&last.gap[k]<.4&&elapsed<=last.off+1e-6){
        // During an interrupted slide two motions can overlap. The shoe
        // first loses its incoming speed and then comes to rest on the road.
        // Check direction before the toe stops and drift once it is planted.
        point('reverse',(b.toes[k]-a.toes[k])/step);
        if(elapsed>=last.locked){
          const delay=Math.max(0,Math.ceil((last.locked-last.age)/dt-1e-8));
          anchor??=get(at-1+delay).toes[k];
          point('slide',Math.abs(a.toes[k]-anchor))
        }
        point('toe',a.gap[k])
      }
      if(a.kind==='run')point('land',1)
    }
    if(a.kind==='rope'){
      if(low&&a.age<=.101)point('brace',a.gap[a.brace]);
      const k=last.foot;
      if(k!=null&&last.gap[k]<.4&&a.age+last.age<=last.off){
        // A slide may still be braking when the player jumps. Only
        // the last part of that stroke has a fixed road contact.
        if(!spec.skid||last.age>=last.planted)anchor=last.toes[k];
        if(a.age+last.age>=last.planted)anchor??=a.toes[k];
        if(anchor!=null)point('slide',Math.abs(a.toes[k]-anchor));
        point('toe',a.gap[k])
      }
      if(a.age>.15){
        const arm=a.q.arms[a.grip];
        point('reach',distance(arm[0],arm[2]),true)
      }
    }
  }
  return marks
}
// Measure joint travel over 100 ms windows in hip space and the stance
// toe in road space. The two coordinate systems serve different checks.
function longRelease({angle,hz}){
  selectedTrack=2;selectedRunner=4;start('practice');
  const ctl=pilot({upper:true,dt:1/hz,angle,position:.42});
  ctl.run(100,64);
  const update=Gait.update,flight=[],steps=[];
  let pin=null;
  Gait.update=function(...args){
    const p=update(...args);
    if(args[2]===g){
      const rig=args[0].natural;
      if(rig.kind==='rope')pin=g.hook.angle;
      if(rig.kind==='release'){
        const q=Athlete.project(p);
        const h=p.grip===1?1:0,[shoulder,,hand]=q.arms[h];
        const sweep=Math.atan2(hand[0]-shoulder[0],hand[1]-shoulder[1]);
        flight.push({feet:q.legs.map(l=>l[2]),hands:q.arms.map(l=>l[2]),
          sweep,age:rig.age,knees:q.legs.map(l=>l[1]),pitch:p.legs[rig.front].boot})
      }else if(flight.length&&rig.contact){
        const l=p.legs[rig.front],q=Athlete.project(p);
        steps.push({age:rig.age,front:rig.front,pitch:l.boot,
          hands:q.arms.map(a=>a[2]),knees:q.legs.map(l=>l[1]),gap:-p.hip-l.h-Gait.sole(l.boot),
          x:g.m*args[5]+p.dx+l.f+17.6*Math.cos(l.boot)-8*Math.sin(l.boot)})
      }
    }
    return p
  };
  try{ctl.run(30,112)}finally{Gait.update=update}
  if(pin==null||!flight.length||!steps.length)throw Error(JSON.stringify({angle,hz,pin,steps:steps.length,log:ctl.info()}));
  const dist=(x,y)=>Math.hypot(x[0]-y[0],x[1]-y[1]);
  const n=flight.length,span=Math.round(.10*hz);
  const m={arms:Infinity,legs:Infinity,reach:Infinity,shoes:Infinity,support:0,first:0,cross:0,drift:0,gap:0};
  m.recoil=0;
  let reverse=0;
  for(let j=0;j<n;j++){
    const a=flight[j],b=flight[j-span];
    m.shoes=Math.min(m.shoes,dist(a.feet[0],a.feet[1]));
    if(j>0&&j<n*.45){
      const last=flight[j-1];
      if(a.age<.16){
        const turn=a.sweep-last.sweep;
        reverse=Math.max(0,reverse-Math.atan2(Math.sin(turn),Math.cos(turn)));
        m.recoil=Math.max(m.recoil,reverse)
      }
      if((a.feet[0][0]-a.feet[1][0])*(last.feet[0][0]-last.feet[1][0])<0)m.cross++
    }
    if(!b)continue;
    const arms=Math.max(...[0,1].map(i=>dist(a.hands[i],b.hands[i])));
    const legs=Math.max(...[0,1].map(i=>dist(a.feet[i],b.feet[i])));
    m.arms=Math.min(m.arms,arms);m.legs=Math.min(m.legs,legs);
    m.reach=Math.min(m.reach,Math.max(arms,legs));
    if(j===span)m.first=legs
  }
  // Follow the same two knees across the touchdown tick. The heel
  // settles while the rear knee is already coming forward.
  const foot=steps[0].front,rear=1-foot;
  m.roll=flight.at(-1).pitch;m.flat=Infinity;
  m.advance=steps[0].knees[rear][0]-flight[n-Math.round(hz*.036)].knees[rear][0];
  m.kneeChange=0;m.hands=Infinity;m.clear=Infinity;
  const around=[...flight.slice(-Math.ceil(hz*.08)),...steps.filter(s=>s.age<.10)];
  for(let i=2;i<around.length;i++){
    const q=around[i];
    const x=q.knees[foot],y=around[i-1].knees[foot],z=around[i-2].knees[foot];
    m.kneeChange=Math.max(m.kneeChange,Math.hypot(x[0]-2*y[0]+z[0],x[1]-2*y[1]+z[1])*hz/100);
    m.hands=Math.min(m.hands,dist(q.hands[0],q.hands[1]));
    for(const k of q.knees)for(const h of q.hands)m.clear=Math.min(m.clear,dist(k,h))
  }
  for(const step of steps){
    if(step.age>=.077)break;
    if(step.age<.056)m.flat=Math.min(m.flat,Math.abs(step.pitch));
    m.support=step.age;
    m.drift=Math.max(m.drift,Math.abs(step.x-steps[0].x));
    m.gap=Math.max(m.gap,Math.abs(step.gap))
  }
  return m
}
function groups(rate){
  const entry=(key,before)=>({frame:105,key,before,rate});
  return {
    jump:[2,3,4,5,7,9,11,16,21,28,34,35,36,37,38,39,40,45,52,63,70,79].map(n=>entry('W',n)),
    slide:[2,6,9,11,14,19,23,28,37,44,50,65,85,95].map(n=>entry('S',n)),
    combo:[3,6,9,14,18,25,32,41].flatMap(skid=>[1,4,7,10,13,17].map(n=>({...entry('W',n),skid}))),
    tap:[7,11,18,46,85].flatMap(n=>[1,2,3,4,5,7].map(hold=>({...entry('S',n),hold}))),
    dive:[29,34,39,44,48,53,58,63,67,72,76,81].map(after=>({frame:57,rate,hold:92,after}))
  }
}
module.exports={sampleLinks};
if(require.main===module)(async()=>{
  const browser=await chromium.launch({headless:true,channel:'chrome',args:['--mute-audio']});
  try{
    for(const [w,h,rate] of [[1280,720,100],[390,844,120],[844,390,144]]){
      const page=await open(browser,'index.html',w,h);
      for(const [name,group] of Object.entries(groups(rate))){
        // Units are 1/169 of an upright runner. Displacements and
        // changes of direction are normalized to a 10 ms step.
        const limits={
          jump:{wrist:15,ankle:13,wristChange:7,ankleChange:8,head:4,height:10,brake:5.8,slide:.9,toe:.8},
          slide:{wrist:13,ankle:15,wristChange:6,ankleChange:10,head:11.2,height:9,brake:4,brace:.75},
          combo:{wrist:13,ankle:12,wristChange:6.5,ankleChange:9.5,head:11.2,height:10,brake:5,slide:.9,toe:.8},
          tap:{wrist:19,ankle:15,wristChange:9,ankleChange:10,head:12,height:9,brake:4},
          dive:{wrist:10,ankle:14,wristChange:7,ankleChange:9,head:9,height:28,brake:9}
        }[name];
        const clearance={hands:14,feet:17,face:25,palm:6.9,ground:-.001,reach:47};
        const peak={};
        for(const spec of group){
          const stats=await page.evaluate(sampleLinks,spec);
          for(const [k,v] of Object.entries(stats)){
            const low=Object.hasOwn(clearance,k);
            assert(low?v>=clearance[k]:v<=limits[k],
              w+' '+name+' '+JSON.stringify(spec)+' '+k+' '+v);
            if(peak[k]==null||(low?peak[k]>v:peak[k]<v))peak[k]=v
          }
        }
        for(const k of Object.keys(limits))assert(k in peak,'Not exercised '+name+' '+k);
        if(name==='jump'||name==='slide'||name==='combo')assert('reach' in peak);
        console.log(w,name,group.length,'sequences, minimum hand / shoe spacing',peak.hands.toFixed(2),peak.feet.toFixed(2))
      }
      const angles=[.095,.12,.18,.231,.315,.42,.526,.608,.68,.706];
      for(const angle of angles){
        const a=await page.evaluate(longRelease,{angle,hz:rate}),detail=w+' '+angle+' '+JSON.stringify(a);
        assert(a.arms>9&&a.legs>11&&a.reach>12&&a.first>18,detail);
        assert(a.shoes>24&&a.cross===1,detail);
        assert(a.support>.06&&a.drift<.75&&a.gap<.1,detail);
        assert(a.recoil<.04&&a.roll>.22&&a.flat<.075&&a.advance>7,detail);
        assert(a.kneeChange<6&&a.hands>18&&a.clear>18,detail)
      }
      console.log(w,angles.length,'releases with continuous movement, leg exchange and stable landing');
      await page.close()
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
