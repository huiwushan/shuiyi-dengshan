
'use strict';
const rnd=n=>{const a=Math.sin(n*167.713+51.29)*16353.472;return a-Math.floor(a)};

class MountainView{
 constructor(canvas){
  this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:false});
  this.bg=new Image();this.bg.src='peaks.webp';
  this.hazards=new Image();
  this.rims=new Map();
  this.hazards.onload=()=>this.prepareRims();
  this.hazards.src='objects.webp';
  this.skyline=new Image();this.skyline.src='city.webp';this.forest=new Image();this.forest.src='forest.webp';
  const grit=document.createElement('canvas');grit.width=grit.height=192;
  const ctx=grit.getContext('2d'),pixels=ctx.createImageData(192,192);
  for(let i=0;i<pixels.data.length;i+=4){
   pixels.data.fill(rnd(i)>.5?255:0,i,i+3);
   pixels.data[i+3]=Math.floor(24*rnd(i+1))
  }
  ctx.putImageData(pixels,0,0);this.grit=this.c.createPattern(grit,'repeat');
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
 sprite(kind,x,y,w,h,flip=false){
  if(!this.forest.naturalWidth||w<2||h<2||x+w*.55<0||x-w*.55>this.w||y<0||y-h>this.h)return;
  const c=this.c,ice=this.winter;
  const box=kind==='tree'?(ice?[28,628,367,615]:[32,0,362,624]):
   kind==='rock'?(ice?[402,874,425,370]:[410,284,416,341]):
   (ice?[831,897,419,347]:[831,302,419,322]);
  if(kind==='tree')w*=.76;
  c.save();c.translate(x,y);if(flip)c.scale(-1,1);
  this.oval(0,0,w*.43,h*.05,'#1c160d5c');
  c.drawImage(this.forest,...box,-w/2,-h,w,h);c.restore()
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
  }
  c.restore()
 }
 city(g,t,fade){
  if(!fade||!this.skyline.naturalWidth)return;
  const c=this.c,w=this.w,h=this.h;
  const theta=(lapAt(g.m)/LAP)*Math.PI*2;
  const H=Math.max(h*1.12,w*.72),W=H*2;
  c.save();c.globalAlpha=fade;
  c.drawImage(this.skyline,(w-W)*(.5-.43*Math.cos(theta)),(h-H)*(.44+.13*Math.sin(theta)),W,H);
  c.fillStyle=this.gradient(0,h,'#001a360f','#ffeab510','#1120307d');c.fillRect(0,0,w,h);
  c.restore()
 }
 crystal(x,y,r,t){
  const c=this.c;
  if(x<-r*2||x>this.w+r*2||y<-r*2||y>this.h+r*2)return;
  c.save();c.translate(x,y);r=clamp(5,r,22);
  c.scale(r/15,r/15);
  const f=reduceMotion.matches?0:Math.sin(t*4.6);
  this.oval(0,0,23+f,23+f,'#51f4ff45');
  this.poly([[0,-22],[16,0],[0,22],[-16,0]],'#112c53');
  this.poly([[0,-20],[14,0],[0,20],[-14,0]],'#deffff');
  this.poly([[0,-17],[11,0],[0,16],[-11,0]],'#44deff');
  this.poly([[0,-17],[1,0],[-11,0]],'#fbffff');
  this.poly([[1,0],[11,0],[0,16]],'#4167d9');
  this.poly([[1,0],[-11,0],[0,16]],'#0fabc7');
  this.sparkle(8,-10,4+f,'#fffdd6');c.restore()
 }
 skyEffect(g,t){
  if(!g.theme)return;
  const c=this.c,w=this.w,h=this.h,mode=g.theme;
  const sunset=mode==='sunset',frost=mode==='frost',purple=mode==='violet';
  c.save();
  const colors=sunset?['#6d123876','#ff6c244d','#ffbc3e00']:
   frost?['#2d669555','#6ce4e424','#fffed700']:purple?['#210638a1','#9852de46','#cc87f500']:
    ['#04373ed9','#06777c48','#55e3af00'];
  c.fillStyle=this.gradient(0,h*.77,...colors);c.fillRect(0,0,w,h*.78);
  const time=reduceMotion.matches?1:t;
  if(!sunset){
   c.globalAlpha=frost?.18:.27;
   const ink=purple?'#ccb3ff':'#6dffe6';
   for(let j=0;j<3;j++){
    const y=h*(.14+.033*j),wiggle=Math.sin(.45*time+2*j);
    const start=y+h*.05*wiggle;
    for(let band=0;band<5;band++){
     const drop=band*h*.005;
     c.beginPath();c.moveTo(0,start-drop);
     c.bezierCurveTo(.38*w,y-h*.13-drop,.52*w,y+h*.15-drop,w,start-h*.03-drop);
     c.lineTo(w,0);c.lineTo(0,0);c.closePath();
     c.fillStyle=this.gradient(0,start+h*.07,ink+'00',ink+'0e',ink+'57');c.fill();
    }
   }
  }
  for(let i=0;i<34;i++){
   const x=((rnd(i+11)+.009*time*(.45+rnd(i)))%1)*w;
   const y=(.07+.46*rnd(i+37)+.012*Math.sin(time+i))*h;
   c.globalAlpha=.38+.3*Math.cos(time*1.9+i);
   const r=1+2*rnd(i);
   if(i%6===0)this.sparkle(x,y,r*1.7,'#faffed');
   else this.oval(x,y,r,r,sunset?'#ffdf90':purple?'#ffabe8':'#9fffeb')
  }
  c.restore()
 }
 tide(g,px,floor,size,scale,dir,t){
  const c=this.c,w=this.w,h=this.h;
  const gap=Math.max(0,g.chaseGap);
  const local=dir>0?px:w-px;
  const danger=clamp(0,1-gap/50,1),front=Math.max(local-scale*gap,Math.min(w*.08,local*.45)*danger);
  const time=reduceMotion.matches?1:t;
  c.save();
  if(dir<0){c.translate(w,0);c.scale(-1,1)}
  const edge=c.createLinearGradient(0,0,front+w*.09,0);
  edge.addColorStop(0,'#490e41');edge.addColorStop(1,'#91263e00');
  c.globalAlpha=.18+danger*.52;
  c.fillStyle=edge;c.fillRect(0,0,front+w*.09,h);
  for(let k=2;k>=0;k--){
   const base=front-size*k*.22;
   c.beginPath();c.moveTo(-w*.25,-5);
   for(let j=0;j<=40;j++){
    const y=(j/40)*(h+12)-6;
    const fade=Math.min(1,Math.abs(y-floor+size*.5)/size);
    const x=base+size*(Math.sin(j*.62+time*3+k)*.1+Math.sin(j*1.3-time*4)*.045)*fade;
    c.lineTo(x,y);
   }
   c.lineTo(-w*.25,h+5);c.closePath();
   c.globalAlpha=(.43+danger*.57)/(1+k*.6);
   c.fillStyle=k?'#522143':'#141528';c.fill();
   c.strokeStyle=k?'#ef6362':'#ff9b64';c.lineWidth=k?2:3;c.stroke();
  }
  if(!reduceMotion.matches)for(let i=0;i<16;i++){
   const p=(rnd(i+5)+t*.84)%1,x=front+size*.38*p,y=h*rnd(i+20)-size*.14*p;
   c.globalAlpha=danger*(1-p);this.oval(x,y,1.5,2.2,'#ffb563');
  }
  c.restore()
 }
 pacer(g,at,s,size){
  const point=ghostAtTime(g.time);
  if(!point||Math.abs(s-point.s)>32||point.s>=g.lapMeters)return;
  const c=this.c;
  c.save();
  for(let i=4;i>=0;i--){
   const sample=i?Rally.at(g.pacer,g.time*1000-i*45):point;
   if(!sample)continue;
   const [x,floor]=at(sample.s),y=floor-size*(sample.lift+.9);
   const r=clamp(8,size*.135,15);
   if(i){c.globalAlpha=.58-i*.11;this.oval(x,y,r*(.63-i*.085),r*(.63-i*.085),'#8cfff6');continue}
   c.globalAlpha=.74;
   this.oval(x,y,r*1.28,r*1.28,'#0b39499c');
   this.sparkle(x,y,r*1.13,'#71fff4');
   this.sparkle(x,y,r*.57,'#ffffff');
  }
  c.restore()
 }
 // The two high markers sit just above the deck. The low one fits under the pipe.
 sealTarget(x,y,r,t,low){
  const c=this.c;
  if(x< -2*r||x>this.w+2*r||y< -2*r||y>this.h+2*r)return;
  const glow=reduceMotion.matches?0:.5+.5*Math.sin(5*t);
  c.save();c.translate(x,y);c.scale(r/20,low?r/24:r/20);
  this.oval(0,0,27+glow*3,28+glow*3,'#fff28f4d');
  for(const [s,color] of [[25,'#3b2a20'],[22,'#fff6cb'],[19,'#ffb62d'],[16,'#104441']]){
   const q=s*.63;
   this.poly([[0,-s],[q,-q],[s,0],[q,q],[0,s],[-q,q],[-s,0],[-q,-q]],color);
  }
  this.sparkle(0,0,12,'#ffdb62');
  this.sparkle(13,-14,4+1.6*glow,'#fffdef');
  c.restore()
 }
 sparkle(x,y,r,color){
  const k=r*.27;
  this.poly([[x,y-r],[x+k,y-k],[x+r,y],[x+k,y+k],[x,y+r],[x-k,y+k],[x-r,y],[x-k,y-k]],color);
 }
 circuit(g,t,landscapeOnly=false){Harbor.draw(this,g,t,landscapeOnly)}
 // Only collision sprites receive a keyline. Stamp their own alpha into
 // a small offscreen mask once, leaving the scenery and the openings
 // under branches untouched. Works with loose files and the offline bundle.
 prepareRims(){
  const surface=(w,h)=>{
   const a=document.createElement('canvas');a.width=w;a.height=h;
   return a.getContext('2d',{willReadFrequently:true})
  };
  for(const [type,def] of Object.entries(HAZARDS)){
   if(type==='G'||type==='F')continue;
   const w=192,h=Math.round(w*def.crop[3]/def.crop[2]),pad=13;
   const mask=surface(w,h),plate=surface(w+2*pad,h+2*pad);
   mask.drawImage(this.hazards,...def.crop,0,0,w,h);
   // Suppress the faint painted ground shadow before growing the rim.
   mask.globalCompositeOperation='destination-in';
   mask.drawImage(mask.canvas,0,0);mask.drawImage(mask.canvas,0,0);
   mask.globalCompositeOperation='source-in';
   for(const [r,color] of [[12,'#0b142d'],[8,def.jump?'#ff661b':'#0082ff'],[5,def.jump?'#ffda42':'#53f7ff']]){
    mask.fillStyle=color;mask.fillRect(0,0,w,h);
    for(let i=0;i<16;i++){
     const a=i*Math.PI/8;
     plate.drawImage(mask.canvas,pad+Math.round(Math.cos(a)*r),pad+Math.round(Math.sin(a)*r))
    }
   }
   this.rims.set(type,{canvas:plate.canvas,dx:pad/w,dy:pad/h})
  }
 }
 marker(x,y,type,seconds){
  if(seconds>1.32||seconds<.015)return;
  const R=clamp(13,Math.min(this.h*.029,this.w*.045),22);
  Harbor.sign(this.c,clamp(1.45*R,x,this.w-1.45*R),Math.max(this.h*.245,y),R,HAZARDS[type].jump,seconds<=.82)
 }
 obstacle(type,x,y,wide,high,t,sec,flip,box=null){
  const c=this.c,def=HAZARDS[type];
  if(!def||!this.hazards.naturalWidth||type==='G')return;
  let height=high*def.ratio;
  const width=wide,rad=width*.46;
  if(box)height=high*box.height;
  else if(def.jump)height=Math.min(height,width*(type==='H'?.66:type==='L'?.62:.95));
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
  const rim=this.rims.get(type==='F'?'R':type);
  if(rim){
   const x=width*rim.dx,y=height*rim.dy;
   c.drawImage(rim.canvas,-width*.5-x,-height-y,width+2*x,height+2*y)
  }
  c.drawImage(this.hazards,...def.crop,-width*.5,-height,width,height);
  c.restore()
 }
 hero(g,x,y,h,back,socket,yaw=back,facing=1){
  const c=this.c,air=g.lift||0,duck=g.duck;
  const surface=back===0&&(g.onDeck||g.lift>0&&!g.dives&&g.cam===0)?City.below(g,lapAt(g.m),air):0;
  const below=air+.04>=surface?surface:0;
  const floor=y-h*below,clearance=Math.max(0,air-below);
  if(clearance<2.65)this.oval(x,floor+h*.008,h*(.35-.12*back)*(1-clearance*.35),h*.043,'#502c1b57');
  if(clearance<.05&&g.cam>.001)this.dust(x,floor,h,g);
  c.save();
  if(g.cam>.001&&(g.hop>0||g.land>0)){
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
  const feet=y-air*h*(1-.24*back);
  if(g.dream&&(g.dream.burst>0||g.dream.shields>0)){
   const hot=g.dream.burst>0;
   const X=x,Y=feet-h*(.49-duck*.2),r=h*(hot?.75:.67);
   c.save();
   const glow=c.createRadialGradient(X,Y,0,X,Y,r);
   glow.addColorStop(0,'#82fdec00');glow.addColorStop(.75,hot?'#ffb82917':'#58fff71a');
   glow.addColorStop(1,hot?'#ffb825bc':'#62e8ffc2');
   this.oval(X,Y,r,r,glow);c.strokeStyle=hot?'#fff7a3':'#acfff5';c.lineWidth=2;c.stroke();
   if(hot&&!reduceMotion.matches)for(let i=0;i<8;i++){
    const a=i*.785+g.time*4;
    this.sparkle(X+r*Math.cos(a),Y+r*Math.sin(a),h*.052,'#fff7a3');
   }
   c.restore()
  }
  if(g.previous!==g.portrait&&g.cut>0&&!reduceMotion.matches){
   const blend=eased((1.55-g.cut)/.76);
   c.save();c.globalAlpha*=1-blend;
   paintRunner(c,{...g,portrait:g.previous,cut:0},x-blend*h*.26,feet,h,back,air,duck);c.restore();
   c.globalAlpha*=blend;
  }
  paintRunner(c,g,x,feet,h,yaw,air,duck,socket,facing);
  c.restore()
 }
 chase(g){
  const {from,to,age,duration,opening}=g.scene;
  const c=this.c,w=this.w,h=this.h,f=Math.min(1,age/duration),pan=eased((f-.26)/.6);
  const unit=Math.min(w*.41,h*.49),floor=h*.77;
  const names=['蒋介石','小羊羊','灭霸'];
  c.save();c.fillStyle='#334d57';c.fillRect(0,0,w,h);
  const bg=this.bg,W=Math.max(w*1.3,2*h);
  if(bg.naturalWidth)c.drawImage(bg,0,0,1254,624,(w-W)*(.2+.29*f),0,W,h);
  c.fillStyle=this.gradient(0,h,'#051931bf','#001e3111','#051524c9');c.fillRect(0,0,w,h);
  for(let j=0;j<10;j++){
   const x=w*((j/9+2-age*.24)%1.1-.05);
   this.sprite('tree',x,floor,h*.29,h*(.26+.21*rnd(j)))
  }
  c.fillStyle=this.gradient(floor-9,h,'#d4af7c','#533a32','#0b1e28');c.fillRect(0,floor-9,w,h-floor+9);
  this.line(0,floor-9,w,floor-9,'#fee3aa',3);
  for(let i=0;i<18;i++){const x=w*((i/18+6-age*.87)%1);this.line(x,floor+12,x+w*.033,floor+12,'#ffeab688',4)}
  const player=(role,x,size,phase)=>{
   this.oval(x,floor,size*.4,size*.038,'#10182090');
   paintRunner(c,{...g,portrait:role,turn:0,step:age*11+phase,cut:0,action:'',hook:null,flow:0,skin:0},x,floor,size,0,0,0);
   if(x<40||x>w-40)return;
   c.font='bold '+Math.max(13,unit*.092)+'px sans-serif';c.textAlign='center';c.fillStyle='#091c2bde';
   c.beginPath();c.roundRect(x-39,floor-size-39,78,28,12);c.fill();
   c.fillStyle='#ffdf9e';c.fillText(names[role],x,floor-size-19)
  };
  const xa=opening?.15+.19*eased(f*2):.37-.52*pan;
  const xb=opening?.56+.22*eased(f):to===2?.72-.22*eased(f*2.8):.86-.36*pan;
  if(to===2){
   const x=w*xb,y=floor-unit*.55,r=unit*.68;
   const aura=c.createRadialGradient(x,y,0,x,y,r);aura.addColorStop(0,'#c4a5ffcd');aura.addColorStop(1,'#7337ff00');
   this.oval(x,y,r,r,aura);
   for(let j=0;j<24;j++){
    const p=(f+rnd(j))%1;
    this.oval(x+(rnd(j+41)-.5)*r*1.44,y+r*(.9-p*2),2,2,['#f9b743','#84fff3','#e0baff'][j%3])
   }
  }
  player(to,w*xb,unit*(opening?.72:to===2?1:.65+.35*pan),2);
  if(to!==2||f<.28)player(from,w*(to===2?.28-.58*eased(f/.28):xa),unit*(opening?1:1-.25*pan),0);
  c.textAlign='center';c.fillStyle='#fff8dc';c.shadowColor='#102235';c.shadowBlur=6;
  c.font='900 '+Math.min(34,w*.059,h*.06)+'px sans-serif';
  c.fillText(opening?'小羊羊，快追上蒋介石！':to===2&&f<.78?'诛仙台 · 灭霸登场':f<.52?'前方发现了'+names[to]+'！':'接下来，操控'+names[to],w*.5,h*.222);
  c.shadowBlur=0;
  if(!reduceMotion.matches){
   const sweep=eased((f-.81)/.19);
   if(sweep>0){
    c.fillStyle=this.gradient(0,h,'#d6ecf9','#fff1d7');
    c.globalAlpha=sweep;
    c.fillRect(0,0,w,h)
   }
  }
  c.restore()
 }
 draw(g,t){
  if(g.scene){this.chase(g);return}
  const c=this.c,w=this.w,h=this.h,q=g.cam;
  c.save();c.fillStyle='#f8e1ad';c.fillRect(0,0,w,h);
  if(g.stun>.64&&!reduceMotion.matches)c.translate(Math.sin(t*62)*(g.stun-.64)*9,0);
  if(q<=.08){this.circuit(g,t);c.restore();return}
  const snow=g.snow?1:biome(g.m);
  const turn=passAt(g.mode,g.m),bh=Math.max(h*1.02,w*.53)*(1+.042*turn.power),bw=Math.max(w*1.08,bh*1.83);
  const bx=clamp(w-bw,w*(.5+.155*(1-q)-(reduceMotion.matches?0:.028*g.flow))-bw*.5-7*g.x+.034*w*Math.sin(g.m*.007),0),by=-1;
  if(this.bg.naturalWidth){
   c.drawImage(this.bg,0,0,1254,624,bx,by,bw,bh);
   if(snow>0){c.save();c.globalAlpha=snow;c.drawImage(this.bg,0,629,1254,625,bx,by,bw,bh);c.restore()}
  }
  c.fillStyle=this.gradient(h*.35,h,'#88edff00',snow>.45?'#abdcff':'#a8efec');c.fillRect(0,h*.35,w,h*.65);
  if(q<1){
   c.save();c.globalAlpha=(1-q)*.77;
   c.fillStyle=this.gradient(h*.29,h*.8,'#d4faff00','#d2f8ffcb','#96dfef9c');c.fillRect(0,h*.29,w,h*.52);c.restore()
  }
  this.city(g,t,eased((.92-q)/.8));
  const {night,warm}=g.theme==='sunset'?{night:.15,warm:1}:g.theme==='frost'?{night:0,warm:0}:
   g.theme==='lagoon'||g.theme==='violet'?{night:.83,warm:0}:daylight(g.m);
  c.save();
  if(warm>.001){
   c.globalAlpha=warm*.68;
   c.fillStyle=this.gradient(0,h*.62,'#733274','#ff8156','#ffbf6733');
   c.fillRect(0,0,w,h)
  }
  if(night>.001){
   c.globalAlpha=night;
   c.fillStyle=this.gradient(0,h*.75,'#030924','#10194bee','#1d336c99','#29488455');
   c.fillRect(0,0,w,h);
   for(let i=1;i<86;i++){
    const x=rnd(i+43)*w,y=rnd(5*i)*h*.32,r=.5+rnd(i*9)*.95;
    this.oval(x,y,r,r,'#eaf7ffbc')
   }
   const x=w*.75,y=h*.225,r=Math.min(w,h)*.052;
   const glow=c.createRadialGradient(x,y,r,x,y,r*3);
   glow.addColorStop(0,'#b8ebff66');glow.addColorStop(1,'#7bbcff00');
   this.oval(x,y,3*r,3*r,glow);
   this.oval(x,y,r,r,'#f4fbff');
   for(const [dx,dy,s] of [[-.4,.35,.22],[-.54,-.11,.12],[.35,-.43,.15]])this.oval(x+dx*r,y+dy*r,r*s,r*s,'#deeefa')
  }
  c.restore();
  this.skyEffect(g,t);
  this.passage(g,false);
  const pose=this.trail(g,t);
  if(q<.49)this.transfer(g,t,q,pose);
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
  for(let i=0;q>.2&&i<(snow>.5?55:12);i++){
   if(snow>.5){this.oval((rnd(i*6.4)*w+Math.sin(t+i)*h*.036),((rnd(i)+t*(.12+.04*rnd(i*18)))%1)*h,1.1+rnd(i*6)*1.7,1.9,'#ffffffc7');continue}
   const u=(t*(.048+i*.001)+rnd(i))%1;
   const x=w*(1-u),y=h*(rnd(i+.8)*.51+.21+Math.sin(i+u*9)*.064);
   c.save();c.translate(x,y);c.rotate(u*17+i);this.oval(0,0,h*.006,h*.0028,i%3?'#e98127ac':'#ffda7e');c.restore()
  }
  c.restore()
 }
 // One moving edge joins the chase projection and the new city view.
 transfer(g,t,q,pose){
  const {c,w,h}=this,u=eased((.49-q)/.41);
  if(reduceMotion.matches){
   if(u>=.5)this.circuit(g,t,true)
  }else{
   const east=lapAt(g.m)<0,cap=Math.min(w*.25,h*.31);
   const edge=(1-u)*(w+2*cap)-cap;
   const top=east?edge+cap*.5:w-edge-cap*.5,bottom=top-cap,far=east?w+1:-1;
   c.save();c.beginPath();c.moveTo(top,-1);c.lineTo(far,-1);
   c.lineTo(far,h+1);c.lineTo(bottom,h+1);c.closePath();c.clip();
   this.circuit(g,t,true);c.restore();
   this.line(top,0,bottom,h,'#101831',clamp(7,h/44,25));
   this.line(top,0,bottom,h,'#92fff1',clamp(3,h/98,9));
  }
  // No obstacles spawn in this interval. Draw one runner across the seam
  // rather than clipping a different pose out of each projection.
  this.hero(g,pose.px,pose.y,pose.size,eased((q-.16)/.32))
 }
 // Keep all three lanes in rear perspective. The change of view moves
 // the vanishing point and runner together, keeping the roadside intact.
 trail(g,t){
  const {c,w,h}=this,q=g.cam,snow=g.snow?1:biome(g.m);
  const lane=Math.min(h*.265,w*.213);
  const link=q<.77?Harbor.lens(this,g):null,weight=eased((.77-q)/.46);
  const align=(value,field)=>link?value+weight*(link[field]-value):value;
  const size=align(Math.min(h*.246,w*.35),'u');
  const px=align(w*.5,'px'),floor=align(h*(w<h?.81:.847),'floor');
  const vh=h*.315,bendOffset=g.x;
  const amplitude=Math.min(w*.046,h*.082);
  const project=(d,l=0)=>{
   const k=11/Math.max(2.3,11+d),u=lane*k;
   const bend=Math.sin((g.m+d)*.043)*amplitude*clamp(0,d/27,1);
   return {x:px+(l-bendOffset)*u+bend,y:vh+(floor-vh)*k,k,u,z:d}
  };
  const pt=(d,l,drop=0)=>{const a=project(d,l);return [a.x,a.y+drop*a.k]};
  const top=project(0,bendOffset),objects=[];
  const panel=(d,e,l,r,color)=>this.poly([pt(d,l),pt(d,r),pt(e,r),pt(e,l)],color);
  const slice=2.25,first=Math.floor((g.m-17)/slice),end=Math.ceil((g.m+74)/slice);
  this.winter=snow>.5;
  const tint=(a,b)=>'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*snow)).join(',')+')';
  const turf=tint([86,107,64],[197,242,255]),grassTop=tint([168,159,95],[247,254,255]);
  const pathColor=tint([145,124,102],[184,219,255]),light=tint([208,186,153],[224,246,255]);
  const asphalt=this.gradient(vh,h,light,pathColor,pathColor);
  const cliff=this.gradient(floor-h*.12,h,tint([236,126,48],[114,170,248]),tint([190,82,45],[74,109,209]),tint([107,50,64],[55,59,151]));
  const cliffLip=tint([61,153,61],[77,143,221]),cliffTop=tint([129,214,49],[157,202,253]);
  const visible=(d,e)=>e>=-7.8&&vh+(floor-vh)*(11/Math.max(2.3,11+e))<=h+lane;
  for(let j=end;j>=first;j--){
   const d=j*slice-g.m,e=d+slice;
   if(!visible(d,e))continue;
   for(const s of [-1,1]){
    const a=pt(e,s*2.04),b=pt(d-.026,s*2.04);
    const drop=size*(.17+.065*rnd(j));
    const lip=pt(d,s*2.04,drop),far=pt(e,s*2.04,drop);
    this.poly([a,b,[b[0],h*2],[a[0],h*2]],cliff);
    this.poly([a,b,lip,far],'#6024654d');
    this.poly([a,b,pt(d,s*2.04,drop*.68),pt(e,s*2.04,drop*.68)],cliffLip);
    this.poly([a,b,pt(d,s*2.04,drop*.29),pt(e,s*2.04,drop*.29)],cliffTop);
   }
  }
  for(let j=end;j>=first;j--){
   const d=j*slice-g.m,e=d+slice;
   if(!visible(d,e))continue;
   panel(d-.036,e+.033,-2.07,2.07,turf);
   panel(d-.025,e+.022,-1.74,1.74,grassTop);
   panel(d-.016,e+.016,-1.56,1.56,asphalt);
   {
    panel(d,e,-1.56,1.56,this.grit);
    for(const side of [-1,1]){
     const verge=side*1.55;
     for(let layer=0;layer<4;layer++)panel(d,e,verge,verge-side*(.07+.09*layer),'#191f3220');
     if((j+(side===1?2:0))%6===0){
      const tip=side*(.22+rnd(j)*.46);
      this.poly([pt(d,verge),pt(d+.35,tip),pt(d+1,tip+side*.52),pt(d+1.35,verge)],'#0c203524')
     }
    }
   }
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

  // The near verge stays clear during lane changes.
  for(let j=Math.floor((g.m-14)/3);j<=(g.m+70)/3;j++){
   for(const s of [-1,1]){
    const n=j*16.5+s*23,d=j*3-g.m+rnd(n)*1.65;
    const p=project(d,s*1.94);
    if(p.z< -5.7||p.y>h+p.u||p.x< -2.4*p.u||p.x>w+2.4*p.u)continue;
    const alpha=.65+.35*eased(q/.78);
    const obj=(l,kind,ww,hh,drop,flip=false)=>{
     const a=project(d,l*s);
     this.sprite(kind,a.x,a.y+a.u*drop,ww*a.u,hh*a.u,flip)
    };
    objects.push([p.z+.001,()=>{
     c.save();c.globalAlpha*=alpha;
     const ht=2.1+1.25*rnd(n+6);
     if((j+(s===1?2:0))%7===0){
      obj(2.14,'rock',1.38,.58,.34,s===-1);
      obj(2.04,'tree',ht*.82,ht,.065,s<0)
     }else if(j%2===0)obj(2.08,'rock',1+rnd(n-5)*.7,.57+rnd(n-5)*.43,.14,s===1);
     if(j%6===3&&g.rows.every(r=>Math.abs(r.m-(g.m+d))>4)){
      const a=project(d,s*1.72);this.flag(a.x,a.y,a.u*1.15,t,s<0)
     }
     obj(1.88,'grass',.83,.49,.048,s===1);
     obj(2.02,'grass',.5+rnd(n+2)*.31,.41+rnd(n+2)*.17,.07,s<0);
     c.restore();
    }])
   }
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
    if(it.kind==='crystal')this.crystal(a.x,Y,r*1.21,v);
    else this.pickup(a.x,Y,r,bolt,v);
   }])
  }
  for(const row of g.rows){
   const d=row.m-g.m;if(d< -14||d>60)continue;
   for(let i=0;i<3;i++){
    const type=row.slots[i],def=HAZARDS[type];if(!def)continue;
    const a=project(d,i-1),{x,y,u,z,k}=a,high=size*k;
    if(z< -4.9||x< -high||x>w+high)continue;
    const wide=u*.95;
    const seconds=(d-1.2)/g.speed;
    if(type==='G'){
     const l=i-1-.485,r=i-1+.485,span=1;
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
     continue
    }
    objects.push([z,()=>{
     if(z<.25)c.globalAlpha*=Math.max(0,1+(z-.25)/2.3);
     this.obstacle(type,x,y+.018*high,wide,high,t,seconds,type==='P'?i===0:i===2)
    }])
   }
  }
  if(q>=.49)objects.push([-.0001,()=>this.hero(g,px,top.y,size,1)]);
  objects.sort((a,b)=>b[0]-a[0]);
  for(const [d,f] of objects){
   c.save();if(d>36)c.globalAlpha=Math.max(.17,1-(d-36)*.024);f();c.restore()
  }
  if(q<.49)return {px,y:top.y,size};
  const row=g.rows[g.row];
  if(row){
   const d=row.m-g.m,{x,y,u,k}=project(d,g.lane),type=row.slots[g.lane+1];
   if(type!=='.'){
    let guide=y-size*k*(HAZARDS[type].jump?.63:1.12)-h*.04;
    guide=Math.min(top.y-size-h*.05,guide);
    const seconds=(d-1.2)/g.speed;
    this.marker(x,guide,type,seconds)
   }
  }
 }
}


