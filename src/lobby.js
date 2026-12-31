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
  const d=Math.min(devicePixelRatio,2,Math.sqrt(4100000/(w*h)));
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0)
 }

 function portrait(X,Y,W,H){
  const c=ctx;c.save();c.translate(X,Y);c.scale(W/960,H/540);
  const breath=1.9*Math.sin(t*2.55)+.65*Math.sin(t*5.1),wind=Math.sin(5*t);
  // Draw the jacket panel between the fixed collar, harness and moving shoulder.
  const fabric=c.createLinearGradient(412,188,466,260);
  fabric.addColorStop(0,'#15172a');fabric.addColorStop(.58,'#252838');fabric.addColorStop(1,'#070e21');
  c.beginPath();c.moveTo(411,197);c.bezierCurveTo(473,185-breath*2,486,180-breath,506,190);
  c.quadraticCurveTo(549,192,556,259);c.quadraticCurveTo(482,239-breath*3,411,197);c.fillStyle=fabric;c.fill();
  function curve(col,l,x,y,a,b,d,e,f,g){
   c.strokeStyle=col;c.lineWidth=l;c.beginPath();c.moveTo(x,y);c.bezierCurveTo(a,b,d,e,f,g);c.stroke()
  }
  curve('#555668',1,414,197,463,193-breath,493,173-breath*2,535,210);
  curve('#080c1b',7,464,204,489,196-breath,511,225-breath*2,550,241);
  c.save();c.globalCompositeOperation='lighter';c.shadowBlur=8;c.shadowColor='#00ddff';
  c.globalAlpha=.65+.26*Math.cos(4*t);
  curve('#17beff',2.8,404,276,510,214-breath*2,480,248-breath*4,555,260);
  curve('#00d9ff',1.9,414,200,445,183-breath*2,467,188-breath*2,496,188);
  c.restore();
  // The front seam rises with the chest, also visible on portrait screens.
  curve('#09142a',5,609,302,624,278-breath*2,621,251-breath,666,244);
  curve('#667581',1.1,609,302,624,278-breath*2,621,251-breath,666,244);
  curve('#080f1b',8,632,222,626,238,601-breath,260,610,288);
  curve('#00bddd',1.6,634,220,629,239,600-breath,258,609,285);
  // Backlit flyaway locks and rippling lapel.
  for(let i=0;i<6;i++){
   const b=Math.sin(6*t+i*.87);
   curve(i%2?'#ffad44':'#21121b',i%2?1.1:2.6,614-i*3,104+i*8,573,126+i*5,557,92+i*12+b*9,527-i*4,121+i*6+wind*6+b*7)
  }
  for(let i=0;i<2;i++)curve(i?'#171a27':'#eaa84f',i?9:12,419,171,379,138+wind*9,365,199+wind*7,320,177+9*Math.sin(t*7));
  const blink=Math.max(0,1-Math.abs(t%3.85-2.36)/.108);
  if(blink>.02){
   c.save();c.beginPath();c.rect(689,173,17,15);c.clip();
   curve('#d88050',blink*9,688,174+blink*5,698,172+blink*6,702,175+blink*5,706,176+blink*5);
   curve('#3b1914',1.6,689,174+blink*7,696,172+blink*10,703,174+blink*10,705,176+blink*6);c.restore()
  }
  c.save();c.globalCompositeOperation='screen';c.globalAlpha=.15+.52*Math.pow(Math.max(0,Math.sin(2.44*t)),8);
  curve('#97ffff',1.7,691,165,703,165,711,168,711,176);c.restore();
  for(let i=0;i<4;i++){
   const u=(.056*t+i*.304)%1;
   c.save();c.translate(u*1110-120,62+i*26+5*Math.sin(t*.63+i));c.scale(4,.43);
   const fog=c.createRadialGradient(0,0,0,0,0,40);fog.addColorStop(0,'#ffcb992e');fog.addColorStop(1,'#ffe5c000');
   c.fillStyle=fog;c.fillRect(-40,-40,80,80);c.restore()
  }
  c.restore()
 }
 function draw(now){
  id=requestAnimationFrame(draw);
  if(now-last<(Options.low()?32:15)||!w||!h)return;
  t+=Math.min(.06,(now-last)/1000);last=now;
  ctx.clearRect(0,0,w,h);
  const W=Math.max(w,h*16/9),H=W*9/16,X=(w-W)*(innerWidth<=innerHeight?.987:.91),Y=(h-H)*.32;
  portrait(X,Y,W,H);Spark.orbit(ctx,w,h,t);ctx.save();ctx.globalCompositeOperation="lighter";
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
  for(const [i,p] of motes.entries()){if(Options.low()&&i>=22)break;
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
 const toggle=document.createElement('button');
 toggle.style.cssText='position:absolute;right:4%;top:12%;z-index:8;border-radius:18px;background:#05203dd9;color:white;padding:8px 14px';
 ui.home.append(toggle);
 toggle.onclick=()=>{scores.showFx=scores.showFx===false;save();sync()};
 function sync(){
  toggle.hidden=!motion.matches;
  toggle.textContent=scores.showFx!==false?'关闭粒子动效':'开启粒子动效';
  cancelAnimationFrame(id);id=0;
  if(document.hidden||ui.home.hidden||!ui.panel.hidden||scores.showFx===false&&motion.matches){ctx.clearRect(0,0,w,h);return}
  resize();last=performance.now();id=requestAnimationFrame(draw)
 }
 const obs=new MutationObserver(sync);
 for(const el of [ui.home,ui.panel])obs.observe(el,{attributes:true,attributeFilter:['hidden']});
 addEventListener('resize',sync);document.addEventListener('visibilitychange',sync);motion.addEventListener('change',sync);sync()
})();
