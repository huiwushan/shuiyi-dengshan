'use strict';
// Optional real-time media and animation smoke test (about 70 seconds). It
// neither replaces requestAnimationFrame nor changes any game or media timers.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
async function main(){
 const browser=await chromium.launch({headless:true,args:['--mute-audio'],
  ...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:{channel:'chrome'})});
 try{
  const errors=[];
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.route(/^https?:/,r=>{errors.push(r.request().url());return r.abort()});
  const dir=process.env.GAME_DIR||path.join(__dirname,'..');
  await page.goto(pathToFileURL(path.join(dir,'index.html')).href);
  const until=(fn,timeout=9000)=>page.waitForFunction(fn,null,{polling:30,timeout});
  const click=s=>page.locator(s).click({timeout:7000});
  await click('#dream');await click('#actions .red');
  await until(()=>state==='playing'&&g.m-g.raceBase>=14.4);
  await page.keyboard.press('w');
  await until(()=>g.m-g.raceBase>=24);
  assert.deepEqual(await page.evaluate(()=>[g.dream.hp,g.dream.combo]),[4,1]);
  assert.ok(await page.evaluate(()=>scoreTrack.currentTime>0&&!scoreTrack.paused));
  await page.keyboard.press('p');
  const paused=await page.evaluate(()=>[state,g.time,g.m]);
  assert.equal(paused[0],'paused');
  await page.waitForFunction(()=>scoreTrack.paused);
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  assert.deepEqual(await page.evaluate(()=>[state,g.time,g.m]),paused);
  await click('#actions .red');
  await until(()=>g.m-g.raceBase>=30);
  await page.keyboard.press('Escape');await click('#actions .soft');
  await click('[data-mode=endless]');await click('#skipShot');
  await until(()=>state==='choice');
  const coins=await page.evaluate(()=>g.coins);
  await click('#actions .red');
  await until(()=>state==='watch'&&film.currentTime>1);
  const length=await page.evaluate(()=>film.duration);
  assert.ok(length>=50&&length<60);
  await click('#playAd');await until(()=>film.paused);
  await click('#playAd');await until(()=>!film.paused);
  await until(()=>state==='countdown'&&g.revived,67000);
  assert.deepEqual(await page.evaluate(()=>[g.life,g.coins,g.shield]),[1,coins,2.1]);
  await until(()=>state==='playing'&&g.revived&&g.shield>0);
  await until(()=>state==='finished');
  assert.equal(await page.evaluate(()=>scores.endless.length),1);
  assert.deepEqual(errors,[]);
  console.log('Live animation, first jump, audio, pause, '+length.toFixed(2)+' s local video, revive, single settlement passed.');
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
