'use strict';
// The camera mirrors its x axis at 240 m. Test the projected skeleton
// after that mirror and bank, not the local angles alone.
const {chromium,assert,open,errors}=require('./launch.cjs');
function turnRun({track,hz,speed,inputs,upper=track===2,entrance=.8}){
  selectedTrack=track;selectedRunner=4;start('practice');
  const dt=1/hz,ctl=pilot({upper,entrance,speed,dt});
  const {cos,sin,max,min,abs,hypot}=Math;
  ctl.run(145,228);
  let old,prior,step=0,front=1,flip=0,oldJump=0,jump=0,torso=0,extremity=0;
  let wrist=Infinity,reverse=0,faces=0,rolled=false;
  const update=StrideGait.update;
  StrideGait.update=function(rig,ref,actor,...args){
    const p=update(rig,ref,actor,...args);
    if(actor===g)old={...p,bank:rig.bank};
    return p
  };
  const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
  function screen(p,d,model){
    const c=cos(p.bank),s=sin(p.bank),q=model.project(p);
    return [q.spine[0],q.skull,...q.arms.flat(),...q.legs.flat()].map(([x,y])=>[
      d*(c*(x+p.dx)-s*(y+p.hip)),s*(x+p.dx)+c*(y+p.hip)-169*g.lift])
  }
  try{
    for(let i=0;i<5*hz&&state==='playing'&&!g.course.retry&&lapAt(g.m)<246;i++){
      if(step<inputs.length&&lapAt(g.m)>=inputs[step][0])ctl.tap(inputs[step++][1]);
      tick(dt);
      const m=lapAt(g.m),dir=m<240?1:-1,p=g.pose;
      if(m<229)continue;
      const pts=screen(p,dir,Athlete),before=screen(old,dir,Figure);
      if(p.corner){
        front=min(front,p.side);
        if(p.side<.15)faces++;
        if(abs(m-240)<1.5)wrist=min(wrist,dist(pts[1],pts[4]),dist(pts[1],pts[7]))
      }else if(abs(m-240)<4.799)throw Error('Lost turn');
      if(prior){
        const moves=pts.map((q,j)=>dist(q,prior.pts[j])*hz/100);
        torso=max(torso,moves[0],moves[1]);
        extremity=max(extremity,...moves.slice(2));
        if(dir!==prior.dir){
          flip++;
          oldJump=dist(before[1],prior.before[1]);
          jump=dist(pts[1],prior.pts[1]);
          if(p.turn&&prior.turn)rolled=true;
          view.draw(g,clock)
        }
        if(p.turn&&prior.turn){
          const a=(p.turn*dir-prior.turn*prior.dir)*prior.spin;
          reverse=max(reverse,-Math.atan2(sin(a),cos(a)))
        }
      }
      prior={pts,before,dir,turn:p.turn,spin:prior?.turn?prior.spin:dir}
    }
    return {end:lapAt(g.m),step,front,faces,flip,oldJump,jump,torso,extremity,wrist,reverse,rolled}
  }finally{StrideGait.update=update;if(speed)ctl.press(speed,false)}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    for(const [w,h,hz] of [[1280,720,100],[390,844,120],[844,390,144],[1600,900,240]]){
      const page=await open(browser,'index.html',w,h);
      const turns=[[],[[234,'S']],[[238.9,'W']],[[236.4,'S'],[239.01,'W']],[[232.28,'W'],[237.43,'W']]];
      const more=[[[234,'W']],[[236.8,'W']],[[239.85,'W']],[[240.8,'W']],[[237.3,'S']],[[238.65,'S']],[[239.81,'S']],
        [[237.56,'S'],[239.92,'W']],[[234,'W'],[239.5,'W']],[[235.13,'W'],[238.78,'S']],[[232,'W'],[238.94,'S']],[[234.78,'W'],[239.98,'S']]];
      let n=0,rolls=0,torso=0,extremity=0,wrist=Infinity,old=0,now=0;
      for(const track of [2,1,0])for(const speed of [null,'A','D']){
        for(const inputs of track===2?[...turns,...more]:turns){
          const opt={track,speed,inputs,hz},m=await page.evaluate(turnRun,opt);
          const tag=JSON.stringify([w,opt,m]);
          assert(m.end>=246&&m.step===inputs.length&&m.faces>=2&&m.front<.12&&m.flip===1,tag);
          assert(m.torso<34&&m.extremity<45&&m.reverse<.001&&m.wrist>17,tag);
          if(!inputs.length){
            assert(m.oldJump>235&&m.jump<23&&m.torso<21,tag);
            old=Math.max(old,m.oldJump);now=Math.max(now,m.jump)
          }
          if(m.rolled)rolls++;
          torso=Math.max(torso,m.torso);extremity=Math.max(extremity,m.extremity);
          wrist=Math.min(wrist,m.wrist);n++
        }
      }
      // Approach the bend from both levels on the second track. This
      // entrance is six hundredths later than the regular route.
      const high=await page.evaluate(turnRun,{track:1,speed:null,hz,inputs:[],upper:true,entrance:.74});
      assert(high.end>=246&&high.flip===1&&high.jump<23&&high.torso<21,JSON.stringify(high));
      n++;
      assert(rolls>=9);
      console.log(w,n,'turns,',rolls,'mid-roll. Running head step before/after, peak torso and limb per 10 ms, min face clearance',
        [old,now,torso,extremity,wrist].map(v=>v.toFixed(2)).join(' '));
      await page.close()
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
