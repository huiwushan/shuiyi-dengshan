
'use strict';
// Articulated runner. Joint angles in the sagittal plane, two camera projections.
function paintRunner(c,g,X,Y,H,yaw,air,slide,socket,facing=1){
 const role=g.portrait||0;
 const performing=!!g.scene&&g.scene.to===2;
 if(role===2)ensemble(c,X,Y,H,false,performing);
 const yang=role===1,armor=role===2,style=SKINS[g.skin||0];
 const pal=g.skin?style.colors:yang?['#516965','#98bbaf','#dce8dc','#fff3d6','#25414f']:armor?['#131528','#272944','#4a4761','#202837','#d3a649']:style.colors;
 if(g.cut>0){
  c.save();c.translate(X,Y-H*.55);
  const f=1-g.cut/1.55;
  c.globalAlpha=Math.sin(f*Math.PI)*.82;
  c.strokeStyle='#ffdf94';c.lineWidth=2.5;
  c.beginPath();c.ellipse(0,H*(.5-f),H*.52,H*.11,0,0,Math.PI*2);c.stroke();
  c.restore()
 }
 const sin=Math.sin(yaw*Math.PI/2),cos=Math.cos(yaw*Math.PI/2),back=sin>.91,lateral=sin*facing;
 c.save();c.translate(X,Y);c.scale(H/169*(armor?1.24:1),H/169);
 const TAU=Math.PI*2,rad=Math.PI/180,phase=g.step/TAU%1, lerp=(a,b,t)=>a+(b-a)*t;
 // Menu portraits and the existing cutscene poses don't run the stride clock.
 const pose=g.mode&&!g.scene&&Number.isFinite(g.stride)?Stride.sample(g):null;
 if(pose)slide=pose.crouch;
 const wave=Math.cos(g.step-.55),jump=g.action==='w'?Math.min(1,air*2.2):0;
 const gait=(k,t)=>{const p=t*k.length,i=Math.floor(p),f=p-i;return lerp(k[i],k[(i+1)%k.length],f)};
 function path(points,col,stroke='#33281d',width=1.1){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
  c.fillStyle=col;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
 }
 function oval(x,y,rx,ry,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill()
 }
 function grad(x,end,...colors){const l=c.createLinearGradient(x,0,end,0);colors.forEach((s,i)=>l.addColorStop(i/(colors.length-1),s));return l}
 function bone(a,b,r,s,color,light){
  let dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);
  c.save();c.translate(...a);c.rotate(-Math.atan2(dx,dy));
  path([[-r*.65,-r*.52],[r*.6,-r*.48],[r,1],[s,d],[0,d+s*.42],[-s,d],[-r,d*.32]],grad(-r,r,'#29281d',color,light));
  path([[-r,d*.26],[-s,d*.92],[s*.2,d*.83],[-s*.48,d*.73],[0,d*.49]],'#1c1b1752',null);
  c.restore()
 }
 const legs=pose?pose.legs:[-1,1].map((s,i)=>{
  const t=(phase+i*.5)%1;
  let a=gait([31,15,-12,-26,-7,27,59,51],t),b=gait([-5,-21,-31,-68,-104,-96,-48,3],t);
  a=lerp(lerp(a,s<0?-2:68,jump),s<0?54:83,slide)*rad;
  b=lerp(lerp(b,s<0?-91:-12,jump),s<0?100:84,slide)*rad;
  if(g.flow&&!slide){
   const float=g.flow*Math.min(1,air*2.4);
   a=lerp(a,(s>0?60:-24)*rad+g.lean*.48,float);
   b=lerp(b,(s>0?-18:-104)*rad+g.lean*.42,float)
  }
  return {s,a,b,k:41*Math.sin(a),z:41*Math.cos(a),f:41*Math.sin(a)+40*Math.sin(b),h:41*Math.cos(a)+40*Math.cos(b)}
 });
 let hip=-(Math.max(...legs.map(v=>v.h))+9+Math.max(0,-Math.cos(g.step*2-.5))*6);
 hip=pose?pose.hip:lerp(lerp(hip,-78,jump),-18,slide);
 c.translate(0,hip);c.rotate(lateral*(g.turn*.14+wave*.022));
 if(back&&pose)c.scale(1,1-slide*.33);
 function leg(L){
  const {s,a,b,k,z,f,h}=L,far=!back&&s<0,x=s*(2*cos+lateral*8);
  const knee=[s*12*lateral+k*cos,z-k*.12*sin],ankle=[s*(10+slide*7)*lateral+f*cos,h-f*.16*sin];
  if(yang){
   const shadow=pose&&far;
   bone([x,0],knee,12,9,shadow?'#111929':'#1b2532',shadow?'#273349':'#536174');
   bone(knee,ankle,9,6,shadow?'#121827':'#1b2532',shadow?'#252f42':'#394351');
   oval(...knee,9,9,shadow?'#192334':'#252d38')
  }else{
  bone([x,0],knee,12.5,8.7,far?pal[0]:pal[1],far?pal[1]:pal[2]);
  oval(...knee,8.6,8.5,far?pal[0]:pal[1]);
  bone(knee,ankle,8.4,5.9,far?'#302218':'#4d2c1f','#88532f');
  c.save();c.translate(...knee);c.rotate(-b*cos);
  path([[-9,-3],[9,-3],[8,4],[-8,5]],'#392619');path([[-7,-2],[8,-2],[7,0],[-7,0]],'#946238',null);c.restore();
  }
  c.save();c.translate(...ankle);
  if(!back){
   c.rotate((pose?L.boot:Math.max(0,-b-.26)-slide*.96)*cos);c.scale(.53+.47*cos,1);
   path([[-6,-4],[5,-5],[9,-1],[18,2],[20,6],[16,9],[-6,9]],grad(-5,22,'#271b16','#60402a','#301f16'));
   path([[-6,7],[19,5],[18,9],[-6,10]],'#151a17',null);
   if(pose&&yang){
    path([[-5,1],[4,-4],[12,1],[6,2],[2,0]],far?'#607182':'#acdfde',null);
    path([[-6,6],[19,4],[18,7],[-6,9]],far?'#7a7161':'#fff3ca',null)
   }
  }else{
   oval(0,0,7.4,9,'#281e18');
   const sole=Math.min(1,Math.max(.1,-b*.94));
   oval(0,4-5*sole,6.6,4+7.7*sole,'#171812');
   oval(0,3-6*sole,5,2+6*sole,'#3d3022');
  }
  c.restore()
 }
 if(!back){leg(legs[0]);leg(legs[1])}else{legs.slice().sort((a,b)=>b.f-a.f).forEach(leg)}
 const tilt=pose?pose.tilt:g.hook?-.27*g.hook.angle:lerp(.19+jump*.08+(g.flow||0)*(.35-.25*g.lean||0),-1.04,slide);
 c.save();c.rotate(tilt*cos);if(!pose)c.translate(0,slide*11*sin);
 function arm(s){
  if(armor&&performing)return;
  const far=s<0&&!back;
  const drive=pose&&pose.arms[s>0?1:0];
  const swing=drive?drive.swing:lerp(wave,-.93,jump)*(-s);
  const a=drive?drive.a:lerp(-.36+swing*.94,-1.17+s*.25,slide);
  const b=drive?drive.b:lerp(a+1.58,.65,slide);
  const sh=[s*22*lateral-cos+(drive?drive.shoulder*cos:0),-46];
  const el=[s*(30+6*swing)*lateral+((pose?sh[0]*cos:0)+Math.sin(a)*29)*cos,lerp(sh[1]+Math.cos(a)*29,-20-swing*8,yaw)];
  const fist=[s*(36+swing*7)*lateral+((pose?sh[0]*cos:0)+Math.sin(a)*29+Math.sin(b)*25)*cos,el[1]+lerp(Math.cos(b)*25,-9-swing*5,yaw)];
  if(socket&&s===1){
   // The interpolated wrist is the origin, even through catch and recoil.
   // Project the fixed anchor into this arm's space, then reel the line in.
   const rx=(socket.x-X)*169/H/(armor?1.24:1),ry=(socket.y-Y)*169/H-hip;
   const x=rx*Math.cos(tilt)+ry*Math.sin(tilt),y=ry*Math.cos(tilt)-rx*Math.sin(tilt);
   const reach=pose?g.cord*g.cord*(3-2*g.cord):1;
   c.save();
   c.beginPath();c.moveTo(...fist);c.lineTo(lerp(fist[0],x,reach),lerp(fist[1],y,reach));
   for(const [w,col] of [[12,'#0b142c'],[6.5,'#57fcff'],[2.8,'#ffffff']]){
    c.strokeStyle=col;c.lineWidth=Math.max(210/H,w);c.stroke()
   }
   c.restore()
  }else if(!pose&&g.hook&&s===1){
   const a=g.hook.angle;
   el[0]=-24*Math.sin(a)+6;el[1]=-46-23*Math.cos(a);
   fist[0]=-36*Math.sin(a);fist[1]=-46-46*Math.cos(a)
  }
  if(armor)oval(...sh,16,13,grad(-26,24,'#8b5623','#ffdf8d','#926729'));
  bone(sh,el,9.8,7.9,far?pal[0]:pal[1],far?pal[1]:pal[2]);
  oval(...el,7.6,7.8,pal[1]);
  if(!back||swing<0){
   oval(...fist,7.3,7.3,'#8b4928');oval(fist[0]+1,fist[1]-1,6,6,'#e8a164');
   bone(el,[lerp(el[0],fist[0],.82),lerp(el[1],fist[1],.82)],8,6.7,yang?'#d49367':far?pal[0]:pal[1],yang?'#ffcd95':pal[2]);
  }
  if(armor){
   const gold=grad(fist[0]-12,fist[0]+12,'#835111','#ffdd77','#b77925');
   bone(sh,el,12,9,'#72507c','#b582b1');
   if(s===1){
    bone(el,fist,10,13,'#986723','#ffdd7a');
    c.save();c.translate(...fist);c.rotate(-.2);
    path([[-11,4],[-13,-6],[-6,-12],[8,-11],[13,-4],[11,8],[2,13],[-9,10]],'#c58a32','#493016',2);
    const colors=['#f04b39','#40daff','#ffd644','#bd6cff','#31eea2','#ff964f'];
    for(let j=0;j<6;j++){
     const x=j===5?0:(j-2)*4.35,y=j===5?3:-4;
     c.shadowBlur=4;c.shadowColor=colors[j];oval(x,y,j===5?3.7:1.94,j===5?4.3:2.4,colors[j])
    }c.restore()
   }else{bone(el,fist,9,8,'#73547a','#ad83b1');oval(...fist,9,9,'#9869a4')}
   path([[sh[0]-15,-46],[sh[0]-11,-59],[sh[0]+7,-61],[sh[0]+15,-49],[sh[0],-42]],grad(sh[0]-15,sh[0]+14,'#82531d','#ffe796','#9d662b'))
  }else oval(...sh,9.7,9.7,far?pal[0]:pal[1])
 }
 if(!back)arm(-1);else{arm(-1);arm(1)}
 const width=(armor?24:17)+7*sin;
 c.save();
 if(slide&&!pose)c.translate(0,slide*11*sin);
 path([[-width+4,6],[-width+2,-9],[-width,-42],[-width+1,-51],[-9,-57],[9,-57],[width,-51],[width+1,-36],[width-3,-14],[width,6]],grad(-width,width,...pal.slice(0,4)));
 path([[-width,-38],[-12,-35],[-3,-18],[-width+4,-22],[2,-11],[-width+4,-9]],'#3a37216b',null);
 if(armor){
  const gold=grad(-width,width,'#926127','#ffea9f','#ae7229');
  path([[-width,-53],[-13,-60],[0,-51],[13,-60],[width,-53],[width+3,-41],[10,-34],[0,-19],[-10,-34],[-width-3,-41]],gold);
  path([[-width,-47],[0,-37],[width,-47],[10,-35],[0,-25],[-10,-35]],'#30304a');
  path([[-width+3,-16],[0,-11],[width-3,-16],[width,-9],[0,-2],[-width,-9]],gold);
  if(!back)arm(1)
 }else if(yang){
  path([[-14,-26],[-2,-40],[4,-33],[10,-38],[15,-25],[4,-30],[0,-27],[-3,-32]],'#183953',null);
  if(!back)arm(1)
 }else{
 path([[-width+3,-16],[width-2,-16],[width-2,-8],[-width+3,-8]],grad(-width,width,'#39261a','#7b4121','#502a19'));
 path([[-width+4,-16],[width-3,-16],[width-3,-14],[-width+4,-14]],'#ad7337',null);
 if(back){
  path([[-22,-42],[-6,-44],[0,-42],[21,-44],[8,-40],[0,-38]],'#544d2b',null);
  path([[-16,-10],[-10,-10],[-10,-5],[-16,-5]],'#3a281b');
 }else{
  for(let i=0;i<4;i++)oval(15,-46+i*9,1.7,1.7,'#ffd478');
  path([[11,-16],[17,-16],[17,-9],[11,-9]],'#d2a151');
  arm(1);
 }
 for(const s of (back?[-1,1]:[-1])){
  const d=back?s*18:-3+sin*22;
  path([[d-9,-53],[d+8,-54],[d+8,-49],[d-9,-48]],pal[4]);
  for(let i=-1;i<=1;i++)oval(d+i*5,-51,1.7,1.5,'#efb951')
 }
 }
 path([[-11,-62],[11,-62],[12,-53],[-10,-52]],'#252b1c');
 const scarf=style.scarf||(yang&&g.mode&&g.cam<.5&&!g.scene?'#ff592e':'');
 if(scarf){
  if(pose&&g.cam<.5){
   // The scarf follows the velocity with a delayed wave. Counter-rotate
   // at the collar so it trails horizontally even when the torso slides.
   c.save();c.translate(-5,-55);c.rotate(-tilt*cos);
   const length=(64+22*g.rushPose+13*g.cast+9*g.fling+4*g.accel)*(1-slide*.14)*cos;
   const wind=g.time*14.1,drag=5-13*slide+sin*31;
   const ribbon=(f,side)=>{
    const trail=lerp(g.flightY,g.cloth,f);
    const wave=(5+4*g.rushPose+3*g.fling)*Math.sin(wind-6*f);
    return [-length*f,(drag+trail*23+wave)*f+side*(5.8-2.15*f)]
   };
   path([[0,-6],ribbon(.22,-1),ribbon(.49,-1),ribbon(.72,-1),ribbon(1,-1),
     ribbon(.90,0),ribbon(1.07,1),ribbon(.72,1),ribbon(.49,1),ribbon(.22,1),[0,6]],scarf,'#462b21',1);
   path([ribbon(.12,-.69),ribbon(.49,-.75),ribbon(.72,-.82),ribbon(.49,-.23)],'#fff8bb72',null);
   c.restore()
  }else{
   const wind=Math.sin(g.step*1.1),a=-59*cos-19-16*(g.flow||0),b=-39+8*wind;
   path([[-4,-58],[-31,-56+wind*5],[a,b],[a+6,b+6],[a,b+11],[-29,-44+wind*6],[0,-52]],scarf,'#462b21',.9);
  }
  path([[-14,-62],[12,-60],[13,-54],[0,-52],[-14,-55]],scarf);
  path([[-13,-59],[1,-56],[12,-57],[1,-54]],'#fff5bb80',null)
 }
 c.translate(lateral*wave*1.7+2*cos,-73);
 c.rotate((-tilt*.86+(pose?pose.look:0))*cos);
 if(yang){
  c.scale(1.13,1.13);
  oval(0,-1,15,17,'#22242c');
  if(!back){
   path([[-9,-9],[6,-14],[13,-8],[14,0],[17,4],[14,5],[12,13],[8,15],[-2,14],[-9,8]],grad(-9,16,'#b76a44','#ffca93','#ffe0ba'));
   oval(-6,3,4,5,'#d99263');oval(9,0,1.5,2,'#1b2231');
   path([[6,8],[13,7],[10,10]],'#a74537',null)
  }
  path([[-14,7],[-19,-2],[-16,-9],[-21,-10],[-12,-13],[-14,-18],[-3,-16],[1,-21],[13,-16],[19,-9],[12,-11],[15,-6],[4,-11],[-4,-6],[-6,3],[-10,1],[-11,9]],grad(-15,14,'#0f1624','#293445','#111420'));
  if(back)oval(0,3,14,11,'#1a2231');
  path([[-15,-8],[-2,-16],[6,-15],[-4,-13]],'#617085',null);
  c.strokeStyle='#161925';c.lineWidth=2.3;
  if(!back){
   c.beginPath();c.roundRect(2,-5,14,10,3);c.stroke();
   c.beginPath();c.moveTo(2,-3);c.lineTo(-9,-2);c.stroke();
   path([[4,-4],[10,-4],[6,1]],'#fff9',null)
  }else{for(const side of [-1,1]){oval(side*15,2,2.8,4.2,'#ffbb8a');c.fillStyle='#151c23';c.fillRect(side*15-2,-3,4,3)}}
 }else if(armor){
  const face=grad(-18,19,'#4b3958','#865c8c','#b78cb6','#e3b5c6');
  oval(0,-2,17.5,18.8,face);
  oval(-16,1,3.2,5.7,'#855983');
  if(back){
   oval(16,1,3.2,5.7,'#966891');
   path([[-14,8],[0,12],[14,8],[11,14],[0,17],[-11,14]],'#67466c',null)
  }else{
   path([[-10,3],[-5,-9],[14,-10],[16,-3],[20,3],[16,5],[17,15],[12,19],[1,19],[-8,11]],face);
   oval(-9,1,3,5,'#b27ca5');
   path([[2,-7],[16,-4],[12,-1],[7,-2]],'#38223e',null);
   oval(11,-.6,2.6,1.4,'#f5d9b2');oval(12,-.5,1,1,'#242839');
   path([[4,8],[10,6],[17,7],[15,9],[9,8]],'#3a1c35',null);
   for(let i=0;i<6;i++){c.fillStyle='#533253';c.fillRect(.6+2.6*i,10+Math.abs(i-3)*.5,1.1,6)}
   path([[0,-12],[5,-14],[13,-12],[6,-13]],'#794e79',null)
  }
 }else if(back){
  oval(0,0,15.1,17.1,grad(-16,16,'#944a27','#d4874c','#ffbf79'));
  oval(-14,2,3.4,5.4,'#bd6d3d');oval(14,2,3.4,5.4,'#df8b47');
  path([[-14,-3],[-12,-9],[-8,-12],[-5,-8],[3,-8],[10,-12],[14,-5],[13,6],[9,13],[-9,13],[-13,7]],grad(-14,13,'#231e19','#392d23','#493a29','#211d18'));
  path([[-9,-9],[-4,-8],[5,-8],[9,-11],[6,-6],[-5,-6]],'#795537',null);
 }else{
  oval(0,-2,15.3,16.5,'#30281d');
  path([[-9,7],[-9,-13],[-3,-18],[6,-17],[12,-12],[14,-5],[13,-2],[18,4],[14,5],[13,13],[10,16],[-1,15],[-6,10]],grad(-10,17,'#985330','#de9051','#ffc577'));
  path([[-14,6],[-15,-5],[-11,-13],[-4,-17],[-7,-10],[-4,-4],[-6,6],[-10,10]],'#30281e',null);
  oval(-5,3,3.4,4.5,'#d7834d');oval(-5,3,1.55,2.5,'#ad5930');
  path([[4,-5],[13,-3],[12,-1],[6,-2]],'#241e19',null);oval(10,0,1.55,1.5,'#151512');
  path([[14,6],[10,5],[5,8],[4,10],[12,8],[16,9]],'#251b16',null);
  path([[8,11],[14,10],[13,11.5]],'#5f311c',null);
  if(yaw>0){const d=-6+22*sin*sin;path([[-14,6],[-15,-5],[-11,-13],[d-4,-11],[d,-6],[d,6],[d-4,12],[-9,11]],'#342920',null);oval(d,3,3.4,4.5,'#d7834d');oval(d,3,1.55,2.5,'#ad5930')}
 }
 c.restore();c.restore();c.restore();
 if(armor)ensemble(c,X,Y,H,true,performing)
}

// Choreography samples the uploaded clip clock, including pause and resume.
const accents=[.24,.71,1.47,1.97,2.7,3.43,4.07,4.64,5.35,6.02,6.56,7.23,7.89,8.53,9.18,9.82,10.49,10.95,11.72,12.44,13.18,13.76,14.31,15.07,15.64,16.31,16.94,17.73,18.23,18.93,19.6,20.3,20.82,21.45,22.26,22.73,23.48,23.95,24.68,25.37,26.05,26.77,27.47,28.11,28.73,29.39,29.9,30.49,31.3];
function ensemble(c,X,Y,H,front,perform){
 const t=scoreTrack.currentTime||0;
 const i=Math.max(0,accents.findLastIndex(n=>n<=t));
 const beat=i+clamp(0,(t-accents[i])/((accents[i+1]||32)-accents[i]),1);
 const kick=Math.pow(1-beat%1,3),sway=Math.sin(beat*Math.PI);
 const loop=reduceMotion.matches?0:t*1.57;
 const ellipse=(x,y,a,b,color)=>{c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.fillStyle=color;c.fill()};
 const stroke=(x,y,u,v,width,color)=>{c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=width;c.strokeStyle=color;c.stroke()};
 const poly=(p,color)=>{c.beginPath();for(const [x,y]of p)c.lineTo(x,y);c.closePath();c.fillStyle=color;c.fill()};
 c.save();c.translate(X,Y);c.scale(H/160,H/160);c.lineCap='round';
 if(!front){
  c.beginPath();c.ellipse(0,-73,105,41,-.09,0,Math.PI*2);c.strokeStyle='#f9db9252';c.lineWidth=1.8;c.stroke()
 }
 for(let j=0;j<2;j++){
  const a=loop+j*Math.PI,z=Math.sin(a);
  if((z>=0)!==front)continue;
  const u=Math.cos(a)*105;
  const v=-73+z*41-u*.09-8*kick;
  const k=(perform?.94:.76)*(1+.17*z+.07*kick);
  c.save();c.translate(u,v);c.scale(k,k);c.rotate(.16*sway*(j?1:-1));
  const edge=j?'#11281a':'#211b20',fur=j?'#73c64d':'#a1927f';
  const limb=(x,y,x2,y2,r,col)=>{stroke(x,y,x2,y2,r+3,edge);stroke(x,y,x2,y2,r,col)};
  if(!j)for(let n=8;n>=0;n--){
   ellipse(7+3*n,8-n*2+Math.sin(n*.45+beat*3)*4,6,6,n%3?'#413634':'#cbb89e')
  }
  for(const side of [-1,1]){
   const foot=side*12+6*sway;
   limb(side*5,9,foot,22+side*6*sway,j?10:7,j?'#774191':fur);
   limb(side*10,-2,side*21,-8+side*10*sway,j?13:7,fur);
   limb(side*21,-8+side*10*sway,side*24,-19+side*14*sway,j?11:6,fur)
  }
  ellipse(0,1,j?20:13,16,edge);ellipse(0,1,j?18:11,14,fur);
  if(j){
   for(const side of [-1,1])ellipse(9*side,-3,10,7,'#95d969');
   poly([[-15,9],[15,9],[10,17],[-10,17]],'#67478a');
   ellipse(0,-19,14,15,edge);ellipse(0,-18,12,13,'#75bd48');
   poly([[-14,-22],[-15,-35],[-9,-31],[-5,-36],[2,-31],[9,-35],[14,-29],[12,-22],[3,-26],[-4,-24]],'#162822');
   for(const s of [-1,1]){stroke(s*3,-17,s*9,-20,3,edge);ellipse(s*6,-15,2,1.6,'#fff')};
   stroke(-4,-10,4,-10,2.5,'#e5ffab')
  }else{
   for(const s of [-1,1]){ellipse(12*s,-29,7,9,edge);ellipse(12*s,-29,4,5,'#f5d6ac')}
   ellipse(0,-17,20,16,edge);ellipse(0,-17,18.5,14.5,'#cdbda1');
   for(const s of [-1,1]){
    ellipse(9*s,-16,9,7,'#392e30');ellipse(7*s,-17,2.6,3.2,'#fff')
   }
   ellipse(0,-10,8,6,'#fff2d6');ellipse(0,-12,4,3,edge)
  }
  c.restore()
 }
 if(front&&perform){
  c.translate(0,-61);c.rotate(-.055);
  const wood=c.createLinearGradient(0,-12,0,17);
  ['#f3b455','#76311c','#321719','#ecc479'].forEach((v,i)=>wood.addColorStop(i/3,v));
  c.shadowColor='#ffcb5c';c.shadowBlur=9;
  poly([[-82,-9],[-69,-13],[68,-13],[84,-6],[78,11],[50,14],[-72,14]],wood);
  c.shadowBlur=0;
  for(let l=0;l<7;l++)stroke(-72,l*2.5-9,74,l*2.5-9,1.05,'#fff1ad');
  for(const side of [-1,1]){
   const px=side*(29+10*sway),py=-9-10*(side*sway+1);
   limbArm(side*23,-42,side*44,-25,14,'#996a9b');
   limbArm(side*44,-25,px,py,15,side===1?'#e8ad46':'#b287b7');
   ellipse(px,py,10,8,side===1?'#ffda78':'#cea2cc');
   for(let n=0;n<3;n++)stroke(px-4+n*4,py+2,px-6+n*4,py+10,2.5,'#ffe6b5')
  }
  function limbArm(x,y,u,v,w,col){stroke(x,y,u,v,w+3,'#462836');stroke(x,y,u,v,w,col)}
 }
 c.restore()
}
