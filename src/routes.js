'use strict';
// Map coordinates are authored on the same 960-unit loop as coursePoint.
const Routes=(()=>{
 const portRails=[[0,15],[27,48],[69,85],[162,184],[232,250],[266,285],[315,330],[382,406],[443,461],[480,488],[498,503],[523,538],[562,580],[589,600],[628,641],[663,676],[114,143]];
 const beams=[
  [[0,43],[53,81],[93,119],[161,200],[210,223],[267,320],[340,355],[370,419],[439,468],[483,510],[545,602],[626,684],[755,786],[818,863],[879,902],[919,953]],
  [[0,22],[32,65],[105,151],[164,187],[197,217],[268,291],[307,340],[346,384],[390,449],[464,510],[567,595],[601,650],[656,687],[752,788],[801,837],[887,935]],
  portRails.map(([a,b])=>[a*960/680,b*960/680])
 ].map((rows,k)=>rows.map(([a,b],i)=>({a,b,h:[3.18,3.67,3.34,3.86,3.48][(i*3+k)%5]})));
 const shafts=[[132],[77,531,852],[576]].map(list=>list.map(a=>({a,b:a+12,count:3,dir:a>240&&a<720?-1:1})));
 const lanes=[
  [[79,112,'林间索道'],[409,454,'穿林捷径'],[779,816,'松冠飞道'],[306,336,'杉林峡口',1],[661,690,'峰顶栈道',1]],
  [[146,186,'跨线桥'],[376,428,'上层匝道'],[779,824,'高架快线'],[318,356,'地铁天井',1],[634,679,'跨江快轨',1]],
  [[60,113,'吊装通道'],[381,425,'吊车横梁'],[807,847,'港区吊轨'],[196,230,'跨海索桥',1],[465,518,'吊臂飞渡',1],[641,687,'灯塔航线',1],[899,945,'离港快线',1]]
 ];
 Realms.extend(beams,shafts,lanes);
 // A second road skirts the secondary towers. Both paths share race progress.
 const bypasses=shafts.map((row,k)=>row.map((wall,j)=>{
  const a=wall.a-16,b=wall.b+26+4*((k+j)%3);
  return {a,b,wall,depth:1.4+.32*((k+j)%3),badge:wall.a+4}
 }).filter(z=>z.a>4&&z.b<952&&(z.b<214||z.a>266&&z.b<694||z.a>750)&&!row.some(w=>w!==z.wall&&w.a<z.b+4&&w.b>z.a-4)));
 const under=d=>bypasses[g.track].find(z=>d>=z.a&&d<z.b);
 function path(z,d){
  if(!z||d<z.a||d>=z.b)return coursePoint(d);
  const u=(d-z.a)/(z.b-z.a),[x,y]=coursePoint(z.a),[X,Y]=coursePoint(z.b);
  return [x+(X-x)*u,y+(Y-y)*eased(u)+z.depth*Math.sin(Math.PI*u)**2]
 }
 function choose(before){
  if(!g.practice)return;
  const d=lapAt(g.m);
  if(g.tunnel&&(d>=g.tunnel.b||d<g.tunnel.a)){
   g.tunnel=null;g.carry=Math.max(21,g.speed);g.turbo=false
  }
  const z=under(d);
  if(!z)return;
  if(before<z.a&&g.time<g.takeLow){
   resetMotion();g.express=null;g.onDeck=false;g.action='s';g.age=0;g.tunnel=z;g.turbo=false;g.takeLow=0;
   notify('下层通道 · 跳起吃光环',1.1)
  }
  if(g.tunnel&&before<z.badge&&d>=z.badge&&g.lift>.38){
   g.turbo=true;notify('穿环成功 · 加速出弯',.95)
  }
 }
 function drawFork(v,at,s,H,project){
  if(!g.practice)return;
  const c=v.c;
  for(const z of bypasses[g.track]){
   if(s<z.a-45||s>z.b+36)continue;
   const active=g.tunnel===z,ink=active?'#68fff3':'#ffdc86';
   c.save();c.globalAlpha=active?1:.78;
   const point=d=>project(path(z,d));
   for(let i=z.a;i<z.b;i++){
    const [x,y]=point(i),[X,Y]=point(i+1);
    v.line(x,y+H*.09,X,Y+H*.09,'#09192c',H*.25);
    v.line(x,y-2,X,Y-2,ink,4);
    if(i%5===0)v.line(x,y+7,x,y+H*.45,'#395a73',4)
   }
   const [x,y]=point(z.badge);
   if(!active||!g.turbo){
    c.beginPath();c.ellipse(x,y-H*1.05,H*.31,H*.62,0,0,Math.PI*2);
    c.lineWidth=4;c.strokeStyle='#ffd759';c.shadowBlur=12;c.shadowColor='#ffa520';c.stroke();c.shadowBlur=0;
    c.font='bold 14px sans-serif';c.textAlign='center';c.fillStyle='#ffedac';c.fillText('↑',x,y-H)
   }
   if(s<z.a+1){
    const [a,b]=at(z.a);
    c.fillStyle='#0a1e36';c.beginPath();c.roundRect(a-63,b-2*H-14,126,29,9);c.fill();
    c.textAlign='center';c.font='bold 14px sans-serif';c.fillStyle=ink;c.fillText('↓ 滑行进下层',a,b-2*H+5);
    for(let j=0;j<3;j++){let [u,h]=at(z.a-j*2);v.line(u-6,h-17,u,h-10,ink,3);v.line(u+6,h-17,u,h-10,ink,3)}
   }
   c.restore()
  }
 }
 const decks=[[186,209],[472,501],[751,785],[879,917]];
 const lifts=()=>shafts[g.track];
 function nearWall(d,margin=0){
  return d>=708-margin&&d<=744+margin||lifts().some(w=>d>=w.a-margin&&d<=w.b+margin)
 }
 function shape(d,x,y){
  for(const w of lifts()){
   if(d>=w.a-14&&d<w.a)x+=w.dir*2.4*eased((d-w.a+14)/14);
   if(d>=w.b&&d<w.b+14)x-=w.dir*2.4*(1-eased((d-w.b)/14));
   if(d<w.a||d>w.b+45)continue;
   if(d<w.b){
    const n=(d-w.a)*w.count/12,i=Math.floor(n),u=n-i;
    return [x-w.dir*(d-w.a)+w.dir*(2.4+7.2*(i%2?1-u:u)),y-1.54*n-1.6*u*(1-u)]
   }
   y-=4.62*(1-eased((d-w.b)/45))
  }
  if(g.track===0){
   for(const a of [65,393,790])if(d>a&&d<a+30)y+=2.1*Math.sin((d-a)*Math.PI/30)**2
  }else if(g.canal)y+=1.8*(eased((d-276)/24)-eased((d-465)/28));
  return [x,y]
 }
 function beamAt(d){
  if(d<0||d>=LAP||d>=692&&d<=750||lifts().some(w=>d>w.a-7&&d<w.b+4))return null;
  return beams[g.track].find(b=>d>=b.a&&d<=b.b)
 }
 function socket(){if(g.tunnel)return;
  const d=lapAt(g.m);
  for(const offset of [10,8,12,6,4]){
   let at=g.m+offset;const m=lapAt(at),beam=beamAt(m);
   if(!beam||d<0||Math.abs(d-m)>11||way(m)!==way(d)||beam.h-g.lift<.48)continue;
   const wave=g.track===4?.46*Math.sin(g.time*2.1+beam.a):0;return {at,h:beam.h+wave,tree:g.track===4?beam:null}
  }
 }
 function deck(d){
  if(!g.port)return 0;
  const i=decks.findIndex(([a,b])=>d>=a&&d<b);
  return i<0?0:1.48+.64*Math.sin(g.time*1.62+i*2)
 }
 
 function release(angle,perfect){
  const d=lapAt(g.m);
  if(perfect){
   g.combo=g.time<(g.comboUntil||0)?Math.min(5,(g.combo||0)+1):1;
   g.comboUntil=g.time+3.2;
   g.carry=Math.min(42,g.carry+1.45*(g.combo-1));
   if(g.combo===3){g.overdrive=g.time+1.8;g.carry=46;notify('超级松钩 · 超速 1.8 秒',1.1)}else if(g.combo>1)notify('精准松钩 × '+g.combo+' · 惯性加速',.85)
  }else g.combo=0;
  const entry=lanes[g.track].find(([a])=>d>=a-15&&d<=a+3);
  if(entry&&(perfect||angle>.04&&!entry[3])&&g.lift>.6){
   g.express=entry;g.carry=Math.max(33,g.carry);g.vy=Math.max(3,g.vy);
   notify(entry[2]+' · 已进入',1)
  }
 }
 function flow(dt){if(g.tunnel){g.speed=g.turbo?39:19;return}
  const d=lapAt(g.m);
  if(g.express&&d>=g.express[1]){g.express=null;g.onDeck=false;g.action='w';g.vy=2.4;g.carry=34}
  if(g.express&&d>=g.express[0]){
   g.lift+=clamp(-dt*7,2.75-g.lift,dt*7);g.vy=0;g.action='';g.onDeck=true;g.speed=g.carry=(g.express[3]?44:36)+(g.time<g.comboUntil?g.combo:0);
   return
  }
  if(g.hook||g.action&&g.action!=='s'||g.onDeck||d<0||d>=LAP||g.recoil>0)return;
  const slope=coursePoint(d+.7)[1]-coursePoint(d)[1];
  if(slope>.052&&!lifts().some(w=>d>w.a-6&&d<w.b)){
   const dive=g.action==='s';
   g.downhill=Math.min(dive?18:12,(g.downhill||0)+dt*(dive?82:45));g.speed+=g.downhill;
   g.lastSlope=d
  }else if(g.downhill>3&&d-g.lastSlope<1){
   const dive=g.action==='s';g.carry=Math.min(38,g.speed+g.downhill);g.action='w';g.age=0;g.vy=dive?4.6:2.8;g.jumps=1;g.downhill=0;
   if(dive)notify('俯冲飞跃',.7)
  }else g.downhill=0
 }
 function scenery(v,at,s,size){
  const c=v.c;c.save();Realms.marks(v,at,s,size);
  for(const w of lifts()){
   if(Math.abs(s-w.a)>52)continue;
   const [x,y]=at(w.a),[xx,yy]=at(w.b);
   for(const [u,k] of [[x,-w.dir],[xx,w.dir]]){
    Spark.wall(v,u,k===w.dir?yy:yy-size,k===w.dir?y-size*.95:y+3,k,size)
   }
   for(let i=1;i<24;i++){const [a,b]=at(w.a+i/2);v.oval(a,b-size*.5,2,2,'#ffde84')}
  }
  for(const [a,b,name,expert] of lanes[g.track]){
   if(s<a-46||s>b+32)continue;
   const [x,y]=at(a),sign=way(a);
   if(expert){
    c.save();c.textAlign='center';c.font='bold 13px sans-serif';
    c.fillStyle='#16263f';c.fillRect(x-74,y-size*3.45-15,148,22);
    c.fillStyle='#ffdf66';c.fillText('★ '+name+' · 精准松钩',x,y-size*3.45);
    for(let k=0;k<3;k++){const [u,z]=at(a+4+k*4);const Y=z-size*3.1;v.line(u-sign*6,Y-6,u,Y,'#ffd059',3);v.line(u,Y,u-sign*6,Y+6,'#ffd059',3)}
    c.restore()
   }
   for(let i=a;i<b;i++){if(nearWall(i,1))continue;
    const [u,h]=at(i),[U,H]=at(i+1);
    v.line(u,h-size*2.75,U,H-size*2.75,'#112038',9);
    v.line(u,h-size*2.75,U,H-size*2.75,'#ffdd74',3)
   }
   if(g.hook?.tutorial||expert)continue; c.fillStyle='#0d2538ed';c.fillRect(x-65,y-size*3.57,130,22);
   c.fillStyle='#ffe290';c.font='bold 12px sans-serif';c.textAlign='center';c.fillText(name+' · 松钩'+(sign===1?' →':' ←'),x,y-size*3.57+15);
   for(let i=0;i<3;i++){const u=x-sign*(12+i*10);v.line(u,y-size*2.7,u+sign*5,y-size*2.8,'#ffebaa',3)}
  }
  if(g.port)for(const [a,b] of decks){
   if(s<a-35||s>b+35)continue;
   for(let i=a;i<b;i+=4){
    const [x,y]=at(i),[z]=at(i+4);
    c.fillStyle=i%3?'#9b4e35':'#296588';c.fillRect(x,y+8,z-x,size*.88);
    for(let j=1;j<6;j++)v.line(x+(z-x)*j/6,y+11,x+(z-x)*j/6,y+size*.84,'#05192566',2)
   }
  }
  if(g.canal&&s>245&&s<525){
   const [left]=at(494),[right]=at(270);
   c.save();c.beginPath();c.rect(left,0,right-left,v.h);c.clip();
   c.fillStyle=v.gradient(0,v.h,'#070e1d','#102331ec','#132d3fcb');c.fillRect(0,0,v.w,v.h);
   for(let i=270;i<494;i+=7){
    const [x,y]=at(i);
    v.line(x,0,x,v.h,'#183648',12);v.line(x-5,0,x-5,v.h,'#315465',2);
    for(let j=1;j<4;j++){v.line(x-2,y-j*size,x+6,y-j*size,'#7497a4',2)}
    c.shadowBlur=12;c.shadowColor='#ffcf77';v.line(x,y-4.6*size,x+21,y-4.6*size,'#ffe5ad',5);c.shadowBlur=0
   }
   c.restore()
  }
  if(!g.canal&&!g.port)for(const a of [65,393,790]){
   if(s<a-34||s>a+68)continue;
   for(let i=a-7;i<a+35;i+=6){
    const [x,y]=at(i);v.line(x,y+size,x,y-size*1.7,'#3c382c',5);
    for(let j=0;j<3;j++)v.poly([[x-size*.34,y-size*(.35+j*.54)],[x,y-size*(1.32+j*.54)],[x+size*.34,y-size*(.35+j*.54)]],['#103c39','#185044','#296553'][j])
   }
  }
  c.restore()
 }
 function roof(v,px,y,size,scale){
  const c=v.c,d=lapAt(g.m),r=g.hook;
  g.socket=null;if(g.cam>.02||d<0||d>LAP)return;
  const sign=way(d),X=m=>px+(m-d)*scale*sign;
  c.save();c.globalAlpha*=1-eased(g.cam/.02);
  for(const b of beams[g.track]){
   if(b.b<d-54||b.a>d+54)continue;
   const Y=y-size*(b.h+1.02+(g.track===4?.46*Math.sin(g.time*2.1+b.a):0));
   for(let m=b.a;m<b.b;m+=2){
    if(!beamAt(m+.1))continue;
    const x=X(m),end=X(Math.min(b.b,m+2));
    v.line(x,Y-7,end,Y-7,'#163048',15);v.line(x,Y-11,end,Y-11,'#59829d',3);
    v.line(x,Y,end,Y,'#8deafa',3);
    v.line(x,Y-3,x+5*sign,Y-10,'#ffc052',3)
   }
   if(g.port){
    const x=X((b.a+b.b)*.5);v.line(x,Y-12,x,Y-size*1.6,'#bb7929',7);
    v.line(x,Y-size*1.5,X(b.a),Y-12,'#e9bb68',3);v.line(x,Y-size*1.5,X(b.b),Y-12,'#e9bb68',3)
   }
  }
  if(r){
   const x=X(lapAt(r.at)),Y=y-size*(r.pivot+1.02);
   g.socket=c.getTransform().transformPoint({x,y:Y});
   v.oval(x,Y,7,7,'#ffd261');v.oval(x,Y,3,3,'#fff');
   if(!g.bump&&(!g.pose||g.transfer))v.line(x,Y,px,y-size*(g.lift+.81),'#a2f7ff',3)
  }
  c.restore()
 }
 return {path,choose,under,drawFork,nearWall,shape,lifts,beamAt,socket,deck,release,flow,scenery,roof,lanes}
})();
function wallCount(){return g.wall?.zone?.count||g.tower}
function wallDirection(n){return (g.wall?.zone?.dir||1)*(n%2?-1:1)}
