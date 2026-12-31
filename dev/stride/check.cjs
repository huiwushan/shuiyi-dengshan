// Run with Playwright in a fresh browser context. No real player save is used.
const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
 try{
 const a=await b.newPage({viewport:{width:390,height:844},offline:!process.argv[2]});
 const errors=[];a.on('pageerror',e=>errors.push(e.message));
 await a.goto(process.argv[2]||require('url').pathToFileURL(path.resolve(__dirname,'../../index.html')).href);
 assert.match(await a.title(),/V6\.4/);
 await a.evaluate(()=>{
 scores.gold=150;shop();document.querySelectorAll('.outfit button')[4].click();
 if(scores.gold!==50||scores.worn!==4)throw Error('purchase');
 });
 await a.reload();
 for(const track of [0,1,2,3,4,5,6,7,8,9,10])console.log(await a.evaluate(i=>{
 if(scores.worn!==4)throw Error('save');
 home();selectedTrack=i;start('practice');g.tower=[3,5,7][i%3];
 let walls=0,swings=0,poses=0;
 function check(o,key){
 if(typeof o==='number'&&!Number.isFinite(o))throw Error(key+' at '+g.m);
 if(o&&typeof o==='object')for(const [k,v] of Object.entries(o))check(v,key+'.'+k)
 }
 for(let n=0;n<20000&&state==='playing';n++){
 if(g.wall){
 walls++;
 if(!g.wall.moving||(!g.wall.queued&&g.wall.u>.33)){
 steer(1,wallDirection(g.wall.n+Number(g.wall.moving))>0?'d':'a');action('w');releaseDir(1)
 }
 }else if(n===50||n===80)action('w');
 else if(n===105)action('s');
 else if(n>190&&!g.hookHeld)action('hook');
 tick(.01);
 if(g.hook)swings++;
 if(g.pose?.form)poses++;
 if(n%17===0)check(g.pose,'pose');
 if(n%100===0)view.draw(g,clock)
 }
 if(!g.courier||!walls||!swings||!poses||state!=='trained')throw Error([i,state,walls,swings,poses].join('/'));
 return {track:i,walls,swings,poses}
 },track));
 assert.deepEqual(errors,[]);console.log('PASS')
 }finally{await b.close()}
})();
