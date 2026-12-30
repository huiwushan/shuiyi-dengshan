'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
const url=file=>new URL(file,pathToFileURL(path.resolve(__dirname,'..','index.html'))).href;
const errors=[];
async function open(browser,file,width=1280,height=720,freeze=true){
  const touch=width<1024,p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140))});
  await p.route(/^https?:/,r=>{errors.push('External request '+r.request().url());return r.abort()});
  if(freeze)await p.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let seed=2093;Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
  });
  await p.goto(url(file));
  if(file.startsWith('index.html')){
    await p.waitForFunction(()=>view.hazards.naturalWidth&&view.skyline.naturalWidth,null,{polling:50});
    await p.addScriptTag({path:path.join(__dirname,'pilot.js')})
  }
  return p
}


module.exports={chromium,assert,open,errors};
