'use strict';
// In-game interruptions and visual contacts. Inputs and race state use
// the same paths as a player, including presses between physics steps.
const {chromium,assert,open,errors}=require('./launch.cjs');
function interruptions(){
 const metrics={};let count=0;
 const change=(k,v,f,t)=>{if(!Number.isFinite(v))throw Error(k);if(!metrics[k]||metrics[k][0]<v)metrics[k]=[v,f,t]};
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const vec=(a,b)=>[a[0]-b[0],a[1]-b[1]];
 for(const hz of [100,144,240])for(let f=0;f<=75;f+=3){
   const dt=1/hz;
   selectedTrack=2;selectedRunner=4;start('practice');const ctl=pilot({});
   let prev,prevDelta,participates=false;
   const t2=Math.round(.48*hz),end=t2+Math.round(hz*f/100);
   for(let i=0;i<end+.29*hz;i++){
     if(i===Math.round(.03*hz)||i===t2)ctl.tap('W');
     if(i===end){ctl.tap('S');if(g.dives)participates=true}
     tick(dt);
     const p=g.pose,t=Math.round((i-end)*1000/hz),shape=Athlete.project(p);
     const real=169*g.lift-p.hip;
     const hip=shape.spine[0],head=shape.skull;
     const pts={hip,head,F0:shape.legs[0][2],F1:shape.legs[1][2],K0:shape.legs[0][1],K1:shape.legs[1][1],A0:shape.arms[0][2],A1:shape.arms[1][2]};
     if(i>=end){
       if(!Number.isFinite(real))throw Error('No height');
       change('floor',Math.max(...p.legs.map((l,k)=>pts['F'+k][1]+Gait.sole(l.boot+(p.turn||0))-real)),f,t);
       change('head',head[1]+23-real,f,t);change('hand',Math.max(pts.A0[1],pts.A1[1])+5-real,f,t);
       change('arms',100-Math.min(dist(head,pts.A0),dist(head,pts.A1)),f,t);
       if(t>=115)change('angle',Math.abs(Math.sin((p.turn||0)/2)),f,t);
       if(prev){
         const delta={};
         for(const [n,x] of Object.entries(pts)){
          const d=vec(x,prev[n]).map(z=>z*.01*hz);delta[n]=d;
          change('v'+n[0],Math.hypot(...d),f,t);
          if(prevDelta)change('a'+n[0],dist(d,prevDelta[n]),f,t);
         }
         prevDelta=delta
       }
     }
     prev=pts;
   }
   count++;
   if(!participates)throw Error('Fast drop did not trigger at '+f);
 }
 return [Object.fromEntries(Object.entries(metrics).map(([k,v])=>[k,[+v[0].toFixed(2),v[1],v[2]]])),count]
}
function catches(){
 const data={},seen=new Set();
 const update=(k,v,j,t)=>{
   if(!Number.isFinite(v))throw Error('Bad '+k);
   if(!data[k]||v>data[k][0])data[k]=[v,j,+t.toFixed(3)]
 };
 const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 let count=0;
 for(const hz of [100,144,240]){
  const dt=1/hz;
  selectedTrack=2;selectedRunner=4;start('practice');const warm=pilot();
  warm.run(10,61.74);
  if(g.action||g.course.retry)throw Error('Wrong approach');
  for(let j=0;j<=66;j+=6){
   if(j){start('practice');pilot().run(10,61.74)}
   const ctl=pilot({}),second=Math.round(.48*hz),attach=second+Math.round(j*hz/100);
   let old=null;
   for(let k=0;k<attach+hz*.30;k++){
     if(!k||k===second)ctl.tap('W');
     if(k===attach){seen.add(Math.round((g.pose.turn??0)*4/Math.PI));ctl.press('X',true)}
     tick(dt);
     const p=g.pose,q=Athlete.project(p),u=(k-attach+1)*dt;
     if(k>=attach){
      if(!g.hook||g.course.retry)throw Error('Missed '+j+' at '+lapAt(g.m));
      update('head',d(q.skull,old.skull)*hz*.01,j,u);
      update('arms',Math.max(...q.arms.map((a,i)=>d(a[2],old.arms[i][2])))*hz*.01,j,u);
      update('legs',Math.max(...q.legs.map((a,i)=>d(a[2],old.legs[i][2])))*hz*.01,j,u);
      const hand=q.arms[p.grip===1?1:0][2];
      if(u>.14){
       update('angle',Math.abs(Math.sin((p.turn||0)/2)),j,u);
       update('tension',-d(hand,q.arms[p.grip===1?1:0][0]),j,u);
       update('clear',100-d(hand,q.skull),j,u);
       update('ahead',-hand[0],j,u)
      }
     }
     old=q
   }
   ctl.press('X',false);
   if(g.hook)throw Error('Missed release');
   count++
  }
 }
 return {count,coverage:[...seen],stats:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,[+v[0].toFixed(2),v[1],v[2]]]))}
}
function handovers(){
 const result={pairs:0,palmError:0,endError:0,portraitCount:0};
 const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const pics=new Set();
 for(let from=0;from<5;from++)for(let to=0;to<5;to++){
   if(from===to)continue;
   selectedTrack=2;selectedRunner=from;start('practice');
   for(let i=0;i<70+to*3;i++)tick(.01);
   const base=g.pose,initial=Athlete.project(base);
   const motion=q=>[q.skull,...q.arms.flat(),...q.legs.flat()];
   requestTag(to);
   for(let i=1;i<=173;i++){
     tagTick(.01);
     if(i===76){
       refresh();view.draw(g,clock);
       if(g.runner!==to||!g.bump.hit)throw Error('Missed handover');
       for(const pic of document.querySelectorAll('#teamBar canvas'))pics.add(pic.toDataURL());
       for(const who of [true,false]){
         const p=Gait.exchange(base,g.bump.age,0,who);
         // Both fists should meet the existing contact marker.
         p.target=[(.365-.041)*169,-.76*169-p.hip];
         const hand=Athlete.geometry(p).arms[1][2];
         result.palmError=Math.max(result.palmError,d(hand,p.target))
       }
     }
     if(i===116||i===142){refresh();view.draw(g,clock)}
     if(i===171){
       const p=Gait.exchange(base,g.bump.age,0,false);
       const A=motion(initial),B=motion(Athlete.project(p));
       for(let j=0;j<A.length;j++)result.endError=Math.max(result.endError,d(A[j],B[j]))
     }
   }
   if(g.bump||g.runner!==to)throw Error('Runner did not resume');
   result.pairs++
 }
 result.portraitCount=pics.size;
 return result
}
function longSlide(){
 selectedTrack=2;selectedRunner=4;start('practice');
 const ctl=pilot();ctl.run(8,36);
 const pts=[];
 for(let i=0;i<155;i++){
   ctl.drive();tick(.01);
   if(g.action==='s'){
     const body=g.pose,q=Athlete.geometry(body);
     const arm=q.arms[0][2][0]<q.arms[1][2][0]?0:1;
     const hand=q.arms[arm][2];
     pts.push([hand[1]+body.hip,q.arms[1-arm][2][0],Math.min(...body.legs.map(l=>l.f)),
       Math.max(...body.legs.map(l=>l.h+Gait.sole(l.boot)+body.hip))])
   }
 }
 const part=pts.slice(23,93);
 const vals=k=>part.map(row=>row[k]);
 const span=k=>Math.max(...vals(k))-Math.min(...vals(k));
 return {samples:part.length,hand:[Math.min(...vals(0)),Math.max(...vals(0))],sweep:span(1),leg:span(2),floor:Math.max(...vals(3))}
}
function routing(){
 const run=allow=>{
   selectedTrack=2;selectedRunner=4;start('practice');
   const ctl=pilot({upper:true});
   let onRoof=0,turns=0,deep=0,shallow=0,wasAir=false;
   for(let i=0;i<10000&&state==='playing';i++){
     ctl.drive();tick(.01);
     if(g.course.retry)throw Error('Unexpected collision');
     if(g.pose.turn>Math.PI&&!wasAir)turns++;
     wasAir=g.pose.turn>Math.PI;
     if(g.pose.fold>.2){
       if(!allow||g.onDeck||g.wall||g.lift<.32||g.hook)throw Error('Unsafe rotation at '+lapAt(g.m));
       if(g.lift>1.2)deep++;else shallow++
     }
     if(g.onDeck)onRoof++;
   }
   if(state!=='trained')throw Error('Did not finish');
   return {turns,deep,shallow,onRoof,attempts:ctl.info().jumps}
 };
 return run(!reduceMotion.matches)
}
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{
  const page=await open(b,'index.html');
  const [r,n]=await page.evaluate(interruptions),msg=JSON.stringify(r);
  assert(n===78&&r.floor[0]<=0&&r.head[0]<-20&&r.hand[0]<=0&&r.angle[0]===0,msg);
  assert(r.vh[0]<25&&r.vF[0]<40&&r.vA[0]<40&&r.arms[0]<78,msg);
  console.log(n,'interruptions by fast drop without floor or hand penetration');
  const h=await page.evaluate(catches),q=h.stats,hook=JSON.stringify(h);
  assert(h.count===36&&h.coverage.length===9&&q.angle[0]===0,hook);
  assert(q.head[0]<16&&q.arms[0]<30&&q.legs[0]<31&&q.clear[0]<71,hook);
  assert(q.tension[0]<-45&&q.ahead[0]<-50,hook);
  console.log(h.count,'catches and releases across a full turn');
  const a=await page.evaluate(handovers);
  assert(a.pairs===20&&a.portraitCount===5&&a.palmError<.1&&a.endError<.1,JSON.stringify(a));
  console.log(a.pairs,'pairs. Fists meet and each handover restores the exact starting stride');
  const slide=await page.evaluate(longSlide);
  assert(slide.samples===70&&slide.floor<=.001&&slide.hand[0]>-9&&slide.hand[1]<-7,JSON.stringify(slide));
  assert(slide.leg>22&&slide.sweep>19,JSON.stringify(slide));
  console.log('Sliding contact, recovery foot and free arm checked');
  const test=await page.evaluate(routing);
  assert(test.onRoof>100&&test.turns===1&&test.deep>30&&test.shallow===0,JSON.stringify(test));
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>reduceMotion.matches,null,{polling:20});
  const reduced=await page.evaluate(routing);
  assert.equal(reduced.turns,0);
  assert.equal(reduced.attempts,test.attempts);
  assert.equal(reduced.onRoof,test.onRoof);
  console.log('Long jump only, alternate stride with reduced motion enabled');
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
