'use strict';

// Original harbour district. The foreground, hook sockets and collision
// shapes share City coordinates. Distant buildings are cached in strips.
const Harbor=(()=>{
 const tau=Math.PI*2;
 const touchView=window.matchMedia('(pointer:coarse), (max-aspect-ratio:1/1)');
 const themes={
  apricot:{sky:['#343369','#b75b80','#ff9e67','#ffe29c'],disc:'#fff4b0',haze:'#ffbf80',
    far:'#e97e6b',mid:'#b65a65',near:'#603a59',shade:'#312448',light:'#ffc67c',water:'#d27576'},
  lagoon:{sky:['#11295f','#2661a1','#50bbaa','#bcf2cb'],disc:'#f2ffdc',haze:'#7cf3e4',
    far:'#54acba',mid:'#277e9a',near:'#154869',shade:'#112540',light:'#cbf9cc',water:'#20979c'},
  violet:{sky:['#191443','#554492','#a87abc','#fbb5b0'],disc:'#fff0e1',haze:'#c1adff',
    far:'#bd7eb0',mid:'#735693',near:'#3b3567',shade:'#1d1b41',light:'#ffd8a2',water:'#7456ad'},
  sunset:{sky:['#381e53','#a73255','#f66247','#ffbc64'],disc:'#ffe291',haze:'#ffac60',
    far:'#e76650',mid:'#ae4454',near:'#642642',shade:'#31162d',light:'#ffbb60',water:'#b74955'}
 };
 const rect=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 function stroke(c,x,y,X,Y,color,width){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
 }
 function disk(c,x,y,r,col){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=col;c.fill()
 }
 function poly(c,col,...points){
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.closePath();c.fillStyle=col;c.fill()
 }
 function ink(c,label,x,y,pt,color,anchor='center'){
  c.fillStyle=color;c.font='900 '+pt+'px "Arial Black","Microsoft YaHei",sans-serif';
  c.textAlign=anchor;c.textBaseline='middle';c.fillText(label,x,y)
 }
 function glow(c,x,y,r,color){
  const k=c.createRadialGradient(x,y,0,x,y,r);k.addColorStop(0,color);k.addColorStop(1,color.slice(0,7)+'00');
  rect(c,x-r,y-r,r*2,r*2,k)
 }
 function strip(w,h,draw){
  const a=document.createElement('canvas');a.width=w;a.height=h;
  // Build static strips once on the CPU. Deferring thousands of window
  // rectangles to the GPU can stall the very first stride and tunnel entry.
  const b=a.getContext('2d',{willReadFrequently:true});b.lineJoin='round';draw(b);return a
 }
 function tile(v,a,scale,left,top){
  const dx=a.width*scale;
  for(let x=(left%dx+dx)%dx-dx;x<v.w;x+=dx){
   if(x+dx>0)v.c.drawImage(a,x,top,dx+.5,a.height*scale)
  }
 }
 function skyline(p,tier){
  const dark=[p.far,p.mid,p.near][tier];
  return strip(1600,420,c=>{
   for(let x=-8,i=0;x<1600;i++){
    const k=i+371*tier, w=33+Math.floor(rnd(k+17)*65),height=74+rnd(k+91)**2*178+27*tier;
    const h=420-height,y=Math.floor(h);
    const design=Math.floor(rnd(12*k+9)*8);
    const top=design===2?y-24:y;
    rect(c,x,y,w+1,height+2,dark);
    if(design===0||design===5){
     rect(c,x+7,y-9,w-14,10,dark);
     rect(c,x+w*.34,y-15,w*.33,8,dark);
     if(design===5){
      const pole=x+w*.51;
      stroke(c,pole,y,pole,y-69,dark,2);rect(c,pole-3,y-43,6,38,dark);
      disk(c,pole,y-69,2,p.light)
     }
    }else if(design===2){
     poly(c,dark,x,y+1,x+w,y-25,x+w,y+1);
     stroke(c,x+w-2,y+3,x+w-2,y-34,dark,2)
    }else{
     for(let j=0;j<3;j++)rect(c,x+8+j*w*.22,y-4-rnd(k*j)*5,w*.16,11,dark)
    }
    if(tier){
     rect(c,x,top+(design===2?24:0),w*.28,height,'#100e300f');
     if(design===3){
      rect(c,x+w-13,y+5,3,height-12,p.light+'6d');
      for(let j=0;j<3;j++)rect(c,x+5+j*6,y+5,2,height-15,p.shade+'42')
     }else for(let xx=6;xx<w-6;xx+=9){
      for(let yy=10;yy<height;yy+=12){
       const r=rnd(k+xx*47+yy*51);
       if(r>.64)rect(c,x+xx,y+yy,design%3===0?6:4,design%3===1?6:3,r>.94?p.light+'9d':p.light+'37')
      }
     }
    }
    x+=w+(tier===0?-9:2+Math.floor(rnd(k+87)*20));
   }
  })
 }
 function harbor(p){
  return strip(1840,530,c=>{
   const a=p.near,d=p.shade;
   function cable(x,y,to,ty,bend){
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((x+to)/2,(y+ty)/2+bend,to,ty);
    c.strokeStyle=a;c.lineWidth=3;c.stroke();
    for(let j=1;j<12;j++){
     const u=j/12,X=x+(to-x)*u,Y=y+(ty-y)*u+2*bend*u*(1-u);
     stroke(c,X,Y,X,367,a,1.5)
    }
   }
   for(const x of [130,782]){
    for(const offset of [-32,32]){
     const X=x+offset;
     poly(c,a,X-22,498,X-4,87,X+5,87,X+17,498);
     rect(c,X-4,72,8,19,a);disk(c,X,72,2.8,p.light)
    }
    for(const y of [117,240,316])rect(c,x-40,y,80,12,a);
    rect(c,x-38,109,77,2,p.light+'55')
   }
   cable(-164,364,100,95,262);cable(102,95,750,95,432);cable(750,95,1110,367,250);
   rect(c,0,364,1220,15,a);rect(c,0,380,1220,4,a);
   for(let x=20;x<1230;x+=90){
    rect(c,x,337,3,27,a);rect(c,x-6,337,12,3,a);rect(c,x-4,339,9,2,p.light);
    if(x%180===20)rect(c,x-8,384,14,140,a)
   }
   function crane(x,y,s){
    c.save();c.translate(x,y);c.scale(s,s);
    poly(c,d,-38,280,-18,78,-10,22,3,19,52,280,35,280,3,118,-17,280);
    stroke(c,-4,31,126,-86,d,13);stroke(c,-4,31,137,-75,d,5);
    stroke(c,126,-86,137,-75,d,4);stroke(c,131,-82,131,-24,d,2);
    rect(c,114,-24,35,20,d);rect(c,-26,22,49,22,d);
    rect(c,-24,23,16,8,p.light+'72');rect(c,-15,-32,6,65,d);
    stroke(c,-12,-32,119,-81,d,2);stroke(c,-12,-32,-28,22,d,2);
    disk(c,-12,-32,3,p.light);c.restore()
   }
   crane(1030,167,1.1);crane(1320,234,.8);crane(1480,177,1.12);
   rect(c,0,491,1840,39,d);
   for(let i=0;i<44;i++){
    const x=42*i,y=410-68*rnd(i+781);
    rect(c,x,y,43,140,d);
    if(i%3===1)rect(c,x+9,y-18,21,20,d);
    for(let j=0;j<4;j++){
     for(let k=0;k<6;k++)if(rnd(i*32+j*8+k)>.41)
      rect(c,x+7*j+5,y+10+12*k,4,6,p.light+'66')
    }
   }
  })
 }
 function underground(){
  return strip(1400,650,c=>{
   const bg=c.createLinearGradient(0,0,0,650);
   bg.addColorStop(0,'#0c1226');bg.addColorStop(.53,'#296078');bg.addColorStop(.79,'#233957');bg.addColorStop(1,'#0f142c');
   rect(c,0,0,1400,650,bg);
   for(let y=76;y<600;y+=68)rect(c,0,y,1400,2,'#0d152a42');
   for(let x=0;x<=1400;x+=350){
    poly(c,'#0f1e36',x-35,0,x+35,0,x+35,160,x+16,191,x+16,604,x-16,604,x-16,191,x-35,160);
    poly(c,'#172945',x-15,114,x+16,114,x+16,620,x-15,620);
    for(let i=0;i<6;i++){
     rect(c,x-5,163+i*65,10,11,'#162239');rect(c,x-5,163+i*65,10,3,'#3d6175')
    }
    for(const d of [-1,1])stroke(c,x,276,x+126*d,118,'#0d192d',12);
    const X=x+175;
    if(x%700===0){
     disk(c,X,314,94,'#507d8d');disk(c,X,314,92,'#0c1931');disk(c,X,314,82,'#1f3d55');
     for(let i=0;i<9;i++){
      c.save();c.translate(X,314);c.rotate(i*tau/9);
      poly(c,'#10253b',3,10,12,55,-26,75,-13,15);c.restore()
     }
     disk(c,X,314,18,'#2d5972');disk(c,X,314,12,'#101d36');
     for(let i=-5;i<6;i++)stroke(c,X+i*14,245,X+i*14,380,'#0c172f75',2)
    }else{
     poly(c,'#14374f',x+56,231,x+292,231,x+292,352,x+56,352);
     rect(c,x+57,232,235,3,'#5cb4bd');
     ink(c,'02',x+132,297,79,'#478397');
     for(let i=0;i<3;i++)poly(c,'#77bfcf',x+258-17*i,268,x+240-17*i,294,x+258-17*i,320,x+249-17*i,320,x+230-17*i,294,x+249-17*i,268)
    }
    rect(c,X-68,147,136,8,'#071732');rect(c,X-60,154,120,6,'#abfaff');
    poly(c,'#83ecff1e',X-58,158,X+58,158,X+148,382,X-148,382);
    glow(c,X,154,100,'#93f5ff65')
   }
   for(const y of [81,101,397,607]){
    rect(c,0,y,1400,13,'#0e1b2d');rect(c,0,y+1,1400,3,y===397?'#ff9757':'#365773')
   }
   for(let x=0;x<1400;x+=70){
    rect(c,x,76,8,42,'#070e22');
    rect(c,x,392,9,23,'#0b192c')
   }
  })
 }
 let cached,tunnel,pier,nightSky,moonlight;
 // The last two turns climb above the waterfront. Cache the harbour
 // lights with the other skyline strips and animate only the wheel.
 function promenade(){
  const lights={far:'#464382',mid:'#302e68',near:'#242354',shade:'#141e41',light:'#ffc995'};
  return strip(1600,540,c=>{
   c.drawImage(skyline(lights,1),0,0);
   c.drawImage(skyline(lights,2),-135,52);
   rect(c,0,413,1600,127,'#27275c');
   rect(c,0,409,1600,4,'#a55f9a');
   for(let i=0;i<177;i++){
    const x=rnd(1009+i)*1600,y=419+121*rnd(233+i);
    rect(c,x,y,3+rnd(421+i)*42,1+rnd(62+i)*2,i%4?'#c589be51':'#fea07772')
   }
   for(let i=0;i<34;i++){
    const x=i*48,y=396-18*rnd(i+1);
    stroke(c,x,y,x,410,'#222046',2);
    disk(c,x,y,1.85,'#ffdda6');
    rect(c,x-9,416,20,1.9,'#ffa78b99')
   }
  })
 }
 function nightPort(v,r,t,amount){
  const {c,w,h}=v,{pos}=r;
  const unit=Math.min(h/680,w/540),par=pos[0]*unit,shore=.704*h-pos[1]*unit*3;
  const mx=w*.636-par*.77,my=h*.232,moon=Math.min(.071*h,w*.082);
  c.save();c.globalAlpha*=amount;
  c.drawImage(nightSky,0,0,w,h);
  for(let i=0;i<72;i++){
   const x=rnd(i+12)*w,y=rnd(i+48)*h*.43;
   disk(c,x,y,unit*(i%6?.75:1.5),'#fff1d9b5')
  }
  c.drawImage(moonlight,mx-moon*4,my-moon*4,moon*8,moon*8);
  for(let i=0;i<8;i++){
   const x=w*rnd(i*17)-par*.6,y=h*(.18+rnd(i+41)*.28),L=unit*(102+180*rnd(i+7));
   poly(c,'#d6c8ff26',x-L,y,x-L*.6,y-3*unit,x-L*.3,y-2*unit,x-L*.1,y-6*unit,x+L*.45,y-7*unit,x,y)
  }
  rect(c,0,shore,w,h-shore,'#201d49');
  tile(v,pier,unit*1.04,-par*1.89-170*unit,shore-413*unit*1.04);
  const x=w*.335-par*3.25,y=shore-Math.min(h*.28,w*.484);
  const R=Math.min(h*.205,w*.34),a=t*.053;
  c.save();c.translate(x,y);c.scale(R,R);
  for(const d of [-1,1]){
   stroke(c,0,0,d*.52,1.48,'#1e1d4d',.066);
   stroke(c,0,0,d*.52,1.48,'#ce79a6',.008)
  }
  function rim(r,col,line){
   c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle=col;c.lineWidth=line;c.stroke()
  }
  rim(.96,'#2b2159',.093);rim(.934,'#cf76bb',.011);rim(.99,'#fb9fbc',.012);
  rim(.36,'#c97fe2',.012);
  for(let i=0;i<24;i++){
   const angle=a+tau*i/24,X=Math.cos(angle),Y=Math.sin(angle);
   stroke(c,0,0,X*.96,Y*.96,'#36215f',.009);
   const col=i%3===0?'#ffe3a2':'#efa6da';
   disk(c,X*.96,Y*.96,.016,col);
   rect(c,X-.041,Y-.006,.082,.067,'#281d54');
   rect(c,X-.029,Y+.003,.058,.022,col)
  }
  disk(c,0,0,.10,'#272058');rim(.078,'#ffa7af',.017);disk(c,0,0,.031,'#ffd99c');
  c.restore();
  // The pier cap casts short broken reflections over the water.
  const deckY=shore-19*unit;
  rect(c,x-R*.84,deckY,1.68*R,20*unit,'#211e49');
  rect(c,x-R*.84,deckY,1.68*R,2*unit,'#c77ab6');
  for(let i=-10;i<=10;i++){
   const X=x+i*R*.08,Y=shore+(10+84*rnd(i+55))*unit;
   rect(c,X,deckY+5*unit,R*.034,2.4*unit,'#ffb68b');
   rect(c,X,Y,R*.12,unit*1.9,'#faa2ce85')
  }
  c.restore()
 }
 function prepare(v,p=themes.apricot){
  if(!tunnel)tunnel=underground();
  if(!pier){
   pier=promenade();
   // Rasterise the two gradients before racing. Painting them for the
   // first time under a partial globalAlpha can stall the switchback.
   nightSky=strip(4,720,c=>{
    const sky=c.createLinearGradient(0,0,0,720*.72);
    ['#101638','#323681','#865aa0','#f7948a'].forEach((col,i)=>sky.addColorStop(i/3,col));
    rect(c,0,0,4,720,sky)
   });
   moonlight=strip(512,512,c=>{
    glow(c,256,256,249.6,'#f5ceff52');
    disk(c,256,256,64,'#ffeadd');disk(c,273,244,58,'#555197')
   })
  }
  if(cached?.p===p)return;
  cached={p,far:skyline(p,0),mid:skyline(p,1),near:skyline(p,2),port:harbor(p)};
  // Use the actual target context to warm up the tunnel texture before
  // gameplay. The next opaque skyline covers the entire canvas.
  v.c.drawImage(pier,0,0,v.w,v.h);
  v.c.drawImage(moonlight,0,0,v.w,v.h);
  v.c.drawImage(tunnel,0,0,v.w,v.h)
 }
 function backdrop(v,g,r,t){
  const p=g.theme in themes?themes[g.theme]:g.mode==='endless'&&g.lapIndex%2?themes.lagoon:themes.apricot;
  const {w,h,c}=v,{s,pos}=r;
  prepare(v,p);
  // Pass under the roof of the maintenance tunnel at each loop. The lower
  // track has a real opening in its wall where the metro crosses the water.
  const night=r.end===LAP?eased((s-450)/62):0;
  const depth=Math.min(s,City.east+City.west-s);
  const roof=s>440?h*2:r.y0+3.25*r.u+h*(.37*(1-eased((depth-82)/20))-.58*eased((depth-109)/31));
  const left=r.x0+(City.east*2-284)*r.scale,right=r.x0+(City.east*2-213)*r.scale;
  const open=s>140&&s<315&&left<w&&right>0;
  const beam=clamp(15,h*.055,64);
  const aperture=()=>{
   const a=h*.109,b=h*.633,k=beam*1.4;
   c.moveTo(left+k,a);c.lineTo(right-k,a);c.lineTo(right,a+k);
   c.lineTo(right,b);c.lineTo(left,b);c.lineTo(left,a+k);c.closePath()
  };
  const motion=reduceMotion.matches?0:t;
  const scale=Math.min(h/665,w/550),offset=pos[0];
  if(night<1&&(roof>0||open)){
   const bg=v.gradient(0,h*.82,...p.sky);rect(c,0,0,w,h,bg);
   const solarX=w*(.74-.16*eased((s-340)/65))-.9*offset*scale;
   const dusk=r.end===LAP?eased((s-420)/60):0;
   const solarY=h*(.346-.046*eased((s-318)/78)+.435*dusk),rad=Math.min(w*.135,h*.119);
   glow(c,solarX,solarY,rad*2.45,p.haze+'78');
   disk(c,solarX,solarY,rad,p.disc);
   for(let i=0;i<52;i++){
    const x=w*rnd(i*49+74),y=h*rnd(7*i+9)*.29;
    disk(c,x,y,(i%4===0?1.24:.64)*scale,'#f5ffff7a')
   }
   for(let i=0;i<10;i++){
    const x=((rnd(i*23+44)*1.57*w+offset*.51+motion*(2+i%3))%(1.57*w))-.30*w;
    const y=h*(.105+.42*rnd(i*412+30));
    const length=w*(.15+.2*rnd(i*92));
    poly(c,'#fff8db28',x,y,x+length*.36,y-5*scale,x+length*.6,y-3*scale,x+length*.67,y-11*scale,x+length,y-14*scale,x+length*.83,y-5*scale,x+length*.98,y-6*scale,x+length*.6,y+1)
   }
   const shift=Math.min(48,pos[1]*11)*scale;
   // Keep distant towers in haze. Using the same translucent image path
   // here and at night also prepares the compositor on the starting line.
   c.save();c.globalAlpha*=.88;
   // Start between physical pixels, as on the first moving frame. This
   // prepares fractional sampling during the countdown on narrow screens.
   const inset=.74*w/c.canvas.width;
   tile(v,cached.far,scale*.78,-offset*scale*.79-inset,h*.695-328*scale-shift*.15);
   c.restore();
   tile(v,cached.mid,scale*.91,-offset*scale*1.68-39*scale,h*.735-383*scale-shift*.36);
   rect(c,0,h*.699-shift*.33,w,h*.4,p.water);
   for(let i=0;i<49;i++){
    const x=rnd(i*17+101)*w,y=h*(.704+.24*rnd(i+13));
    rect(c,x,y,scale*(9+62*rnd(i)),scale*2,p.light+'2f')
   }
   tile(v,cached.near,scale,-offset*3.12*scale-102*scale,h*.886-420*scale-shift*.58);
   tile(v,cached.port,scale,-offset*scale*5.82+308*scale,h*.92-530*scale-shift);
   rect(c,0,h*.918-shift,w,h*.24+shift,p.shade);
   for(let i=0;i<5;i++){
    const x=((w*(.11+i*.042)+motion*15-offset*.67+w)%(w+134))-28;
    const y=h*(.263+Math.sin(i*2.1)*.037);
    const a=(.34+.53*Math.cos(i+motion*3.8))*8*scale;
    c.beginPath();c.moveTo(x-11*scale,y-a);c.quadraticCurveTo(x-6*scale,y-a-1,x,y+2*scale);
    c.quadraticCurveTo(x+6*scale,y-a-2,x+11*scale,y-a);c.strokeStyle=p.shade;c.lineWidth=1.6*scale;c.stroke()
   }
  }
  if(night>0)nightPort(v,r,motion,night);
  if(roof<h+beam){
   c.save();c.beginPath();
   const boundary=Math.floor(roof);
   c.rect(-1,boundary,w+2,h-boundary+2);
   if(open)aperture();
   c.clip(open?'evenodd':'nonzero');
   const k=h/640;
   tile(v,tunnel,k,-offset*6.3*scale,-4*k);
   c.restore();
   if(roof>-beam){
    // Cable trunk, reinforcement plates and small running lights on the lintel.
    rect(c,0,roof-beam*.49,w,beam,'#0a1226');
    rect(c,0,roof-beam*.34,w,beam*.62,'#222d48');
    rect(c,0,roof-beam*.32,w,beam*.1,'#445573');
    for(let x=(-offset*scale*7.4)%(beam*4.8)-beam;x<w;x+=beam*4.8){
     rect(c,x,roof-beam*.5,beam*.65,beam,'#131d35');
     for(const f of [-1,1])disk(c,x+beam*.31,roof+f*beam*.23,beam*.062,'#66708b');
     rect(c,x+beam*1.8,roof+beam*.31,beam*1.7,beam*.1,'#68efff')
    }
   }
  }
  if(open){
   c.save();c.beginPath();aperture();c.clip();
   railway(v,g,r,t);
   c.restore();
   c.save();c.beginPath();aperture();
   c.strokeStyle='#0e1c32';c.lineWidth=beam*.62;c.stroke();
   c.lineWidth=beam*.11;c.strokeStyle='#427089';c.stroke();
   c.restore()
  }
 }

 function lens(v,g){
  const w=v.w,h=v.h,s=lapAt(g.m),pos=City.point(s);
  let bend=0;
  for(const [at,r,,,,dir] of City.bends){
   const lead=r+10;
   bend+=dir*eased((s-at+lead)/(2*lead))
  }
  // The camera follows a broad sample of the grade, not each footstep.
  // Shift up with the long climbs. A short hop keeps the horizon stable.
  const rise=reduceMotion.matches?0:g.rise;
  const span=clamp(26,20+15.55*w/h,86)*(1.04+rise*.065+g.rushPose*.038);
  const scale=w/span;
  let u=Math.min(h*.129,scale*(3.16+.47*clamp(0,1.37-w/h,1)));
  const px=w*(.249+.502*bend);
  const camY=.50*pos[1]+.20*City.point(s-4)[1]+.21*City.point(s+4.2)[1]+.09*City.point(s+8.5)[1];
  // Leave headroom for a double jump from the very top of a bridge,
  // including during a resize or with motion reduction on.
  // Frame a reachable anchor before the hand can latch. Blend by travel
  // distance to avoid a camera snap on a grab, release or missed jump.
  const end=g.lapMeters||LAP;
  let ceiling=0;
  function room(left,right,world){
   const a=eased((s-left+13)/13)*eased((right+12-s)/12);
   ceiling=Math.max(ceiling,(pos[1]-world)*a)
  }
  for(const rail of City.rails){
   const [a,b]=rail;
   if(a>=end||s<a-23||s>b+18)continue;
   room(a-10,b+6,City.anchor(rail,end))
  }
  if(end===LAP)for(const q of City.cuts)room(q.jump-12,q.at+6,City.point(q.at)[1]-q.rise);
  // When a high ring and a downhill obstacle share a frame, fit both.
  // Do not move the camera in response to picking a route or hitting a key.
  let below=0;
  for(const [m] of City.gates){
   const d=m-s;
   if(d>26||m>=end)break;
   if(d<0)continue;
   below=Math.max(below,(City.points[m][1]-pos[1])*eased((26-d)/10))
  }
  const headroom=Math.max(h*.17,Math.min(100,h*.32));
  // Reserve the touch controls' footprint, including breathing room at
  // the bottom. In landscape the left-going lane passes above Slide.
  const pad=clamp(51,Math.min(w*.16,h*.146),78);
  const bottom=touchView.matches?Math.min(h*.854,h*.94-pad):h*.854;
  u=Math.min(u,(bottom-h*.159)/(1.15+g.lift+below),(bottom-h*.02-headroom)/Math.max(1,ceiling+below));
  // Ease the view down before the next landing comes into sight. Sample
  // fixed distances so braking or grabbing a line cannot tug the camera.
  const landing=.53*City.point(s+11)[1]+.47*City.point(s+17)[1];
  const look=clamp(0,(landing-camY-.12)*u*.64,.168*h);
  const focus=(pos[1]-camY+rise*1.10)*u-look;
  const floor=clamp(Math.max(headroom+ceiling*u,h*.143+(1.12+g.lift)*u),h*(w<h?.66:h<=430?.67:.709)+focus,bottom-below*u);
  const inside=(g.corner||0)*City.cutX(s);
  const x0=px-(pos[0]+inside)*scale,y0=floor-pos[1]*u;
  const at=m=>{
   const a=City.points[m]||City.point(m);
   return [x0+a[0]*scale,y0+a[1]*u]
  };
  const dir=City.direction(s);
  const cutAt=(q,m)=>{
   const [x,y]=at(m);
   return [x+City.cutX(m)*scale,y-u*City.cutHeight(q,m)]
  };
  // Footprints, trails and the saved pace marker follow the tighter arc.
  const laneAt=(m,corner=1)=>{
   const p=at(m);p[0]+=corner*City.cutX(m)*scale;return p
  };
  return {s,pos,x0,y0,scale,u,span,px,floor,at,dir,bend,end,cutAt,laneAt};
 }
 const roadA='#ffbd50',roadB='#65e0ff';
 const fg='#0c1122',face='#1a2137',steel='#36425c';
 function arrow(c,x,y,r,dir,color){
  c.save();c.translate(x,y);c.scale(dir*r,r);
  poly(c,color,-.78,-1,-.05,-1,.83,0,-.05,1,-.78,1,.1,0);c.restore()
 }
 // Fade a different storey through a bend, excluding distant streets
 // that have the same world X. Only adjacent segments can be visible.
 function layerAlpha(a,b,s){
  const dist=Math.max(0,a-s,s-b);
  if(a===98||a===338||a===504||a===604)return 1-eased((dist-17)/21);
  return 1-eased((dist-12)/22)
 }
 function horizon(v,g,r){
  const {s,at,u,scale}=r,c=v.c;
  const t=clamp(.66,u/70,1.75);
  for(const [m,L] of [[11,1],[66,2],[186,1],[254,2],[319,1],[377,3],[435,2],[465,1],[493,3],[537,2],[574,1],[630,2],[674,3]]){
   if(m>=r.end||Math.abs(s-m)>r.span*.9)continue;
   const [x,y]=at(m);
   if(x< -110*t||x>v.w+110*t)continue;
   c.save();c.globalAlpha*=streetAlpha(s,m);c.translate(x,y);c.scale(t,t);
   const base=L===3?230:L===2?110:145;
   if(L===1){
    // Roof tanks and a silhouette ladder.
    for(const d of [-1,1])stroke(c,29*d,-base+48,38*d,0,face,6);
    stroke(c,-29,-base+48,32,-2,face,3);stroke(c,29,-base+48,-32,-2,face,3);
    rect(c,-37,-base,74,65,'#34324a');
    rect(c,3,-base,33,65,'#22263d');
    for(const Y of [-base+6,-base+54])rect(c,-39,Y,78,4,fg);
    poly(c,fg,-44,-base,0,-base-23,44,-base);
    rect(c,17,-base-16,5,13,fg);
    for(const X of [41,51])stroke(c,X,0,X,-base-3,fg,2);
    for(let n=0;n<15;n++)stroke(c,41,-n*10,51,-n*10,fg,1.7)
   }else if(L===2){
    rect(c,-62,-42,123,43,face);rect(c,-68,-47,135,8,fg);
    for(let j=0;j<4;j++){
     rect(c,-50+j*29,-34,23,24,fg);
     for(let z=0;z<4;z++)rect(c,-48+j*29,-31+z*5,19,2,'#2d364a');
    }
    rect(c,-56,-66,35,19,fg);
    stroke(c,-44,-66,-44,-base-16,fg,2);
    stroke(c,-44,-base,-10,-66,fg,1.5)
   }else{
    // A radio mast rises above the last turn.
    for(const d of [-1,1])stroke(c,d*25,0,d*4,-base,face,6);
    for(let j=0;j<12;j++){
     const Y=-j*18,X=24-j*1.5;
     stroke(c,-X,Y,X-1.5,Y-18,face,3);stroke(c,X,Y,-X+1.5,Y-18,face,3)
    }
    rect(c,-25,-base+38,50,7,fg);rect(c,-4,-base-47,7,88,fg);
    disk(c,0,-base-47,5,'#ff443d');disk(c,0,-base-47,2.4,'#fff6bc')
   }
   c.restore()
  }
  // Safety fences sit entirely behind the running line.
  for(const [a,b] of [[2,12],[56,69],[84,92],[129,137],[164,184],[211,228],[270,283],[318,330],[377,390],[403,417],[437,451],[467,474],[489,502],[523,533],[544,551],[579,599],[624,646],[657,675]]){
   if(a>=r.end||s<a-r.span||s>b+r.span)continue;
   const A=at(a),B=at(b);
   if(Math.max(A[0],B[0])<0||Math.min(A[0],B[0])>v.w)continue;
   let last;
   c.save();c.globalAlpha*=streetAlpha(s,a);
   for(let m=a;m<=b;m++){
    const [x,y]=at(m),Y=y-u*.49;
    if(last){
     stroke(c,last[0],last[1],x,Y,'#21293e',t*2);
     stroke(c,last[0],last[1]+u*.24,x,Y+u*.24,'#222338',1)
    }
    if((m-a)%2===0||m===b)stroke(c,x,y,x,Y-2*t,'#161c32',Math.max(2,.13*scale));
    last=[x,Y]
   }
   c.restore()
  }
 }
 function railway(v,g,r,t){
  const {s,at,u,px,scale}=r,c=v.c;
  // Fast train behind the viaduct. In reduced motion it remains on its siding.
  c.save();
  const h=v.h, w=v.w, H=clamp(41,h*.118,155),Y=h*.439;
  const start=reduceMotion.matches?0:((t*.64+s*.011)%1);
  const width=H*3.48;
  for(let i=-1;i<=Math.ceil(w/width);i++){
   const x=(i+start)*width;
   poly(c,'#162943',x,Y,x+width-5,Y,x+width-5,Y-H+9,x+width-9,Y-H,x+7,Y-H,x,Y-H+8);
   rect(c,x+3,Y-H+6,width-12,3,'#497082');
   rect(c,x+3,Y-H*.38,width-12,H*.05,'#ffa456');
   for(let j=0;j<5;j++){
    const X=x+width*(.05+.186*j);
    rect(c,X,Y-H*.81,width*.145,H*.35,'#386479');
    rect(c,X+2,Y-H*.79,width*.14,H*.27,j===2?'#efc08d':'#81b5be');
    rect(c,X+width*.069,Y-H*.8,3,H*.33,'#255165');
    if(j===2||j===4){
     disk(c,X+H*.17,Y-H*.61,H*.055,'#39505a');
     rect(c,X+H*.11,Y-H*.59,H*.14,H*.087,'#39505a')
    }
   }
  }
  for(let x=(-s*scale*.5)%(H*3.12)-H*3;x<w;x+=H*3.12){
   rect(c,x,Y,H*.16,H*2,'#172b43');
   stroke(c,x+H*.08,Y+H*.71,x+H*.61,Y+H*.1,'#182d46',H*.105)
  }
  rect(c,0,Y-3,w,H*.19,'#112337');rect(c,0,Y,w,3,'#4b6b79');
  c.restore()
 }
 function slabs(v,r){
  const {s,u,at,scale}=r,c=v.c;
  // A single silhouette per roof keeps the playable contour distinct
  // from the parallax skyline and the platforms that can be jumped through.
  for(const [a,b,fill] of [[-46,12,1],[14,48,0],[51,79,1],[86,98,0],[126,166,1],[170,205,0],
    [209,240,0],[246,270,1],[275,313,0],[320,338,1],[366,388,0],[395,432,1],[435,456,0],[462,480,1],[482,504,0],
    [520,541,1],[547,565,0],[580,604,1],[620,646,0],[656,LAP+106,1]]){
   if(a>=r.end)continue;
   const opacity=layerAlpha(a,b,s);
   if(opacity<=.001)continue;
   const x1=at(a)[0],x2=at(b)[0],x=Math.min(x1,x2),w=Math.abs(x2-x1);
   if(x>v.w||x+w<0)continue;
   c.save();c.globalAlpha*=opacity;
   const d=u*(fill?.69:.78);
   c.fillStyle=fg;c.beginPath();c.moveTo(x1,v.h+d);
   for(let i=a;i<=b;i++){
    const p=at(i);c.lineTo(p[0],p[1]+d*.65)
   }
   c.lineTo(x2,v.h+d);c.closePath();
   if(fill){
    c.fill();c.clip();
    const base=at((a+b)*.5)[1];
    for(let k=Math.floor((0-x)/(3.4*scale));k<=w/(3.4*scale);k++){
     const X=x+k*3.4*scale;
     if(X>v.w)break;
     rect(c,X,base-u,3*scale,v.h+u,'#10162b');
     for(let j=-1;j<8;j++){
      const y=base+j*u*.8;
      rect(c,X+scale*.4,y,scale*2.2,u*.3,'#1b243c');
      if(rnd(k*7+j*5+12)>.81)rect(c,X+scale*.4,y,scale*2.2,u*.3,'#57729270');
      rect(c,X+scale*1.45,y,2,u*.3,fg)
     }
    }
   }else{
    for(let i=a+3;i<b-3;i+=8){
     const [X,Y]=at(i);
     rect(c,X-u*.12,Y+u*.33,u*.24,v.h,fg);
     stroke(c,X,Y+u*1.84,X+u*.87,Y+u*.4,fg,u*.11);
     stroke(c,X,Y+u*1.84,X-u*.87,Y+u*.4,fg,u*.11);
     rect(c,X-u*.065,Y+u*.86,u*.036,v.h,'#2a3046')
    }
   }
   c.restore()
  }
 }
 function lane(v,g,r){
  const {s,u,at,scale}=r,c=v.c;
  c.save();c.lineCap='butt';
  const K=clamp(.62,u/68,1.8);
  const sections=[[-46,98,roadA],[98,126,roadA],[126,338,roadB],[338,366,roadA],
    [366,Math.min(r.end,504),roadA],[504,520,roadA],[520,604,'#ffad71'],[604,620,roadB],[620,LAP+106,roadA]];
  for(const [start,end,col] of sections){
   if(start>=r.end)continue;
   const opacity=layerAlpha(start,end,s);
   if(opacity<.001)continue;
   const aa=at(start),bb=at(end);
   if(Math.min(aa[0],bb[0])>v.w+scale*12||Math.max(aa[0],bb[0])< -scale*12)continue;
   c.save();c.globalAlpha*=opacity;
   const turn=end-start===28||end-start===16;
   const parts=[];
   let run=null;
   for(let n=start;n<=end;n++){
    const p=City.points[n]||City.point(n),x=r.x0+p[0]*scale,y=r.y0+p[1]*u;
    if(x< -scale*2||x>v.w+scale*2||y< -u*2.4||y>v.h+u*3){
     run=null;continue
    }
    if(!run){run=[];parts.push(run)}
    run.push([x,y,n])
   }
   const path=(a,off,color,width)=>{
    c.beginPath();for(const [x,y] of a)c.lineTo(x,y+off);
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
   };
   for(const a of parts){
    if(a.length<2)continue;
    c.beginPath();for(const [x,y] of a)c.lineTo(x,y);
    for(let i=a.length-1;i>=0;i--)c.lineTo(a[i][0],a[i][1]+u*.74);
    c.closePath();c.fillStyle=fg;c.fill();
    path(a,u*.67,'#2b3451',2*K);
    if(!turn)path(a,u*.39,face,u*.46);
    for(const [x,y,n] of a){
     if(n%4!==0||turn)continue;
     stroke(c,x,y+u*.12,x,y+u*.69,'#0b1124',3*K);
     rect(c,x+5*K,y+u*.19,Math.min(scale*2,39*K),3*K,col+'c7');
     rect(c,x+5*K,y+u*.26,Math.min(scale*1.2,30*K),2*K,col+'4f');
     if(n%16===0){
      const d=City.direction(n);
      for(let j=0;j<3;j++)arrow(c,x+(1.32+j*.58)*scale,y+u*.49,u*.10,d,col)
     }
    }
    if(turn){
     path(a,0,fg,19*K);
     path(a,0,'#3a405a',10*K);
     const [x,y]=at((start+end)*.5);
     c.save();c.translate(x-City.direction(start)*u*1.27,y);c.rotate(aa[1]<bb[1]?Math.PI/2:-Math.PI/2);
     for(let j=-1;j<=1;j++)arrow(c,j*u*.36,0,u*.19,1,col);
     c.restore()
    }
    path(a,0,fg,11*K);path(a,0,col,5*K);path(a,-1*K,'#fffae1',1.5*K);
   }
   c.restore()
  }
  c.restore()
 }
 function highLine(v,g,r,upper=false){
  const {s,u,at,scale}=r,c=v.c,K=clamp(.56,u/68,1.9);
  // One-way decks have open trusses. Their construction lines follow
  // the same changing contact height as the soles of the runner.
  const heights=upper?City.tops:City.beams;
  for(const [start,end] of upper?City.roofSpans:City.spans){
   if(start>=r.end||s<start-r.span*.84||s>end+r.span*.84)continue;
   const gold=start===394&&g.lap?.stamps[2]!=='got';
   const col=upper?'#ebadff':gold?'#ffca43':'#63f5d7';
   const dir=City.direction(start),points=[];
   for(let i=start;i<=end;i++){
    const [x,y]=at(i);points.push([x,y-u*heights[i]])
   }
   const line=(off,color,width)=>{
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y+off);
    c.lineWidth=width;c.strokeStyle=color;c.stroke()
   };
   c.save();c.lineCap='butt';
   c.globalAlpha*=streetAlpha(s,start);
   // Small braces and a backlit fascia stay visually lighter than the street.
   for(let i=0;i<points.length-1;i++){
    const [x,y]=points[i],[X,Y]=points[i+1];
    const depth=clamp(0,(heights[start+i]-1.4)*.18,.22)*u;
    const next=clamp(0,(heights[start+i+1]-1.4)*.18,.22)*u;
    if(depth>0||next>0){
     stroke(c,x,y+K*9+depth,X,Y+K*9+next,fg,K*3);
     stroke(c,x,y+K*8+(i%2?0:depth),X,Y+K*8+(i%2?next:0),'#1a263e',K*3.5)
    }
   }
   line(5*K,'#0a132b',14*K);line(8*K,'#365068',2*K);
   line(0,col,5.4*K);line(-1*K,'#fffcdb',1.3*K);
   for(let i=1;i<points.length-1;i+=6){
    const [x,y]=points[i],[X,Y]=points[i+1];
    c.save();c.translate(x,y);c.scale(dir,1);c.rotate(Math.atan2(Y-y,Math.abs(X-x)));
    const n=i===1||i>=points.length-7?3:2;
    for(let j=0;j<n;j++)arrow(c,7*K*j,6*K,3.65*K,1,col);
    c.restore()
   }
   for(const [x,y] of [points[0],points[points.length-1]]){
    rect(c,x-3*K,y-2*K,6*K,15*K,fg);disk(c,x,y,5*K,fg);disk(c,x,y,3.4*K,col)
   }
   c.restore()
  }
 }

 // A suspended eye at the real solver point. Inactive rings remain
 // hollow. The filled hook and four white ticks mean a press will latch.
 function eye(c,x,y,r,col,ready,held,clock){
  c.save();c.translate(x,y);c.scale(r,r);
  const edge=held?'#ffe572':col;
  const pulse=reduceMotion.matches?0:.5+.5*Math.cos(clock*10);
  if(ready||held){
   c.globalAlpha*=.16+.10*pulse;
   disk(c,0,0,1.58+pulse*.18,edge);
   c.globalAlpha/=.16+.10*pulse
  }
  disk(c,0,0,1.22,'#08142b');disk(c,0,0,1,edge);disk(c,0,0,.76,'#112540');
  if(ready||held){
   for(let i=0;i<4;i++){
    c.rotate(Math.PI/2);
    stroke(c,0,-1.28,0,-1.58-.10*pulse,'#051225',.29);
    stroke(c,0,-1.28,0,-1.58-.10*pulse,'#ffffef',.145)
   }
  }
  if(held){
   disk(c,0,0,.49,edge);disk(c,-.075,-.1,.22,'#fff')
  }else{
   // Forged J with its eye and pointed barb, readable without colour.
   c.beginPath();c.moveTo(.07,-.35);c.lineTo(.07,-.16);
   c.bezierCurveTo(.62,.05,.36,.51,-.06,.48);
   c.quadraticCurveTo(-.42,.47,-.42,.08);c.lineWidth=.16;c.strokeStyle='#fff';c.stroke();
   disk(c,.07,-.396,.192,'#fff');disk(c,.07,-.396,.07,'#16294d');
   poly(c,'white',-.52,.22,-.44,-.16,-.17,.13)
  }
  c.restore()
 }
 function catchPoint(v,g,r,rail,active){
  const [left,right]=rail,s=r.s;
  const held=g.hook?.rail===rail,ready=active?.rail===rail;
  const preview=!active&&!g.hook&&s<left&&left-s<17;
  if(!held&&!ready&&!preview)return;
  const n=held?lapAt(g.hook.at):ready?lapAt(active.at):left;
  const x=r.at(n)[0],y=r.y0+City.anchor(rail,r.end)*r.u;
  const size=clamp(10,r.u*.195,20);
  const c=v.c;
  c.save();
  if(preview)c.globalAlpha*=.38+.56*eased((s-left+17)/8);
  eye(c,x,y,preview?Math.max(9.5,size*.84):size,'#57ffef',ready,held,g.time);
  c.restore()
 }
 const rose='#ff64b6',cream='#fff3d3';
 function bypass(v,g,r,q){
  const s=r.s,c=v.c,u=r.u,k=clamp(.62,u/72,1.65);
  if(s<q.jump-29||s>q.end+15)return;
  const start=q.path[0][0],here=m=>r.cutAt(q,m);
  const [ringX,root]=r.at(q.at),ringY=root-q.rise*u;
  const ready=r.aim?.cut===q,held=g.hook?.cut===q;
  const committed=g.link===q||g.chute===q;
  const feeder=g.onDeck&&g.tier!==3&&City.spanIndex(s)===City.spanIndex(q.jump);
  const arriving=g.lift>1.32&&(feeder||g.vy<0&&g.lift>City.bridgeAt(s)-.12);
  const running=arriving&&s>q.jump-12&&s<q.jump+1.6;
  const light=committed||ready?1:eased((g.lift-.62)/1.28);
  const alpha=eased((s-q.jump+29)/10)*eased((q.end+15-s)/12);
  if(alpha<.01)return;
  c.save();c.globalAlpha*=alpha;
  // The route is translucent from street level. A pale running edge and
  // staggered arrow fins show which face to land on, including in a bend.
  c.save();c.globalAlpha*=.4+.6*light;
  function track(a,b,dy,w,col,point=here){
   c.beginPath();
   for(let m=a;m<=b;m+=.5){const p=point(m);c.lineTo(p[0],p[1]+dy)}
   c.lineWidth=w;c.strokeStyle=col;c.stroke()
  }
  const d=q.end;
  track(start,d,4*k,15*k,fg);
  track(start,d,5*k,8*k,'#6e294e');
  track(start,d,0,5*k,committed?'#ffd27b':rose);
  track(start,d,-.8*k,1.4*k,cream);
  for(let m=start+1;m<d-1;m+=3){
   const [x,y]=here(m),[X,Y]=here(m+.4);
   c.save();c.translate(x,y+5*k);c.rotate(Math.atan2(Y-y,X-x));
   for(const off of [-3,3])arrow(c,off*k,0,3.4*k,1,committed?'#ffed8d':'#ffd6eb');
   c.restore()
  }
  const nose=here(start);
  disk(c,nose[0],nose[1],5*k,fg);disk(c,nose[0],nose[1],3.4*k,rose);
  // At the turnaround the runner travels vertically. Put the lower
  // edge of the canopy beside that arc so it never bisects the rider.
  const a=q.mouth,b=q.clear;
  function duct(m){
   const [x,y]=here(m);
   if(!q.bend)return [x,y-u*.64];
   const t=(m-a)/(b-a);
   return [x-(.55+.03*t)*u,y+(.62-.07*t)*u]
  }
  track(a,b,-8*k,21*k,'#060e25',duct);
  track(a,b,-8*k,15*k,'#2858a2',duct);
  track(a,b,-3*k,4*k,'#79eaff',duct);
  for(let m=a;m<=b;m++){
   const [X,Y]=duct(m);
   disk(c,X,Y-11*k,2.7*k,'#091b38');
   disk(c,X,Y-11*k,1.5*k,'#ebf8ff')
  }
  if(r.signs&&g.link===q&&s<=q.mouth-2.15){
   const [x,y]=duct(a),radius=clamp(11,.206*u,20);
   sign(c,x,y-9*k,radius,false,r.timed&&canDive(g))
  }
  c.restore();
  if(g.cord>.00001&&g.anchor!=null&&Math.abs(lapAt(g.anchor)-q.at)<.001)
   r.socket={x:r.px+r.dir*(ringX-r.px),y:ringY};
  if(s<q.at+6||held){
   c.save();c.globalAlpha*=(.67+.33*light)*(held?1:eased((q.at+6-s)/3));
   const w=clamp(10,u*.218,23);
   // Short sling and a triangular hoist distinguish a fixed socket
   // from a moving grapple point on a continuous beam.
   stroke(c,ringX-w*.78,ringY-w*2,ringX,ringY-w*.7,fg,w*.28);
   stroke(c,ringX+w*.78,ringY-w*2,ringX,ringY-w*.7,fg,w*.28);
   stroke(c,ringX-w,ringY-w*2,ringX+w,ringY-w*2,fg,w*.56);
   stroke(c,ringX-w*.96,ringY-w*2,ringX+w*.96,ringY-w*2,rose,w*.18);
   if(running&&!committed){
    const tier=g.tier===2||g.lift>3.29&&City.roofAt(q.jump)?2:1;
    const gate=City.platform(q.jump,tier)||City.bridgeAt(q.jump);
    const [sx,Y]=r.at(q.jump),sy=Y-gate*u;
    // A dotted take-off arc is only visible from the feeder deck.
    for(let j=1;j<=6;j++){
     const t=j/7;
     const X=sx+(ringX-sx)*t,Y=sy+(ringY-sy)*t-.46*u*Math.sin(Math.PI*t);
     disk(c,X,Y,4.28*k,fg);disk(c,X,Y,2.83*k,j%2?rose:cream)
    }
    if(r.signs&&s<q.jump-1.05){
     c.save();c.translate(sx,sy-.35*u);c.rotate(-Math.PI/2);
     disk(c,0,0,15*k,fg);disk(c,0,0,12*k,rose);
     arrow(c,0,0,7.2*k,1,fg);c.restore()
    }
   }
   eye(c,ringX,ringY,w,rose,ready,held,g.time);
   c.restore()
  }
  c.restore()
 }
 function glint(c,x,y,size,colour){
  c.save();c.translate(x,y);c.scale(size,size);
  poly(c,colour,0,-1,.23,-.18,1,0,.23,.18,0,1,-.23,.18,-1,0,-.23,-.18);
  c.restore()
 }
 function award(v,g,r){
  const flash=g.draft||g.lineFlash;
  if(!flash)return;
  const perfect=g.draft>0,p=1-flash/(perfect?City.draftTime:.48);
  const c=v.c,dir=r.dir,u=r.u,x=r.px,y=r.floor-u*(g.lift+.53-.28*g.tuck);
  const col=perfect?'#7cfff7':'#ff88ca';
  const reduced=reduceMotion.matches;
  c.save();c.globalAlpha*=Math.min(1,(1-p)*3.4);
  if(!reduced){
   c.save();c.translate(x,y);c.scale(dir,1);
   for(let i=0;i<6;i++){
    const t=(p*.97+i*.143)%1,a=.12+i%3*.15;
    const X=-(.22+t*1.51)*u,Y=(i%2?1:-1)*u*a*(1-.34*t);
    c.globalAlpha=Math.sin(t*Math.PI)*(1-p);
    stroke(c,X,Y,X-u*(.24+t*.68),Y,i%2?cream:col,Math.max(1,u*.038));
    glint(c,X,Y,u*.095,i%2?col:'white')
   }
   c.restore()
  }
  const label=perfect?'完美闪避':g.lap?.lines.at(-1)||'近道';
  const size=clamp(13,u*.268,25);
  const w=size*(label.length+.92),xx=clamp(w/2+4,x-dir*u*.46,v.w-w/2-4);
  const yy=clamp(v.h*.23+8,y-u*(.91+(reduced?0:p*.55)),v.h*.74);
  c.translate(xx,yy);c.transform(1,-.055,-.095,1,0,0);
  c.font='italic 900 '+size+'px "Microsoft YaHei",sans-serif';c.textBaseline='middle';c.textAlign='center';
  c.strokeStyle='#080d22';c.lineWidth=size*.29;c.strokeText(label,0,0);
  c.fillStyle=col;c.fillText(label,0,0);
  c.restore()
 }
 function girders(v,g,r){
  const {s,at,u,scale}=r,c=v.c,K=clamp(.6,u/78,1.75);
  const active=grip(g);
  r.aim=active;
  for(const rail of City.rails){
   const [start,end]=rail;
   if(start>=r.end||start>s+r.span||end<s-r.span*.65)continue;
   const A=at(start),B=at(end),x=Math.min(A[0],B[0]),w=Math.abs(A[0]-B[0]);
   const Y=r.y0+City.anchor(rail,r.end)*u;
   if(x>v.w+12||x+w< -12)continue;
   const held=g.hook?.rail===rail,near=active?.rail===rail;
   const high=u*.224,col=held?'#ffdf66':near?'#84fff6':'#35cbd5';
   const pole=City.direction(start)>0?x+w-u*.17:x+u*.17,dy=Y-u*1.06;
   const t=Math.max(2,Math.ceil(w/u*1.95)),foot=B[1]+u*.14;
   c.save();
   c.globalAlpha*=streetAlpha(s,start);
   stroke(c,pole-u*.05,dy,pole-u*.09,foot,'#1d2540',u*.14);
   stroke(c,pole+u*.11,dy,pole+u*.22,foot,'#292c4a',u*.09);
   for(let i=0;dy+u*(.4*i+.22)<foot;i++){
    stroke(c,pole-u*.04,dy+u*(.4*i),pole+u*.15,dy+u*(.4*i+.22),'#30304a',u*.051)
   }
   stroke(c,pole,dy,x+u*.08,Y-high,'#222642',K*2.5);
   stroke(c,pole,dy,x+w*.57,Y-high,'#222642',K*2.5);
   disk(c,pole,dy,5*K,fg);disk(c,pole,dy,3*K,'#ff665e');
   rect(c,pole-u*.36,Y-high-u*.22,u*.62,u*.29,face);
   rect(c,pole-u*.32,Y-high-u*.181,u*.23,u*.12,'#ffc75f');
   rect(c,x,Y-high,w,high,'#24335047');
   for(let i=0;i<t;i++){
    const X=x+i*w/t;
    stroke(c,X,Y-high*(i%2),X+w/t,Y-high*((i+1)%2),fg,3.2*K)
   }
   rect(c,x-2*K,Y-high-2*K,w+4*K,4*K,fg);
   rect(c,x-2*K,Y-6*K,w+4*K,11*K,fg);
   for(let i=0;i<t;i++){
    rect(c,x+i*w/t+K,Y-2.6*K,w/t-2*K,3.8*K,col)
   }
   if(near||held)rect(c,x,Y-5*K,w,1.7*K,'#fbfff6');
   for(const X of [x,x+w]){
    rect(c,X-3*K,Y-high,6*K,high+4*K,fg);
    rect(c,X-2*K,Y-3*K,4*K,9*K,col)
   }
   if(g.cord>.00001&&g.anchor!=null&&City.railAt(lapAt(g.anchor))===rail){
    const target=at(lapAt(g.anchor))[0];
    r.socket={x:r.px+r.dir*(target-r.px),y:Y}
   }
   if(!held&&!near)catchPoint(v,g,r,rail,active);
   c.restore()
  }
 }
 // Moving through a switchback can project a later street onto the current
 // one. Give the adjacent storey a short reveal, without fading a hazard
 // just because it is far down the same street.
 function streetAlpha(s,n){
  for(const [at,r] of City.bends){
   if((n-at)*(s-at)<0)return 1-eased((Math.abs(s-at)-r*.7)/10)
  }
  return 1
 }
 // White silhouettes stay legible in the tunnel and against the sunset.
 // The same badge changes ink at the input window. No extra HUD or pop-up.
 function sign(c,x,y,r,jump,now){
  c.save();c.translate(x,y);c.scale(r,jump?r:-r);
  disk(c,0,0,now?1.37:1.21,'#080b1e');
  disk(c,0,0,now?1.19:1.04,now?'#ffdd46':jump?'#ffba4b':'#70f6ff');
  if(now)disk(c,0,0,.98,'#ffef96');
  else disk(c,0,0,.88,'#0b1831');
  poly(c,now?'#090f24':'#fff',0,-.69,.665,-.04,.427,.21,.17,-.039,.17,.61,-.17,.61,-.17,-.039,-.427,.21,-.665,-.04);
  c.restore()
 }
 function barrier(v,g,r,row,n){
  const c=v.c,{u,scale}=r,type=row.slots[1],b=boxes[type],jump=HAZARDS[type].jump;
  const [x,y]=r.at(n),half=b.half*scale,h=b.top*u,lip=b.bottom*u;
  const alpha=streetAlpha(r.s,n);
  if(alpha<=0||x< -half-10||x>v.w+half+10)return;
  const k=clamp(.59,u/70,1.72),wall=City.bulkhead(n,type);
  const A=r.at(n-b.half),B=r.at(n+b.half);
  const grade=(B[1]-A[1])/(B[0]-A[0]);
  const cue=r.timed&&row===g.rows[g.row]&&City.approach(g,row.m,type,b,DUCK);
  const now=cue?.now||cue?.tight;
  const dark='#080d20',hot='#ff4c24',warm='#ffbd31',cool='#31ecff';
  const roof=wall?3.25*u:h;
  c.save();c.globalAlpha*=alpha;
  c.save();c.translate(x,y);c.transform(1,grade,0,1,0,0);
  // A dark contour outside the hit box and a light one on its inside
  // separate the two silhouettes from both dark and light architecture.
  function caseFace(w,top,foot,cut,fill,border){
   c.beginPath();
   c.moveTo(-w+cut,top);c.lineTo(w-cut,top);c.lineTo(w,top+cut);c.lineTo(w,foot-cut);
   c.lineTo(w-cut,foot);c.lineTo(-w+cut,foot);c.lineTo(-w,foot-cut);c.lineTo(-w,top+cut);c.closePath();
   c.strokeStyle=dark;c.lineWidth=7*k;c.stroke();
   c.fillStyle=fill;c.fill();
   c.strokeStyle=border;c.lineWidth=2.1*k;c.stroke()
  }
  function band(w,top,thick,color){
   rect(c,-w,top,2*w,thick,color);
   const count=Math.max(3,Math.round(2*w/(15*k))),step=2*w/count;
   for(let i=0;i<count;i++){
    const a=-w+i*step;
    poly(c,dark,a+.4*step,top,a+.9*step,top,a+.55*step,top+thick,a+.05*step,top+thick)
   }
  }
  let center,rad;
  if(type==='G'){
   // Cut through the street's three lines. The landing lip is as bright
   // as the take-off lip, but there is no false floor in between.
   const shaft=c.createLinearGradient(0,0,0,u*1.52);
   shaft.addColorStop(0,dark);shaft.addColorStop(.49,dark);shaft.addColorStop(1,'#080d2000');
   rect(c,-half,-6*k,2*half,u*1.62,shaft);
   for(const d of [-1,1]){
    c.save();c.scale(d,1);
    rect(c,half-4*k,-.13*u,9*k,u*.81,dark);
    rect(c,half-1.8*k,-.10*u,4*k,u*.6,hot);
    rect(c,half-2*k,1*k,u*.38,9*k,warm);
    for(let i=0;i<2;i++){
     const a=half+(i*.16+.05)*u;
     poly(c,dark,a,10*k,a+4*k,k,a+9*k,k,a+5*k,10*k)
    }
    disk(c,half,-u*.11,6*k,dark);disk(c,half,-u*.11,4*k,warm);disk(c,half,-u*.11,2*k,'#fff');
    for(let i=0;i<3;i++)rect(c,half-2*k,(.57+i*.17)*u,4*k,5*k,'#ff632d');
    c.restore()
   }
   center=y+u*.19;rad=.214*u
  }else if(jump){
   const w=half-1.4*k,H=h-1.8*k;
   caseFace(w,-H,-1*k,Math.min(6*k,H*.18),'#b92321','#ffe899');
   // Low concrete blocks, freight, drums and spools share warning paint.
   rect(c,-w+3*k,-H+3*k,2*w-6*k,H-8*k,hot);
   if(type==='D'||type==='E'){
    for(const d of [-1,1]){
     const X=d*w*.5;
     rect(c,X-w*.38,-H+4*k,w*.23,H-9*k,'#ff922e');
     for(const a of [.38,.79]){
      rect(c,X-w*.47,-H*a,w*.94,4*k,'#821422');
      rect(c,X-w*.47,-H*a,w*.94,1.7*k,warm)
     }
    }
    if(type==='E'){
     disk(c,0,-H*.49,H*.46,'#871320');disk(c,0,-H*.49,H*.39,warm)
    }
   }else if(type==='C'){
    for(const d of [-1,1]){
     stroke(c,-w+5*k,-H*.5+d*(H*.5-6*k),w-5*k,-H*.5-d*(H*.5-6*k),'#9d1620',9*k);
     stroke(c,-w+5*k,-H*.5+d*(H*.5-6*k),w-5*k,-H*.5-d*(H*.5-6*k),'#ff9230',4*k)
    }
   }
   for(const d of [-1,1])rect(c,d*(w-4.1*k)-1.55*k,-H+5*k,3.1*k,H-11*k,'#ffe06a');
   band(w-5*k,-H+1.5*k,Math.min(H*.24,8*k),warm);
   rect(c,-w+5*k,-H-1*k,2*w-10*k,2.5*k,'#fff9dd');
   center=y-H*.47;rad=Math.min(H*.35,.219*u)
  }else{
   const w=half-1.4*k,H=roof-lip;
   caseFace(w,-roof,-lip,Math.min(6*k,H*.21),'#0752cc','#b3fcff');
   if(wall){
    rect(c,-w+6*k,-roof+6*k,2*w-12*k,H-12*k,'#0a307d');
    for(let i=1;i<9;i++)rect(c,-w+6*k,-roof+H*i/9,2*w-12*k,3.5*k,'#08245c');
    for(const d of [-1,1])rect(c,d*(w-6*k)-2*k,-roof+5*k,4*k,H-11*k,cool);
    if(r.signs)for(const i of [0,1]){
     const a=-lip-u*(1.50-i*.31);
     poly(c,'#49caff',-w*.42,a,-w*.42,a+.12*u,0,a+.26*u,w*.42,a+.12*u,w*.42,a,0,a+.14*u)
    }
   }
   const bar=Math.min(.34*u,H-3*k);
   rect(c,-w+3*k,-lip-bar-1*k,2*w-6*k,bar,'#078efc');
   band(w-5*k,-lip-Math.min(bar*.68,12*k)-3*k,Math.min(bar*.68,12*k),cool);
   for(const d of [-1,1]){
    rect(c,d*(w-4*k)-2*k,-lip-bar,4*k,bar-2*k,cool);
    rect(c,d*(w-6*k)-3*k,-lip-4*k,6*k,4*k,'white')
   }
   rect(c,-w+4*k,-lip-3*k,2*w-8*k,3.6*k,'#ecffff');
   center=y-lip-(wall?.53*u:H*.54);rad=(wall?.235:.173)*u
  }
  if(debugBoxes){
   c.strokeStyle='#ff3d6e';c.lineWidth=2;
   c.strokeRect(-half,-roof,2*half,roof-lip)
  }
  c.restore();
  if(!r.signs){c.restore();return}
  const radius=Math.min(half*.64,clamp(9.5,rad,21));
  if(cue?.tight){
   disk(c,x,center,radius*1.64,'#fffef1');
   glint(c,x+radius*1.21,center-radius*1.06,radius*.85,'#fff')
  }else if(cue?.focus>0&&!reduceMotion.matches){
   // The brackets close on the same arrow. They provide a beat to
   // anticipate, without adding a meter, text or a new button.
   const p=cue.focus,rad=radius*(2.15-.61*p);
   c.save();c.globalAlpha*=.88*eased(p*2);
   c.beginPath();
   for(const angle of [0,Math.PI]){
    const a=.33+p*1.08;
    c.moveTo(x+rad*Math.cos(angle-a),center+rad*Math.sin(angle-a));
    c.arc(x,center,rad,angle-a,angle+a)
   }
   c.lineWidth=radius*.25;c.strokeStyle=dark;c.stroke();
   c.lineWidth=radius*.115;c.strokeStyle='white';c.stroke();
   c.restore()
  }
  sign(c,x,center,radius,jump,now);
  c.restore()
 }
 function coin(c,x,y,rad,t,bolt){
  const k=reduceMotion.matches?.91:.48+.52*Math.abs(Math.cos(t*3.4));
  c.save();c.translate(x,y);c.scale(k,1);
  if(bolt){
   disk(c,0,0,rad*1.53,'#0b2038');
   disk(c,0,0,rad*1.3,'#56f4ff');
   c.scale(rad,rad);poly(c,'#10314c',.12,-1.1,-.72,.16,-.08,.16,-.27,1.11,.78,-.19,.11,-.19,.56,-1.1)
  }else{
   disk(c,0,0,rad*1.12,'#7c361f');disk(c,0,-rad*.05,rad,'#ffed79');
   disk(c,0,-rad*.05,rad*.73,'#ffab26');rect(c,-rad*.11,-rad*.49,rad*.27,rad*.86,'#fffbac')
  }
  c.restore()
 }
 function props(v,g,r,t){
  const {s,u,scale,at}=r,base=g.m-s,c=v.c;
  const limit=Math.min(75,r.span*.91);
  for(const item of g.drops){
   if(item.gone||Math.abs(item.m-g.m)>limit)continue;
   const m=item.m-base;
   if((m<0||m>r.end)&&(g.mode!=='endless'||m< -30||m>r.end+30))continue;
   const [x,y]=at(m),level=item.level??.43;
   if(x< -u||x>v.w+u||y<0||y>v.h+u*2)continue;
   const Y=y-u*level;
   const alpha=streetAlpha(s,m);
   if(alpha<.01)continue;
   c.save();c.globalAlpha*=alpha;
   if(item.kind==='crystal')v.crystal(x,Y,u*.147,t+item.m);
   else coin(c,x,Y,Math.max(4.8,u*.108),t+item.m,item.kind==='bolt');
   c.restore()
  }
  for(const row of g.rows){
   if(row.broken||Math.abs(row.m-g.m)>limit||row.m<base||row.m>=base+r.end||!boxes[row.slots[1]])continue;
   barrier(v,g,r,row,row.m-base)
  }
  if(g.lap){
   for(let i=0;i<3;i++){
    const m=Circuit.marks[i].at;
    if(g.lap.stamps[i]!=='open'||m-s>limit||s>m+.8)continue;
    const [x,y]=at(m),low=i===1,level=low?.28:City.beams[m]+.53;
    v.sealTarget(x,y-u*level,clamp(9,u*(low?.184:.226),27),t,low)
   }
  }
 }

 function stripe(v,r,g){
  const {s,at,u}=r;
  if(s>42&&s<r.end-48)return;
  const [x,y]=at(0),c=v.c;
  if(x+u<0||x-u>v.w)return;
  const k=clamp(.58,u/70,1.62);
  c.save();c.translate(x,y);c.scale(k,k);
  rect(c,-4,-152,8,150,fg);
  rect(c,-.8,-147,2,141,'#cbe1ff');
  const finish=s>r.end/2;
  rect(c,-5,-166,72,43,fg);
  for(let i=0;i<8;i++)for(let j=0;j<2;j++)rect(c,-1+i*8,-162+j*8,8.15,8.15,(i+j)%2?'#121933':'#ffeeca');
  ink(c,finish?'FINISH':'START',31,-133,14,finish?'#ffdf73':'#edfff9');
  c.restore()
 }
 function stepMarks(v,g,r){
  const mark=g.imprint,age=mark?g.time-mark.when:1;
  if(age<0||age>=.185)return;
  const c=v.c,u=r.u,s=lapAt(mark.m),[x,y]=r.laneAt(s,mark.corner);
  const t=age/.185,power=mark.power,spread=.07+t*(.42+.32*power);
  c.save();c.translate(x,y-mark.lift*u);c.scale(City.direction(s)*u,u);c.rotate(mark.bank);
  c.globalAlpha=(1-t)**1.6*(.54+.45*power);
  // Paired contact strokes stay at the takeoff point. A hard landing
  // also kicks a little grit forward, away from the planted shoe.
  const tip=mark.landing?.14:-.08;
  poly(c,'#fff5d6',tip,-.016,tip-spread,-.035-.052*power,tip-spread*.31,-.009,tip,.006);
  if(mark.landing)poly(c,'#ffcc73',tip,0,tip+spread*.73,-.08,tip+spread*.22,0);
  for(let i=0;i<4;i++){
   const dx=mark.landing&&i===0?.75:-1;
   const s=tip+dx*spread*(.28+.21*i);
   const y=-.017-4*t*(1-t)*power*(.03+.15*rnd(43+i));
   disk(c,s,y,.011+.015*rnd(31+i),i%2?'#fffbe6':'#ffcb66')
  }
  c.restore()
 }
 function skid(c,g,x,y,u){
  if(reduceMotion.matches||g.tuck<.66||g.lift>.05)return;
  c.save();c.translate(x,y);c.scale(u,u);
  const f=eased((g.tuck-.66)/.32);
  for(let i=0;i<4;i++){
   const t=(g.time*5.2+i*.26)%1;
   const x=(i<2?.427:-.52)-t*.74;
   const h=-.015-Math.sin(t*Math.PI)*(.018+.031*rnd(i+5));
   c.globalAlpha=f*(1-t);
   poly(c,i%2?'#ffc954':'#fff8d6',x,h,x-.28,h-.045,x-.034,h+.021)
  }
  c.restore()
 }
 function tail(v,g,r){
  if(reduceMotion.matches||g.stun>.28)return;
  const c=v.c,{s,u,at,px,floor,dir}=r;
  stepMarks(v,g,r);
  const turn=City.turnDistance(s);
  const power=clamp(0,(g.speed-9)/28+g.flow*.45+g.fling*.17+g.runUp*.13,1)*eased(turn/4);
  if(power<.065)return;
  const col=g.starTrail?'#ffcd38':'#5cfaff';
  const h=.54-.33*g.tuck;
  const a=g.trace,b=g.m-r.s;
  c.save();
  // Use the original waist height of each sample. Diving no longer
  // translates the entire wake. Fade in seconds, including between ticks.
  if(a.length>2){
   let prev=null;
   for(let i=0;i<=a.length;i++){
    const [m,lift,when,corner]=i===a.length?[g.m,g.lift+h,g.time,g.corner]:a[i];
    if(when>g.time)continue;
    const [x,y]=r.laneAt(m-b,corner),Y=y-lift*u,alpha=clamp(0,1-(g.time-when)/.17,1);
    if(prev&&alpha>0){
     c.globalAlpha=.69*alpha*power;
     stroke(c,prev[0],prev[1],x,Y,col,u*.065*alpha);
     stroke(c,prev[0],prev[1]-.091*u,x,Y-.091*u,'#fffcec',u*.018*alpha);
     if(g.starTrail&&Math.floor(when*100+.5)%6===0)v.sparkle(x,Y,u*.052,'#ffdd47')
    }
    prev=[x,Y]
   }
  }
  c.globalAlpha=.19+.48*power;
  for(let i=0;i<2;i++){
   const len=u*(.33+power*(.44+.89*rnd(88+i))+.08*Math.cos(g.step+i));
   const y=floor-u*(h+g.lift+(i-.55)*.148);
   const delta=clamp(-.56,g.flightY*.50-g.bank*.62,.56);
   poly(c,i?'#fffbf2':col,px-dir*u*.14,y,px-dir*len,y+len*delta,px-dir*u*.09,y+u*(.013+power*.021))
  }
  if(power>.61)for(let i=0;i<15;i++){
   const tick=(g.time*(2.27+rnd(61+i))+rnd(67+i))%1;
   const x=dir>0?v.w*(1-tick):v.w*tick,y=v.h*(i%2?.12+.12*rnd(16+i):.73+.25*rnd(71+i));
   c.globalAlpha=power*.44*Math.sin(Math.PI*tick);
   stroke(c,x,y,x+dir*v.w*(.02+.13*rnd(i+80)),y,i%2?'#fff6e8':col,1+1.8*rnd(i))
  }
  c.restore()
 }
 function player(v,g,r){
  const {px,floor,dir,u,s,at}=r,c=v.c;
  tail(v,g,r);
  c.save();
  if(dir<0){c.translate(px*2,0);c.scale(-1,1)}
  const turn=City.turnDistance(s);
  // Show the runner's back briefly on the vertical tangent. The signed
  // lateral component keeps the same foot and wrist through the reversal.
  const yaw=Math.max(0,1-turn/5.6)**2;
  const lean=.94*Math.tanh(g.bank)*eased(turn/5.3);
  const feet=floor-u*g.lift;
  if(r.socket&&lean){
   const dx=r.socket.x-px,dy=r.socket.y-feet;
   r.socket.x=px+dx*Math.cos(lean)+dy*Math.sin(lean);
   r.socket.y=feet+dy*Math.cos(lean)-dx*Math.sin(lean)
  }
  c.translate(px,feet);c.rotate(lean);c.translate(-px,-feet);
  skid(c,g,px,feet,u);
  v.hero(g,px,floor,u,0,r.socket,yaw,dir);c.restore();
  if(debugBoxes){
   const y=floor-u*g.lift;
   stroke(c,px,y,px,y-u*(.94-.52*g.duck),'#a2ff58',4)
  }
 }
 function draw(v,g,t,landscapeOnly=false){
  const r=lens(v,g),c=v.c;
  const level=activeCues(g);
  r.timed=level===Circuit.cues.timed;
  r.signs=level!==Circuit.cues.off;
  c.save();c.lineJoin='round';c.lineCap='round';
  backdrop(v,g,r,t);
  c.save();c.globalAlpha=.69;horizon(v,g,r);c.restore();
  rect(c,0,0,v.w,v.h,'#11143420');
  slabs(v,r);
  lane(v,g,r);stripe(v,r,g);girders(v,g,r);highLine(v,g,r);
  if(r.end===LAP){
   highLine(v,g,r,true);
   for(const q of City.cuts)bypass(v,g,r,q)
  }
  props(v,g,r,t);
  // Keep the actual target above the coins and bridges. Only the preview
  // is part of the girder layer, so it can recede with the scenery.
  const socket=g.hook||r.aim;
  if(socket&&!socket.cut)catchPoint(v,g,r,socket.rail,r.aim);
  if(g.pacer)v.pacer(g,g.pacer.inner?r.laneAt:r.at,r.s,r.u);
  if(g.dream?.stage===2)v.tide(g,r.px,r.floor,r.u,r.scale,r.dir,t);
  if(!landscapeOnly){player(v,g,r);award(v,g,r)}
  c.restore()
 }
 // The opaque lobby sits above the track. Painting this starting line in
 // idle time lets the browser prepare paths and textures on the same canvas.
 function prime(v){
  if(cached)return;
  const runner={m:City.ENTRY,mode:'circuit',lapMeters:LAP,time:0,step:0,speed:10.7*City.tempo,runUp:0,portrait:1,skin:0,
   cam:0,vy:0,action:'',lift:0,flow:0,rise:0,duck:0,turn:0,stun:0,
   trace:[],rows:[],drops:[{kind:'coin',m:City.ENTRY+6}]};
  Stride.init(runner);
  draw(v,runner,0)
 }
 return {lens,draw,prime,sign};
})();
