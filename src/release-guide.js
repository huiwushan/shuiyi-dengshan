'use strict';
const ReleaseGuide=(()=>{
 const start=-.21,end=.68;
 function ready(h){return !!h&&h.angle>start&&h.angle<end}
 let tries=0;
 function connect(p){
  if(p.online||p.event||p.drill||scores.learntRelease||tries>=3)return;
  p.hook.tutorial=true;tries++
 }
 function success(){
  if(!scores.learntRelease){scores.learntRelease=true;save()}
 }
 function rate(p){
  if(!p.hook?.tutorial||p.event||p.chaseLead||p.online||p.bump)return 1;
  return 1-.75*eased((p.hook.angle+.28)/.45)
 }
 function draw(c,p,from,to){
  const hook=p.hook;
  if(!hook||p.bump||p.transfer||p.scene)return;
  if(hook.tension&&!reduceMotion.matches&&!Options.low()){
   const f=hook.tension;c.save();c.strokeStyle='hsla('+(185-145*f)+',100%,70%,.78)';c.lineWidth=1+f*2;c.beginPath();c.moveTo(...from);
   c.quadraticCurveTo((from[0]+to[0])/2+Math.sin(p.time*74)*f*6,(from[1]+to[1])/2,...to);c.stroke();c.restore()
  }
  const hot=ready(hook),intro=hook.tutorial,still=reduceMotion.matches;
  if(!hot&&!intro&&hook.angle<start-.48)return;
  if(!hot&&!still){const k=eased((hook.angle-start+.48)/.48);c.save();c.strokeStyle='#ffdd75';c.globalAlpha=k*.92;c.lineWidth=3;c.shadowColor='#ffb133';c.shadowBlur=k*10;c.beginPath();c.moveTo(...from);c.lineTo(from[0]+k*(to[0]-from[0]),from[1]+k*(to[1]-from[1]));c.stroke();c.restore()}
  const matrix=c.getTransform(),ratio=c.canvas.width/view.w;
  const a=matrix.transformPoint({x:from[0],y:from[1]}),b=matrix.transformPoint({x:to[0],y:to[1]});
  const x=a.x/ratio,y=a.y/ratio,dx=(b.x-a.x)/ratio,dy=(b.y-a.y)/ratio;
  if(Math.hypot(dx,dy)<12)return;
  c.save();c.setTransform(ratio,0,0,ratio,0,0);
  const u=clamp(0,(hook.angle-start)/(.68-start),1);
  if(hot){
   const pulse=still?1:.7+.3*Math.sin(u*Math.PI);
   c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x+dx,y+dy);
   c.shadowColor='#ffbe21';c.shadowBlur=14*ratio;
   for(const [w,color] of [[16*pulse,'#ffbf293d'],[8,'#ffb31f'],[4,'#fff9aa'],[1.6,'#fff']]){
    c.lineWidth=w;c.strokeStyle=color;c.stroke()
   }
   c.shadowBlur=0;
   for(let i=0;i<5;i++){
    const t=still?(i+.5)/5:(i*.2+u*.42)%1;
    const r=(i%2?7:11)*(.5+.5*Math.sin(t*Math.PI));
    c.save();c.translate(x+dx*t,y+dy*t);c.rotate(.19);
    c.beginPath();for(let j=0;j<8;j++){const k=j%2?r*.21:r;c.lineTo(Math.cos(j*Math.PI/4)*k,Math.sin(j*Math.PI/4)*k*1.35)}
    c.closePath();c.strokeStyle='#ffb82f';c.lineWidth=2;c.stroke();c.fillStyle='#ffffe0';c.fill();c.restore()
   }
  }
  if(intro){
   const text=hot?'现在松手！':'按住，等绳发光';
   c.font='bold 14px sans-serif';c.textAlign='center';c.textBaseline='middle';
   const width=c.measureText(text).width+28;
   const left=clamp(6,x+dx*.53+(x+dx*.53<view.w/2?20:-width-20),view.w-width-6);
   const top=clamp(view.h*.27,y+dy*.58-16,view.h*.70);
   c.translate(left+width/2,top+16);
   if(hot&&!still){const k=1+.06*Math.sin(Math.PI*u);c.scale(k,k)}
   c.beginPath();c.roundRect(-width/2,-16,width,32,12);c.fillStyle=hot?'#ffdb58':'#071d33ef';c.fill();
   c.strokeStyle=hot?'#fff5bd':'#89ebe7';c.lineWidth=1.5;c.stroke();
   c.fillStyle=hot?'#382005':'#fff';c.fillText(text,0,0)
  }
  c.restore()
 }
 return {connect,ready,rate,success,draw}
})();
