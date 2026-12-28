'use strict';
// Optional end-to-end checks in a fresh, offline Chrome profile. Use GAME_DIR
// to exercise the package exactly as extracted by a player.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const {drive}=require('./play-stage.cjs');

async function run(browser,width,height,source){
 const dir=process.env.GAME_DIR||path.join(__dirname,'..');
 const file=pathToFileURL(path.resolve(dir,source?'src/index.html':'index.html')).href;
 const touch=width<1100,issues=[];
 const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,
  reducedMotion:width===844?'reduce':'no-preference'});
 const label=width+'x'+height+' '+(source?'source':'offline');
 page.setDefaultTimeout(7000);
 page.on('pageerror',e=>issues.push(e.message));
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text())});
 await page.route(/^https?:/,r=>{issues.push(r.request().url());return r.abort()});
 // Driver supplies actions and advances game physics. It cannot warp a player,
 // place pickups or grant abilities. All menus and special actions use real input.
 await page.addInitScript(()=>{
  window.requestAnimationFrame=()=>0;
  const key='dengfeng.records.v1.harbor';
  if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify({
   gold:601,nick:'浮光',worn:0,skins:[0],sound:false,adventure:[{score:71}],
   endless:[{nick:'原档',m:660,time:44,date:'2026/12/27'}]
  }));
 });
 const launch=async(reload=false)=>{
  if(reload)await page.reload();else await page.goto(file);
  await page.waitForFunction(()=>typeof view!=='undefined'&&view.hazards.naturalWidth&&view.skyline.naturalWidth,null,{polling:40});
  await page.evaluate(code=>{
   const driver=eval('('+code+')');
   const api={get g(){return g},get state(){return state},action,tick,HAZARDS,detach,startRace};
   window.go=opts=>{driver(api,opts);refresh();view.draw(g,clock)};
  },drive.toString());
 };
 const press=selector=>touch?page.locator(selector).tap():page.locator(selector).click();
 const start=()=>touch?press('#readyGo'):page.keyboard.press('Space');
 const go=(options={})=>page.evaluate(opts=>window.go(opts),options);
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(key)));
 const heading=()=>page.locator('#heading').innerText();
 const verifyButtons=async()=>{
  const clipped=await page.evaluate(()=>[...document.querySelectorAll('#actions button,.tools button,#burstBtn')].filter(b=>{
   const r=b.getBoundingClientRect();
   return b.offsetWidth&&(r.left<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||r.top<-.5||b.scrollWidth>b.clientWidth+1);
  }).map(b=>b.textContent));
  assert.deepEqual(clipped,[],label);
 };
 try{
  await launch();const old=await read();await verifyButtons();
  await press('#shop');
  assert.ok(await page.locator('.outfit:nth-child(5) button').isDisabled());
  assert.ok(await page.locator('.outfit:nth-child(6) button').isDisabled());
  await press('#closeDialog');await press('#daily');await verifyButtons();
  assert.equal(await page.locator('.week button').count(),7);
  const code=await page.locator('.codeWidget input').inputValue();
  assert.match(code,/^YY23-\d{8}$/);
  await page.locator('.codeWidget input').fill('20260231');
  await press('.codeWidget button:last-of-type');
  assert.match(await page.locator('.codeWidget small').innerText(),/有效挑战码/);
  await page.locator('.codeWidget input').fill('YY23-20240229');
  await page.locator('.codeWidget input').press('Enter');
  assert.equal(await heading(),'同图训练');await press('#actions .teal');
  await start();await go({mixed:true});
  assert.equal(await heading(),'训练完圈');
  assert.deepEqual(await page.evaluate(()=>[g.mode,g.lastLap.count,g.plan.date]),['dayPractice',3,'2024-02-29']);
  assert.deepEqual(await read(),old);
  await press('#actions .teal');await press('#actions .soft');
  assert.equal(await heading(),'每日挑战');
  await press('#actions .soft');
  await press('#tempoBtn');
  assert.equal(await page.locator('#tempoBtn').getAttribute('aria-pressed'),'true');
  await start();await press('#pause');
  assert.equal(await page.locator('.practiceToggle').getAttribute('aria-pressed'),'true');
  await press('.practiceToggle');await press('#actions .red');
  assert.equal(await page.evaluate(()=>slowTraining),false);
  await go({mixed:true});
  assert.deepEqual(await read(),old);
  await press('.raceDetails .linkButton');await start();
  assert.ok(await page.locator('#tempoBtn').isHidden());
  assert.equal(await page.locator('#sealRow .targetSeal').count(),1);
  await go({mixed:true});await verifyButtons();
  assert.equal(await heading(),'三星满贯');
  const first=await read(),dailyMs=await page.evaluate(()=>g.lastLap.ms);
  assert.equal(first.gold,old.gold+36);assert.equal(first.rallyV1.daily.key,code);
  assert.equal(first.rallyV1.daily.ms,dailyMs);assert.equal(first.circuitV1.clears,0);
  assert.equal(await page.locator('.medalTasks .met').count(),3);
  await press('#actions .red');await start();await go({until:10});
  assert.ok(await page.locator('#pacePin').isVisible());
  assert.ok(await page.evaluate(()=>ghostAtTime().s>0));
  await press('#pause');await press('.paceControl button');await press('#actions .red');
  await go({until:11});assert.equal(await page.locator('#pacePin').isVisible(),false);
  await go({mixed:true});assert.equal((await read()).gold,first.gold);
  await press('#actions .soft');await press('#passport');await verifyButtons();
  assert.equal(await page.locator('.badgeItem').count(),10);
  assert.equal(await page.locator('.badgeItem.earned').count(),3); // The legacy 660 m run counts.
  assert.equal(await page.locator('.paceControl button').getAttribute('aria-pressed'),'false');
  await press('.paceControl button');await press('#closeDialog');await press('#dream');
  assert.equal(await page.locator('#actions .violetBtn').count(),0);
  await press('#actions .soft');assert.equal(await heading(),'冒险手册');
  await press('#actions .red');await start();await verifyButtons();
  const seed=await page.evaluate(()=>g.dream.seed);
  assert.equal(await page.evaluate(()=>g.dream.maxHp),4);
  await go();assert.equal(await page.locator('.choiceCard').count(),3);
  await verifyButtons();const camp=(await read()).trekV1.camp;
  assert.equal(camp.stage,0);assert.equal(camp.hp,4);assert.equal(camp.seed,seed);
  assert.equal((await read()).gold,first.gold);
  await press('.campExit');
  await press('#passport');await press('#actions .violetBtn');await verifyButtons();
  const event=page.waitForEvent('download');
  await press('#actions .teal');
  const save=await event,stream=await save.createReadStream(),chunks=[];
  for await(const chunk of stream)chunks.push(chunk);
  const buffer=Buffer.concat(chunks);
  assert.ok(save.suggestedFilename().endsWith('.json'));
  assert.deepEqual(JSON.parse(buffer.toString('utf8')).player.trekV1.camp,camp);
  await launch(true);
  assert.match(await page.locator('#bestDream').innerText(),/继续第 2 关/);
  await press('#dream');assert.equal(await heading(),'继续冒险');
  await press('#actions .soft');assert.equal(await heading(),'重新出发');
  await press('#actions .soft');assert.deepEqual((await read()).trekV1.camp,camp);
  await press('#actions .red');assert.equal(await heading(),'选择一项能力');
  if(touch)await press('[data-skill="guard"]');else await page.keyboard.press('1');
  assert.deepEqual(await page.evaluate(()=>[state,g.snow,g.dream.shields,g.dream.seed]),['ready',true,2,seed]);
  await start();await verifyButtons();
  assert.ok(await page.locator('#burstBtn').isEnabled());
  if(touch)await press('#burstBtn');else await page.keyboard.press('e');
  assert.equal(await page.evaluate(()=>g.dream.casts),1);
  await go({until:8,risk:true});await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  const when=await page.evaluate(()=>[state,g.time,g.dream.burst]);assert.equal(when[0],'paused');
  await page.evaluate(()=>advanceTime(2));
  assert.deepEqual(await page.evaluate(()=>[state,g.time,g.dream.burst]),when);
  await press('#actions .red');
  if(touch){await page.setViewportSize({width:height,height:width});await page.setViewportSize({width,height})}
  await go({risk:true});assert.equal(await heading(),'选择一项能力');
  const camp2=(await read()).trekV1.camp;
  assert.equal(camp2.crystals-camp.crystals,16);assert.equal(camp2.stage,1);
  assert.equal(camp2.seed,seed);assert.equal((await read()).gold,first.gold);
  await press('[data-skill="wind"]');await start();await verifyButtons();
  assert.match(await page.locator('#tideLive').innerText(),/黑潮/);
  if(touch){
   // The two pace buttons have been replaced by a horizontal swipe on the city route.
   assert.ok(await page.locator('[data-dir="d"]').isHidden());
   const client=await page.context().newCDPSession(page);
   for(const [type,pos] of [['touchStart',.4],['touchMove',.61],['touchEnd',0]]){
    const touchPoints=pos?[{x:width*pos,y:height*.47}]:[];
    await client.send('Input.dispatchTouchEvent',{type,touchPoints});
   }
   await client.detach();
  }else await page.keyboard.press('d');
  assert.equal(await page.evaluate(()=>g.pace),1);
  await go();assert.equal(await heading(),'逃离黑潮');await verifyButtons();
  const settled=await read();
  assert.equal(settled.trekV1.rows[0].m,1440);assert.equal(settled.trekV1.wins,1);
  assert.equal(settled.trekV1.camp,null);assert.equal(settled.trekV1.rows[0].combo,50);
  assert.equal(settled.gold,first.gold+50+await page.evaluate(()=>g.dream.coins));
  await press('.stageLinks .linkButton:first-child');
  assert.equal(await page.locator('[data-tab=dream]').getAttribute('aria-pressed'),'true');
  assert.match(await page.locator('.rankTable tbody').innerText(),/通关/);
  await press('#closeDialog');assert.equal(await heading(),'逃离黑潮');
  await press('.practiceStage');
  assert.ok(await page.evaluate(()=>{
   const a=$('tempoBtn').getBoundingClientRect(),b=$('readyGo').getBoundingClientRect();
   return a.right+3<=b.left||a.bottom+3<=b.top;
  }),label+' practice control overlaps countdown');
  if(touch)await press('#tempoBtn');else await page.keyboard.press('f');
  assert.equal(await page.evaluate(()=>slowTraining),true);
  await start();await go({slow:true});
  assert.deepEqual(await page.evaluate(()=>[state,g.training,g.dream.reason,g.dream.stage]),['finished',true,'tide',2]);
  assert.deepEqual(await read(),settled);
  await press('#actions .red');await start();await go({fast:true});
  assert.equal(await heading(),'练习通过');assert.deepEqual(await read(),settled);
  await press('#actions .teal');assert.equal(await page.evaluate(()=>g.dream.seed),seed);
  await press('#pause');await press('#actions .soft');await press('#dream');
  await verifyButtons();await press('#actions .violetBtn');await start();await go({idle:true});
  assert.equal(await heading(),'梦境中断');assert.equal(await page.evaluate(()=>g.dream.hits),2);
  const failed=await read();assert.equal(failed.trekV1.runs,2);assert.equal(failed.trekV1.wins,1);
  assert.equal(failed.gold,settled.gold+Math.floor(await page.evaluate(()=>g.dream.coins)/4));
  await press('#actions .soft');await press('#passport');
  assert.ok(await page.locator('.badgeItem.earned').count()>=7);
  await press('#actions .teal');
  await press('.outfit:nth-child(5) button');await press('.outfit:nth-child(6) button');
  await launch(true);
  const result=await read();
  assert.deepEqual(result.skins,[0,4,5]);assert.equal(result.gold,failed.gold-600);
  assert.equal(result.worn,5);assert.equal(result.rallyV1.ghostOn,true);
  assert.deepEqual(result.adventure,old.adventure);assert.deepEqual(result.endless,old.endless);
  await press('#passport');await press('#actions .violetBtn');
  const chooseSave=async bytes=>{
   const chooser=page.waitForEvent('filechooser');
   await press('#actions .red');
   const file=await chooser;
   await file.setFiles({name:'test.json',mimeType:'application/json',buffer:bytes});
  };
  await chooseSave(Buffer.from('{"file":"no"}'));
  await page.locator('.archiveNote').filter({hasText:'文件无效'}).waitFor();
  assert.deepEqual(await read(),result);
  await chooseSave(buffer);
  await page.locator('#heading').filter({hasText:'确认导入'}).waitFor();
  assert.deepEqual(await read(),result);await verifyButtons();
  await press('#actions .soft');assert.deepEqual(await read(),result);
  await chooseSave(buffer);
  await page.locator('#heading').filter({hasText:'确认导入'}).waitFor();
  await press('#actions .red');
  const imported=await read();
  assert.deepEqual(imported.trekV1.camp,camp);assert.equal(imported.gold,first.gold);
  assert.deepEqual(imported.adventure,old.adventure);
  await launch(true);await press('#passport');await press('#actions .violetBtn');
  await press('#body>.linkButton');
  assert.equal(await heading(),'恢复旧存档');
  await press('#actions .red');assert.deepEqual(await read(),result);
  await page.locator('.profileEditor input').fill('风铃');
  await press('.profileEditor .minorBtn');
  assert.equal((await read()).nick,'风铃');
  assert.equal((await read()).trekV1.rows[0].nick,'浮光');
  await press('#closeDialog');assert.equal(await heading(),'成就册');
  assert.deepEqual(issues,[]);
  console.log(label,dailyMs+'ms, 3 stars, 2 camps, 50 clears, win, hard loss, both skins, backup and rollback');
  return dailyMs;
 }catch(error){
  console.error(label,issues,await page.evaluate(()=>[state,modal,$('heading').textContent]).catch(()=>[]));
  throw error;
 }finally{await page.close()}
}

async function main(){
 const browser=await chromium.launch({headless:true,args:['--mute-audio'],
  ...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:{channel:'chrome'})});
 try{
  const first=await run(browser,1280,720,!process.env.GAME_DIR);
  for(const [w,h] of [[390,844],[844,390],[320,568],[568,320]])assert.equal(await run(browser,w,h,false),first);
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
