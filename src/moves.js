'use strict';
// Camera is driven by distance, so pause, frame rate and resuming all keep the exact pose.
function passAt(mode,m){
 const mid=mode==='mix'?(m<310?200:420):mode==='endless'?Math.max(1,Math.round(m/LEG))*LEG:-500;
 const f=clamp(0,(m-mid+22)/44,1);
 return {mid,f,power:Math.sin(Math.PI*f)**2,side:mode==='mix'?mid===200:(mid/LEG)%2===1};
}
function cameraAt(mode,m){
 if(mode==='side'||mode==='back')return +(mode==='back');
 const {f,side}=passAt(mode,m);
 const v=f*f*(3-2*f);
 return side?1-v:v
}
function sideAt(m){return cameraAt(g.mode,m)===0}
function equipRow(row){
 if(!sideAt(row.m)||!HAZARDS[row.slots[1]])return;
 const high=HAZARDS[row.slots[1]].jump;
 // The ground lane is always passable without using the optional upper route.
 row.ring=high;
 for(const d of [-2.7,0,2.7]){
  const at=row.m-1.2+d;
  g.drops.push({kind:'coin',m:at,l:0,level:high?1.62-.018*d*d:.235,high,bonus:true})
 }
}
function readyRing(){
 const r=g.rows[g.row];if(!r?.ring||r.spent||g.cam>.001)return null;
 const dist=r.m-1.2-g.m;
 return dist>=.05&&dist<=Math.min(17,1.43*g.speed)?r:null
}
function resetMotion(){
 Object.assign(g,{lift:0,vy:0,dives:false,jumps:0,hook:null,spark:0,chain:0,bonusFlash:0,hop:0,land:0});
}
function takeRing(){
 const r=readyRing();
 if(!r||g.hook)return;
 r.spent=true;
 g.hook={row:r,from:g.lift,start:g.m,age:0,release:false};
 g.action='w';g.jumps=2;g.age=0;g.dives=false;g.bufferT=0;g.vy=0;
 sound(625,.14,'sine',.055,1190);sound(990,.18,'triangle',.025,1160,.055)
}
function releaseRing(){
 if(g?.hook)g.hook.release=true
}
function motion(dt){
 g.hop=Math.max(0,g.hop-dt);g.land=Math.max(0,g.land-dt);g.bonusFlash=Math.max(0,g.bonusFlash-dt);
 if(!g.action)return;
 g.age+=dt;
 if(g.hook){
  const r=g.hook;r.age+=dt;
  const dist=r.row.m-1.2-g.m;
  const sway=clamp(-1,dist/Math.max(1,r.row.m-1.2-r.start),1);
  // Reel up, then swing in an arc under the anchor. A tap completes a short safe crossing.
  const aim=1.18+.29*sway*sway;
  const reach=Math.min(.36,Math.max(.09,(r.row.m-1.2-r.start)/g.speed*.64));
  g.lift=r.from+(aim-r.from)*eased(r.age/reach);
  if(dist< -2.6||(r.release&&dist<=.15)||g.cam>.01){
   g.hook=null;g.vy=1.2;g.hop=.26;sound(840,.13,'sine',.03,560);
  }
  return
 }
 if(g.action==='w'){
  g.lift+=g.vy*dt-4.12*dt*dt;g.vy-=8.24*dt;
  if(g.lift>0)return;
  g.lift=0;g.vy=0;g.jumps=0;g.land=.17;
  if(g.dives){g.dives=false;g.action='s';g.age=0;return}
 }else if(g.age<DUCK)return;
 g.action='';g.age=0;
 if(g.bufferT>0){const key=g.buffer;g.bufferT=0;action(key)}
}
function actVertical(k){
 if(k==='hook'){takeRing();return}
 if(k!=='w'&&k!=='s')return;
 if(g.cam<.001&&g.action==='w'){
  if(k==='s'){
   g.hook=null;g.vy=-9;g.dives=true;g.bufferT=0;sound(340,.1,'sine',.035,100)
  }else if(!g.dives&&!g.hook&&g.jumps===1&&g.age>.045){
   g.vy=Math.sqrt(16.48*Math.max(.32,1.54-g.lift));g.jumps=2;g.hop=.28;g.bufferT=0;
   sound(480,.19,'triangle',.04,1050)
  }
  return
 }
 if(g.action){
  if(g.age>.68){g.buffer=k;g.bufferT=.34}
  return
 }
 g.action=k;g.age=0;
 if(k==='w'){g.vy=4.1;g.jumps=1;g.dives=false;sound(275,.21,'sine',.07,630)}
 else sound(195,.23,'triangle',.04,76)
}
function bindHook(){
 const b=$('hook');
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);action('hook')};
 b.onclick=e=>{if(e.detail===0)action('hook')};
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=releaseRing;
 window.addEventListener('keyup',e=>{if(e.code==='Space')releaseRing()});
}
function showTricks(){
 const on=g.cam<.001,ready=!!readyRing(),swing=!!g.hook;
 const b=$('hook');b.hidden=!on;b.classList.toggle('lit',ready||swing);
 b.setAttribute('aria-disabled',String(!ready&&!swing));
 b.lastElementChild.textContent=swing?'松开':'钩爪';
 $('deskhelp').classList.toggle('lit',ready);
 const jumping=on&&g.action==='w';
 document.querySelector('[data-dir=w] span').textContent=jumping&&g.jumps===1&&!g.dives?'二段跳':'跳跃';
 document.querySelector('[data-dir=s] span').textContent=jumping?'下落':'滑行';
}
