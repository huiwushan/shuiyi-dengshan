'use strict';
// Two offline edge cases. No access to a player's browser profile or system
// clock is needed. Close the temporary browser context after each scenario.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const {drive}=require('./play-stage.cjs');
const url=pathToFileURL(path.resolve(process.env.GAME_DIR||path.join(__dirname,'..'),'index.html')).href;
async function check(browser,blocked){
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 page.setDefaultTimeout(5000);
 const issues=[];
 page.on('pageerror',e=>issues.push(e.message));
 await page.route(/^https?:/,r=>{issues.push(r.request().url());return r.abort()});
 try{
  await page.addInitScript(blocked=>{
   window.requestAnimationFrame=()=>0;
   const realDate=Date;
   window.testDay=27;
   window.Date=class extends realDate{
    constructor(...args){if(args.length)super(...args);else super(2026,11,testDay,23,59,55)}
   };
   if(blocked)Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage disabled','SecurityError')}});
  },blocked);
  await page.goto(url);
  const tap=s=>page.locator(s).tap();
  const go=async(options={})=>page.evaluate(([code,policy])=>{
   const api={get g(){return g},get state(){return state},action,tick,HAZARDS,detach,startRace};
   const driver=eval('('+code+')');
   driver(api,policy);refresh();view.draw(g,clock);
  },[drive.toString(),options]);
  if(blocked){
   await tap('#dream');await tap('#actions .red');await go();
   assert.equal(await page.evaluate(()=>stored),false);
   assert.match(await page.locator('.campExit').innerText(),/仅本次/);
   await tap('.campExit');await tap('#dream');await tap('#actions .red');
   await tap('[data-skill=magnet]');await go({risk:true});
   await tap('[data-skill=wind]');await go({fast:true});
   assert.equal(await page.evaluate(()=>expeditions.wins),1);
   assert.match(await page.locator('.raceDetails').innerText(),/仅本次/);
   await tap('#actions .soft');await tap('#daily');await tap('#actions .red');
   await go({mixed:true});assert.match(await page.locator('.raceDetails').innerText(),/仅本次/);
   await page.reload();
   assert.deepEqual(await page.evaluate(()=>[state,expeditions.wins,rally.paid.length]),['home',0,0]);
  }else{
   await tap('#daily');await tap('#actions .red');await tap('#readyGo');
   await page.evaluate(()=>{window.testDay=28});
   await go({mixed:true});
   assert.deepEqual(await page.evaluate(()=>[rally.paid,scores.gold]),[['2026-12-27'],36]);
   await tap('#actions .red');assert.equal(await page.evaluate(()=>g.mode),'dayPractice');
   await go({mixed:true});assert.equal(await page.evaluate(()=>scores.gold),36);
   await tap('#actions .soft');await tap('#daily');await tap('#actions .red');await go({mixed:true});
   assert.deepEqual(await page.evaluate(()=>[rally.paid,Rally.streak(rally),scores.gold]),[['2026-12-27','2026-12-28'],2,72]);
   await tap('#actions .red');await go({mixed:true});
   assert.equal(await page.evaluate(()=>scores.gold),72);
  }
  assert.deepEqual(issues,[]);
  console.log(blocked?'Storage denied: session-only camp and win, no fatal errors':'Midnight: original race date kept, previous replay unranked, next daily reward paid once');
 }finally{await page.close()}
}
async function main(){
 const browser=await chromium.launch({headless:true,args:['--mute-audio'],
  ...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:{channel:'chrome'})});
 try{await check(browser,true);await check(browser,false)}finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
