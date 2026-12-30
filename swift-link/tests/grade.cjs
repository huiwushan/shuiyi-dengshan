'use strict';
// Actual practice poses, including the canvas bank. Use the toe on
// the projected curve and the skull in the world, in 169-unit heights.
const {chromium,assert,open,errors}=require('./launch.cjs');
function gradeCheck({hz,id,upper=true,speed,startAt,endAt,launch=null}){
  selectedTrack=id;selectedRunner=4;start('practice');
  const dt=1/hz,ctl=pilot({upper,speed,dt});
  ctl.run(160,startAt);
  const original=Gait.update;
  const scale=view.w/(view.w<view.h?36:55),size=Math.min(view.h*.116,view.w*.151),width=169*scale/size;
  const map=g.course.map,lane=x=>169*(coursePoint(x)[1]-map.height(x));
  let raw,r,prev,prior,pressed=false,edge=false;
  const maxima={},where={};
  const peak=(key,value)=>{
    if(!Number.isFinite(value))throw Error(key+' at '+lapAt(g.m));
    if(!(key in maxima)||maxima[key]<value){maxima[key]=value;where[key]=+lapAt(g.m).toFixed(2)}
  };
  let count=0,land=0,took=0,exits=0,sum=0,steps=0,launched=false,free=0;
  Gait.update=function(rig,...args){
    raw=original(rig,...args);r=rig.natural;return raw
  };
  try{
    while(state==='playing'&&!g.course.retry&&lapAt(g.m)<endAt&&g.time<158){
      if(launch!==null&&lapAt(g.m)>=launch){
        if(!pressed){pressed=true;ctl.tap('W')}
      }else ctl.drive();
      tick(dt);
      const p=g.pose,q=Athlete.project(p),m=lapAt(g.m);
      const c=Math.cos(p.bank),s=Math.sin(p.bank);
      const project=([x,y])=>[c*(x+p.dx)-s*(y+p.hip),s*(x+p.dx)+c*(y+p.hip)];
      const hip=project(q.spine[0]),top=project(q.spine.at(-1)),head=project(q.skull);
      const y0=(coursePoint(m)[1]-g.lift)*169;
      const frame={x:head[0],y:y0+head[1],ground:g.onDeck};
      if(prev?.ground&&!g.onDeck&&r.kind==='fall'){edge=true;exits++}
      if(g.onDeck&&r.kind==='run'){
        count++;edge=false;
        peak('rise',-p.bank);peak('fall',p.bank);
        const tilt=Math.atan2(top[0]-hip[0],hip[1]-top[1]);
        peak('forward',tilt);peak('back',-tilt);
        peak('gaze',Math.abs(p.bank+p.form.head));
        for(const a of q.arms)for(const l of q.legs)
          peak('overlap',Math.max(0,20-Math.hypot(a[2][0]-l[1][0],a[2][1]-l[1][1])));
        if(prev&&prior){
          peak('headX',Math.abs(frame.x-2*prev.x+prior.x)*(hz/100)**2);
          peak('headY',Math.abs(frame.y-2*prev.y+prior.y)*(hz/100)**2)
        }
      }
      if(edge&&r.kind==='fall'&&r.age<.135&&prev)peak('exit',Math.abs(head[0]-prev.x)*hz/100);
      if(pressed&&r.kind==='jump'&&r.age<.115&&!r.plant){
        // Late presses use the existing airborne stride. The front foot
        // cannot take weight over empty air just beyond the platform.
        free++;
        const lead=p.legs[r.lead];
        peak('toe',lead.h+Gait.sole(lead.boot)+p.hip);
        peak('riseChange',Math.abs(frame.y-2*prev.y+prior.y)*(hz/100)**2)
      }
      for(let i=0;i<2;i++){
        const l=raw.legs[i],roll=l.boot;
        const tip=project([l.f+17.6*Math.cos(roll)-8*Math.sin(roll),l.h+Gait.sole(roll)]);
        const station=m+tip[0]/width;
        const gap=lane(station)-y0-tip[1];
        if(!map.height(station))continue;
        if(g.onDeck&&r.kind==='run'&&Math.abs(l.h+raw.hip+Gait.sole(roll))<.15){
          land++;peak('gap',Math.abs(gap));
          const x=m*width+tip[0],y=y0+tip[1];frame[i]=[x,y];
          if(prev?.[i]){
            const delta=Math.hypot(x-prev[i][0],y-prev[i][1])*hz/100;
            peak('slip',delta);sum+=delta**2;steps++
          }
        }
        if(pressed&&r.plant?.base>.75&&r.plant.support===i&&r.age<r.plant.off){
          took++;peak('through',-gap);
          if(r.plant.gap<1.5)peak('lost',Math.abs(gap))
        }
      }
      if(pressed&&r.kind==='jump'&&r.age>.15)launched=true;
      prior=prev;prev=frame
    }
    return {count,land,steps,took,free,exits,launched,sum,problem:ctl.info().problem,maxima,where}
  }finally{Gait.update=original}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    for(const [w,h,hz] of [[1280,720,100],[390,844,120],[844,390,144]]){
      const page=await open(browser,'index.html',w,h);
      let contact=0,land=0,slip=0,steps=0,gap=0,push=0;
      // The two harbour decks also run in opposite screen directions.
      for(const [id,startAt,endAt,edges] of [[2,145,464,2],[0,800,858,1]]){
        const a=await page.evaluate(gradeCheck,{hz,id,startAt,endAt});
        const m=a.maxima,note=w+' '+JSON.stringify(a);
        assert(!a.problem&&a.count>140&&a.land>70&&a.exits===edges,note);
        assert(m.rise>.49&&m.fall>.54&&m.forward<.62&&m.back<0&&m.gaze<.39,note);
        assert(m.headX<4.6&&m.headY<5.9&&m.exit<6.1&&m.overlap<3.5,note);
        assert(m.gap<.4&&m.slip<.5&&a.steps>50,note);
        land+=a.land;steps+=a.steps;slip+=a.sum;gap=Math.max(gap,m.gap)
      }
      const points=[166.19,167.10,168.20,169.90,170.90,172.22,187.30,188.60,189.85,190.75,191.85,192.60];
      for(const launch of points){
        const a=await page.evaluate(gradeCheck,{hz,id:2,startAt:launch-1.36,endAt:launch+2.75,launch});
        const m=a.maxima,note=w+' '+launch+' '+JSON.stringify(a);
        assert(!a.problem&&a.launched,note);
        if(launch===192.60){
          assert(a.took===0&&a.free>=11&&m.toe< -10&&m.riseChange<4,note);
          continue
        }
        assert(a.took>=2&&a.free===0&&m.through<1.4&&(m.lost??0)<1.4,note);
        contact+=a.took;push=Math.max(push,m.through,m.lost??0)
      }
      assert(contact>50);
      console.log(w,land,'planted samples, max height error',gap.toFixed(2),
        'RMS slip',Math.sqrt(slip/steps).toFixed(3),points.length,
        'jumps, max push error',push.toFixed(2));
      await page.close()
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
