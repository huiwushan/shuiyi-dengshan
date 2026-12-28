'use strict';
// Optional browser checks. Run with Playwright and Chrome installed.
// No HTTP requests, personal browser profiles or real player saves are used.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run(browser,width,height,src){
 const touch=width<1100,problems=[];
 const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,
  reducedMotion:width===844?'reduce':'no-preference'});
 page.setDefaultTimeout(6500);
 page.on('pageerror',e=>problems.push(e.message));
 page.on('console',m=>{if(m.type()==='error')problems.push(m.text())});
 await page.route(/^https?:/,r=>{problems.push('HTTP '+r.request().url());return r.abort()});
 // Hand the game a deterministic clock. Buttons, pointer capture and keyboard
 // events still go through Chrome. Physics is stepped by the shipped game code.
 await page.addInitScript(()=>{
  const queue=[];
  window.requestAnimationFrame=fn=>queue.push(fn);
  window.frameFor=ms=>queue.splice(0).forEach(fn=>fn(last+ms));
  const k='dengfeng.records.v1';
  if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify({
    nick:'山风',gold:51,skins:[0,2],worn:2,sound:false,adventure:[{score:77}],
    endless:[{nick:'老玩家',m:720,time:60,date:'2026/12/27'}]
  }));
 });
 const base=src||!process.env.GAME_DIR?path.join(__dirname,'..'):process.env.GAME_DIR;
 await page.goto(pathToFileURL(path.resolve(base,src?'src/index.html':'index.html')).href);
 await page.waitForFunction(()=>typeof view!=='undefined'&&view.hazards.naturalWidth&&view.skyline.naturalWidth,null,{polling:40});
 const press=selector=>touch?page.locator(selector).tap():page.locator(selector).click();
 const input=k=>touch?press('[data-dir="'+k+'"]'):page.keyboard.press(k);
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(key)??localStorage.getItem(legacyKey)));
 const runTo=async(target,early=0)=>page.evaluate(([m,lead])=>{
  for(let i=0;state==='playing'&&i<7500&&lapAt(g.m)<m-lead*Math.max(g.speed,5);i++)tick(.01);
  refresh();view.draw(g,clock);
 },[target,early]);
 const snapshot=await read();
 await press('#practice');
 assert.equal(await page.evaluate(()=>state),'ready');
 await page.evaluate(()=>{window.dispatchEvent(new Event('blur'));frameFor(100)});
 assert.equal(await page.evaluate(()=>state),'paused');
 await press('#actions .red');
 assert.deepEqual(await page.evaluate(()=>[state,g.time,g.ready]),['ready',0,3]);
 await page.evaluate(()=>{for(let n=0;n<30;n++)frameFor(100)});
 assert.deepEqual(await page.evaluate(()=>[state,g.time]),['playing',0]);
 await runTo(681);
 assert.deepEqual(await page.evaluate(()=>[state,g.lastLap.bumps,g.lastLap.count]),['finished',26,0]);
 assert.deepEqual(await read(),snapshot);
 await press('#actions .teal');
 assert.equal(await page.evaluate(()=>g.mode),'circuit');
 await press('#pause');await press('#actions .soft');
 await press('#lapGuide');
 assert.equal(await page.locator('.guideList .stampItem').count(),3);
 await press('#actions .teal');
 if(touch)await press('#readyGo');else await page.keyboard.press('Space');
 assert.deepEqual(await page.evaluate(()=>[g.mode,state,g.shield,g.skin]),['circuit','playing',0,2]);
 await runTo(20,.5);
 await input('w');
 await runTo(30);
 const client=touch?await page.context().newCDPSession(page):null;
 if(touch){
  const r=await page.locator('#hook').boundingBox();
  assert.ok(r.width>=44);
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',
   touchPoints:[{x:r.x+r.width*.5,y:r.y+r.height*.5}]});
 }else await page.keyboard.down('Space');
 assert.equal(await page.evaluate(()=>!!g.hook),true);
 await page.evaluate(()=>advanceTime(.47));
 if(touch)await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 else await page.keyboard.up('Space');
 assert.ok(await page.evaluate(()=>!g.hook&&g.carry>0));
 await runTo(50);
 assert.equal(await page.locator('#sealRow .got').count(),1);
 const eastSeal=await page.locator('#sealRow .got svg').elementHandle();
 await press('#pause');
 const time=await page.evaluate(()=>g.time);
 await page.evaluate(()=>frameFor(5000));
 assert.equal(await page.evaluate(()=>g.time),time);
 assert.equal(await page.locator('.switchRunner').count(),0);
 await press('#actions .red');
 for(const [m,k] of [[70,'w'],[91,'w'],[132,'w'],[150,'s'],[175,'w'],[196,'w'],[220,'s'],
     [249,'w'],[277,'w'],[301,'s'],[326,'w'],[372,'s'],[392,'w'],[439,'s'],[462,'w'],
     [486,'s'],[531,'w'],[550,'s'],[572,'w'],[594,'w'],[632,'w'],[651,'s'],[671,'w']]){
  await runTo(m,.5);await input(k);
  if(m===150){
   await runTo(155);assert.equal(await page.locator('#sealRow .got').count(),2);
   if(touch){
    await page.setViewportSize({width:height,height:width});
    await page.setViewportSize({width,height})
   }
  }
  if(m===392){
   await runTo(397);await input('w');await runTo(402);
   assert.ok(!(await page.locator('#raceBanner').innerText()).includes('再跳一次'));
   await runTo(420);assert.equal(await page.locator('#sealRow .got').count(),3);
   assert.ok(await eastSeal.evaluate(node=>node.isConnected),'unchanged seal was redrawn');
   assert.deepEqual(await page.locator('#sealRow use').evaluateAll(list=>
    list.map(n=>n.getAttribute('href'))),['#check','#check','#check']);
  }
 }
 await runTo(681);
 const first=await page.evaluate(()=>[state,g.lastLap.ms,g.lastLap.bumps,g.lastLap.count,g.coins,book.star]);
 assert.deepEqual(first.slice(2,4),[0,3]);assert.equal(first[5],true);
 assert.equal(first[0],'finished');
 const saved=await read();
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem(legacyKey))),snapshot);
 assert.equal(saved.gold,51+first[4]);
 assert.deepEqual(saved.adventure,snapshot.adventure);
 assert.deepEqual(saved.endless,snapshot.endless);
 assert.equal(saved.circuitV1.fast.length,1);assert.equal(saved.circuitV1.skill.length,1);
 assert.equal(await page.locator('.stampItem.got').count(),3);
 assert.equal(await page.locator('.splitTimes div').count(),3);
 assert.ok(await page.evaluate(()=>{
  const el=$('actions').getBoundingClientRect();
  return el.left>=0&&el.right<=innerWidth&&el.bottom<=innerHeight;
 }));
 assert.equal(await page.locator('.name input').isHidden(),true);
 await press('.moreStats summary');
 await page.locator('.name input').fill('追风');
 await press('#actions .teal');
 for(const [tab,nick] of [['fast','追风'],['skill','追风'],['endless','老玩家']]){
  await press('[data-tab="'+tab+'"]');
  assert.equal(await page.locator('.rankTable tbody td:nth-child(2)').first().innerText(),nick);
 }
 await press('#closeDialog');
 assert.equal(await page.locator('.name input').inputValue(),'追风');
 await press('.raceDetails .linkButton');await press('#readyGo');
 await runTo(681);
 assert.equal((await read()).gold,saved.gold);
 await press('#actions .soft');await press('#shop');
 assert.equal(await page.locator('.trailSetting button').getAttribute('aria-pressed'),'true');
 await press('.trailSetting button');
 assert.equal((await read()).circuitV1.wear,false);
 await page.reload();
 assert.deepEqual(await page.evaluate(()=>[book.star,book.wear,scores.nick,book.clears]),[true,false,'追风',1]);
 await press('.circuitRoute');await press('#readyGo');
 await runTo(121);
 assert.equal(await page.locator('#lapLive.comparing').count(),1);
 await runTo(681);
 assert.equal(await page.locator('.splitTimes div span:last-child').count(),3);
 await page.keyboard.press('r');
 assert.deepEqual(await page.evaluate(()=>[g.mode,state,g.time,g.starTrail]),['circuit','playing',0,false]);
 assert.ok(await page.locator('#readyGo').isHidden());
 if(touch){
  const hold=async()=>{
   const r=await page.locator('#hook').boundingBox();
   await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width*.5,y:r.y+r.height*.5}]});
   assert.ok(await page.evaluate(()=>g.hook!==null&&hookPointer!==null))
  };
  await hold();
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  assert.deepEqual(await page.evaluate(()=>[state,g.hook,hookPointer]),['paused',null,null]);
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await press('#actions .red');await hold();
  await client.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  assert.ok(await page.evaluate(()=>!g.hook&&hookPointer===null));
 }
 await press('#pause');await press('#actions .soft');
 await press('#shop');
 const balance=(await read()).gold;
 await press('.outfit:nth-child(2) button');
 assert.deepEqual(await page.evaluate(()=>[scores.worn,scores.gold]),[1,balance-18]);
 await press('#actions .teal');
 await press('[data-mode="endless"]');await press('#skipShot');
 const seed=await page.evaluate(()=>g.initialSeed);
 await page.evaluate(()=>{advanceTime(6);refresh()});
 assert.equal(await page.evaluate(()=>state),'choice');
 await press('#actions .soft');await press('#actions .red');
 assert.deepEqual(await page.evaluate(()=>[state,g.mode,g.initialSeed]),['playing','endless',seed]);
 await press('#skipShot');
 await press('#pause');await press('.switchRunner');
 assert.equal(await page.evaluate(()=>!!g.scene),true);
 await press('#skipShot');
 assert.ok(await page.evaluate(()=>g.shield>0));
 await page.evaluate(()=>{advanceTime(6);refresh()});
 await press('#actions .red');
 await page.waitForFunction(()=>state==='watch',null,{polling:30});
 await press('#leaveAd');
 assert.deepEqual(await page.evaluate(()=>[state,g.revived]),['finished',false]);
 assert.deepEqual(problems,[]);
 await page.close();
 console.log(width+'x'+height,src?'source':'offline bundle',first[1]+'ms, zero impacts, 3 stamps, '+first[4]+' coins');
 return first;
}
async function main(){
 const browser=await chromium.launch({headless:true,args:['--mute-audio'],
  ...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:{channel:'chrome'})});
 try{
  const ref=await run(browser,1280,720,true);
  for(const [w,h] of [[390,844],[844,390]])assert.deepEqual(await run(browser,w,h,false),ref);
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
