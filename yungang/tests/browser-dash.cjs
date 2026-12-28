'use strict';
// Real-time chords on the unmodified offline page. In particular a phone
// user need not remove their left thumb before the right one jumps or dives.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const dir=process.env.GAME_DIR||path.join(__dirname,'..');
const url=pathToFileURL(path.resolve(dir,'index.html')).href;

async function check(browser,touch){
 const page=await browser.newPage({isMobile:touch,hasTouch:touch,deviceScaleFactor:1,
  viewport:touch?{width:390,height:844}:{width:1280,height:720}});
 const messages=[];
 page.on('pageerror',err=>messages.push(err.message));
 await page.route(/^https?:/,r=>{messages.push(r.request().url());return r.abort()});
 page.setDefaultTimeout(7500);
 try{
  const cdp=touch?await page.context().newCDPSession(page):null;
  const click=sel=>touch?page.locator(sel).tap():page.locator(sel).click();
  const waitAt=m=>page.waitForFunction(x=>g.m-g.raceBase>=x,m);
  const selector={hook:'#hook',w:'[data-dir=w]',s:'[data-dir=s]'};
  const button=k=>k==='hook'?'Space':k;
  const fingers=[];
  async function down(k){
   if(!touch)return page.keyboard.down(button(k));
   const b=await page.locator(selector[k]).boundingBox();
   assert.ok(b,k+' control hidden');
   fingers.push({id:fingers.length+1,x:b.x+b.width/2,y:b.y+b.height/2});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:fingers})
  }
  async function up(...keys){
   if(!touch){
    for(const k of keys)await page.keyboard.up(button(k));
    return
   }
   fingers.length=0;
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }
  for(const move of ['s','w']){
   await page.goto(url);await click('#practice');await click('#readyGo');
   await waitAt(14.4);await down('w');await up('w');
   await waitAt(30);await down('hook');
   assert.ok(await page.evaluate(()=>!!g.hook));
   if(move==='s')await waitAt(37);
   else await page.waitForFunction(()=>g.hook?.age>=.49);
   await down(move);
   assert.equal(await page.evaluate(()=>!!g.hook),false);
   assert.ok(await page.evaluate(()=>g.carry>0&&g.hookWait===0));
   if(move==='s'){
    assert.ok(await page.evaluate(()=>g.dives||g.action==='s'));
    await up('s','hook');
    await waitAt(43.6);await down('w');await up('w');
    assert.ok(await page.evaluate(()=>g.jumpQueued||g.jumps===1));
    await waitAt(47);
    assert.ok(await page.evaluate(()=>g.jumps===1&&g.vy>0))
   }else{
    assert.ok(await page.evaluate(()=>g.hop>0&&g.jumps===2&&g.vy>0));
    await up('w','hook');
    await waitAt(47);
    assert.ok(await page.evaluate(()=>g.lift>1.2))
   }
   assert.deepEqual(await page.evaluate(()=>[state,g.bumps,g.hookWait]),['playing',0,0])
  }
  assert.deepEqual(messages,[]);
  console.log(touch?'Two simultaneous touch points':'Keyboard chords','passed rope to slide to jump and rope to push-off.')
 }finally{await page.close()}
}
async function main(){
 const browser=await chromium.launch({headless:true,args:['--mute-audio'],
  ...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:{channel:'chrome'})});
 try{for(const touch of [false,true])await check(browser,touch)}
 finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
