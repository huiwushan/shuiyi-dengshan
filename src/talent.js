'use strict';
const Talent=(()=>{
 const names=['焚天','万物生长','灰雾降临','超频领域','逐风极境'],colors=['#ff713f','#baff76','#e7d8ff','#57eeff','#ffde91'];
 function cast(i){
  g.titleAt=g.time;g.ult=i;
  if(g.cam===0){
   if(i===0)g.carry=42;
   if(i===1){g.vine=lapAt(g.m)+4;g.vineUntil=g.time+4}
   if(i===2){g.phaseUntil=g.time+2.6;g.carry=38}
   if(i===3)g.autoAim=g.time+3.8;
   if(i===4){g.windUntil=g.time+2.5;g.carry=Math.max(33,g.speed)}
  }
  sound(180+55*i,.22,'triangle',.04,720);sound(540+i*40,.2,'sine',.034,980,.14)
 }
 function frame(v){
  const {c,w,h}=v;
  if(g.ult===0&&g.time-g.titleAt<1.2&&!reduceMotion.matches){c.save();for(let i=0;i<15;i++){const u=(g.time*3+i/15)%1;c.globalAlpha=.52*(1-u);v.line(w*(.3-u*.3),h*(.68+i*.009),w*.25,h*(.66+i*.009),i%2?'#ff7c15':'#ffe076',4)}c.restore()}
  if(g.time<g.phaseUntil){c.fillStyle='#bda7ff23';c.fillRect(0,0,w,h)}
  const t=(g.time-g.titleAt)/.6;if(!(t>=0&&t<1))return;
  const i=g.ult,s=Math.min(w/440,h/520,1.2),u=reduceMotion.matches?1:Math.min(1,t*6,(1-t)*6);
  c.save();c.textAlign='left';c.translate(w*.5-(1-u)*140,h*.27);c.scale(s,s);c.globalAlpha=u;
  const bg=c.createLinearGradient(-146,0,146,0);bg.addColorStop(0,colors[i]);bg.addColorStop(.4,'#15233e');bg.addColorStop(1,'#081427ed');
  v.poly([[-155,-42],[171,-42],[141,43],[-177,43]],bg);
  v.line(-177,42,140,42,colors[i],3);
  c.save();c.beginPath();c.rect(-150,-72,110,113);c.clip();portrait(c,i,-99,116,172,t*5,false);c.restore();
  c.fillStyle=colors[i];c.font='italic 900 29px sans-serif';c.fillText(names[i],-31,20);c.font='bold 14px sans-serif';c.fillStyle='white';c.fillText(squad[i],-30,-15);c.restore()
 }
 function portrait(c,i,x,y,H,t,win){
  const a={runner:i,portrait:1,step:t,turn:0,flow:0,skin:0,idle:win?.91:.12,twist:win?.05*Math.sin(t):0,waveWin:win};
  paintRunner(c,a,x,y,H,.2+.18*Math.sin(t*.27),0,0)
 }
 function animate(row){
  let last=0;
  function frame(n){
   if(!row.isConnected||ui.panel.hidden)return;
   if(n-last>(Options.low()?32:15)||!last){
    last=n;
    [...row.querySelectorAll('canvas')].forEach((cv,i)=>{
     const c=cv.getContext('2d');c.clearRect(0,0,cv.width,cv.height);c.save();
     const still=reduceMotion.matches&&scores.showFx===false,active=cv.parentNode.getAttribute('aria-pressed')==='true',t=still?.4:n*(active?.009:.002)+i;
     c.scale(cv.width/152,cv.height/246);if(Realms.art.naturalWidth){
      const x=627*(i%2)+2,y=418*Math.floor(i/2)+2;
      c.drawImage(Realms.art,x+140+Math.sin(t*.12)*28,y,252,414,0,0,152,246);
      c.fillStyle=active?'#05142739':'#03162e99';c.fillRect(0,0,152,246)
     }
     const glow=c.createRadialGradient(76,124,5,76,124,95);
     glow.addColorStop(0,colors[i]+'95');glow.addColorStop(1,colors[i]+'00');c.fillStyle=glow;c.fillRect(0,0,152,246);
     for(let j=0;j<11;j++){c.fillStyle=colors[i];c.fillRect((j*61+Math.sin(t)*5)%146,225-((j*37+t*8)%204),3,7)}
     const time=still?0:n*.001;
     Spark.orbit(c,152,246,time,i,false);
     portrait(c,i,75,222,active?193:178,t,!active);
     Spark.orbit(c,152,246,time,i,true);c.restore()
    })
   }
   if(!reduceMotion.matches||scores.showFx!==false)requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
 }
 function podium(){
  if(g.drill||g.portrait!==1)return;
  const cv=document.createElement('canvas');cv.width=400;cv.height=236;cv.style='display:block;width:160px;max-height:13vh;object-fit:contain;margin:auto';
  $('body').prepend(cv);const c=cv.getContext('2d'),win=g.life>0,start=performance.now(),id=g.runner??4;
  function draw(n){
   if(!cv.isConnected||ui.panel.hidden)return;const t=reduceMotion.matches?1.5:(n-start)/1000;
   c.clearRect(0,0,400,236);const u=eased(t/.64);c.save();c.translate(196,215-(win?Math.max(0,34*Math.sin(Math.min(1,t/.72)*Math.PI)):0));
   if(!win)c.rotate(-1.32*u);
   portrait(c,id,0,0,181,t*6,win);c.restore();
   if(!reduceMotion.matches&&t<5)requestAnimationFrame(draw)
  }
  requestAnimationFrame(draw)
 }
 return {cast,frame,animate,podium,names}
})();
