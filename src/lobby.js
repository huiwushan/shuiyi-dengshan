'use strict';
(()=>{
 const box=document.getElementById('poster'),canvas=document.createElement('canvas');
 box.append(canvas);
 const ctx=canvas.getContext('2d'),motion=matchMedia('(prefers-reduced-motion: reduce)');
 let id=0,last=0,t=0,w=0,h=0;
 const leaf=new Path2D('M-10 0 L-5 -2 L-7 -6 L-2 -4 L0 -11 L2 -4 L7 -6 L5 -2 L10 0 L3 4 L1 4 L0 9 L-1 4 L-4 4 Z');
 const motes=Array.from({length:72},(_,i)=>({x:Math.random(),y:Math.random(),z:.32+Math.random()*.87,seed:i*1.38}));
 function resize(){
  w=box.clientWidth;h=box.clientHeight;
  if(!w||!h)return;
  const d=Math.min(devicePixelRatio,2,Math.sqrt(2400000/(w*h)));
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0)
 }
 function draw(now){
  id=requestAnimationFrame(draw);
  if(now-last<32||!w||!h)return;
  t+=Math.min(.06,(now-last)/1000);last=now;
  ctx.clearRect(0,0,w,h);
  const W=Math.max(w,h*16/9),H=W*9/16,X=(w-W)*(innerWidth<=innerHeight?.987:.91),Y=(h-H)*.32;
  ctx.save();ctx.globalCompositeOperation='lighter';
  const sun=ctx.createRadialGradient(X+W*.764,Y+H*.106,0,X+W*.764,Y+H*.106,H*.24);
  sun.addColorStop(0,'#ffbb5b70');sun.addColorStop(1,'#ff8a2600');
  ctx.globalAlpha=.55+.34*Math.sin(t*1.4);ctx.fillStyle=sun;ctx.fillRect(0,0,w,h);
  for(let i=0;i<4;i++){
   const u=(t*.35+i*.235)%1;
   ctx.globalAlpha=Math.sin(Math.PI*u)*.92;
   ctx.beginPath();
   for(let n=0;n<24;n++){
    const k=u-n*.005;
    if(innerWidth<=innerHeight)ctx.lineTo(w*(1.1-1.26*k),h*(.64+.24*k+.065*Math.sin(k*5)+.016*i));
    else ctx.lineTo(X+W*(.57-.6*k),Y+H*(.7+.26*k-.14*Math.sin(k*3.8)+.022*i))
   }
   ctx.lineWidth=i%2?1:2.5;ctx.strokeStyle='#7deaff';ctx.shadowBlur=9;ctx.shadowColor='#00bdff';ctx.stroke()
  }
  ctx.restore();
  // Wind ribbons follow the lower ridge, with a moving crest and sparks.
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(let i=0;i<3;i++){
   const head=(t*.55+i/3)%1,crest=1.35*head-.12;
   const height=u=>h*(.94-.34*u+.046*Math.sin(8*u-t*3+i*.6)+.023*i);
   const grad=ctx.createLinearGradient(w*(crest-.42),0,w*crest,0);
   grad.addColorStop(0,'#007fff00');grad.addColorStop(.86,'#00baff99');grad.addColorStop(1,'#e0ffff');
   ctx.globalAlpha=Math.sin(head*Math.PI);ctx.strokeStyle=grad;
   ctx.beginPath();for(let j=0;j<=50;j++){const u=crest-.42+j*.0084;ctx.lineTo(u*w,height(u))}
   ctx.shadowColor='#00aaff';ctx.shadowBlur=16;ctx.lineWidth=3;ctx.stroke();
   ctx.lineWidth=11;ctx.globalAlpha*=.17;ctx.stroke()
  }
  ctx.restore();
  for(const [i,p] of motes.entries()){
   const u=(p.x+t*.167*p.z)%1;
   const x=w*(1.08-1.16*u),y=h*(p.y+.06*Math.sin(1.54*t+p.seed)+u*.19-.1);
   ctx.save();ctx.translate(x,y);ctx.globalAlpha=Math.min(1,Math.sin(u*Math.PI)*2)*(.52+.4*Math.cos(p.seed+t*2)**2);
   if(i<14){
    ctx.rotate(t*p.z*2.1+p.seed);
    const k=p.z*Math.min(2.45,w/550+.7);
    ctx.scale(k*Math.sin(p.seed+t*2.6),k);ctx.fillStyle=i%3?'#ff7b19':'#ed4018';ctx.fill(leaf);
    ctx.strokeStyle='#ffe398';ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(0,5);ctx.stroke()
   }else{
    ctx.rotate(-.39);ctx.fillStyle=i%4?'#ffbc61':'#71edff';ctx.beginPath();ctx.ellipse(0,0,p.z*4,p.z*1.1,0,0,7);ctx.fill()
   }
   ctx.restore()
  }
 }
 function sync(){
  cancelAnimationFrame(id);id=0;
  if(document.hidden||ui.home.hidden||!ui.panel.hidden||motion.matches){ctx.clearRect(0,0,w,h);return}
  resize();last=performance.now();id=requestAnimationFrame(draw)
 }
 const obs=new MutationObserver(sync);
 for(const el of [ui.home,ui.panel])obs.observe(el,{attributes:true,attributeFilter:['hidden']});
 addEventListener('resize',sync);document.addEventListener('visibilitychange',sync);motion.addEventListener('change',sync);sync()
})();
