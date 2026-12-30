'use strict';
// Tap the rope before the jump has finished, including jumps from
// a moving slide. Exercise both sides of the exchange and a late
// catch with only enough airtime left to put the front foot down.
const {chromium,assert,open,errors}=require('./launch.cjs');
const {sampleLinks}=require('./links.cjs');
function grips(rate){
  // Times are in hundredths of a second, quantized to at least one tick.
  const take=(frame,before,hold,skid)=>({frame,before,hold,skid,brief:true,key:'W',rate});
  const phases=[1,2,4,6,8,10,13,17,23,27,31,33,34,35,36,37,38,39,41,46,52,58,64,70,76,82,85,87,89,91,93,95,97];
  const jump=phases.flatMap(n=>[.43,2,4.3,6.4,9,14.5].map(t=>take(n+10,n,t)));
  const skid=[4,8,17,29,39].flatMap(s=>[1,3,6,8,11,15].flatMap(n=>
    [.43,2.3,4,6.7,12].map(t=>take(59,n,t,s))));
  return {jump,skid}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    for(const [w,h,rate] of [[1280,720,100],[390,844,120],[844,390,144],[1600,900,240]]){
      const page=await open(browser,'index.html',w,h);
      for(const [kind,tests] of Object.entries(grips(rate))){
        let planted=0,landed=0,drift=0,feet=Infinity,hands=Infinity;
        for(const spec of tests){
          const m=await page.evaluate(sampleLinks,spec);
          const tag=JSON.stringify([w,spec,m]);
          assert(m.height<10&&m.brake<5&&m.head<(spec.skid?10:3),tag);
          assert(m.wrist<13&&m.wristChange<9.5&&m.ankle<14.5&&m.ankleChange<9.5,tag);
          assert(m.hands>20&&m.feet>20&&m.face>27&&m.clear>15&&m.palm>6.9&&m.ground>-.001,tag);
          if(m.toe!=null){
            assert(m.reverse<1&&m.toe<.8&&(m.slide??0)<.8,tag);
            drift=Math.max(drift,m.slide??0);planted++
          }
          if(m.land)landed++;
          feet=Math.min(feet,m.feet);hands=Math.min(hands,m.hands)
        }
        assert(planted>0&&(kind==='skid'||landed>=30));
        console.log(w,kind,tests.length,'releases,',planted,'during push,',landed,'landings. Min wrist and ankle spacing',
          hands.toFixed(2),feet.toFixed(2),'max toe slip',drift.toFixed(2));
      }
      await page.close()
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
