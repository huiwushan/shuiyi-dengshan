const {chromium}=require('playwright'),assert=require('assert/strict');
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});try{
const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),pages=[],net=false,errs=[];
for(let i=0;i<(net?2:3);i++){
 const p=await ctx.newPage();pages.push(p);p.setDefaultTimeout(9000);p.on('pageerror',e=>{errs.push(e.message);console.log('ERR',e.message.slice(0,120))});
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,120))});
 await p.goto(process.argv[2]||require('url').pathToFileURL(require('path').resolve(__dirname,'../../index.html')).href,{timeout:60000});
 await p.click('[data-mode=race]');await p.selectOption('[aria-label=选择角色]',{index:i});if(!net)await p.locator('#body select').first().selectOption({index:1});
 if(i===0){await p.selectOption('[aria-label=圈数]',{index:1});await p.selectOption('[aria-label=选择地图]',{index:10});
 await p.locator('#body select').nth(1).selectOption({index:2});await p.locator('#body select').nth(2).selectOption({index:1});
 await p.getByText('创建房间',{exact:true}).click();if(net)await p.waitForTimeout(5500)
 }else{
 const code=(await pages[0].locator('#heading').innerText()).match(/\d{6}/)?.[0];if(!code)throw Error(await pages[0].locator('#eyebrow').innerText());
 await p.fill('.codeIn',code);await p.getByText('加入房间',{exact:true}).click()
 }
}
const each=fn=>Promise.all(pages.map(fn));
await pages[0].waitForTimeout(1000);console.log((await pages[0].locator('#body').innerText()).slice(0,180));

await each(p=>p.getByText('准备',{exact:true}).click());
await pages[0].getByText('开始比赛',{exact:true}).click();
await each(p=>p.waitForFunction(()=>state==='playing'&&g.room&&g.time>.2,null,{timeout:15000}));
const fix=(p,d)=>p.evaluate(d=>{g.freeze=99;g.m=loopMetres(d)},d);

await each((p,i)=>fix(p,[20,21,24][i]));await pages[0].waitForTimeout(3300);
await pages[0].evaluate(()=>{g.action='s';g.duck=1;g.m=loopMetres(22)});
await pages[1].waitForFunction(()=>g.trippedUntil>0,null,{timeout:2000});console.log('slide PASS');
await each((p,i)=>fix(p,[1,125,130][i]));
await pages[0].waitForTimeout(5100);
await pages[0].waitForFunction(()=>g.networkLabel.includes('倒计时'),null,{timeout:2000});
await fix(pages[0],100);await pages[0].waitForTimeout(1200);assert(await pages[0].isHidden('#spectator'));
await fix(pages[0],8);await pages[0].waitForFunction(()=>state==='trained',null,{timeout:9000});console.log(await pages[0].innerText('#spectator'));assert((await pages[0].innerText('#spectator')).includes('已淘汰'));
await fix(pages[1],255);await pages[1].waitForFunction(()=>modal==='rooms',null,{timeout:9000});
console.log(await pages[0].innerText('#body'));assert((await pages[1].innerText('#body')).includes('你赢了'));assert.deepEqual(errs,[])
}finally{await b.close()}})()