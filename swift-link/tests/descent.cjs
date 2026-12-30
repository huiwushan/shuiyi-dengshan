'use strict';
// Play both directions of the actual upper route. Time the second key
// from contact in the game, independent of the animation's own clock.
const {chromium,assert,open,errors}=require('./launch.cjs');
function descent({hz,at,after}){
  selectedTrack=2;selectedRunner=4;start('practice');
  const dt=1/hz,ctl=pilot({upper:true,dt});
  ctl.run(160,at-1.34);
  const original=Gait.update;
  let rig,raw;
  Gait.update=function(state,...args){
    raw=original(state,...args);rig=state.natural;return raw
  };
  const {abs,cos,sin,hypot,min,max}=Math;
  const worst={};
  const peak=(key,x)=>{
    if(!Number.isFinite(x))throw Error(key+' at '+lapAt(g.m));
    worst[key]=max(x,worst[key]??0)
  };
  let edge=false,down=-1,floor=-1,shoe=-1,launch=-1,from,rigDrop=false,loaded=false;
  let last,previous;
  try{
    for(let i=0;i<hz*1.2&&state==='playing'&&!g.course.retry;i++){
      if(down<0){
        if(lapAt(g.m)<at)ctl.drive();
        else{
          down=i;edge=!!g.onDeck;from=g.lift;ctl.tap('S')
        }
      }else if(floor>=0&&launch<0&&after!=null&&i>floor+Math.round(after*hz)){
        ctl.tap('W');launch=i
      }
      tick(dt);
      const p=g.pose,q=Athlete.project(p),u=cos(p.bank),v=sin(p.bank);
      const y=169*(coursePoint(lapAt(g.m))[1]-g.lift);
      const point=([x,h])=>[u*(x+p.dx)-v*(h+p.hip),v*(x+p.dx)+u*(h+p.hip)+y];
      const frame=[...point(q.spine[0]),...point(q.skull)];
      if(down>=0){
        rigDrop||=!!rig.dive?.drop;
        if(!g.lift&&g.action==='s'&&floor<0)floor=i;
        if(launch>=0&&rig.kind==='jump'&&rig.plant?.landing)loaded=true;
        const boots=raw.legs.map(l=>169*g.lift-raw.hip-l.h-Gait.sole(l.boot));
        const gap=min(...boots);
        if(floor>=0&&shoe<0&&gap<.6)shoe=i;
        peak('floor',-gap);
        if(previous&&last){
          for(const [k,key]of ['hipX','hipY','headX','headY'].entries()){
            peak(key,abs(frame[k]-2*last[k]+previous[k])*(hz/100)**2)
          }
        }
        const near=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
        for(const a of q.arms)for(const l of q.legs){
          peak('knee',max(0,25-near(a[2],l[1])));
          peak('chin',max(0,38-near(a[2],q.skull)))
        }
        peak('palms',max(0,30-near(q.arms[0][2],q.arms[1][2])));
        peak('heels',max(0,29-near(q.legs[0][2],q.legs[1][2])));
        // At 454 metres the lower route runs through a four-metre gate.
        if(after==null&&floor>=0&&(i-floor)*dt>=.176&&(at!==451.88||lapAt(g.m)>458.8))break;
        if(launch>=0&&(i-launch)*dt>=.231)break
      }
      previous=last;last=frame
    }
    return {at,after,from,rigDrop,loaded,edge,down,floor,shoe,launch,kind:rig?.kind,
      time:shoe<0?Infinity:(shoe-floor)*dt,worst,problem:ctl.info().problem}
  }finally{Gait.update=original}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    for(const [w,h,hz]of [[1280,720,100],[390,844,120],[844,390,144],[1600,900,240]]){
      const page=await open(browser,'index.html',w,h);
      const normal=[167.96,169.68,190.89,191.68,192.44,193.55,195.41,197.11,197.91,435.76,439.08,451.88,460.42,463.12];
      const jumps=[[167.96,0],[169.68,.036],[190.89,.01],[191.68,0],[192.44,.072],
        [193.55,.02],[195.41,0],[197.11,0],[197.91,.055],[435.76,0],[439.08,.035],
        [437.17,.01],[460.42,.005],[463.12,.029]];
      const result=[];
      for(const [at,after]of [...normal.map(x=>[x,null]),...jumps]){
        const a=await page.evaluate(descent,{hz,at,after});
        result.push(a)
      }
      const peaks={};
      for(const a of result){
        const m=a.worst,tag=JSON.stringify(a);
        assert(!a.problem&&a.rigDrop&&a.down>1&&a.floor>=a.down&&a.shoe>=a.floor,w+' '+tag);
        if(a.after==null)assert(a.kind==='slide'&&!a.loaded,w+' '+tag);
        else assert(a.loaded&&a.kind==='jump'&&a.launch===a.floor+1+Math.round(a.after*hz),w+' '+tag);
        assert(a.time<=.044&&m.floor<.1,w+' '+tag);
        assert(m.hipX<7.6&&m.hipY<11&&m.headX<11&&m.headY<12,w+' '+tag);
        assert(m.knee<11&&m.chin<13&&m.palms<14&&m.heels<12,w+' '+tag);
        for(const [k,v]of Object.entries({...m,time:a.time})){
          if(!peaks[k]||v>peaks[k][0])peaks[k]=[+v.toFixed(3),a.at,a.after]
        }
      }
      assert(result.some(a=>a.edge&&a.from>2)&&result.some(a=>!a.edge&&a.from<.3));
      console.log(w,result.length,'drops including',jumps.length,'immediate follow-ups, longest touch delay',
        Math.round(1000*peaks.time[0]),'ms, max hip/head vertical change',peaks.hipY[0],peaks.headY[0]);
      await page.close()
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
