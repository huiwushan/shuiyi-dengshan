const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const bs=await Promise.all([0,1].map(()=>chromium.launch({executablePath:process.env.EDGE_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'})));
try{
const pages=await Promise.all(bs.map((b,i)=>b.newPage({viewport:i?{width:390,height:844}:{width:1024,height:660},hasTouch:!!i,isMobile:!!i})));
const [a,b]=pages;
const both=fn=>Promise.all(pages.map(fn));
await both(async(p,i)=>{
 p.setDefaultTimeout(12500);p.on('pageerror',e=>console.log('ERR',e.message));
 await p.goto(process.argv[2]||require('url').pathToFileURL(require('path').resolve(__dirname,'../../index.html')).href,{timeout:60000});
 await p.click('[data-mode=race]');if(!i)await p.selectOption('[aria-label=选择地图]',{index:1});await p.selectOption('[aria-label=选择角色]',{index:i+2});
 await p.getByText('备用双人直连',{exact:true}).click();await p.getByText(i?'加入好友':'创建对局',{exact:true}).click()
});
async function transfer(from,to,button){
 const val=await from.locator('textarea[readonly]').inputValue();await to.locator('textarea:not([readonly])').fill(val);
 await to.getByText(button,{exact:true}).click()
}
await transfer(a,b,'生成应答码');await transfer(b,a,'确认开赛');
await both(p=>p.waitForFunction(()=>g?.online&&g.time>.5&&g.others.length));
console.log(await both(p=>p.evaluate(()=>[g.runner,g.others[0].r,g.track,g.tower,g.time,g.networkLabel])));

await both(p=>p.evaluate(()=>{window.auto=setInterval(()=>{
 if(state!=='playing'){clearInterval(window.auto);return}
 if(g.wall){
 if(!g.wall.moving||(!g.wall.queued&&g.wall.u>.33)){
 steer(1,wallDirection(g.wall.n+Number(g.wall.moving))>0?'d':'a');action('w');releaseDir(1)
 }
 }else if(!g.hookHeld)action('hook')
},40)}));
pages.forEach(p=>p.setDefaultTimeout(165000));
await both(p=>p.waitForFunction(()=>state==='trained'&&modal==='trained'&&document.querySelector('.techStats')));
const results=await both(p=>p.locator('#eyebrow').innerText());
const times=results.map(t=>t.match(/\d+\.\d+/g));assert.deepEqual(times[0],times[1].slice().reverse());
assert(!times.flat().some(t=>Number(t)<20));console.log(results)
}finally{await Promise.all(bs.map(b=>b.close()))}})()
