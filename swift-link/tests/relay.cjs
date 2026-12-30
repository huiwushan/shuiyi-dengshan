'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
async function addRelay(page){
  const s=fs.readFileSync(path.resolve(__dirname,'..','compare.html'),'utf8');
  const i=s.indexOf('  const backgrounds=new Map();',s.indexOf('const MotionStage='));
  const j=s.indexOf('  function skeleton(',i);
  assert.ok(i>0&&j>i);
  const content='const RelayScene=(()=>{\n'+s.slice(i,j)+'\nreturn {track,harbor}})();';
  await page.addScriptTag({content});
  await page.addScriptTag({path:path.resolve(__dirname,'relay.js')})
}
module.exports={addRelay};
