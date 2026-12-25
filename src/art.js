
'use strict';
const rnd=n=>{const a=Math.sin(n*167.713+51.29)*16353.472;return a-Math.floor(a)};

class MountainView{
 constructor(canvas){
  this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:false});
  this.bg=new Image();this.bg.src='peaks.webp';
  this.hazards=new Image();this.hazards.src='objects.webp';
  this.art={};
 }
 resize(){
  const d=Math.min(window.devicePixelRatio||1,2,Math.sqrt(3200000/(innerWidth*innerHeight)));
  this.w=innerWidth;this.h=innerHeight;
  this.canvas.width=Math.round(innerWidth*d);this.canvas.height=Math.round(innerHeight*d);
  this.c.setTransform(d,0,0,d,0,0);this.c.lineJoin='round';this.c.lineCap='round'
 }
 poly(points,fill){
  const c=this.c;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=fill;c.fill()
 }
 line(x,y,a,b,color,size){const c=this.c;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineWidth=size;c.strokeStyle=color;c.stroke()}
 oval(x,y,a,b,fill){
  const c=this.c;c.fillStyle=fill;c.beginPath();c.ellipse(x,y,Math.abs(a),Math.abs(b),0,0,Math.PI*2);c.fill()
 }
 gradient(y,z,...colors){
  const l=this.c.createLinearGradient(0,y,0,z);colors.forEach((v,i)=>l.addColorStop(i/(colors.length-1),v));return l
 }
// Small cached cartoon silhouettes keep the road verges inexpensive on mobile.
 sprite(kind,x,y,w,h,flip=false){
  if(w<2||h<2||x+w*.55<0||x-w*.55>this.w||y<0||y-h>this.h)return;
  const key=kind+(this.winter?'I':'S');
  let picture=this.art[key];
  if(!picture){
   picture=this.art[key]=document.createElement('canvas');
   const N=kind==='tree'?420:196;
   picture.width=N;picture.height=N;
   const ctx=picture.getContext('2d'),ice=this.winter;
   ctx.scale(N/100,N/100);ctx.lineJoin='round';ctx.lineCap='round';
   const grad=(x,y,r,a,b,c)=>{
    const f=ctx.createRadialGradient(x,y,.1,x,y,r);f.addColorStop(0,a);f.addColorStop(.6,b);f.addColorStop(1,c);return f
   };
   const blob=(x,y,rx,ry,fill,stroke,l=1)=>{
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
    if(stroke){ctx.lineWidth=l;ctx.strokeStyle=stroke;ctx.stroke()}
   };
   const curve=(d,fill,stroke,l=1.3)=>{
    const p=new Path2D(d);ctx.fillStyle=fill;ctx.fill(p);if(stroke){ctx.lineWidth=l;ctx.strokeStyle=stroke;ctx.stroke(p)}
   };
   const bush=(x,y,r,light)=>{
    const pal=ice?['#ffffff','#caedff','#688beb']:light?['#f1ff7b','#88db20','#1c9936']:['#9af348','#20b45a','#047473'];
    blob(x,y,r,r*.84,grad(x-r*.28,y-r*.46,r*1.36,...pal));
    blob(x-r*.36,y-r*.53,r*.23,r*.087,'#ffffff50')
   };
   if(kind==='tree'){
    curve('M37 94 Q49 88 46 52 L43 31 L59 31 Q54 83 64 94 Z',grad(48,81,13,'#f59d4f','#ac5230','#64304b'),'#65304c',1);
    if(ice){
     for(const [x,y,k] of [[50,81,1],[50,58,.8],[50,36,.57]]){
      ctx.save();ctx.translate(x,y);ctx.scale(k,k);
      curve('M0 -62 Q-19 -28 -40 -10 Q-55 1 -18 -2 Q-2 12 17 0 Q57 3 38 -15 Q25 -24 0 -62',grad(-14,-29,43,'#66e5f1','#238bae','#384eaa'),'#3d59a7',2);
      curve('M0 -62 Q-14 -34 -36 -19 Q-46 -10 -22 -14 Q-9 -4 1 -11 Q12 -4 19 -14 Q51 -8 33 -23 Q16 -33 0 -62',grad(-7,-37,34,'#fffaff','#e8feff','#96bffd'));
      ctx.restore()
     }
    }else{
     for(const [x,y,r,v] of [[35,46,27,0],[61,46,29,0],[46,26,24,1],[74,35,20,1],[23,35,19,1],[53,23,24,1],[47,47,20,0],[12,49,11,0],[83,49,15,0],[36,34,18,1]])bush(x,y,r,v)
    }
    bush(42,93,8,0);bush(57,92,9,1);
   }else if(kind==='grass'){
    for(const [x,y,r,v] of [[23,67,20,0],[64,57,31,0],[39,49,30,1],[79,70,19,1],[48,70,24,0],[16,65,14,1]])bush(x,y,r,v);
    if(!ice)for(const [x,y] of [[23,60],[61,46],[70,65]]){
     for(let i=0;i<5;i++)blob(x+5*Math.cos(i*1.257),y+6*Math.sin(i*1.257),3.7,4.4,'#fffcd9');
     blob(x,y,3.7,4.4,'#ff9d1c')
    }
   }else{
    curve('M4 48 Q9 13 47 14 Q90 7 96 43 L76 87 Q54 103 24 81Z',grad(33,35,61,'#db947c','#995c61','#523450'),'#5b415b',1.6);
    for(const [x,y,r,v] of [[26,35,23,0],[58,30,32,1],[82,41,16,0],[41,45,24,1]])bush(x,y,r,v)
   }
  }
  const c=this.c;
  c.save();c.translate(x,y);if(flip)c.scale(-1,1);c.drawImage(picture,-w/2,-h,w,h);c.restore()
 }

 flag(x,y,size,t,flip=false){
  const d=flip?-1:1;
  this.line(x,y,x,y-size,'#552d17',size*.028);this.line(x-size*.009,y,x-size*.009,y-size,'#e7b565',size*.009);
  this.oval(x,y-size,size*.021,size*.022,'#ffd385');
  const f=y-size*.979,bend=Math.sin(5*t)*size*.033;
  this.poly([[x,f],[x+size*.18*d,f+.04*size],[x+size*.4*d,f+.086*size+bend],[x+size*.31*d,f+size*.139+bend],[x+size*.415*d,f+size*.18+bend],[x+size*.18*d,f+size*.19],[x,f+size*.153]],'#d23a14');
  this.poly([[x,f],[x+size*.18*d,f+.04*size],[x+size*.18*d,f+.19*size],[x,f+.153*size]],'#af2611')
 }
 dust(x,y,size,g){
  if(g.action==='w')return;
  for(let j=0;j<8;j++){
   const p=(g.m*.43+j*.13)%1;
   const xx=-(.12+p*.62)*(1-g.cam)+g.cam*.45*(rnd(j)-.5)*(1+p);
   const yy=p*(g.cam*.27-.19);
   const r=(.019+p*.049)*size;
   this.oval(x+xx*size,y+yy*size,r*1.35,r,'rgba(255,239,186,'+(.6-p*.6)+')')
  }
 }
 pickup(x,y,r,bolt,t){
  if(x< -2*r||x>this.w+2*r||y< -2*r||y>this.h+2*r)return;
  const c=this.c;c.save();c.translate(x,y);c.scale(r/18,r/18);
  if(bolt){
   c.rotate(.095*Math.sin(t*4));
   this.oval(0,0,28,28,'#99fff44d');this.oval(0,0,24,24,'#93fcf36b');
   this.poly([[0,-25],[21,-10],[21,10],[0,25],[-21,10],[-21,-10]],'#fffadd');
   this.poly([[0,-22],[18,-9],[18,9],[0,22],[-18,9],[-18,-9]],this.gradient(-19,19,'#23d5cf','#068587','#0a454f'));
   this.poly([[3,-16],[-12,3],[-2,3],[-6,16],[13,-5],[3,-5],[8,-16]],'#ffed62');
   this.line(-8,1,3,-13,'#fffec5',2)
  }else{
   const k=.77+.23*Math.cos(t*4.8);
   c.scale(k,1);
   this.oval(-1,1,19,20,'#9d4308');this.oval(0,0,18,18,'#fff28c');
   this.oval(0,0,16,16,this.gradient(-18,18,'#ffeb5a','#fbab13','#f58100'));
   this.oval(0,0,12.5,12.5,'#c66c07');this.oval(0,1,11.3,11.3,'#ffc22d');
   this.poly([[0,-7],[6.5,0],[0,7],[-6.5,0]],'#b35006');
   this.line(-12,-9,-6,-14,'#fffacd',2.5)
  }
  if(Math.sin(t*4)>.2){this.poly([[9,-21],[11,-14],[17,-12],[11,-11],[9,-4],[7,-11],[1,-12],[7,-14]],'#ffffdf')}
  c.restore()
 }
 // Stylized cloud banks pass in front of the mountain, leaving the runner visible.
 passage(g,front){
  const {power:p,f,side}=passAt(g.mode,g.m);if(p<.002)return;
  const c=this.c,w=this.w,h=this.h,sign=side?1:-1;
  c.save();
  if(!front){
   c.fillStyle=this.gradient(0,h,'#ddfdff00','#ebfdffad','#defaff75');
   c.globalAlpha=p;c.fillRect(0,0,w,h)
  }
  for(let i=0;i<(front?5:9);i++){
   const a=rnd(i*41+7),b=rnd(i*13+6);
   const width=w*(.42+.34*b),height=h*(.038+.058*a);
   let x=w*((i*.381+1.7-sign*f*(front?1.72:.73))%1.8-.4);
   const y=h*(front?(i%2?.04+.105*a:.92+.12*b):.27+.36*b)+Math.sin(f*3+i)*h*.038;
   c.globalAlpha=(front?.89:.53)*p;
   c.fillStyle=this.gradient(y-height,y+height,'#ffffff','#efffff','#a9e6ff68');
   c.beginPath();
   for(let j=-4;j<=4;j++){
    let r=height*(1-.04*j*j)*(.68+.5*rnd(i*35+j));
    c.moveTo(x+width*j*.092+width*.139,y);
    c.ellipse(x+width*j*.092,y,width*.139,r,0,0,Math.PI*2)
   }c.fill()
  }
  if(front){
   c.globalAlpha=p*.87;
   for(let i=0;i<12;i++){
    const x=w*((rnd(i*44)+2-sign*f*1.14)%1.5-.28);
    const y=h*(i%2?.105+rnd(i)*.16:.79+rnd(i)*.19);
    const d=w*(.08+.15*rnd(i+6))*sign;
    c.strokeStyle='#ffffffce';c.lineCap='round';c.lineWidth=h*.0025;
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+d*.54,y+h*.018,x+d,y-h*.014);c.stroke()
   }
   const size=clamp(14,w*.022,23),tw=size*6.3,ty=Math.max(96,h*.226);
   c.translate(w/2,ty-h*.038*(f-.5));c.font='bold '+size+'px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
   c.fillStyle='#103853dc';c.beginPath();c.roundRect(-tw/2,-size*1.03,tw,2*size,size);c.fill();
   c.strokeStyle='#fff1bc';c.lineWidth=1.5;c.stroke();
   c.fillStyle='#fff6d9';c.fillText(side?'横穿山腰':'重回山道',0,0);
   for(const x of [-1,1])this.oval(x*size*2.51,0,3,3,'#ffca46')
  }
  c.restore()
 }
 ring(g,row,x,y,px,base,size,t){
  const c=this.c,r=clamp(13,size*.151,27),active=g.hook?.row===row,lit=readyRing()===row||active;
  c.save();c.lineCap='round';
  if(active){
   const gripX=px+size*.18,gripY=base-(g.lift+1.035)*size;
   const a=eased(g.hook.age/.095);
   const ex=gripX+(x-gripX)*a,ey=gripY+(y-gripY)*a;
   this.line(gripX,gripY,ex,ey,'#532808',size*.044);
   this.line(gripX,gripY,ex,ey,'#ffdc62',size*.024);
   this.oval(ex,ey,size*.051,size*.051,'#fff5b4')
  }
  c.translate(x,y);
  if(lit){
   let glow=c.createRadialGradient(0,0,r*.38,0,0,r*2.5);
   glow.addColorStop(0,'#fffec6e6');glow.addColorStop(1,'#ffe95800');
   this.oval(0,0,r*2.5,r*2.5,glow);
   c.scale(1+.055*Math.sin(t*7),1+.055*Math.sin(t*7))
  }
  this.poly([[-r*.72,-r*.65],[-r*1.55,-r*1.18],[-r*1.32,-r*.55],[-r*1.55,-r*.36],[-r*.53,-r*.12]],'#e5592d');
  this.oval(0,0,r*1.1,r*1.1,'#673509');
  this.oval(0,-1,r*.95,r*.95,this.gradient(-r,r,'#fffdac','#ffcb1c','#fa6e07'));
  this.oval(0,0,r*.65,r*.65,'#7a4307');
  this.oval(0,1,r*.56,r*.56,lit?'#155c68':'#315675');
  this.line(0,-r*.31,0,r*.18,'#ffef9b',2.2);this.line(0,r*.18,r*.23,0,'#ffef9b',2.2);
  this.line(0,r*.18,-r*.23,0,'#ffef9b',2.2);
  if(lit&&!active){
   const fs=clamp(12,r*.76,16);c.font='bold '+fs+'px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
   const tag=this.w<780?'钩爪':'空格 · 钩爪',width=c.measureText(tag).width+18,dy=-r-fs*1.16;
   c.fillStyle='#553312ed';c.beginPath();c.roundRect(-width/2,dy-fs*.88,width,fs*1.76,fs*.8);c.fill();
   c.fillStyle='#fff0a9';c.fillText(tag,0,dy)
  }
  c.restore()
 }
 sideCue(x,y,jump,seconds){
  const c=this.c,ready=seconds<.92,fs=clamp(14,this.w*.029,19);
  const w=fs*3.45,h=fs*1.9;
  c.save();c.translate(clamp(w*.5+5,x,this.w-w*.5-5),Math.max(y,this.h*.24));
  c.globalAlpha*=clamp(0,(1.8-seconds)*6,1);
  c.fillStyle='#2333425e';c.beginPath();c.roundRect(-w/2,3-h/2,w,h,h/2);c.fill();
  c.fillStyle=jump?'#ea510e':'#006f8e';c.lineWidth=ready?3:1.7;c.strokeStyle=ready?'#fff6a6':'white';
  c.beginPath();c.roundRect(-w/2,-h/2,w,h,h/2);c.fill();c.stroke();
  c.fillStyle='white';c.font='bold '+fs+'px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(jump?'跳':'滑',fs*.56,0);
  c.translate(-fs*.58,0);c.lineCap='round';c.scale(fs/16,jump?fs/16:-fs/16);
  this.line(0,7,0,-7,'white',2.8);this.line(0,-7,-5,-1,'white',2.8);this.line(0,-7,5,-1,'white',2.8);
  c.restore()
 }
 marker(x,y,type,seconds,hit){
  if(seconds>.93||seconds<.015)return;
  const c=this.c,R=Math.max(15,Math.min(24,this.h*.032,this.w*.051)),s=HAZARDS[type].jump?1:-1;
  y=Math.max(this.h*.245,y);
  c.save();c.translate(clamp(R+3,x,this.w-R-3),y);
  const ready=seconds<=.9;
  c.scale(R/16,R/16);if(!ready){c.scale(.84,.84);c.globalAlpha=.78}
  this.oval(0,1.6,18,18,'#0b1d22a1');this.oval(0,0,17,17,'#fff9da');
  this.oval(0,0,15,15,s>0?'#fa5a11':'#0085a8');
  this.line(0,s*8,0,-s*8,'#fff9df',3.3);this.line(-6,-s,0,-s*8,'#fff9df',3.3);this.line(6,-s,0,-s*8,'#fff9df',3.3);
  if(ready){
   c.lineWidth=2.3;c.strokeStyle='#ffe192';c.beginPath();c.arc(0,0,19,-Math.PI/2,Math.PI*2*(seconds/.9)-Math.PI/2);c.stroke()
  }
  c.restore()
 }
 obstacle(type,x,y,wide,high,t,sec,flip){
  const c=this.c,def=HAZARDS[type];
  if(!def||!this.hazards.naturalWidth||type==='G')return;
  let height=high*def.ratio;
  const width=wide,rad=width*.46;
  if(def.jump)height=Math.min(height,width*(type==='H'?.66:type==='L'?.62:.95));
  c.save();c.translate(x,y);
  const shadow=c.createRadialGradient(0,0,.1,0,0,rad*1.22);
  shadow.addColorStop(0,'#251409b5');shadow.addColorStop(1,'#281a0d00');
  c.save();c.scale(1,.24);this.oval(0,0,rad*1.22,rad*1.22,shadow);c.restore();
  if(def.jump)this.oval(0,0,rad*.85,high*.045,'#2d1b1047');
  if(type==='F'){
   const drop=1-eased((1.82-sec)/.98),flicker=.6+Math.sin(t*17)*.33;
   c.save();c.globalAlpha*=Math.max(0,flicker);this.oval(0,0,rad,high*.096,'#ff3239');
   c.strokeStyle='#ffef55';c.lineWidth=Math.max(1.2,high*.013);c.stroke();c.restore();
   if(sec>1.87){c.restore();return}
   c.translate(0,-high*1.12*drop);
   c.rotate(drop*.76);
   if(sec>.59&&sec<1.02)for(let i=0;i<9;i++)this.oval((rnd(i)-.5)*wide*1.18,-high*rnd(i*5)*.17,high*.06,high*.04,'#ffefc588')
  }
  if(flip)c.scale(-1,1);
  c.drawImage(this.hazards,...def.crop,-width*.5,-height,width,height);
  c.restore()
 }
 hero(g,x,y,h,back){
  const c=this.c,u=g.action==='w'?Math.min(1,g.age/JUMP):0;
  const v=g.action==='s'?Math.min(1,g.age/DUCK):0;
  const air=g.lift||0,duck=Math.min(1,v*7,(1-v)*7);
  this.oval(x,y+h*.008,h*(.35-.12*back)*(1-air*.35),h*.043,'#502c1b57');
  if(air<.05)this.dust(x,y,h,g);c.save();
  if(g.hop>0||g.land>0){
   const k=g.hop>0?g.hop/.28:g.land/.17;
   c.save();c.globalAlpha=k;c.strokeStyle='#fffae1';c.lineWidth=2.7;
   c.beginPath();c.ellipse(x,y-air*h*.89,h*(.6-.39*k),h*(.125-.06*k),0,0,Math.PI*2);c.stroke();c.restore()
  }
  if(g.bonusFlash>0){
   c.save();c.globalAlpha=g.bonusFlash/.32;
   for(let i=0;i<7;i++){
    const v=i*6.28/7,r=h*(.76-g.bonusFlash);
    this.oval(x+r*Math.sin(v),y-h*(air+.55)+r*Math.cos(v),h*.032,h*.032,i%2?'#fff9de':'#ffe137')
   }c.restore()
  }
  if(g.shield>0){
   c.save();c.globalAlpha*=Math.min(1,g.shield*2);
   const radius=h*.69,glow=c.createRadialGradient(x,y-h*.49,0,x,y-h*.49,radius);
   glow.addColorStop(0,'#5cfee700');glow.addColorStop(.82,'#5cfee71a');glow.addColorStop(1,'#72ffffa0');
   this.oval(x,y-h*.49,radius,radius,glow);c.strokeStyle='#dbfffb';c.lineWidth=1.8;c.stroke();c.restore()
  }
  if(g.stun>0&&Math.sin(g.stun*57)>0)c.globalAlpha=.62;
  paintRunner(c,g,x,y-air*h*(1-.24*back),h,back,air,duck);
  c.restore()
 }
 draw(g,t){
  const c=this.c,w=this.w,h=this.h,q=g.cam;
  c.save();c.fillStyle='#f8e1ad';c.fillRect(0,0,w,h);
  if(g.stun>0)c.translate(Math.sin(t*74)*g.stun*5,Math.cos(t*83)*g.stun*4);
  const snow=g.mode==='endless'?biome(g.m):0;
  const turn=passAt(g.mode,g.m),bh=Math.max(h*1.02,w*.53)*(1+.042*turn.power),bw=Math.max(w*1.08,bh*1.83);
  const bx=clamp(w-bw,w*(.5+.155*(1-q))-bw*.34-7*g.x+.034*w*Math.sin(g.m*.007),0),by=-1;
  if(this.bg.naturalWidth){
   c.drawImage(this.bg,0,0,1254,624,bx,by,bw,bh);
   if(snow>0){c.save();c.globalAlpha=snow;c.drawImage(this.bg,0,629,1254,625,bx,by,bw,bh);c.restore()}
  }
  c.fillStyle=this.gradient(h*.35,h,'#88edff00',snow>.45?'#abdcff':'#a8efec');c.fillRect(0,h*.35,w,h*.65);
  if(q<1){
   c.save();c.globalAlpha=(1-q)*.77;
   c.fillStyle=this.gradient(h*.29,h*.8,'#d4faff00','#d2f8ffcb','#96dfef9c');c.fillRect(0,h*.29,w,h*.52);c.restore()
  }
  this.passage(g,false);
  this.trail(g,t);
  this.passage(g,true);
  if(g.rush>.01){
   c.save();c.globalAlpha=g.rush*.68;
   for(let i=0;i<22;i++){
    const f=(t*1.84+rnd(i*7))%1,z=rnd(i*34+4);
    const x=w*((i%2?.78:.05)+z*.17),y=h*f;
    const vx=(x-w*.5)*.29,vy=(y-h*.34)*.28;
    const X=x*q+(w*f)*(1-q),Y=y*q+(i%2?.24+.2*z:.84+z*.16)*h*(1-q);
    this.line(X,Y,X-vx*q+w*.075*(1-q),Y-vy*q,'#c7fff4',1.2+z*2.6)
   }
   c.restore()
  }
  for(let i=0;i<(snow>.5?55:12);i++){
   if(snow>.5){this.oval((rnd(i*6.4)*w+Math.sin(t+i)*h*.036),((rnd(i)+t*(.12+.04*rnd(i*18)))%1)*h,1.1+rnd(i*6)*1.7,1.9,'#ffffffc7');continue}
   const u=(t*(.048+i*.001)+rnd(i))%1;
   const x=w*(1-u),y=h*(rnd(i+.8)*.51+.21+Math.sin(i+u*9)*.064);
   c.save();c.translate(x,y);c.rotate(u*17+i);this.oval(0,0,h*.006,h*.0028,i%3?'#e98127ac':'#ffda7e');c.restore()
  }
  c.restore()
 }
 // The same uphill trail is projected through a rotating chase camera.
 // At yaw zero the view is orthographic. Perspective grows with yaw.
 trail(g,t){
  const c=this.c,w=this.w,h=this.h,q=g.cam,theta=q*Math.PI/2,S=Math.sin(theta),C=Math.cos(theta);
  const snow=g.mode==='endless'?biome(g.m):0;
  const mix=(a,b)=>a+(b-a)*q,scale=w/31,lane=Math.min(h*.265,w*.213);
  const sweep=passAt(g.mode,g.m).power;
  const size=mix(Math.min(h*.198,w*.243),Math.min(h*.246,w*.35))*(1-.105*sweep);
  const px=mix(w*.196,w*.5),floor=mix(h*(w<h?.723:.777),h*(w<h?.81:.847))-h*.028*sweep;
  const vh=h*.315,bendOffset=g.x*S;
  const project=(d,l=0)=>{
   l-=bendOffset;
   const z=(d-l*3.1*C)*S;
   const k=11/Math.max(2.3,11+z),u=lane*k;
   const bend=Math.sin((g.m+d)*.043)*Math.min(w*.046,h*.082)*Math.min(1,Math.max(d/27,0));
   const x=px+(d*scale*C+l*lane*S)*k+bend*S;
   const slope=(-d*h*.061/30+size*.021*Math.sin((g.m+d)*.16)+l*size*.04)*C;
   const y=vh+(floor-vh+slope)*k;
   return {x,y,k,u,z};
  };
  const pt=(d,l,drop=0)=>{const a=project(d,l);return [a.x,a.y+drop*a.k]};
  const top=project(0,bendOffset),objects=[];
  const panel=(d,e,l,r,color)=>this.poly([pt(d,l),pt(d,r),pt(e,r),pt(e,l)],color);
  const slice=2.25,first=Math.floor((g.m-17)/slice),end=Math.ceil((g.m+74)/slice);
  this.winter=snow>.5;
  const tint=(a,b)=>'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*snow)).join(',')+')';
  const turf=tint([124,213,60],[197,242,255]),grassTop=tint([197,242,73],[247,254,255]);
  const pathColor=tint([255,194,105],[184,219,255]),light=tint([255,214,132],[224,246,255]);
  const asphalt=this.gradient(vh,h,light,pathColor,pathColor);
  const cliff=this.gradient(floor-h*.12,h,tint([236,126,48],[114,170,248]),tint([190,82,45],[74,109,209]),tint([107,50,64],[55,59,151]));
  const visible=(d,e)=>{
   if(project(e).z< -7.8)return false;
   const a=project(d,2.2),b=project(e,-2.2);
   return !(b.x< -lane*1.65||a.x>w+lane*1.75||b.y>h+lane)
  };
  for(let j=end;j>=first;j--){
   const d=j*slice-g.m,e=d+slice;
   if(!visible(d,e))continue;
   for(const s of [-1,1]){
    if(s<0&&q<.01)continue;
    const a=pt(e,s*2.04),b=pt(d-.026,s*2.04);
    const drop=size*(.17+.065*rnd(j));
    const lip=pt(d,s*2.04,drop),far=pt(e,s*2.04,drop);
    this.poly([a,b,[b[0],h*2],[a[0],h*2]],cliff);
    this.poly([a,b,lip,far],'#6024654d');
    this.poly([a,b,pt(d,s*2.04,drop*.68),pt(e,s*2.04,drop*.68)],tint([61,153,61],[77,143,221]));
    this.poly([a,b,pt(d,s*2.04,drop*.29),pt(e,s*2.04,drop*.29)],tint([129,214,49],[157,202,253]));
    if(q<.34&&s===1){
     const z=project(d+.92,2.04);
     for(let n=0;n<3;n++){
      const L=scale*(.22+rnd(n+j)*.36);
      this.oval(z.x+scale*(rnd(j*4+n)*1.7-.9),z.y+size*(.31+rnd(j*7+n)*.7),L,L*.42,n%2?'#ffdb7c44':'#441a632a')
     }
    }
   }
  }
  for(let j=end;j>=first;j--){
   const d=j*slice-g.m,e=d+slice;
   if(!visible(d,e))continue;
   panel(d-.036,e+.033,-2.07,2.07,turf);
   panel(d-.025,e+.022,-1.74,1.74,grassTop);
   panel(d-.016,e+.016,-1.56,1.56,asphalt);
   for(const s of [-1,1]){
    panel(d-.015,e+.018,s*1.5,s*1.59,'#b54d5038');
    panel(d-.01,e+.01,s*1.46,s*1.493,'#fff2c4');
    if(j%2===0)panel(d+.18,e-.16,s*.478,s*.521,'#fff9d8c0');
    panel(d+.21,e-.22,s*1.665,s*1.72,'#ffffff75')
   }
   for(let n=0;n<5;n++){
    const seed=j*11.24+n*3.4,z=project(d+slice*rnd(seed),rnd(seed+1)*2.75-1.375);
    const rad=z.u*(.019+.055*rnd(seed+2));
    this.oval(z.x,z.y,rad,.22*rad,n%2?'#fffae85c':'#bb614220')
   }
   if(d>27)panel(d,e,-2.06,2.06,'rgba(221,254,255,'+Math.min(.62,(d-27)/79)+')')
  }

  // The near verge stays clear while the camera travels over it.
  for(let j=Math.floor((g.m-14)/3);j<=(g.m+70)/3;j++){
   for(const s of [-1,1]){
    const n=j*16.5+s*23,d=j*3-g.m+rnd(n)*1.65;
    const p=project(d,s*1.94);
    if(p.z< -5.7||p.y>h+p.u||p.x< -2.4*p.u||p.x>w+2.4*p.u)continue;
    const alpha=(s<0?.13+.87*S:eased((q-.56)/.39));
    const obj=(l,kind,ww,hh,drop,flip=false)=>{
     const a=project(d,l*s);
     this.sprite(kind,a.x,a.y+a.u*drop,ww*a.u,hh*a.u,flip)
    };
    objects.push([p.z+.001,()=>{
     c.save();c.globalAlpha*=alpha;
     const ht=(2.1+1.25*rnd(n+6))*(.68+.32*S);
     if((j+(s===1?2:0))%7===0&&g.rows.every(r=>q>.6||Math.abs(r.m-(g.m+d))>4.8)){
      if(q>0){c.save();c.globalAlpha*=S;obj(2.14,'rock',1.38,.58,.34,s===-1);c.restore()}
      obj(2.04,'tree',ht*.82,ht,.065,s<0)
     }else if(j%2===0&&q>0){
      c.save();c.globalAlpha*=S;obj(2.08,'rock',1+rnd(n-5)*.7,.57+rnd(n-5)*.43,.14,s===1);c.restore()
     }
     if(j%6===3&&(j<199||g.mode==='endless')&&g.rows.every(r=>Math.abs(r.m-(g.m+d))>4)){
      const a=project(d,s*1.72);this.flag(a.x,a.y,a.u*(.79+.36*S),t,s<0)
     }
     obj(1.88,'grass',.55+.28*S,.29+.2*S,.048,s===1);
     c.restore();
     if(q>.48){
      c.save();c.globalAlpha*=eased((q-.48)/.44)*(s<0?S:1);
      obj(2.02,'grass',.5+rnd(n+2)*.31,.21+rnd(n+2)*.17+.20*S,.26-.19*S,s<0);
      c.restore()
     }
    }])
   }
  }
  if(g.mode!=='endless'&&g.m>540){
   const d=600-g.m,a=project(d);
   objects.push([a.z+.005,()=>{
    const post=project(d,-1.55);
    this.flag(post.x,post.y,2.24*size*post.k,t,true);
    if(q>.98){
     const right=project(d,1.55);
     this.flag(right.x,right.y,2.24*size*right.k,t,false);
     this.line(post.x,post.y,right.x,right.y,'#fff4cd',a.u*.063);
     this.line(post.x,post.y-1.65*a.u,right.x,right.y-1.65*a.u,'#7d471b',a.u*.02);
     for(let j=-5;j<=5;j++){
      const X=a.x+j*a.u*.28,Y=a.y-1.65*a.u;
      this.poly([[X-.14*a.u,Y],[X+.14*a.u,Y],[X,Y+.28*a.u]],j%2?'#c43919':'#f2af41')
     }
    }
   }])
  }
  for(const it of g.drops){
   const d=it.m-g.m;
   if(it.gone||d< -1.4||d>48)continue;
   const a=project(d,it.l),bolt=it.kind==='bolt';
   const z=size*a.k;
   const r=Math.max(3.1,z*(bolt?.149:.105));
   if(a.x< -r*2||a.x>w+r*2)continue;
   objects.push([a.z,()=>{
    const v=t+it.m*.4;
    const Y=a.y-z*((it.level??(bolt?.50:.43))+.031*Math.sin(v*4));
    if(!it.bonus)this.oval(a.x,a.y,r*.86,r*.19,'#64411850');
    this.pickup(a.x,Y,r,bolt,v);
   }])
  }
  for(const row of g.rows){
   const d=row.m-g.m;if(d< -14||d>60)continue;
   for(let i=0;i<3;i++){
    const type=row.slots[i],def=HAZARDS[type];if(!def)continue;
    const a=project(d,i-1),{x,y,u,z,k}=a,high=size*k;
    if(z< -4.9||x< -high||x>w+high)continue;
    const wide=mix(high*(def.jump?1.02:1.32),u*.95);
    if(row.ring&&q<.04&&(!row.spent||g.hook?.row===row)&&d> -4&&d<31){
     const ringY=Math.max(top.y-size*2.79,h*.26,113);
     objects.push([z+.0002,()=>{c.globalAlpha*=1-eased(q/.04);this.ring(g,row,x,ringY,px,top.y,size,t)}])
    }
    const seconds=(d-1.2)/g.speed;
    if(type==='G'){
     const l=i-1-(q<.5?1.6:.485),r=i-1+(q<.5?1.6:.485);
     const span=mix(Math.min(3.4,Math.max(1.7,high*.42/scale)),1);
     panel(d-span,d+span,l,r,'#a944bd');
     panel(d-span,d+span*.74,l,r,'#321658');
     for(const s of [-1,1]){
      const edge=d+s*span;
      panel(edge-.125,edge+.125,l,r,'#ff6817');
      for(let n=0;n<5;n++){
       const xx=l+(r-l)*n/5;
       panel(edge-.14,edge+.14,xx,xx+(r-l)*.083,'#ffffda')
      }
     }
     if(q<.57){
      const a=pt(d-span,1.6),b=pt(d+span,1.6);
      this.poly([a,b,[b[0]-wide*.16,b[1]+high*.43],[a[0]+wide*.22,a[1]+high*.3]],'#4c267a');
      for(const p of [a,b]){
       const xx=p[0],yy=p[1];
       this.line(xx,yy,xx,yy-high*.31,'#922c18',high*.069);
       for(let m=0;m<3;m++)this.line(xx,yy-high*(.1*m),xx,yy-high*(.1*m+.072),m%2?'#fffcea':'#ff922f',high*.056);
       this.oval(xx,yy-high*.34,high*.052,high*.052,'#ff4d14');
       this.oval(xx,yy-high*.35,high*.03,high*.03,'#fff699')
      }
     }
     continue
    }
    objects.push([z,()=>{
     if(z<.25)c.globalAlpha*=Math.max(0,1+Math.min(0,z-.25)/2.3*S);
     const flip=type==='P'?i===0:i===2||q<.5;
     if(q<.09){
      c.shadowColor='#fffcea';c.shadowBlur=6;
      c.shadowOffsetY=-1
     }
     this.obstacle(type,x,y+.018*high,wide,high*(1+.072*(1-q)),t,seconds,flip)
    }])
   }
  }
  objects.push([-.0001,()=>this.hero(g,px,top.y,size,q)]);
  objects.sort((a,b)=>b[0]-a[0]);
  for(const [d,f] of objects){
   c.save();if(d>36)c.globalAlpha=Math.max(.17,1-(d-36)*.024);f();c.restore()
  }
  const row=g.rows[g.row];
  if(row){
   const d=row.m-g.m,{x,y,u,k}=project(d,g.lane),type=row.slots[g.lane+1];
   if(type!=='.'){
    let guide=y-size*k*(HAZARDS[type].jump?.63:1.12)-h*.04;
    if(q>.5)guide=Math.min(top.y-size-h*.05,guide);
    const seconds=(d-1.2)/g.speed;
    if(q<.02&&seconds>0&&seconds<1.8&&!g.hook&&g.action!==(HAZARDS[type].jump?'w':'s')){
     const jump=HAZARDS[type].jump;
     const lift=jump?1.05:1.25;
     this.sideCue(x,y-size*lift-((jump&&size>=115)?0:18),jump,seconds)
    }else if(q>=.02)this.marker(x,guide,type,seconds)
   }
  }
 }
}


