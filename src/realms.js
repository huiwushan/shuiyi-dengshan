'use strict';
const Realms=(()=>{
 const art=new Image();art.src='realms.webp';
 const data=[
 ['熔岩王座','岩浆追逐 · 借坡弹射','#210f28','#bc4031','#ffb640',[112,448,798],[42,184,318,531,623,872],['灰烬门','熔池','赤岩厅','裂谷','地火桥','炽石阶','焚心炉','硫磺谷','龙脊','王座']],
 ['青帝神域','摆动藤蔓 · 树冠飞跃','#082e3c','#42916a','#dcff83',[174,375,609],[28,116,285,466,550,764,862],['种子殿','长生藤','树屋','根须桥','萤火池','神木廊','风之谷','林冠','望月枝','天穹']],
 ['灰雾之城','反重力场 · 高空传送','#191633','#65639c','#ede1ff',[94,498,888],[20,139,276,366,520,754,823],['雾门','旧礼堂','倒悬钟','轮回廊','长夜','观星台','紫晶塔','时之门','裂隙','永昼']],
 ['赛博天际线','高塔连跳 · 电磁加速','#0b1236','#49297b','#4cfff2',[68,164,320,540,623,838],[10,98,270,380,468,574,762,905],['零号线','霓虹街','信标','能源塔','光速桥','云梯','磁悬轨','电弧湾','空中城','终端']],
 ['月亮湾','湖面飞行 · 巨环回廊','#151d4c','#f19a78','#9bf7ff',[151,428,808],[32,98,277,365,498,613,760,877],['湖畔','观潮亭','弧光门','水镜','弦月梯','湖心岛','暮色码头','望湖台','星桥','月门']]
 ];
 data.push(
 ['云海栈道','跳跃上层 · 山脊飞桥','#1c3557','#be8e62','#ffdb8c',[121,352,636],[21,158,293,416,536,773,890],['日出','天桥','松涛','崖壁','白鹿亭','云梯','鹰峰','索桥','回风','山门']],
 ['霓虹下城','滑行穿隧 · 地下捷径','#141432','#214553','#66ffff',[181,472,845],[94,260,381,567,780,915],['地铁口','雨街','星幕','环城路','隧道','街角','暗渠','夜市','灯塔','终点']],
 ['风暴船坞','连续摆荡 · 风门冲刺','#122238','#31728a','#f3ee83',[76,326,507,870],[36,156,271,446,598,770,902],['港口','灯塔','锚桥','潮汐','船台','风口','龙门吊','堤岸','码头','终点']]);
 const forks=[[62,191,382,584,828],[40,134,295,423,606,791],[114,202,373,552,656,802]];
 function branch(before,d){
  const kind=g.track-8;if(kind<0)return;
  for(const x of forks[kind]){
   if(before>=x||d<x)continue;
   const ok=[g.action==='w'&&g.lift>.35&&!g.hook&&!g.dives,g.action==='s'&&!g.onDeck,g.hook&&g.chain>=2][kind];
   if(!ok)continue;
   g.routeBurst=[x,x+25,kind];g.carry=41;
   if(kind===0)g.express=[x,x+25,'云上飞桥',1];
   if(kind===1){g.age=0;g.onDeck=false;g.lift=0}
   if(kind===2){g.hook.v=8.4;g.overdrive=g.time+1.35}
   notify(['飞桥 · 越过山脊','隧道 · 低位穿行','顺风 · 连荡加速'][kind],.78)
  }
  if(g.routeBurst&&d>=g.routeBurst[1])g.routeBurst=null;
  if(g.routeBurst?.[2]===1&&g.action==='s')g.carry=41
 }
 function forkArt(v,at,d,H){
  const k=g.track-8;if(k<0)return;
  const c=v.c,col=data[g.track-3][4];c.save();c.textAlign='center';c.font='bold 13px sans-serif';
  for(const x of forks[k]){
   if(x>d+43||x<d-41)continue;
   const [X,Y]=at(x),h=Y-H*1.83;
   c.fillStyle='#081c30ed';c.fillRect(X-51,h-17,102,24);c.fillStyle=col;
   c.fillText(['↑ 跳上飞桥','↓ 滑入隧道','连荡 × 2'][k],X,h);
   for(let j=0;j<25;j++){
    let [a,b]=at(x+j),[u,z]=at(x+j+1);
    if(k===2){
     if(j%6===0){c.beginPath();c.ellipse(a,b-H*1.02,H*.21,H*.88,0,0,Math.PI*2);c.strokeStyle=col;c.lineWidth=3;c.stroke()}
    }else{
     const dy=H*(k?.65:2.75);v.line(a,b-dy,u,z-dy,'#12243b',12);v.line(a,b-dy,u,z-dy,col,3);
     if(k&&j%5===0)v.line(a,b-dy+4,a,b,'#88daff33',4)
    }
   }
  }
  c.restore()
 }
 function extend(beams,shafts,lanes){
  data.forEach((r,i)=>{
   shafts.push(r[5].map(a=>({a,b:a+12,count:3,dir:a>240&&a<720?-1:1})));
   const list=[];for(let j=0,x=0;x<950;j++){
    const width=[33,54,27,29,61,39,32,68][i]+(j%3)*4;
    list.push({a:x,b:Math.min(959,x+width),h:3.05+((j*3+i)%7)*.15});x+=width+[12,19,9,8,14,14,18,6][i]
   }
   beams.push(list);
   lanes.push(r[6].filter((x,j)=>j%2===0&&x>20&&x<902).map((x,j)=>[x,Math.min(x+37,...r[5].filter(n=>n>x).map(n=>n-6),x<690?690:949),r[7][j+2]+'快线',j%2]).filter(l=>l[1]-l[0]>17))
  })
 }
 function profileAt(d){
  const k=g.track-3,u=d*Math.PI/480;
  const z=Math.min(1,...[0,216,264,696,744,960].map(n=>Math.abs(d-n)/24));
  return z*z*[1.95*Math.sin(8*u)-.7*Math.sin(16*u),Math.sin(6*u)*1.42+.48*Math.sin(15*u),1.64*Math.cos(5*u),1.33*Math.tanh(4*Math.sin(u*8)),-2.15*Math.sin(u)*Math.cos(u*2),2.3*Math.sin(5*u)+.6*Math.cos(13*u),1.5*Math.tanh(5*Math.sin(6*u)),.88*Math.sin(11*u)][k]
 }
 function bridge(d){
  if(g.time<g.vineUntil&&g.vine&&d>=g.vine&&d<g.vine+42)return 1.55;
  const row=data[g.track-3];if(!row)return null;
  const pad=row[6].find(m=>d>=m+5&&d<m+29);
  return pad==null?0:1.24+.32*Math.sin((d-pad)/8)
 }
 function field(d){return g.track===5&&((d>=184&&d<212)||(d>=396&&d<441)||(d>=778&&d<805))}
 function pace(dt,before){if(g.cam===0&&!g.wall)branch(before,lapAt(g.m));
  if(g.cam!==0||g.wall)return;
  const d=lapAt(g.m);
  if(g.track===3){
   g.lavaGap=clamp(0,(g.lavaGap??28)+(g.speed-12)*dt,35);
   if(!g.lavaGap){g.lavaGap=25;g.stun=.62;g.carry=0;notify('熔岩灼伤 · 暂时减速',1)}
  }
  if(g.track===5&&before<455&&d>=455&&g.lift>.8){g.m+=22*STRETCH;g.hook=null;g.express=null;g.lift=1;g.action='w';g.vy=1;g.onDeck=false;notify('折跃 · 穿过 33 米',1)}
  if(g.track===6&&[116,370,577,891].some(x=>before<x&&d>=x)){g.carry=39;g.rush=.5;notify('电磁推进',.6)}
  if(g.track===7&&[56,315,519,862].some(x=>before<x&&d>=x)&&!g.hook&&!g.express){g.action='w';g.onDeck=false;g.vy=6.8;g.carry=32;g.jumps=1;g.age=0;notify('踏浪飞跃',.65)}
 }
 function backdrop(v,x,t){
  const r=data[g.track-3];if(!r)return;
  const {w,h,c}=v,k=g.track,ink=r[4],L=Math.min(w,h);
  c.save();c.fillStyle=v.gradient(0,h,r[2],r[3],r[2]);c.fillRect(0,0,w,h);
  const cycle=(i,rate)=>((i*w/9-x*rate)%(w*1.5)+w*1.5)%(w*1.5)-w*.22;
  if(art.naturalWidth){
   const i=[0,1,2,3,4,5,3,4][k-3],a=627*(i%2)+2,b=418*Math.floor(i/2)+2;
   const W=Math.max(w*1.12,h*1.49),H=W/1.5;
   const off=(w-W)*(.5+.25*Math.sin(x*.0014));
   c.drawImage(art,a,b,623,414,off,(h-H)*.19,W,H);
   c.fillStyle=v.gradient(0,h,'#0d173844','#09142d38','#04142986');c.fillRect(0,0,w,h);
   if(k===10||k===9){c.fillStyle=k===10?"#0a385ca1":"#17324d88";c.fillRect(0,0,w,h);for(let i=0;i<42;i++){let X=cycle(i*.4,.23),Y=h*((t*.75+i*.67)%1);v.line(X,Y,X-6,Y+22,"#e0edff59",1)}}
   if(k===6){for(let j=0;j<6;j++){let u=((t*.14+j*.27)%1)*w;v.line(u,h*(.32+j*.08),u+50,h*(.32+j*.08),'#8cfffd95',1.5)}}
   if(k===4)for(let j=0;j<7;j++){const X=cycle(j*1.64,.23);c.beginPath();c.moveTo(X,0);c.quadraticCurveTo(X-17,h*.13,X+12*Math.sin(t+j),h*(.14+.07*(j%3)));c.strokeStyle='#16332ca8';c.lineWidth=4;c.stroke()}
  }else{
  c.globalAlpha=.8;v.oval(w*.75,h*.21,L*.098,L*.098,k===3?'#ff7f39':'#fff2c7');
  for(let i=0;i<14;i++){
   const X=cycle(i,.09),Y=h*(.28+.24*Math.sin(i*3.73)**2),W=w*.078;
   if(k===3){v.poly([[X-W*2,h],[X,Y],[X+W,Y],[X+W*3,h]],'#391e30');v.line(X+W*.3,Y,X+W*.62,Y+h*.19,ink,4)}
   if(k===4){v.line(X,Y,X-W,h,'#153e38',W*.39);for(let j=0;j<8;j++)v.oval(X+Math.sin(j)*W,Y+Math.cos(j)*W*.52,W*.68,W*.63,j%2?'#16584c':'#31795b')}
   if(k===5||k===6){
    c.fillStyle=r[2];c.fillRect(X,Y,W,h);v.line(X,Y,X+W,Y,ink,2);
    if(k===5){v.poly([[X,Y],[X+W*.5,Y-W],[X+W,Y]],r[2]);v.oval(X+W/2,Y+W*.6,W*.34,W*.34,ink);v.line(X+W/2,Y+W*.6,X+W*.65,Y+W*.39,r[2],2)}
    else for(let j=0;j<10;j++)v.line(X+4,Y+12*j,X+W*.69,Y+12*j,j%3?'#345094':'#fc39bd',3)
   }
   if(k===7)v.poly([[X-2*W,h*.68],[X,Y+.14*h],[X+W*3,h*.68]],'#354b6c')
  }
  if(k===7||k===5){
   const X=w*.55-Math.sin(x*.001)*w*.14,Y=h*.64,R=L*.36;
   c.save();c.translate(X,Y);
   if(k===7){
    for(let i=0;i<3;i++){c.beginPath();c.ellipse(0,-R*.69,R*.75-i*R*.045,R*1.15-i*R*.056,0,0,Math.PI*2);c.strokeStyle=['#364969','#9ab8cd','#527290'][i];c.lineWidth=R*(.34-.09*i);c.stroke()}
    for(let j=-33;j<1;j++){const a=Math.asin(clamp(-1,(j/20+.69)/1.16,1));for(const s of [-1,1])v.line(s*R*.75*Math.cos(a)-R*.127,j*R/20,s*R*.75*Math.cos(a)+R*.127,j*R/20,ink,1)}
   }else{
    c.translate(0,-R);c.rotate(t*.16);
    for(let j=0;j<60;j++){v.line(0,R,0,R*(j%5?.96:.83),ink,3);c.rotate(Math.PI/30)}
    v.line(0,0,0,R*.8,ink,5);v.line(0,0,R*.5,0,ink,4)
   }
   c.restore()
  }
  if(k===7||k===3){c.fillStyle=v.gradient(h*.64,h,k===3?'#fa652a':'#5887ab',r[2]);c.fillRect(0,h*.64,w,h*.36)}
  }
  for(let i=0;i<(Options.low()?20:66);i++){
   const X=cycle(i*.213,.17),Y=((i*.627-t*.056)%1+1)%1;
   c.globalAlpha=.36+.26*Math.cos(i+t*2);
   if(k===7)v.line(X,h*(.64+.36*Y),X+L*.13,h*(.64+.36*Y),ink,1.6);
   else v.oval(X,Y*h,2,3,ink)
  }
  c.restore()
 }
 function marks(v,at,s,H){
  const {c}=v;c.save();forkArt(v,at,s,H);
  if(g.track===3){
   const [x]=at(s-(g.lavaGap??28)/STRETCH);const sign=way(s);
   for(let j=0;j<14;j++){const [u,y]=at(s-(g.lavaGap??28)/STRETCH-j*.7);v.oval(u,y-H*.16,H*.35,H*(.3+.22*Math.sin(j+g.time*9)),j%2?'#ffae32':'#fc4935')}
   if(x>0&&x<v.w)v.line(x,0,x-sign*8,v.h,'#ff522060',5)
  }
  if(g.track===5)for(const [a,b] of [[184,212],[396,441],[778,805],[455,456]]){
   if(a>s+45||b<s-45)continue;
   for(let i=a;i<=b;i+=3){const [x,y]=at(i);v.line(x,y,x,y-H*3.5,'#ce9dff4d',10);v.line(x-4,y-H,x,y-H-8,'#eedaff',2);v.line(x+4,y-H,x,y-H-8,'#eedaff',2)}
   const [x,y]=at(a);c.textAlign='center';c.fillStyle='white';c.font='bold 14px sans-serif';c.fillText(a===455?'腾空传送':'反重力 ↑',x,y-2*H)
  }
  if(g.track===6||g.track===7)for(const a of g.track===6?[116,370,577,891]:[56,315,519,862]){
   if(Math.abs(a-s)>45)continue;
   for(let i=0;i<4;i++){const [x,y]=at(a+i*.8);v.line(x-6*way(a),y-18,x,y-10,'#b2fffd',4);v.line(x-6*way(a),y-2,x,y-10,'#b2fffd',4)}
  }
  if(g.time<g.vineUntil&&g.vine&&s<g.vine+46)for(let i=g.vine;i<g.vine+42;i++){const [x,y]=at(i),[u,z]=at(i+1);v.line(x,y-H*1.55,u,z-H*1.55,'#c6ff45',6);v.oval(x,y-H*1.55,4,6,'#298053')}
  c.restore()
 }
 return {data,art,branch,extend,profileAt,bridge,field,pace,backdrop,marks}
})();
