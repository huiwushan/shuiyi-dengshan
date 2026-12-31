
'use strict';
const rnd=n=>{const a=Math.sin(n*167.713+51.29)*16353.472;return a-Math.floor(a)};

class MountainView{
 constructor(canvas){
  this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:false});
  this.bg=new Image();this.bg.src='peaks.webp';
  this.hazards=new Image();this.hazards.src='objects.webp';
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
  const d=Math.min(Options.dpr(),Math.sqrt(4200000/(innerWidth*innerHeight)));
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
   const size=clamp(14,w*.022,23),tw=size*6.3,ty=Math.max(96,h*.226);
   c.translate(w/2,ty-h*.038*(f-.5));c.font='bold '+size+'px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
   c.fillStyle='#103853dc';c.beginPath();c.roundRect(-tw/2,-size*1.03,tw,2*size,size);c.fill();
   c.strokeStyle='#fff1bc';c.lineWidth=1.5;c.stroke();
   c.fillStyle='#fff6d9';c.fillText(side?'城市环线':'重回山道',0,0);
   for(const x of [-1,1])this.oval(x*size*2.51,0,3,3,'#ffca46')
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
 raceStrip(g){
  const p=g.pack;if(!p||!p.order.length||performance.now()<g.goAt)return;
  const c=this.c,w=this.w,h=this.h,small=w<600;
  const me=p.order.find(o=>o.slot===p.my);if(!me)return;
  const gap=o=>Math.max(0,(p.order[0].d-o.d)*STRETCH);
  const limit=p.knock?p.limit:Math.max(90,gap(p.order.at(-1)));
  const W=Math.min(290,w-(small?146:260)),x=small?14:(w-W)*.5,y=h<500?h-50:small?Math.max(86,h*.135):81;
  if(W<124)return;
  const danger=p.warning>0,hot=p.knock&&!p.protected;
  c.save();
  if(danger){
   const rim=c.createLinearGradient(0,0,w,0);
   rim.addColorStop(0,'#ff542679');rim.addColorStop(.09,'#ff532300');rim.addColorStop(.91,'#ff532300');rim.addColorStop(1,'#ff542679');
   c.fillStyle=rim;c.fillRect(0,0,w,h)
  }
  c.translate(x,y);c.fillStyle='#061728e6';c.beginPath();c.roundRect(0,0,W,43,10);c.fill();
  const edge=danger?'#ffca42':hot?'#ffca72':'#78e9ec';
  c.font='bold 12px sans-serif';c.fillStyle=edge;
  c.textAlign='left';c.fillText(hot?'淘汰线 '+limit+'m':p.knock?'起跑保护':'相对距离',10,15);
  c.textAlign='right';c.fillStyle='#fff5db';
  c.fillText(danger?'追回 '+(Math.floor(gap(me)-limit)+1)+'m':me===p.order[0]?'领跑 P'+(p.my+1):'落后 '+Math.round(gap(me))+'m',W-10,15);
  this.line(14,30,W-14,30,'#507087',3);
  this.line(14,22,14,38,edge,2);
  for(const o of [...p.order.filter(o=>o!==me),me]){
   const xx=W-14-(W-28)*Math.min(1,gap(o)/limit),mine=o===me;
   this.oval(xx,30,mine?8:7,mine?8:7,mine?'#ffe094':'#89dafa');
   c.fillStyle='#0a2542';c.textAlign='center';c.font='bold 11px sans-serif';c.fillText(o.slot+1,xx,34)
  }
  c.restore()
 }
 trackMap(g){
  if(g.cam>.01)return;
  const c=this.c,w=this.w,h=this.h,d=clamp(0,lapAt(g.m),LAP);
  c.save();c.translate(w-62,h<500?h*.36:h*.16);
  c.fillStyle='#061820bf';c.beginPath();c.roundRect(-52,-22,104,49,12);c.fill();
  const point=m=>{const [x,y]=coursePoint(m);return [x*.1775,y*3.35-13]};
  for(let i=0;i<LAP;i+=2)this.line(...point(i),...point(i+2),i<d?'#ffcf68':'#91b1c2',2.8);
  for(const i of [0,240,720])this.oval(...point(i),3,3,'white');
  if(g.pack)for(const o of g.others)if(!o.done)this.oval(...point(o.d),3.6,3.6,'#68deff');
  this.oval(...point(d),5,5,'#ff6728');this.oval(...point(d),2,2,'white');
  c.font='bold 11px sans-serif';c.textAlign='center';c.fillStyle='white';
  c.fillText(Math.floor(d*STRETCH)+' / 1440 m',0,23);c.restore()
 }
 circuit(g,t){
  const c=this.c,w=this.w,h=this.h,s=lapAt(g.m),base=g.m-s*STRETCH;
  const zoom=g.runStats?.zoom||1,pos=Routes.path(g.tunnel,s),scale=zoom*STRETCH*w/(w<h?36:55),size=zoom*Math.min(h*.116,w*.151);
  const turn=eased((s-198)/84)-eased((s-678)/84);
  const dir=s>=240&&s<720?-1:1;
  const towerCam=eased((s-683)/22)-eased((s-744)/20);
  const zone=!g.tunnel&&Routes.lifts().find(z=>s>z.a-17&&s<z.b+17);
  const focus=zone?eased((s-zone.a+17)/17)-eased((s-zone.b)/17):0;
  let px=w*(.24+.52*turn)*(1-towerCam)+(w*.5+(pos[0]+222)*scale)*towerCam-dir*scale*1.6*(g.recoil>0?Math.sin(g.recoil/.24*Math.PI):0);
  if(zone)px+=(w*.5+(pos[0]-coursePoint(zone.a)[0]-zone.dir*3.6)*scale-px)*focus;
  const inTower=eased((s-683)/22)-eased((s-744)/20);
  const shake=reduceMotion.matches?0:Math.max(0,1-(g.time-(g.runStats?.land??-10))*6);
  const floor=shake*3*Math.sin(g.time*87)+h*(w<h?.70:.765)+size*(.14*g.rise+.27*(pos[1]-(towerHeight()*turn)))*(1-inTower)-inTower*h*.09;
  const project=([x,y])=>[px+(x-pos[0])*scale,floor+(y-pos[1])*size],at=m=>project(coursePoint(m));
  if(g.port)PortCourse.draw(this,pos[0]*scale,s,t);
  if(g.canal){
   c.save();c.fillStyle=this.gradient(0,h,'#2b12636b','#ee678354','#146c91d9');c.fillRect(0,0,w,h);
   for(let i=0;i<13;i++){
    const x=((i*w/9-pos[0]*scale*.36)%(w*1.35)+w*1.35)%(w*1.35)-w*.17;
    const y=h*(.55+.1*Math.sin(i*43));
    this.line(x,y,x,h,'#122d4d9c',9);
    this.line(x-w*.12,y+h*.21,x,y,'#ffe2a686',2);this.line(x,y,x+w*.12,y+h*.21,'#ffe2a686',2);
    this.oval(x,y,3,3,'#ffe8b2')
   }
   c.restore()
  }
  const sub=pos[1]>3;
  if(pos[1]>0&&!g.port&&g.track<3){
   c.save();c.globalAlpha=.72*eased(pos[1]/5);c.fillStyle='#09222e';c.fillRect(0,0,w,h);
   for(let j=-2;j<10;j++){
    const x=(j-(pos[0]/10%1))*w/6;
    this.line(x,0,x,h,'#192e38',w*.043);
    this.line(x,0,x,h,'#42606d',3);
    this.line(x,h*.35,x+w/6,h*.35,'#e29653',6)
   }c.restore()
  }
  Realms.backdrop(this,pos[0]*scale,t);
  c.save();if(g.tunnel)c.globalAlpha=.26;
  // Stations and direction markers are anchored to the same coordinates as the track.
  for(const [m,label] of [[14,'01  松岭站'],[84,'02  凌空桥'],[173,'03  东隧道'],[293,'04  地下河'],[410,'05  泵站'],[514,'06  回声谷'],[650,'07  地下西站'],[783,'08  西塔'],[855,'09  云台'],[932,'10  终点']]){
   const [x,y]=at(m);if(Math.abs(m-s)>60||x< -160||x>w+160)continue;
   const z=clamp(.72,size/72,1.3),color=m>=240&&m<720?'#75f6ff':'#ffd982';
   c.save();c.translate(x,y-size*3.14);c.scale(z,z);
   this.line(-50,0,-50,3.14*size/z,'#20374490',5);
   c.fillStyle='#102c40';c.beginPath();c.roundRect(-64,-18,128,36,5);c.fill();
   this.line(-61,-16,61,-16,color,3);c.fillStyle=color;c.font='bold 15px sans-serif';c.textAlign='center';
   const name=g.track>=3?Realms.data[g.track-3][7][[14,84,173,293,410,514,650,783,855,932].indexOf(m)]:g.port?({14:'云港站',84:'悬索桥',173:'灯塔弯',293:'码头',410:'集装箱区',514:'起重机',650:'西港口',783:'观景台',855:'空中廊桥',932:'终点'})[m]:g.canal?({14:'潮汐港',84:'跨海桥',173:'灯塔',293:'船坞',410:'潜流',514:'深水闸',650:'西堤',783:'观潮台',855:'云梯',932:'终点'})[m]:label;
   c.fillText(way(m)>0?name+'  →':'←  '+name,0,6);c.restore()
  }
  const steel=this.gradient(floor-size,floor+size,'#425561','#1b303e','#06111b');
  Routes.scenery(this,at,s,size);
  for(let m=Math.max(0,Math.floor(s)-76);m<Math.min(LAP,s+76);m++){
   if(m>=708&&m<744||Routes.lifts().some(z=>m>=z.a&&m<z.b))continue;
   if(g.event?.kind===4&&m>=260&&m<lapAt(g.event.start)+g.event.front/STRETCH)continue;
   const [x,y]=at(m),[X,Y]=at(m+1);
   if(x< -scale*2||x>w+scale*2||y< -size*2||y>h+size*3)continue;
   const sign=m>=240&&m<720?-1:1;
   const beam=bridge(base+m*STRETCH),nextBeam=bridge(base+(m+1)*STRETCH)||beam;
   this.poly([[x-sign,y],[X+sign,Y],[X+sign,Y+size*1.47],[x-sign,y+size*1.47]],steel);
   this.line(x,y,X,Y,'#182631',10);
   this.line(x,y,X,Y,m>=240&&m<720?'#6aebed':'#ffcd72',4);
   this.line(x,y+10,X,Y+10,'#688494',2);
   if(g.port&&Routes.deck(m)>0){
    const bottom=y+size*1.26;
    this.poly([[x-sign,y+12],[X+sign,Y+12],[X+sign,Y+size*1.26],[x-sign,bottom]],Math.floor(m/7)%2?'#a24c32':'#226385');
    this.line(x,y+16,x,bottom-3,'#132d4199',3);this.line(x+sign*2,y+16,x+sign*2,bottom-3,'#ffecd444',2)
   }else if(m%4===0){
    this.line(x,y+13,x,y+size*1.45,'#070f1b',5);
    this.line(x,y+15,x+sign*scale*3.6,y+size,'#72869155',5)
   }
   if(m%10===0&&Math.abs(m-s)<33){
    for(let i=0;i<3;i++){
     const u=x+sign*(i*6-6);
     this.line(u,y+17,u+sign*4,y+21,'#ffd481',2);
     this.line(u,y+25,u+sign*4,y+21,'#ffd481',2)
    }
   }
   if(beam){
    this.line(x-sign,y-size*beam+4,X+sign,Y-size*nextBeam+4,'#0b1d29',10);
    this.line(x-sign,y-size*beam,X+sign,Y-size*nextBeam,g.port?'#ff92ca':g.canal?'#ffba4d':'#62ffcc',4);
    if(m%4===0)this.line(x,y-size*beam+6,x,y,'#39556899',4)
   }
  }
  for(const gate of gates){
   if(Routes.nearWall(gate.d,5))continue;const d=gate.d-s;if(d<0||d>54)continue;
   const [x,y]=at(gate.d);if(x<0||x>w||y<0||y>h)continue;
   const secs=d*STRETCH/Math.max(g.speed,1),tight=secs-perfectWindow(gate.jump);
   const col=tight>=0&&tight<=.105?'#fff':gate.jump?'#ff8a22':'#32ceff';
   const gy=y-size*(gate.jump?.29:.91);
   c.save();c.globalAlpha=.82;this.line(x,gy-size*.21,x,gy+size*.21,col,6);
   if(d<29)this.sideCue(x,gy-size*.46,gate.jump,secs);c.restore()
  }
  if(s>645&&s<806){
   const [L,B]=at(708),[R,T]=at(744);
   c.save();
   c.fillStyle='#092137ba';c.fillRect(L-size*.3,T-size*1.1,R-L+size*.6,B-T+size*1.1);
   Spark.wall(this,L,T-size*.95,B+2,-1,size);
   Spark.wall(this,R,T,B-size*1.6,1,size)
   for(let i=0;i<g.tower;i++){
    const [x,y]=at(708+36*i/g.tower);
    for(let j=1;j<6;j++){
     const [u,v]=at(708+36*(i+j/6)/g.tower);
     this.oval(u,v-size*.46,3,3,i===(g.wall?.n||0)?'#ffe388':'#a5f2ee88')
    }
   }
   c.restore()
  }
  // A repeated gold chevron distinguishes springboards from ordinary platforms.
  for(const m of pads()){
   if(Math.abs(m-s)>47)continue;
   const [x,y]=at(m),[u,v]=at(m+5),len=Math.hypot(u-x,v-y);
   c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x));
   if(u<x)c.scale(1,-1);
   c.fillStyle='#3b251d';c.fillRect(0,-7,len,14);
   c.fillStyle='#ffac32';c.fillRect(0,-6,len,5);
   for(let j=0;j<5;j++)this.line(j*len/5,5,(j+.45)*len/5,1,'#ffda76',3);
   const pulse=reduceMotion.matches?0:Math.sin(t*5)*2;
   for(let j=0;j<2;j++){
    const Y=-14-9*j+pulse;
    c.shadowColor='#d96400';c.shadowBlur=5;
    this.line(len/2-10,Y,len/2,Y-6,'#ffe196',4);
    this.line(len/2+10,Y,len/2,Y-6,'#ffe196',4)
   }
   c.restore()
  }
  const [gateX,gateY]=at(0);
  if(Math.abs(gateX-px)<w&&gateY>0){
   const top=gateY-size*2.79;
   this.line(gateX,gateY,gateX,top,'#122638',8);
   this.line(gateX,gateY,gateX,top,'#ffe495',2);
   for(let i=0;i<8;i++)for(let j=0;j<3;j++){
    c.fillStyle=(i+j)%2?'#102334':'#fffcdf';c.fillRect(gateX+i*7,top+j*7,7,7)
   }
   c.fillStyle='#0c2239';c.fillRect(gateX,top+21,56,20);
   c.fillStyle='#ffd382';c.font='bold 12px sans-serif';c.textAlign='center';c.fillText(g.track>=3?courses[g.track]:g.port?'云港 03':g.canal?'潮汐 02':'云岭 01',gateX+28,top+36)
  }
  for(const item of g.drops){
   if(item.gone||Math.abs(item.m-g.m)>34)continue;
   const [x,y]=at((item.m-base)/STRETCH);this.pickup(x,y-size*(item.level??.43),size*.119,item.kind==='bolt',t+item.m)
  }
  c.restore();Routes.drawFork(this,at,s,size,project);
  if(g.classic&&!g.transfer)Crisis.drawCollapse(this,at,s,px,size,dir);
  Momentum.fx(this,at,px,floor,size,dir);
  if(g.online)for(const p of g.others||[]){
   if(p.done||Math.abs(p.d-s)>52||p.total!=null&&Math.abs(p.total-g.laps*960-s)>52)continue;
   const [X,Y]=p.lower?project(Routes.path(Routes.under(p.d),p.d)):at(p.d);
   c.save();c.translate(X,Y-p.y*size);c.globalAlpha=.77;
   c.textAlign='center';c.font='bold 13px sans-serif';c.fillStyle='#fff5c5';c.shadowColor='#142233';c.shadowBlur=4;
   c.fillText('P'+p.id+' '+squad[p.r],0,-size-10);
   c.scale(way(p.d)*p.face,1);
   paintRunner(c,{...g,pose:null,socket:null,runner:p.r,hook:null,step:p.step,wall:null,action:p.y?'w':'',flow:0,turn:0},0,0,size,0,p.y,p.duck);c.restore()
  }
  if(g.best&&g.started&&g.time-(g.lapStart||0)<g.best.time){
   const frames=g.best.frames,u=(g.time-(g.lapStart||0))*15,i=Math.min(frames.length-1,Math.floor(u)),a=frames[i],b=frames[i+1]||a;
   const read=k=>a[k]+(b[k]-a[k])*(u-i);
   const d=read(0),[X,Y]=a[8]?project(Routes.path(Routes.under(d),d)):at(d),lift=read(1);
   if(Math.abs(d-s)<60){
    c.save();c.translate(X,Y-size*lift);
    const dir=a[5]?(Routes.lifts().find(z=>d>=z.a&&d<z.b)?.dir||1)*(a[5]%2?1:-1):way(d)*a[3];c.scale(dir,1);
    c.globalAlpha=.47;c.shadowColor='#38faff';c.shadowBlur=7;
    paintRunner(c,{...g,fire:null,pose:null,socket:null,portrait:a[9]??1,runner:a[7]??g.best.runner,step:read(2),wall:a[5]?{n:a[5]-1,u:0}:null,hook:a[6]==null?null:{angle:a[6]},action:lift?'w':'',flow:0,skin:0},0,0,size,0,lift,read(4));
    c.globalAlpha=.88;this.line(-size*.22,0,size*.22,0,'#86ffff',3);
    this.poly([[-5,-size-12],[5,-size-12],[0,-size-6]],'#8efffa');c.restore()
   }
  }
  c.save();
  Crisis.rubble(this,at,size,floor);
  if(g.wall){
   if(g.shield>0||g.power?.guard){
    this.oval(px,floor-size*.48,size*.69,size*.69,'#69fff437');c.strokeStyle='#aafffb';c.lineWidth=2;c.stroke()
   }
   const face=wallDirection(g.wall.n);
   // Turn the hips just before contact so a buffered launch has no facing snap.
   const turnIn=g.wall.n===wallCount()-1?0:eased((g.wall.u-.55)/.26);
   c.translate(px,floor);c.scale(face*(turnIn<.5?1:-1)*(1-.29*Math.sin(Math.PI*turnIn)),1);
   c.rotate(-.1*Math.sin(Math.PI*g.wall.u));c.translate(-px,-floor);
   paintRunner(c,g,px,floor,size,0,0,0);c.restore();
   c.save();c.font='bold 15px sans-serif';c.textAlign='center';
   c.fillStyle='#071d30eb';c.beginPath();c.roundRect(w*.5-117,h*.24-21,234,36,12);c.fill();
   const next=Math.min(wallCount()-1,g.wall.n+Number(g.wall.moving));
   const ready=g.wall.queued,exit=g.wall.moving&&g.wall.n+1===wallCount();
   c.fillStyle=ready?'#80ffcf':'#ffeeae';
   c.fillText(exit?'即将出塔':(ready?'已预按  ':g.wall.moving?'提前按  ':'蹬墙  ')+(navigator.maxTouchPoints?(wallDirection(next)<0?'← 向左 + 跳跃':'向右 + 跳跃 →'):(wallDirection(next)<0?'W + A ←':'W + D →'))+'  '+(next+1)+'/'+wallCount(),w*.5,h*.24+2);c.restore();return
  }
  if(dir<0){c.translate(px*2,0);c.scale(-1,1)}
  this.ceiling(g,px,floor,size,scale);
  if(dir===1)this.slipstream(g,px,floor,size,scale);
  const lock=g.bump?eased(g.bump.age/.5)-eased((g.bump.age-1.2)/.52):g.transfer?.capture?eased(g.transfer.age/.94)-eased((g.transfer.age-4.16)/1.84):0;
  let pitch=0;
  if(!g.lift&&!g.hook){
   const a=at(s-.2),b=at(s+.2);
   const slope=g.pose?.form&&Number.isFinite(g.pose.bank)&&!g.bump&&!g.transfer?g.pose.bank:Math.atan2(b[1]-a[1],Math.abs(b[0]-a[0]));
   c.translate(px,floor);c.rotate(pitch=clamp(-1.15,slope,1.15)*(1-lock));c.translate(-px,-floor)
  }
  if(g.facing<0){c.translate(px*2,0);c.scale(-1,1)}
  if(g.chaseLead){
   const d=2.1+Math.min(30,w*.65/scale)*(1-eased(g.chaseLead.p));
   const sign=g.facing||1,ahead=g.tunnel?project(Routes.path(g.tunnel,s+d*sign)):at(s+d*sign);
   const dx=(ahead[0]-px)*dir,dy=ahead[1]-floor;
   const near=eased((g.chaseLead.p-.72)/.28);
   const u=sign*(dx*Math.cos(pitch)+dy*Math.sin(pitch)),v=dy*Math.cos(pitch)-dx*Math.sin(pitch);
   g.leadSpot={x:px+u*(1-near)+size*.61*near,y:floor+v*(1-near)-size*(g.onDeck?g.lift:0)*near,k:1}
  }
  if(Realms.field(s)&&g.lift>2.9&&!g.hook){c.translate(px,floor-size*(g.lift+.5));c.scale(1,-1);c.translate(-px,-floor+size*(g.lift+.5))}
  this.hero(g,px,floor,size,0);c.restore();
  if(!g.transfer&&(Math.abs(s-240)<34||Math.abs(s-720)<34)){
   c.save();c.fillStyle='#062234e8';c.beginPath();c.roundRect(w*.5-68,h*.27,136,30,12);c.fill();
   c.font='bold 15px sans-serif';c.textAlign='center';c.fillStyle='#ffe49d';c.fillText(s<480?'自动转弯':s<708?'前方蹬墙跳':'自动起跑 →',w*.5,h*.27+21);c.restore()
  }
 }
 deck(g,pt,first,end,slice,scale,size,fade){
  if(!fade)return;
  const c=this.c,h=this.h;c.save();c.globalAlpha=fade;
  const steel=this.gradient(h*.67,h,'#435378','#162643','#0c1632');
  for(let j=first;j<=end;j++){
   const d=j*slice-g.m,e=d+slice,a=pt(d,1.93),b=pt(e,1.93);
   if(a[0]>this.w+10||b[0]<-10)continue;
   const x=a[0],y=a[1],X=b[0],Y=b[1],k=Math.max(3,size*.052);
   this.poly([[x-1,y-k*2],[X+1,Y-k*2],[X+1,h],[x-1,h]],steel);
   this.line(x,y-k*2,X,Y-k*2,'#a06d43',k*1.3);
   this.line(x,y-k,X,Y-k,'#f3c984',k*.6);
   this.line(x,y+k,X,Y+k,'#101a39',k*2);
   this.line(x,y+k*2,X,Y+k*2,'#84d8ff',k*.4);
   const sector=Math.floor(((lapAt(j*slice)+540)%180)/60);
   this.line(x,y+k*3,x,h,'#111c37',3);
   if(sector===0){
    this.poly([[x,y+3*k],[X,Y+3*k],[X,h],[x,h]],j%8<4?'#774333':'#31535b');
    for(let i=0;i<6;i++){
     const f=i/6,xx=x+(X-x)*f,yy=y+(Y-y)*f;
     this.line(xx,yy+3*k,xx,h,'#0005',3);this.line(xx+2,yy+3*k,xx+2,h,'#fff3',1)
    }
    continue
   }
   if(sector===1){
    for(let i=0;i<4;i++){
     const dy=k*(5+5*i);
     this.line(x-1,y+dy,X+1,Y+dy,'#101623',4*k);
     this.line(x-1,y+dy,X+1,Y+dy,i===1?'#ae763b':'#506269',3.4*k);
     this.line(x-1,y+dy-k,X+1,Y+dy-k,'#e6faff88',.55*k);
     this.line(x,y+dy-2*k,x,y+dy+2*k,'#202d37',.85*k)
    }
    continue
   }
   for(let n=0;n<5;n++){
    const l=x+4,r=X-4,dy=k*(4+n*5);
    this.poly([[l,y+dy],[r,Y+dy],[r,Y+dy+k*4],[l,y+dy+k*4]],rnd(n+j*28)>.79?'#ecb468':'#233342');
    this.line(l,y+dy,r,Y+dy,'#97c8ff50',1.6)
   }
  }
  c.restore()
 }
 slipstream(g,px,base,size,scale){
  const c=this.c,flow=g.flow;
  if(flow<.03||g.cam>.1)return;
  c.save();
  if(!reduceMotion.matches){
   c.lineCap='round';
   for(let j=0;j<2;j++){
    for(let i=1;i<g.trace.length;i++){
     const point=k=>{
      const [m,lift]=g.trace[k];
      return [px+(m-g.m)*scale-size*.08,base-size*(lift+.57+j*.12)+Math.sin(k*.21+j)*size*.045]
     };
     const k=i/g.trace.length;
     c.globalAlpha=k*k*flow*.84;
     this.line(...point(i-1),...point(i),j?'#ffffff':'#6efaff',size*(j?.022:.047)*k)
    }
   }
   for(let i=0;i<18;i++){
    const v=(rnd(i+3)+g.m*(.053+rnd(i)*.049))%1;
    const x=this.w*(1.15-v*1.48),y=this.h*(i%2?.08+.26*rnd(i+8):.79+.2*rnd(i+12));
    const len=this.w*(.06+.13*rnd(i+23))*flow;
    c.globalAlpha=Math.sin(v*Math.PI)*.76*flow;
    this.line(x,y,x+len,y-len*(.02+.085*g.lean),'#f1feff',1.2+1.6*rnd(i))
   }
  }
  if(g.streak>0&&g.chain>1){
   const fs=clamp(14,size*.165,22);
   c.globalAlpha=Math.min(1,g.streak*5);c.font='italic 900 '+fs+'px "Microsoft YaHei",sans-serif';
   c.textAlign='center';c.lineWidth=4;c.lineJoin='round';c.strokeStyle='#19485a';c.fillStyle='#ffed82';
   const x=this.w*.72,y=Math.min(this.h*.52,base-size*1.45);
   c.strokeText('连荡 × '+g.chain,x,y);c.fillText('连荡 × '+g.chain,x,y)
  }
  c.restore()
 }
 ceiling(g,px,ground,size,scale){
  Routes.roof(this,px,ground,size,scale)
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
  if(seconds>1.12||seconds<.015)return;
  const c=this.c,R=Math.max(15,Math.min(24,this.h*.032,this.w*.051)),s=HAZARDS[type].jump?1:-1;
  y=Math.max(this.h*.245,y);
  c.save();c.translate(clamp(R+3,x,this.w-R-3),y);
  const windowTime=seconds-perfectWindow(s>0);
  if(windowTime>=0&&windowTime<=.105){c.strokeStyle='white';c.lineWidth=4;c.beginPath();c.arc(0,0,R+5,0,Math.PI*2);c.stroke()}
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
 // Build near-field materials once. Geometry and impact bounds stay in CSS pixels.
 detail(type,def){
  const cache=this.nearTextures??=new Map();
  if(cache.has(type))return cache.get(type);
  if(cache.size>=5)cache.delete(cache.keys().next().value);
  const tex=document.createElement('canvas'),[,,w,h]=def.crop;
  tex.width=w*2;tex.height=h*2;
  const c=tex.getContext('2d');c.imageSmoothingQuality='high';
  c.drawImage(this.hazards,...def.crop,0,0,tex.width,tex.height);
  c.scale(tex.width,tex.height);c.globalCompositeOperation='source-atop';
  function line(x,y,X,Y,color,thick=.004){
   c.strokeStyle=color;c.lineWidth=thick;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
  }
  function bolt(x,y){
   for(const [r,col] of [[.014,'#251609'],[.011,'#ccc3af'],[.007,'#544b43']]){
    c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
   }
   line(x-.005,y+.004,x+.005,y-.004,'#ede1c8')
  }
  if(type==='C'){
   for(const x of [.105,.88])for(const y of [.235,.85])bolt(x,y);
   for(let j=0;j<28;j++){const x=.18+rnd(j)*.62,y=.31+rnd(j+9)*.4;line(x,y,x+.003,y+.06,'#ffe1ae40',.002)}
  }else if(type==='D'||type==='E'){
   for(const x of (type==='D'?[.25,.75]:[.5])){
    for(const y of (type==='D'?[.10,.37,.675]:[.22,.34,.46,.58,.7,.82])){
     c.strokeStyle='#ffefd67a';c.lineWidth=.004;c.beginPath();c.ellipse(x,y,type==='D'?.226:.364,.05,0,0,Math.PI);c.stroke()
    }
   }
  }else if(type==='P'||type==='T'){
   for(const x of [.067,.93])for(const y of [.145,.304,.94])bolt(x,y);
   line(.13,.139,.864,.139,'#fffbea8c',.006)
  }else if(type==='H'){
   for(const x of [.133,.83])bolt(x,.737);
   line(.15,.207,.835,.207,'#fffbe588',.008)
  }else if(type==='L'){
   for(const [x,y] of [[.16,.73],[.22,.48],[.18,.22]])for(let j=1;j<=4;j++){
    c.strokeStyle='#5129088a';c.lineWidth=.003;c.beginPath();c.ellipse(x,y,.009*j,.018*j,.1,0,7);c.stroke()
   }
  }
  for(let j=1;j<=650;j++){
   const x=rnd(j*13),y=rnd(j*17);
   line(x,y,x+.007*rnd(j),y+.005*Math.sin(j),j%2?'#ffffe92b':'#180e0e30',.002)
  }
  cache.set(type,tex);return tex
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
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  if(width>58)c.drawImage(this.detail(type,def),-width*.5,-height,width,height);
  else c.drawImage(this.hazards,...def.crop,-width*.5,-height,width,height);
  c.restore()
 }
 bumpActors(g,x,y,h,back){
  const c=this.c,{age:t,from,to}=g.bump,r=(a,b)=>eased((t-a)/(b-a));
  const close=r(0,.61)-r(1.03,1.72),reach=r(.38,.76)-r(.88,1.19);
  const retreat=r(.86,1.48),take=r(.98,1.72),turn=r(.98,1.34);
  const H=h+(Math.min(this.w*.32,this.h*.34)-h)*close*(reduceMotion.matches?.32:1);
  const screen=c.getTransform().inverse().transformPoint({x:this.c.canvas.width/2,y:this.c.canvas.height*.7});
  const mid=x+(screen.x-x)*close,feet=y-h*g.lift*(1-.24*back);
  const Y=feet+(screen.y-feet)*close*(g.bump.air?.23:1),dx=H*(.42-.055*reach);
  if(g.bump.air&&g.hook&&g.socket){
   const pin=c.getTransform().inverse().transformPoint(g.socket);
   const hand=mid+dx*(2*r(.71,.85)-1)*(1-reach);
   this.line(pin.x,pin.y,hand,Y-H*.77,'#102b49',5);
   this.line(pin.x,pin.y,hand,Y-H*.77,Career.rope(g),2.6)
  }
  const worldMatrix=c.getTransform();const contact=sign=>worldMatrix.transformPoint({x:mid+sign*H*.041,y:Y-H*.76});
  const actor=(id,X,dir,yaw,alpha,step)=>{
   if(alpha<=0)return;
   c.save();c.globalAlpha*=alpha;c.translate(X,Y);c.scale(dir,1);
   this.oval(0,0,H*.29,H*.04,'#06142262');
   paintRunner(c,{...g,runner:id,reach,grabPoint:contact(id===from?-1:1),step,turn:0,flow:0,land:0,idle:Math.max(g.idle||0,close*.83),hook:null,action:'',twist:-.08*reach},0,0,H,yaw,0,0);
   c.restore()
  };
  actor(from,mid-dx*close-H*.74*retreat,1,back*(1-close),1-r(1.03,1.48),g.step+5*r(0,.6));
  const yaw=turn<.5?turn*2:1-(1-back)*(turn*2-1);
  actor(to,mid+dx*(1-take)+H*.93*(1-r(0,.63)),turn<.5?-1:1,yaw,r(.02,.32),g.step-7*(1-r(0,.63))-5*(1-take));
  if(t>=.76&&t<1.15){
   const u=(t-.76)/.39;c.save();c.translate(mid,Y-H*.76);c.globalAlpha*=1-u;
   this.oval(0,0,H*.065,H*.065,'#fffbd8');
   c.strokeStyle='#ffdc77';c.lineWidth=H*.014;c.beginPath();c.arc(0,0,H*(.05+.23*u),0,Math.PI*2);c.stroke();
   for(let i=0;i<10;i++){c.rotate(Math.PI/5);this.line(0,H*(.08+.25*u),0,H*(.17+.32*u),'#fff3bd',H*.016)}c.restore()
  }
 }
 hero(g,x,y,h,back){
  if(g.seals===7&&!reduceMotion.matches){
   for(let i=0;i<7;i++){
    const u=(i/7+g.time*1.7)%1,X=x-h*u*(1-back)+back*Math.sin(i*6)*h*.4,Y=y-h*(g.lift+.22+Math.sin(i*4)*.1-u*back*.44);
    const k=h*.037*(1-u);this.line(X-k,Y,X+k,Y,'#ffed94',2);this.line(X,Y-k,X,Y+k,'#fff4b8',2)
   }
  }
  if(g.bump)return this.bumpActors(g,x,y,h,back);
  if(g.transfer?.stone)return this.stoneActors(g,x,y,h,back);
  if(g.transfer?.capture)return this.captureActors(g,x,y,h,back);
  if(g.transfer)return this.relayActors(g,x,y,h,back);
  if(g.chaseLead&&back===0)this.leader(g,x,y,h,0);
  const c=this.c,air=g.lift||0,duck=g.duck;
  this.oval(x,y+h*.008,h*(.35-.12*back)*(1-air*.35),h*.043,'#502c1b57');
  if(air<.05&&Math.abs(g.speed)>.3)this.dust(x,y,h,g);c.save();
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
  const f=g.fire;
  if(f&&(f.ring>0||f.screen>0||f.burst>0||f.pull>0)){
   const fy=y-h*(air*(1-.24*back)+.47);
   c.save();c.translate(x,fy);c.lineCap='round';
   if(f.ring>0||f.screen>0){
    const full=f.ring>0,colour=full&&f.passed?'#ffbd45':'#ff521a';
    const flare=full&&!reduceMotion.matches?eased((6-f.ring)/.38):1;
    c.save();c.scale(.18+.82*flare,.18+.82*flare);
    if(full&&f.ring>5.25&&!reduceMotion.matches){
     const u=(6-f.ring)/.75;
     c.save();c.globalAlpha*=Math.sin(Math.PI*u);
     for(let j=0;j<18;j++){
      c.rotate(Math.PI/9);this.line(0,h*(.38+u*.45),0,h*(.44+u*.56),j%2?'#ff7c28':'#fff0bb',h*.014)
     }c.restore()
    }
    const glow=c.createRadialGradient(0,0,h*.26,0,0,h*.73);
    glow.addColorStop(0,colour+'00');glow.addColorStop(.89,colour+'6b');glow.addColorStop(1,colour+'00');
    this.oval(0,0,h*.74,h*.74,glow);
    for(let i=0;i<(full?3:1);i++){
     const a=reduceMotion.matches?0:g.time*5+i*2;
     c.beginPath();c.ellipse(0,0,h*.65,h*(full?.23:.65),full?i*1.05+(reduceMotion.matches?0:g.time*.6):0,a,a+5.92);
     c.strokeStyle=colour;c.lineWidth=h*.045;c.stroke();c.strokeStyle='#ffea94';c.lineWidth=h*.014;c.stroke()
    }
    c.restore()
   }
   if(f.burst>0||f.pull>0){
    for(let i=-2;i<=2;i++){
     const reach=h*(.7+.22*Math.sin(g.time*26+i));
     this.line(i*h*.072,h*.43,i*h*.072-reach*(1-back),h*.43+back*reach*.36,i%2?'#ff501a':'#ffc342',h*.034)
    }
   }
   c.restore()
  }
  if(g.draft>0){
   c.save();c.globalAlpha*=Math.min(1,g.draft*5);
   for(let j=0;j<5;j++){
    const u=(j-2)*h*.13,Y=y-h*air-h*.42+u;
    this.line(x-h*.2*(1-back)+u*back,Y,x-h*(.7+.22*Math.cos(j*4))*(1-back)+u*back,Y+back*h*.51,'#76fff5',2.3)
   }c.restore()
  }
   const feet=y-air*h*(1-.24*back);
   // Ground cues follow the existing pose; they never affect movement.
   if(!reduceMotion.matches&&!g.hook&&air<.04){
    const landing=clamp(0,(g.land||0)/.17,1),slide=clamp(0,(duck-.35)/.65,1);
    const dust=Math.max(landing,slide*.72)*clamp(0,(g.speed||0)/8,1);
    if(dust>.03){
     c.save();c.globalAlpha*=dust*.62;
     const colour=biome(g.m)>.5?'#e1f7ff':'#ffe2ac';
     for(let i=0;i<6;i++){
      const u=(i*.19+g.time*2.8)%1;
      const dx=h*(.13+u*.43)*(1-back),spread=(i-2.5)*h*.075*back;
      const px=x-dx+spread,py=y+h*(u*.21*back-(1-u)*.09);
      this.oval(px,py,h*(.017+.022*u),h*(.009+.016*u),colour)
     }
     c.restore()
    }
   }
  if(g.power){
   const col=skills[g.power.id][1],cy=feet-h*.48;
   c.save();c.translate(x,cy);c.strokeStyle=col;c.lineWidth=h*.025;
   for(let j=0;j<3;j++){
    const a=g.time*4+j*2.094;
    c.beginPath();c.arc(0,0,h*.56,a,a+.84);c.stroke();
    this.oval(h*.56*Math.cos(a),h*.56*Math.sin(a),h*.037,h*.037,col)
   }
   if(g.power.id===1){
    for(let i=0;i<8;i++){const u=i/8;
     this.line(h*.12*Math.sin(i),h*(.48+air*u),h*.12*Math.sin(i+1),h*(.48+air*(u+.125)),col,3)}
   }
   c.restore()
  }
  if(g.shield>0||g.power?.guard){
   c.save();c.globalAlpha*=g.power?.guard?1:Math.min(1,g.shield*2);
   const radius=h*(g.portrait===2?.88:g.duck>.4?.78:.71);
   const sx=x+h*(.11+.12*g.duck)*(1-back),sy=feet-h*(.49-.25*g.duck);
   const glow=c.createRadialGradient(sx,sy,0,sx,sy,radius);
   glow.addColorStop(0,'#5cfee700');glow.addColorStop(.82,'#5cfee71a');glow.addColorStop(1,'#72ffffa0');
   this.oval(sx,sy,radius,radius,glow);c.strokeStyle='#dbfffb';c.lineWidth=1.8;c.stroke();c.restore()
  }
  if(g.stun>0&&Math.sin(g.stun*57)>0)c.globalAlpha=.62;
  if(g.previous!==g.portrait&&g.cut>0&&!reduceMotion.matches){
   const blend=eased((1.55-g.cut)/.76);
   c.save();c.globalAlpha*=1-blend;
   paintRunner(c,{...g,portrait:g.previous,cut:0},x-blend*h*.26,feet,h,back,air,duck);c.restore();
   c.globalAlpha*=blend;
  }
  paintRunner(c,g,x,feet,h,back,air,duck);
  c.restore()
 }
 leader(g,x,y,h,back,next=g.leadSpot){
  const c=this.c,{p,to,name}=g.chaseLead;
  if(!next)return;
  const H=h*next.k,alpha=eased(p/.22),X=next.x,Y=next.y;
  c.save();c.globalAlpha*=alpha;
  this.oval(X,Y,.28*H,.045*H,'#10152369');
  paintRunner(c,{...g,pose:null,socket:null,motionPose:null,runner:g.chaseLead.cast,cast:g.chaseLead.cast,reach:0,portrait:to,skin:0,turn:0,step:g.step+1.4,flow:0,hook:null,action:'',idle:g.idle||0,glance:eased((p-.67)/.09)-eased((p-.84)/.08)},X,Y,H,back,0,0);
  if(g.event?.kind===7){
   const u=g.event.age/g.event.duration;
   c.save();c.globalAlpha*=.5+.5*u;c.strokeStyle='#c66aff';c.lineWidth=4;c.shadowBlur=13;c.shadowColor='#9412ff';
   c.beginPath();c.arc(X,Y-H*.51,H*(.65+.08*Math.sin(g.time*7)),0,Math.PI*2*u);c.stroke();c.restore()
  }
  c.globalAlpha*=1-eased((p-.64)/.24);
  c.translate(X,Y-H*1.18);c.scale(way(lapAt(g.m))*(g.facing||1)<0&&back===0?-1:1,1);
  c.fillStyle='#142637ed';const tagW=Math.max(60,name.length*14+16);c.beginPath();c.roundRect(-tagW/2,-17,tagW,22,8);c.fill();
  c.font='bold 13px sans-serif';c.textAlign='center';c.fillStyle='#ffe19c';c.fillText(name,0,-1);
  this.poly([[-5,6],[5,6],[0,11]],'#ffe19c');c.restore()
 }
 captureActors(g,x,y,h,back){
  const c=this.c,t=g.transfer.age,r=(a,b)=>eased((t-a)/(b-a));
  const close=r(0,1.12)-r(3.74,6),side=r(0,.83)-r(4.02,6);
  const grip=r(.21,.85)-r(3.05,3.3),brace=r(.74,1.38)-r(2.66,3.21);
  const pull=r(1.11,1.62)-r(1.75,2.19),twist=r(2.15,2.89)-r(3.04,3.53);
  const snap=r(2.97,3.46)-r(3.46,3.98),flee=r(3.17,4.62),follow=r(3.37,5.95);
  const stagger=r(3.12,3.65)-r(3.77,4.46),yaw=back*(1-side);
  const ground=y-h*g.lift*(1-.24*back);
  const H=h+(Math.min(this.h*.40,this.w*.32)/g.lens-h)*close*(reduceMotion.matches?.4:1);
  const pivot=x+(this.w*.5-x)*close*back;
  const gap=H*(.61-.22*r(0,.84)-.06*pull+.05*twist+.98*flee);
  const startX=(.56*Math.min(this.h*.265,this.w*.213)*11/12.55);
  const offset=(startX-h*.61)*back*(1-side)*(1-follow);
  const base=pivot-.195*H*close;
  const A=base-gap*follow-H*.52*flee,B=base+gap*(1-follow)+offset;
  const foot=ground-(ground-this.h*.315)*(1-11/12.55)*back*(1-side)*(1-follow);
  const shoulder={};
  const props={...g,hook:null,flow:0,action:'',turn:0,idle:0};
  const role=(X,Y,size,data,alpha)=>{
   if(alpha<=0)return;
   c.save();c.globalAlpha*=alpha;
   this.oval(X,ground,size*.32,size*.036,'#10152366');
   paintRunner(c,{...props,...data},X,Y,size,yaw,0,0);
   c.restore()
  };
  if(g.transfer.from===1&&g.transfer.to===0){
   // Shoulder lock, counter-turn, palm strike, hip impact and slide.
   const turn=r(1.68,2.32)-r(3.42,3.94),push=r(2.48,3.06)-r(3.18,3.48);
   const release=r(2.92,3.13),recoil=r(3,3.68),fall=r(3.18,3.95);
   const slide=r(3.86,4.45),bounce=Math.sin(Math.PI*r(3.95,4.22));
   const run=r(3.87,5.95),separate=r(3.86,4.98);
   const pan=H*.32*r(3.02,3.71)*(1-run)*back;
   const lead=base+pan+offset+H*(.61-.20*r(0,.85)-.04*pull+.11*turn-.01*push+.40*separate)*(1-run);
   const trail=base+pan-H*(.18*recoil+.08*slide+1.25*run);
   const chest={},lock=grip*(1-release),palm=r(2.36,2.77)-r(3.05,3.2);
   const fugitive=()=>{
    c.save();
    const face=turn<.5?1:-1;
    c.translate(lead,0);c.scale(face*(1-.65*Math.sin(turn*Math.PI)),1);c.translate(-lead,0);
    role(lead,foot,H*(1-.1235*back*(1-side)*(1-follow)),{
     portrait:0,shoulder,step:g.step+1.4*(1-r(.5,1.36)),idle:r(.58,1.2)-r(3.56,4.03),
     glance:r(.99,1.38)-r(1.75,2),nod:.21*pull-.19*push,
     twist:-.25*pull-.32*turn+.36*push,reach:palm,grabPoint:chest.point,shove:push
    },1);c.restore()
   };
   if(t<2.34)fugitive();
   c.save();c.globalAlpha*=1-r(4.61,5.55);
   this.oval(trail-H*.45*fall,ground,H*(.29+.31*fall),H*.035,'#06132680');
   c.translate(trail,ground-H*(.145*fall+.10*Math.sin(Math.PI*fall)+.045*bounce));
   c.rotate(-1.65*fall+.14*bounce+.24*r(4.39,4.88));
   paintRunner(c,{...props,portrait:1,runner:g.cast,shoulder:chest,reach:lock,grabPoint:shoulder.point,
    step:g.step,idle:r(.68,1.21),twist:.13*lock-.12*pull-.45*(recoil-fall),nod:-.25*recoil+.32*fall,
    tumble:recoil,kneel:.27*fall,brace:r(4.2,4.75)},0,0,H,yaw,0,0);c.restore();
   if(t>=2.34)fugitive();
   if(t>3.91&&t<4.82&&!reduceMotion.matches){
    const u=(t-3.91)/.91;c.save();c.globalAlpha*=Math.sin(Math.PI*u);
    for(let i=0;i<26;i++){
     this.oval(trail+H*((rnd(i)-.65)*1.32*(.46+u)),ground-H*(.03+.19*rnd(i+31)*4*u*(1-u)),H*.045*(1-u),H*.018,'#ffe4c1')
    }c.restore()
   }
   return
  }
  role(B,foot-H*.053*snap,H*(1-.1235*back*(1-side)*(1-follow)),{
   portrait:g.transfer.to,shoulder,step:g.step+1.4*(1-r(.5,1.36)),idle:.94*brace,
   glance:r(.92,1.24)-r(2.73,3.07),nod:.14*pull-.24*twist+.2*snap,
   twist:-.19*pull-.32*twist+.34*snap,sweepArm:r(2.22,3.12)-r(3.16,3.65)
  },1);
  role(A,ground,H,{portrait:g.transfer.from,reach:grip,grabPoint:shoulder.point,
   step:g.step+1.1*stagger,idle:.89*brace,twist:.09*grip-.12*pull+.33*stagger,
   nod:.16*stagger-.12*pull},1-r(4.18,5.42));
  if(!reduceMotion.matches&&t>3.13&&t<4.1){
   const u=(t-3.13)/.97;
   c.save();c.globalAlpha*=Math.sin(Math.PI*u);
   for(let i=0;i<20;i++){
    const dx=(.2+rnd(i)*1.3)*u;
    this.oval(B-H*dx,ground-H*(.04+rnd(i+70)*.43*4*u*(1-u)),H*.039*(1-u),H*.017,'#ffe4b5')
   }c.restore()
  }
 }
 captureShot(g){
  const c=this.c,w=this.w,h=this.h,t=g.scene.age,r=(a,b)=>eased((t-a)/(b-a));
  const close=r(0,1.1)-r(3.78,6),kick=Math.sin(Math.PI*r(3.04,3.53));
  // Move the whole track under the camera together with both sets of feet.
  const turn=eased((lapAt(g.m)-198)/84)-eased((lapAt(g.m)-678)/84);
  const side=g.cam===0,px=w*(side?.24+.52*turn:.5);
  const size=Math.min(h*.116,w*.151);
  const shake=reduceMotion.matches?0:Math.max(0,1-(g.time-(g.runStats?.land??-10))*6);
  const floor=shake*3*Math.sin(g.time*87)+h*(w<h?.70:.765)+size*(.14*g.rise+.27*(coursePoint(lapAt(g.m))[1]-towerHeight()*turn)-g.lift);
  const z=reduceMotion.matches?0:(side?1.13:.16)*close+.035*kick;
  const dx=side?(w*.5-px)*close:0,dy=side?(h*.745-floor)*close:0;
  const tx=clamp(-w*z,dx-z*px-kick*w*.009,0),ty=clamp(-h*z,dy-z*(side?floor:h*.71),0);
  c.save();c.translate(tx,ty);c.scale(1+z,1+z);
  this.draw({...g,scene:null,transfer:g.scene,lens:1+z},clock+t);c.restore();
  if(!reduceMotion.matches){
   c.save();c.globalAlpha=close*.57;
   const shade=c.createRadialGradient(w*.5,h*.56,h*.14,w*.5,h*.56,Math.max(w,h)*.68);
   shade.addColorStop(0,'#06111e00');shade.addColorStop(1,'#06111ecf');
   c.fillStyle=shade;c.fillRect(0,0,w,h);c.restore()
  }
 }

 stoneActors(g,x,y,h,back){
  const c=this.c,t=g.transfer.age,r=(a,b)=>eased((t-a)/(b-a));
  const focus=r(0,1.35)-r(8,10),yaw=back*(1-focus);
  const mid=c.getTransform().inverse().transformPoint({x:c.canvas.width*.5,y:c.canvas.height*.72});
  const H=h+(Math.min(this.w*.305,this.h*.35)-h)*focus;
  const X=x+(mid.x-x)*focus,Y=y-h*g.lift*(1-.24*back),floor=Y+(mid.y-Y)*focus;
  const blast=r(2.38,2.78),fall=r(2.58,3.36),stand=r(6.3,8.2);
  const strike=r(4.72,5.03)-r(5.08,5.31),stumble=r(6.22,6.75)-r(6.8,7.2);
  const run=r(3.26,5),leave=r(5.22,7.4),follow=r(7.4,9.8);
  const A=X+H*(-.72*focus+.99*run+2.3*leave),B=X+H*(.61-.28*back*(1-focus)+.25*blast)*(1-follow);
  const props={...g,pose:null,socket:null,hook:null,flow:0,action:'',turn:0,skin:0,cut:0,wall:null,fire:null};
  const lean=fall*(1-stand);
  const bodyY=floor-H*(1-11/12.55)*back*(1-r(0,1.35))-.19*H*Math.sin(Math.PI*fall)+H*.04*strike;
  const brace=r(5.95,6.45)-r(7.36,7.94),kneel=r(6.38,7.28)-r(7.56,8.27);
  const tilt=-1.42*lean+.26*brace-.19*stumble;
  c.save();this.oval(B-H*lean*.41,floor,H*(.23+.34*lean),H*.038,'#10111c65');
  c.translate(B,bodyY-H*.15*lean+H*.095*brace);c.rotate(tilt);
  paintRunner(c,{...props,portrait:1,runner:g.cast,step:g.step+1.4,idle:Math.max(lean,kneel),brace,kneel,nod:-.3*stumble+.15*Math.sin(6*t)*lean,twist:.23*stumble},0,0,H*(1-.1235*back*(1-r(0,1.35))),yaw,0,0);
  c.restore();
  const reach=r(1,1.82)-r(2.91,3.46);
  if(t<7.42){
   c.save();c.globalAlpha*=1-r(6.15,7.4);this.oval(A,floor,H*.36,H*.043,'#090c1c60');
   const lift=.16*(r(4.35,4.75)-r(4.75,5.01))+.055*strike;
   paintRunner(c,{...props,portrait:2,reach,step:g.step*(1-r(.25,1.25))+10*r(.25,1.25)+13*run+24*leave,idle:Math.max(reach,strike),twist:.15*strike,stomp:strike,solo:true},A,floor-H*lift,H,yaw,0,0);c.restore()
  }
  if(t>1&&t<3.47){
   c.save();const u=r(1,2.38)*(1-r(2.7,3.47)),ox=A+H*.51,oy=floor-H*.73;
   c.globalAlpha*=u;c.shadowColor='#ad39ff';c.shadowBlur=18;
   this.oval(ox,oy,H*.135,H*.135,'#9434ff');this.oval(ox,oy,H*.056,H*.056,'#ffeaff');
   for(let j=0;j<9;j++){const a=t*4+j*.698;this.line(ox+H*.18*Math.cos(a),oy+H*.18*Math.sin(a),ox+H*.29*Math.cos(a),oy+H*.29*Math.sin(a),'#dc8fff',2)}
   if(blast>0){
    const ex=ox+(B-ox)*blast,ey=oy+H*.19*blast;
    for(const [w,col] of [[.16,'#8f21e3'],[.074,'#d895ff'],[.028,'#fff']])this.line(ox,oy,ex,ey,col,w*H);
   }c.restore()
  }
  for(const start of [2.69,5.01,7.54]){
   const u=(t-start)/.65;if(u<0||u>1)continue;
   c.save();c.globalAlpha*=1-u;
   for(let j=0;j<18;j++){let a=j*2.4;
    const D=H*u*(.35+.48*rnd(j));
    this.oval(B-H*.52+D*Math.cos(a),floor-(start<3?.56:0)*H-Math.abs(D*Math.sin(a)),H*.022,H*.021,start<3?'#e1aaff':'#ffdfa4')}
   c.restore()
  }
 }
 relayActors(g,x,y,h,back){
  const c=this.c,{age:t,from,to}=g.transfer;
  const ramp=(a,b)=>eased((t-a)/(b-a)),catchUp=ramp(.35,4.85),grip=ramp(3.75,4.7)-ramp(5.9,6.34);
  const breakOut=ramp(5.98,6.86),follow=ramp(6.48,9.8),profile=ramp(1,4.2)-ramp(7.1,9.94);
  const yaw=back*(1-profile),depth=(1-catchUp)*back,dir=way(lapAt(g.m));
  const zoom=1+profile*(back?.36:Math.min(1.28,this.w/h*.25));
  const unit=h*zoom,feet=y-g.lift*h*(1-.24*back);
  const gap=Math.min(this.w*.52,3.8*h)*(1-catchUp)*(1-back*.88)+unit*(.43+.8*breakOut);
  const offset=unit*(.16*profile*back+.045*grip*Math.sin(t*12));
  const left=x-offset-gap*follow,right=x-offset+gap*(1-follow);
  const actor=(role,X,Y,H,alpha,reach,angle,step)=>{
   if(alpha<=0)return;
   c.save();c.globalAlpha*=alpha;this.oval(X,Y,H*.29,H*.038,'#06112169');
   c.translate(X,Y);c.rotate(angle);
   paintRunner(c,{...g,portrait:role,reach,step,idle:0,hook:null,flow:0,turn:0,action:g.lift&&!g.onDeck?'w':'',skin:role===to?g.skin:0},0,0,H,yaw,g.lift,g.duck);
   c.restore()
  };
  actor(to,right,feet-depth*h*1.7,unit*(1-.56*depth),ramp(0,1.3),0,-.18*grip+.24*Math.sin(Math.PI*breakOut),g.step);
  actor(from,left-unit*.9*follow,feet,unit,1-ramp(7.15,9.5),grip,.09*grip-.28*Math.sin(Math.PI*breakOut),g.step+2*catchUp);
  if(breakOut>0&&breakOut<1){
   c.save();c.globalAlpha*=Math.sin(Math.PI*breakOut);
   for(let i=0;i<11;i++){
    const a=i*6.283/11,X=left+unit*.4,Y=feet-unit*.68,u=unit*(.09+breakOut*.39);
    this.line(X+u*Math.cos(a),Y+u*Math.sin(a),X+u*1.46*Math.cos(a),Y+u*1.46*Math.sin(a),'#ffe190',3)
   }c.restore()
  }
 }
 handoff(g){
  const c=this.c,w=this.w,h=this.h,scene=g.scene,t=scene.age;
  const k=(eased(t/4)-eased((t-6.7)/3.3))*(reduceMotion.matches?0:.19);
  const turn=eased((lapAt(g.m)-198)/84)-eased((lapAt(g.m)-678)/84);
  const fx=w*(g.cam*.5+(1-g.cam)*(.24+.52*turn)),fy=h*.68;
  c.save();c.translate(-k*fx,-k*fy);c.scale(1+k,1+k);
  this.draw({...g,scene:null,transfer:scene},clock+t);c.restore();
  c.save();c.globalAlpha=eased(t/.6)*(1-eased((t-9)/1));
  if(!reduceMotion.matches){
   const sign=g.cam>.5?1:way(lapAt(g.m))*(g.facing||1);
   for(let i=0;i<23;i++){
    const f=(rnd(i)+t*(.55+.13*(i%4)))%1;
    const x=sign===1?w*(1-f):w*f,y=h*(.35+.52*rnd(i+78));
    this.line(x,y,x+sign*w*.057,y,'#ffdfaa70',1.6)
   }
  }
  const name=['蒋介石',g.castName||'小羊羊','灭霸'][scene.to];
  const msg=scene.stone?(t<2.42?'灭霸锁定了'+name:t<4.85?'力量宝石 · 冲击':t<6.42?'灭霸越过了'+name:t<8.2?name+'，站起来！':'操控'+name+' · 追上灭霸'):t<4.6?name+'就在前面！':t<6.1?'抓住了！':t<7.5?'挣脱了！':'接下来，操控'+name;
  const f=clamp(15,w*.045,25);c.font='900 '+f+'px sans-serif';c.textAlign='center';
  const width=c.measureText(msg).width+40;c.fillStyle='#081c32e8';c.beginPath();c.roundRect((w-width)/2,h*.26-f,width,f*2,12);c.fill();
  c.fillStyle='#ffe598';c.fillText(msg,w/2,h*.26+f*.34);c.restore()
 }
 chase(g){
  if(g.scene.capture)return this.captureShot(g);
  if(!g.scene.opening)return this.handoff(g);
  const {from,to,age,duration,opening}=g.scene;
  const c=this.c,w=this.w,h=this.h,f=Math.min(1,age/duration),pan=eased((f-.26)/.6);
  const v=reduceMotion.matches?.5:f;
  const close=eased((v-.2)/.17)-eased((v-.56)/.13);
  const finale=eased((v-.71)/.21);
  const unit=Math.min(w*.41,h*.45)*(.76+.36*close+.31*finale),floor=h*(.74+.07*close);
  const run=reduceMotion.matches?0:age;
  const names=['蒋介石',g.castName||'小羊羊','灭霸'];
  c.save();c.fillStyle='#334d57';c.fillRect(0,0,w,h);
  const bg=this.bg,W=Math.max(w*1.3,2*h)*(1+.28*close);
  if(bg.naturalWidth)c.drawImage(bg,0,0,1254,624,(w-W)*(.14+.68*v),-h*close*.14,W,h*(1+.24*close));
  c.fillStyle=this.gradient(0,h,'#051931bf','#001e3111','#051524c9');c.fillRect(0,0,w,h);
  for(let j=0;j<10;j++){
   const x=w*((j/9+8-run*.24)%1.1-.05);
   this.sprite('tree',x,floor,h*.29,h*(.26+.21*rnd(j)))
  }
  c.fillStyle=this.gradient(floor-9,h,'#d4af7c','#533a32','#0b1e28');c.fillRect(0,floor-9,w,h-floor+9);
  this.line(0,floor-9,w,floor-9,'#fee3aa',3);
  for(let i=0;i<18;i++){const x=w*((i/18+12-run*.87)%1);this.line(x,floor+12,x+w*.033,floor+12,'#ffeab688',4)}
  const hurdle=opening||to!==2;
  const vault=(time)=>{const d=(age-time)/1.22;return !reduceMotion.matches&&d>0&&d<1?4*d*(1-d):0};
  if(hurdle&&!reduceMotion.matches){
   const x=w*(.76-(age-4.34)*.43);
   if(x>-.2*w&&x<1.3*w)this.obstacle('L',x,floor,unit*.76,unit*.71,age,0,false)
  }
  const player=(role,x,size,phase)=>{
   const leap=hurdle?vault(phase?3.77:4.72):0,feet=floor-size*.51*leap;
   this.oval(x,floor,size*.4,size*.038,'#10182090');
   paintRunner(c,{...g,portrait:role,turn:0,step:run*11+phase,cut:0,action:leap?'w':'',hook:null,flow:0,skin:0},x,feet,size,0,leap,phase?0:eased((age-6)/.3)-eased((age-7.3)/.4));
   if(x<40||x>w-40)return;
   c.font='bold '+Math.max(13,unit*.092)+'px sans-serif';c.textAlign='center';c.fillStyle='#091c2bde';
   c.beginPath();c.roundRect(x-39,feet-size-39,78,28,12);c.fill();
   c.fillStyle='#ffdf9e';c.fillText(names[role],x,feet-size-19)
  };
  const chase=eased((v-.49)/.24),focus=eased((v-.68)/.24);
  const xa=opening?.08+.20*eased(v*4)+.18*chase+.04*focus:.24+.16*chase-.64*focus;
  const xb=opening?.51+.23*eased(v*5)-.03*chase+.57*focus:to===2?.75-.25*eased(v*3):.95-.22*eased(v*4)-.23*focus;
  if(to===2){
   const x=w*xb,y=floor-unit*.55,r=unit*.68;
   const aura=c.createRadialGradient(x,y,0,x,y,r);aura.addColorStop(0,'#c4a5ffcd');aura.addColorStop(1,'#7337ff00');
   this.oval(x,y,r,r,aura);
   for(let j=0;j<24;j++){
    const p=(f+rnd(j))%1;
    this.oval(x+(rnd(j+41)-.5)*r*1.44,y+r*(.9-p*2),2,2,['#f9b743','#84fff3','#e0baff'][j%3])
   }
  }
  player(to,w*xb,unit*(opening?.82:to===2?1:.78+.22*focus),2);
  if(to!==2||v<.32)player(from,w*(to===2?.24-.5*eased(v/.32):xa),unit*(opening?1:1-.25*focus),0);
  if(!reduceMotion.matches){
   for(let j=0;j<16;j++){
    const x=w*((rnd(j)+14-run*(.32+.08*(j%3)))%1.1-.05);
    const y=h*(.15+.72*rnd(j*6)+.05*Math.sin(run*2+j));
    c.save();c.translate(x,y);c.rotate(j+run*3);this.oval(0,0,5,1.8,'#ffa458ba');c.restore()
   }
  }
  c.textAlign='center';c.fillStyle='#fff8dc';c.shadowColor='#102235';c.shadowBlur=6;
  c.font='900 '+Math.min(34,w*.059,h*.06)+'px sans-serif';
  const caption=opening?(f<.29?'松风岭 · 蒋介石就在前面':f<.69?names[1]+'，追上他！':'轮到你了 · 操控'+names[1]):to===2&&f<.77?'诛仙台 · 灭霸登场':f<.30?names[from]+'正在追赶…':f<.7?'发现了'+names[to]+'！':'接下来，操控'+names[to];
  c.fillText(caption,w*.5,h*.19);
  if(opening){
   const wide=Math.min(w*.22,100,h*.19),sz=clamp(11,wide*.17,16);
   c.save();c.shadowBlur=0;
   ['A','D','W','S'].forEach((key,i)=>{
    const active=age>=8||Math.floor(age/2)===i;
    const x=w*.5+(i-1.5)*wide,y=h*.27;
    c.fillStyle=active?'#ffda79':'#091c2bde';c.beginPath();c.roundRect(x-wide*.46,y-sz*1.44,wide*.92,sz*2.94,8);c.fill();
    c.fillStyle=active?'#12293d':'#fff1d0';c.font='900 '+sz*1.13+'px sans-serif';c.fillText(key,x,y-sz*.19);
    c.font='bold '+sz*.88+'px sans-serif';c.fillText(['← 左移','右移 →','↑ 跳跃','↓ 快落滑铲'][i],x,y+sz*1.05)
   });c.restore()
  }
  c.fillStyle='#ffdc85';c.fillRect(0,h-4,w*f,4);
  c.shadowBlur=0;
  if(!reduceMotion.matches){
   const sweep=eased((f-.956)/.044);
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
  if(g.stun>0&&!reduceMotion.matches)c.translate(Math.sin(t*74)*g.stun*5,Math.cos(t*83)*g.stun*4);
  const snow=biome(g.m);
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
   c.fillStyle=this.gradient(h*.25,h*.65,'#d6f8f000','#def9ec42','#d6f8f000');
   c.fillRect(0,h*.25,w,h*.4);
  const {night,warm}=daylight(g.m);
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
  this.passage(g,false);
  if(q===0)this.circuit(g,t);else this.trail(g,t);
  this.passage(g,true);if(!g.transfer)this.trackMap(g);if(g.pack)this.raceStrip(g);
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
 // The same uphill trail is projected through a rotating chase camera.
 // At yaw zero the view is orthographic. Perspective grows with yaw.
 trail(g,t){
  const c=this.c,w=this.w,h=this.h,q=g.cam,theta=q*Math.PI/2,S=Math.sin(theta),C=Math.cos(theta);
  const snow=biome(g.m);
  const zoom=reduceMotion.matches?0:(1-q)*g.flow,liftCam=reduceMotion.matches?0:(1-q)*g.rise;
  const mix=(a,b)=>a+(b-a)*q,scale=w/31*(1-.105*zoom),lane=Math.min(h*.265,w*.213);
  const sweep=passAt(g.mode,g.m).power;
  const size=mix(Math.min(h*.169,w*.244),Math.min(h*.246,w*.35))*(1-.105*sweep)*(1-.105*zoom);
  const px=mix(w*(.196+.041*liftCam-.014*zoom),w*.5),floor=mix(h*(w<h?.723:.777),h*(w<h?.81:.847))-h*.028*sweep+h*.043*liftCam;
  const vh=h*.315,bendOffset=g.x*S;
  const grade=m=>.43*Math.sin((lapAt(m)-6)*Math.PI/30)+.2*Math.cos(lapAt(m)*Math.PI/15);
  const project=(d,l=0)=>{
   l-=bendOffset;
   const z=(d-l*3.1*C)*S;
   const k=11/Math.max(2.3,11+z),u=lane*k;
   const bend=Math.sin((g.m+d)*.043)*Math.min(w*.046,h*.082)*Math.min(1,Math.max(d/27,0));
   const x=px+(d*scale*C+l*lane*S)*k+bend*S;
   
   const slope=size*(grade(g.m+d)-grade(g.m)+l*.04)*C;
   const y=vh+(floor-vh+slope)*k;
   return {x,y,k,u,z};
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
   if(q>.15){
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

  this.deck(g,pt,first,end,slice,scale,size,eased((.24-q)/.24));

  // The near verge stays clear while the camera travels over it.
  for(let j=Math.floor((g.m-14)/3);j<=(g.m+70)/3;j++){
   for(const s of [-1,1]){
    const n=j*16.5+s*23,d=j*3-g.m+rnd(n)*1.65;
    const p=project(d,s*1.94);
    if(p.z< -5.7||p.y>h+p.u||p.x< -2.4*p.u||p.x>w+2.4*p.u)continue;
    const alpha=eased(q/.85)*(s<0?.13+.87*S:eased((q-.56)/.39));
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
     if(j%6===3&&g.rows.every(r=>Math.abs(r.m-(g.m+d))>4)){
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
   const d=row.m-g.m;if(g.transfer?.capture&&Math.abs(d)<9)continue;if(d< -14||d>60)continue;
   for(let i=0;i<3;i++){
    const type=row.slots[i],def=HAZARDS[type];if(!def)continue;
    const a=project(d,i-1),{x,y,u,z,k}=a,high=size*k;
    if(z< -4.9||x< -high||x>w+high)continue;
    const wide=mix(high*(def.jump?1.02:1.32),u*.95);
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
      c.shadowColor='#071520aa';c.shadowBlur=5;
      c.shadowOffsetY=-1
     }
     this.obstacle(type,x,y+.018*high,wide,high*(1+.072*(1-q)),t,seconds,flip)
    }])
   }
  }
  if(g.chaseLead&&q>0){
   const d=1.55+29*(1-eased(g.chaseLead.p));
   const next=project(d,bendOffset+.56*eased(g.chaseLead.p));
   objects.push([next.z,()=>this.leader(g,px,top.y,size,q,next)])
  }
  objects.push([-.0001,()=>{this.ceiling(g,px,top.y,size,scale);this.slipstream(g,px,top.y,size,scale);this.hero(g,px,top.y,size,q)}]);
  objects.sort((a,b)=>b[0]-a[0]);
  for(const [d,f] of objects){
   c.save();if(d>36)c.globalAlpha=Math.max(.17,1-(d-36)*.024);f();c.restore()
  }
  const row=g.rows[g.row];
  if(row){
   const d=row.m-g.m,{x,y,u,k}=project(d,g.lane),type=row.slots[g.lane+1];
   if(type!=='.'){
    let guide=y-size*k*(HAZARDS[type].jump?.63:1.12)-h*.04;
    if(q>.5)guide=Math.min(top.y-size*(1.18+g.lift)-h*.055,guide);
    const seconds=(d-1.2)/g.speed;
    if(g.onDeck)return;
    if(q<.02&&seconds>0&&seconds<1.8&&(!g.hook||!HAZARDS[type].jump)&&g.action!==(HAZARDS[type].jump?'w':'s')){
     const jump=HAZARDS[type].jump;
     const lift=jump?.96:1.25;
     this.sideCue(x,y-size*lift-((jump&&size>=115)?0:18),jump,seconds)
    }else if(q>=.02&&!(row.pair&&row.pair===g.clearedPair&&g.clearedLane===g.lane))this.marker(x,guide,type,seconds)
   }
  }
 }
}


