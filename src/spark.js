'use strict';
const Spark=(()=>{
 const colors=['#ff5714','#84ff43','#b7a2ff','#ed49fe','#00bfff','#ff9e12'],sprites=[];
 function glow(c,x,y,r,i){
  if(!sprites[i]){
   const cv=sprites[i]=document.createElement('canvas');cv.width=cv.height=80;
   const p=cv.getContext('2d'),g=p.createRadialGradient(40,40,0,40,40,40);
   g.addColorStop(0,'white');g.addColorStop(.15,colors[i]);g.addColorStop(.44,colors[i]+'77');g.addColorStop(1,colors[i]+'00');p.fillStyle=g;p.fillRect(0,0,80,80)
  }
  c.drawImage(sprites[i],x-r,y-r,r*2,r*2)
 }
 function star(c,x,y,r,i){
  glow(c,x,y,r*2,i);c.fillStyle='white';c.beginPath();
  for(let j=0;j<8;j++){const a=j*Math.PI/4,f=j%2?.14:1;c.lineTo(x+Math.cos(a)*r*f,y+Math.sin(a)*r*f*1.34)}c.fill()
 }
 function orbit(c,w,h,t,card=-1,front=false){
  c.save();c.globalCompositeOperation='lighter';const mini=card>=0,S=Math.min(w,h);
  for(let k=0;k<3;k++){
   const id=mini?card:k===1?5:4,a=t*(mini?3:1.9+k*.26)+k*2.094;
   if(mini&&front!==(Math.sin(a)>0))continue;
   const pt=q=>[w*((mini?.5:w<h?.41:.74)+(mini?.43:w<h?.56:.29)*Math.cos(q)),h*((mini?.68:w<h?.62:.59)+Math.sin(q)*(mini?.12:.18)-.11*Math.cos(q)+.04*Math.sin(3*q+2*t+k))];
   for(let j=0;j<30;j++){
    const p=pt(a-j*.05);c.globalAlpha=(1-j/30)*.85;
    c.beginPath();c.moveTo(...p);c.lineTo(...pt(a-(j+1)*.05));
    c.lineWidth=S*(mini?.045:.018);c.strokeStyle=colors[id]+'55';c.stroke();
    c.lineWidth=S*(mini?.016:.004);c.strokeStyle=colors[id];c.stroke();
    if(j%3===0)glow(c,p[0]+Math.sin(j+t*9)*8,p[1]+Math.cos(j+t*5)*9,S*(mini?.06:.018),id)
   }
   c.globalAlpha=.92;star(c,...pt(a),S*(mini?.062:.027),id)
  }
  for(let j=0;j<(mini?32:Options.low()?44:114);j++){
   if(mini&&front!==(j%3===0))continue;
   const u=(j*.618+t*(mini?.4:.17)+t*.031*(j%5))%1,id=mini?card:j%2?4:5;
   const x=mini?76+(j%2?1:-1)*(50+19*Math.sin(t*3+j+u*6)):w*(1.08-u*1.24),y=mini?253-u*253:h*((j*.317)%1+.32*u-.16+.05*Math.sin(j+t*2));
   c.globalAlpha=Math.sin(u*Math.PI)*(.55+.42*Math.cos(j+t*3)**2);
   const r=mini?15:S*(.009+.004*(j%5));glow(c,x,y,r,id);
   if(!mini){if(j%9===0)star(c,x,y,r*.62,id);continue}
   c.fillStyle=c.strokeStyle=colors[id];c.lineWidth=2;c.beginPath();
   if(id===1)c.ellipse(x,y,4,10,j+t*5,0,7);
   else if(id===2)c.arc(x,y,6,0,7);
   else if(id===3)c.rect(x-4,y-4,8,8);
   else{c.moveTo(x,y);c.lineTo(x+6,y+22);c.lineTo(x-2,y+14)}
   if(id===2||id===3)c.stroke();else c.fill()
  }
  c.restore()
 }
 function wall(v,x,top,bottom,side,H){
  if(bottom<=top)return;
  const c=v.c,W=clamp(31,H*.86,80),a=x+side*H*.22,L=side<0?a-W:a,B=W*.78,R=B*.48;
  c.save();c.fillStyle='#502128';c.fillRect(L-2,top-2,W+4,bottom-top+4);
  c.beginPath();c.rect(L,top,W,bottom-top);c.clip();
  for(let n=0;top+n*R<bottom;n++)for(let j=-1;j<3;j++){
   const X=L+(j+(n%2)*.5)*B,Y=top+n*R;
   c.fillStyle=['#b74228','#933021','#c95330','#a33628','#ce583c'][(n*7+j+5)%5];c.fillRect(X+1,Y+1,B-2,R-2);
   c.fillStyle='#ffae758c';c.fillRect(X+1,Y+1,B-2,2);
   c.fillStyle='#5a121870';c.fillRect(X+1,Y+R-4,B-2,3)
  }
  c.fillStyle='#ffbb85';c.fillRect(a-2,top,4,bottom-top);c.restore()
 }
 return {orbit,wall}
})();
