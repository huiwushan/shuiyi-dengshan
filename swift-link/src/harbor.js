'use strict';

// Skyline, bridge, cranes and elevated paths adapted from the Yungang contribution.
const PortCourse=(()=>{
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

 const decks=[
    [[31,1.18],[44,1.24],[58,2.70],[60,2.70]],
    [[72,1.22],[80,1.22],[93,2.49],[96,2.49]],
    [[164,1.17],[175,1.26],[183,2.18],[187,2.18]],
    [[192,1.22],[198,1.50],[205,1.18]],
    [[231,1.18],[241,1.23],[252,2.71],[257,2.62]],
    [[266,1.22],[271,1.22],[283,2.86],[293,2.14]],
    [[310,1.16],[321,1.23],[333,2.44]],
    [[394,1.16],[410,1.21],[423,3.06],[428,2.44]],
    [[442,1.19],[451,1.19],[460,2.84],[472,1.18]],
    [[480,1.18],[485,1.26],[500,3.12],[503,2.85]],
    [[521,1.18],[532,1.25],[542,2.46]],
    [[561,1.17],[571,1.18],[581,2.74],[583,2.74]],
    [[586,1.33],[594,1.23],[603,3.09]],
    // A low entry catches a street swing before rising to the last ring.
    [[621,1.18],[630.5,1.26],[637.5,2.67],[642,2.14],[645,1.52]],
    [[653,1.17],[659,1.21],[669,2.78],[676,1.28]]
  ];
 // Fit the harbour's variable-height decks to the two bends of the main circuit.
 const lanes=decks.map(nodes=>nodes.map(([m,y])=>[m*960/680,Math.min(2.58,y)]))
  .filter(nodes=>!(nodes[0][0]<265&&nodes.at(-1)[0]>212)&&!(nodes[0][0]<746&&nodes.at(-1)[0]>690));
 const pads=lanes.map(nodes=>Math.round(nodes[0][0])-8);
 function height(d){
  for(const nodes of lanes)if(d>=nodes[0][0]&&d<=nodes.at(-1)[0])return profile(nodes,d);
  return 0
 }
 let cache;
 function draw(v,x,s,t){
  const {c,w,h}=v,p=themes.apricot;
  if(!cache)cache=[skyline(p,0),skyline(p,1),harbor(p)];
  c.save();
  const sky=c.createLinearGradient(0,0,0,h*.76);
  p.sky.forEach((col,i)=>sky.addColorStop(i/3,col));
  rect(c,0,0,w,h,sky);
  glow(c,.71*w,.32*h,h*.21,'#ffe78b80');disk(c,.71*w,.32*h,h*.073,p.disc);
  const k=h/900;
  tile(v,cache[0],k,-x*.045,h*.19);
  tile(v,cache[1],k,-x*.10,h*.24);
  tile(v,cache[2],k,-x*.23,h*.165);
  rect(c,0,h*.75,w,h*.26,p.water);
  for(let i=0;i<66;i++)rect(c,(rnd(i)*w+t*5+i*4)%w,h*(.75+.25*rnd(i+90)),rnd(20+i)*w*.13,2,'#ffd79970');
  rect(c,0,0,w,h,'#121443'+Math.round(35+85*eased((s-650)/170)).toString(16));
  c.restore()
 }
 return {pads,height,draw}
})();
