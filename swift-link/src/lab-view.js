// A flat section and two simple deck edges for reproducible motion tests.
// No simulation runs during playback or when the user scrubs the timeline.
const shots=[
  {id:'jump',name:'跑跳',hint:'脚掌最后一推带起前膝，手腕先换位，落地接跑',length:478,keys:{40:'w',279:'w'}},
  {id:'drop',name:'高台下落',hint:'保留台边最后一步的摆动，前脚回扫找地',length:201,
    deck:[-50,4.5,1.54],keys:{}},
  {id:'double',name:'二段跳',hint:'收膝前翻，抬眼找地，左右脚分别支撑接跑',length:528,keys:{36:'w',85:'w',300:'w',349:'w'}},
  {id:'slide',name:'快落接滑行',hint:'快落撑手，后脚收回身下，再沿前脚掌蹬出',length:570,
    keys:{34:'w',76:'s',127:'w',319:'w',361:'s',412:'w'}},
  {id:'swing',name:'钩索松手',hint:'肩膀跟着手腕挂上绳，松手后脚尖继续向前甩',length:300,
    keys:{39:'hook',84:'release'}},
  {id:'deck',name:'高架落地',hint:'高架触地，先屈膝，后脚跟着向前摆',length:268,
    deck:[10.2,55,1.55],pad:4.0,keys:{}}
];
const origin=LEG+30+100;
let set;
function bridge(m){
  const d=set.deck,x=m-origin;
  return d&&x>=d[0]&&x<d[1]?d[2]:0
}
function springAt(x){
  if(set.pad!=null&&x>=100+set.pad&&x<101+set.pad)return set.pad
}
const coursePoint=x=>[x,0], fireUser=()=>false;
const sound=()=>{},stamp=()=>{},notify=()=>{};

function record(shot){
  set=shot;
  const rig=Parkour.newRig(),frames=[],dt=.01,warm=115;
  g={practice:true,started:true,portrait:1,runner:4,skin:0,cam:0,m:origin-warm*.1,
     mode:'endless',step:0,turn:0,recoil:0,hookDelay:0,waitKey:0,speed:10,
     time:-warm*dt,age:0,action:'',lapStart:0,airTime:0};
  resetMotion();
  g.lift=bridge(g.m);g.onDeck=!!g.lift;
  g.motionPose={speed:g.speed,impact:.5,rem:0,prior:{}};
  Stride.init(g.motionPose);
  // Run-in laps settle both animation clocks. The recorded take begins
  // at the same foot phase where it ends. Rebase the road between takes
  // without modifying any poses or blending the end of a jump to its start.
  for(let lap=0;lap<3;lap++){
    if(lap>0){
      g.m=origin;g.lift=bridge(g.m);g.onDeck=!!g.lift;
      g.time=0;g.pad=null;g.hookHeld=false;
    }
    for(let i=lap===0?-warm:0;i<shot.length;i++){
      const input=shot.keys[i];
      if(input==='release'){g.hookHeld=false;detach(true)}
      else if(input)actVertical(input);
      g.time+=dt;g.hookDelay=Math.max(0,g.hookDelay-dt);
      advance(dt,10);g.m+=dt*g.speed;
      g.step+=dt*2*Math.PI*(1.22+Math.abs(g.speed)*.042);
      circuitStep(dt);flight(dt);stepPose(g,dt);
      const fresh=Parkour.update(rig,g,dt,bridge);
      const previous=StrideGait.update(rig,fresh,g,dt,bridge,169*.31);
      const natural=Gait.update(rig,fresh,g,dt,bridge,169*.31);
      if((lap===2)||(lap===1&&i===shot.length-1))frames.push({
        before:previous,after:natural,x:lap===1?0:g.m-origin,lift:g.lift,step:g.step,vy:g.vy,
        speed:g.speed,jumps:g.jumps,action:g.action,diving:g.dives,deck:g.onDeck,
        hook:g.hook?{at:g.hook.at-origin,angle:g.hook.angle,cord:g.motionPose.cord}:null
      })
    }
  }
  frames[0].lift=shot.id==='drop'?shot.deck[2]:0;
  frames[0].deck=!!frames[0].lift;
  return {shot,frames}
}

function paintRunner(c,g,X,Y,H,yaw,air,slide){
 if(g.pose?.form&&!g.bump&&!g.scene&&!g.transfer&&!yaw&&g.portrait===1)return (g.pose.form.open?Athlete:Figure).draw(c,g,X,Y,H);

 const role=g.portrait||0;
 const shot=g.scene||g.transfer;
 // Keep both arms free for the grab and breakaway. Play the instrument during the hold.
 const performing=role!==2||shot?.to!==2?0:!shot.capture?1:
  eased((shot.age-.94)/.29)-eased((shot.age-2.39)/.28);
 if(role===2)ensemble(c,X,Y,H,false,performing);
 const yang=role===1,armor=role===2,style=SKINS[g.skin||0];
 const id=yang?(g.runner??g.cast??(!g.skin?4:null)):null,team=id!=null;
 const pal=team?[
 ['#160f19','#441827','#9e2424','#ff7442','#ff7627'],
 ['#081f1c','#193527','#456339','#a4ba5a','#caff42'],
 ['#34415d','#8894ad','#e8eeff','#ffffff','#c7eaff'],
 ['#1b122c','#422c68','#8156a9','#c991fa','#5edaff'],
 ['#080e1d','#142139','#2e4163','#647598','#58acff']
 ][id]:g.skin?style.colors:yang?['#516965','#98bbaf','#dce8dc','#fff3d6','#25414f']:armor?['#131528','#272944','#4a4761','#202837','#d3a649']:style.colors;
 if(g.cut>0){
  c.save();c.translate(X,Y-H*.55);
  const f=1-g.cut/1.55;
  c.globalAlpha=Math.sin(f*Math.PI)*.82;
  c.strokeStyle='#ffdf94';c.lineWidth=2.5;
  c.beginPath();c.ellipse(0,H*(.5-f),H*.52,H*.11,0,0,Math.PI*2);c.stroke();
  c.restore()
 }
 const sin=Math.sin(yaw*Math.PI/2),cos=Math.cos(yaw*Math.PI/2),back=sin>.91;
 c.save();c.translate(X,Y);c.scale(H/169*(armor?1.24:1),H/169);
 const TAU=Math.PI*2,rad=Math.PI/180,phase=g.step/TAU%1, lerp=(a,b,t)=>a+(b-a)*t;
 const wave=Math.cos(g.step-.55),jump=g.action==='w'?Math.min(1,air*2.2):0;
 const gait=(k,t)=>{const p=t*k.length,i=Math.floor(p),f=p-i;const v=n=>k[(i+n+k.length)%k.length];
  const a=v(0),b=v(1),m=(b-v(-1))*.5,n=(v(2)-a)*.5;
  return a+f*(m+f*(3*(b-a)-2*m-n+f*(2*(a-b)+m+n)))};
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
 const pose=!g.wall&&!g.scene&&!g.transfer&&!g.bump&&g.pose;
 if(pose)slide=pose.crouch;
 const legs=pose?pose.legs:[-1,1].map((s,i)=>{
  const t=(phase+i*.5)%1;
  let a=gait([31,15,-12,-26,-7,27,59,51],t),b=gait([-5,-21,-31,-68,-104,-96,-48,3],t);
  const sprint=g.runBlend||0;
  a*=.88+.25*sprint;b*=.9+.18*sprint;
  if(g.idle){a=lerp(a,-s*9,g.idle);b=lerp(b,-s*9-4,g.idle)}
  a=lerp(lerp(a,s<0?-2:68,jump),s<0?54:83,slide)*rad;
  b=lerp(lerp(b,s<0?-91:-12,jump),s<0?100:84,slide)*rad;
  if(g.flow&&!slide){
   const float=g.flow*Math.min(1,air*2.4);
   a=lerp(a,(s>0?60:-24)*rad+g.lean*.48,float);
   b=lerp(b,(s>0?-18:-104)*rad+g.lean*.42,float)
  }
  const landing=Math.sin(Math.PI*clamp(0,(g.land||0)/.17,1));
  a+=landing*.24;b-=landing*.34;
  if(g.wall){
   const u=g.wall.moving?g.wall.u:0,kick=Math.sin(Math.PI*u);
   a=lerp(s<0?-38:73,s<0?-8:55,kick)*rad;
   b=lerp(s<0?-86:12,s<0?-58:-38,kick)*rad
  }
  return {s,a,b,k:41*Math.sin(a),z:41*Math.cos(a),f:41*Math.sin(a)+40*Math.sin(b),h:41*Math.cos(a)+40*Math.cos(b)}
 });
 let hip=-(Math.max(...legs.map(v=>v.h))+9+Math.max(0,-Math.cos(g.step*2-.5))*6);
 hip=pose?pose.hip:lerp(lerp(hip,-78,jump),-18,slide);
 c.translate(0,hip);c.rotate(sin*(g.turn*.14+wave*.022));

 const accent=pal[4],t=g.step*.47+(g.idle||0),moving=1-(g.idle||0);
 function line(points,color,w=1){
  c.beginPath();for(const [i,p] of points.entries())i?c.lineTo(...p):c.moveTo(...p);
  c.strokeStyle=color;c.lineWidth=w;c.stroke()
 }
 function halo(x,y,r,color){
  const l=c.createRadialGradient(x,y,0,x,y,r);
  l.addColorStop(0,color+'a6');l.addColorStop(1,color+'00');oval(x,y,r,r,l)
 }
 if(team&&H>33){
  c.save();c.globalAlpha*=1-slide*.68;
  const heat=id===0&&g.fire?(g.fire.ring>0||g.fire.burst>0?100:g.fire.heat):100;
  if(id===0&&heat>=90&&g.fire){halo(0,-33,47,heat===100?'#ff240a':'#ff6a08');halo(0,1,33,'#ff390b')}
  const trail=cos*(32+24*moving),side=back?(id===4?36:26):0;
  for(let j=0;j< (id===0?(heat<30?0:heat<60?2:heat<90?5:7):5);j++){
   const u=(.31*j+g.streakPhase)%1,k=j%2?-1:1;
   const x=-trail*(.31+u)+side*k*(1+u*.55),y=-40+j*12-13*u+4*Math.sin(g.flutter+j);
   if(id===0){
    halo(x,y,18,'#ff4200');
    path([[x+6,y+6],[x-6,y],[x-5,y-6],[x-10,y-20-7*Math.sin(t+j)],[x+1,y-11],[x+3,y-4],[x+9,y-8]],'#ff4215db',null);
    path([[x+3,y+3],[x-3,y],[x-4,y-11],[x,y-5],[x+4,y-3]],'#ffe378',null)
   }else if(id===1){
    halo(x,y,12,'#96da19');c.save();c.translate(x,y);c.rotate(j+t);
    path([[-8,0],[0,-4],[7,-2],[9,0],[1,4]],'#94c439','#dfff78');
    line([[-6,0],[2,0],[6,-2]],'#f9ffc0');c.restore()
   }else if(id===4){
    const end=back?side*k*.74:6;
    const streak=[[x,y+8],[lerp(x,end,.47),y+3],[end,y-10]];
    line(streak,'#287fff44',8);line(streak,'#398effb0',3);line(streak,'#a2ebff',1.2)
   }else{
    halo(x,y,8,accent);
    if(id===2)path([[x,y-6],[x+2,y-1],[x+5,y],[x+1,y+1],[x,y+6],[x-1,y],[x-5,y]],'#ffffff',null);
    else line([[x,y],[x+5,y],[x+8,y-4]],accent,1.5)
   }
  }
  c.restore()
 }
 function leg(L){
  const {s,a,b,k,z,f,h}=L,far=!back&&s<0,x=s*(2+sin*8);
  const knee=[s*12*sin+k*cos,z-k*.12*sin],ankle=[s*(10+slide*7)*sin+f*cos,h-f*.16*sin];
  if(yang){bone([x,0],knee,12,9,"#1b2532","#536174");bone(knee,ankle,9,6,"#1b2532","#394351");oval(...knee,9,9,"#252d38")}else{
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
  }else{
   oval(0,0,7.4,9,'#281e18');
   const sole=Math.min(1,Math.max(.1,-b*.94));
   oval(0,4-5*sole,6.6,4+7.7*sole,'#171812');
   oval(0,3-6*sole,5,2+6*sole,'#3d3022');
  }
  if(team)line(back?[[-5,2],[5,2]]:[[-5,5],[6,5],[16,3]],accent,2.4);
  c.restore()
 }
 if(!back){leg(legs[0]);leg(legs[1])}else{legs.slice().sort((a,b)=>b.f-a.f).forEach(leg)}
 const tilt=pose?pose.tilt:g.wall?-.19+.45*Math.sin(Math.PI*g.wall.u):g.hook?-.27*g.hook.angle:lerp(.19+jump*.08+(g.flow||0)*(.35-.25*g.lean||0),-1.04,slide);
 c.save();c.rotate(tilt*cos+(g.twist||0));
 if(g.shoulder)g.shoulder.point=c.getTransform().transformPoint({x:-10,y:-47});c.translate(0,slide*11*sin);
 if(team&&id<3){
  const len=[27,34,57][id]*(1-slide*.84),w=17+6*sin;

  for(const s of [-1,1]){
   const x=s*w-lerp(7,37,moving)*cos,y=len+wave*5*s;
   path([[s*w,-20],[0,-4],[x-s*12,y-8],[x-s*4,y-12],[x,y]],grad(-40,18,pal[0],pal[1],pal[2]),pal[0]);
   line([[s*w,-13],[x,y]],accent,1.8)
  }
 }
 function arm(s){
  c.save();c.globalAlpha*=1-performing;drawArm(s);c.restore()
 }
 function drawArm(s){
  if(armor&&performing>=1)return;
  const far=s<0&&!back;
  const drive=pose&&pose.arms[s>0?1:0];
  const swing=drive?drive.swing:lerp(wave*(1-(g.idle||0)),-.93,jump)*(-s);
  const a=drive?drive.a:lerp(-.36+swing*.94,-1.17+s*.25,slide);
  const b=drive?drive.b:lerp(a+1.58,.65,slide);
  const sh=[s*22*sin-cos+(drive?drive.shoulder*cos:0),-46];
  const el=[s*(30+6*swing)*sin+Math.sin(a)*29*cos,lerp(sh[1]+Math.cos(a)*29,-20-swing*8,yaw)];
  const fist=[s*(36+swing*7)*sin+(Math.sin(a)*29+Math.sin(b)*25)*cos,el[1]+lerp(Math.cos(b)*25,-9-swing*5,yaw)];
  if(g.reach&&!far){
   el[0]=lerp(el[0],30,g.reach);el[1]=lerp(el[1],-39,g.reach);
   fist[0]=lerp(fist[0],61,g.reach);fist[1]=lerp(fist[1],-48,g.reach)
  }
  // Resolve the grip in the attacker's local joint coordinates, including camera transforms.
  if(g.grabPoint&&s===1&&g.reach){
   const p=c.getTransform().inverse().transformPoint(g.grabPoint);
   const dx=p.x-sh[0],dy=p.y-sh[1],dist=Math.max(.01,Math.hypot(dx,dy));
   const flex=Math.sqrt(Math.max(0,31**2-(dist/2)**2)),k=g.reach;
   el[0]=lerp(el[0],sh[0]+dx/2-dy/dist*flex,k);el[1]=lerp(el[1],sh[1]+dy/2+dx/dist*flex,k);
   fist[0]=lerp(fist[0],p.x,k);fist[1]=lerp(fist[1],p.y,k)
  }
  if(g.sweepArm&&s===1){
   const k=g.sweepArm;
   el[0]=lerp(el[0],-22,k);el[1]=lerp(el[1],-27,k);
   fist[0]=lerp(fist[0],-43,k);fist[1]=lerp(fist[1],-51,k)
  }
  if(g.wall){
   const push=Math.sin(g.wall.u*Math.PI);
   el[0]=s*25;el[1]=-34-push*16;fist[0]=s*34;fist[1]=-56-push*19
  }
  if(pose&&s===(pose.grip??1)&&g.socket){
   const tip=c.getTransform().inverse().transformPoint(g.socket);
   const u=eased(g.motionPose.cord);
   const end=[lerp(fist[0],tip.x,u),lerp(fist[1],tip.y,u)];
   line([fist,end],g.hook?.flame?'#fe480c':'#102b49',10);
   line([fist,end],g.hook?.flame?'#ffdc4a':'#8cffff',5);
   line([fist,end],'#fff',2)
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
   bone(el,[lerp(el[0],fist[0],.82),lerp(el[1],fist[1],.82)],8,6.7,yang&&!team?'#d49367':far?pal[0]:pal[1],yang&&!team?'#ffcd95':pal[2]);
   if(team){
    oval(...fist,7,7,'#151a2c');if(g.bump&&s===1){oval(...fist,7.6,7.6,pal[2]);oval(fist[0]-1,fist[1]+1,6,5,pal[0]);line([[fist[0]-3,fist[1]-4],[fist[0]+4,fist[1]-4]],accent,1.8)}
    oval(...el,6.8,6.8,pal[0]);line([el,[lerp(el[0],fist[0],.72),lerp(el[1],fist[1],.72)]],accent,2.4);
    if(s===1&&id===0){halo(...fist,15,'#ff460a');oval(...fist,2,2,'#ffe69a')}
   }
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
  }else if(team){
   c.save();c.translate(...sh);
   path([[-12,3],[-10,-8],[0,-12],[10,-8],[11,1],[0,8]],grad(-12,9,pal[0],pal[2],pal[1]),pal[0]);
   line([[-10,-2],[0,3],[9,-2]],accent,2);
   if(id===0)line([[-9,-7],[-2,-4],[0,-7],[6,-5]],'#ffc266',1.7);
   c.restore()
  }else oval(...sh,9.7,9.7,far?pal[0]:pal[1])
 }
 if(!back)arm(-1);else{arm(-1);arm(1)}
 const width=(team?[21,22,15,17,17][id]:armor?24:17)+7*sin;
 c.save();
 if(slide)c.translate(0,slide*11*sin);
 path([[-width+4,6],[-width+2,-9],[-width,-42],[-width+1,-51],[-9,-57],[9,-57],[width,-51],[width+1,-36],[width-3,-14],[width,6]],grad(-width,width,...pal.slice(0,4)));
 path([[-width,-38],[-12,-35],[-3,-18],[-width+4,-22],[2,-11],[-width+4,-9]],'#3a37216b',null);
 if(armor){
  const gold=grad(-width,width,'#926127','#ffea9f','#ae7229');
  path([[-width,-53],[-13,-60],[0,-51],[13,-60],[width,-53],[width+3,-41],[10,-34],[0,-19],[-10,-34],[-width-3,-41]],gold);
  path([[-width,-47],[0,-37],[width,-47],[10,-35],[0,-25],[-10,-35]],'#30304a');
  path([[-width+3,-16],[0,-11],[width-3,-16],[width,-9],[0,-2],[-width,-9]],gold);
  if(!back)arm(1)
 }else if(yang){
  if(team){
   const w=width;
   path([[-w,-57],[-w+4,-67],[0,-53],[w,-64],[w-4,-48],[3,-30]],grad(-w,w,pal[1],pal[0],pal[2]),pal[0]);
   line([[-w,-60],[1,-39],[w,-60]],accent,2);
   for(const s of [-1,1]){
    const v=s*(w-5);
    line([[v,-50],[v*.69,-30],[v,-13]],pal[0],7);
    line([[v,-50],[v*.69,-30],[v,-13]],pal[3],1.6)
   }
   path([[-w,-10],[w,-10],[w,0],[-w,0]],'#161c2d','#505772');
   const center=back?0:w*.61;
   path([[center-7,-5],[center,-12],[center+7,-5],[center,2]],pal[2],'#c1ccd6');
   oval(center,-5,3,3,accent);
   if(id===4&&!back){c.font='bold 8px sans-serif';c.textAlign='center';c.fillStyle='white';c.fillText('BH',10,-30)}
   if(id===4||id===3){
    c.save();c.translate(back?0:-w,-29);
    path([[-13,15],[-14,-13],[-8,-21],[9,-21],[14,-14],[13,17],[-7,20]],grad(-14,14,'#0a101c',pal[1],'#111624'),'#111622');
    line([[-10,-12],[0,-7],[10,-12]],accent,2);line([[-10,0],[10,0]],pal[3],2);c.restore()
   }
   if(id===1||id===0){
    c.save();c.translate(center,-28);
    path([[-9,-5],[0,-12],[9,-5],[6,6],[0,11],[-7,5]],pal[0],pal[3]);
    path([[0,-9],[-5,1],[0,8],[5,0]],accent,null);
    line([[0,6],[0,-2],[3,-5]],'#fffaca',1.8);c.restore()
   }
  }else path([[-14,-26],[-2,-40],[4,-33],[10,-38],[15,-25],[4,-30],[0,-27],[-3,-32]],'#183953',null);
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
 if(team&&(id===2||id===3)&&H>35&&!slide){
  c.save();if(g.bump)c.globalAlpha*=1-eased((g.reach||0)*1.8);c.rotate(-tilt*cos);c.translate(back?0:37,back?-26:-24+3*wave);
  halo(0,0,26,id===2?'#889bff':'#178aff');
  if(id===2){
   for(let j=-1;j<=1;j++){
    c.beginPath();c.ellipse(0,j*9,17,5,.21*Math.sin(t+j),0,TAU);c.strokeStyle='#bce8ff';c.lineWidth=1.7;c.stroke()
   }
   path([[-8,-11],[8,-11],[-7,11],[7,11]],'#9ad6ffbc','#ffffff',1.7);
   oval(0,0,2,2,'#fff')
  }else{
   c.transform(1,0,-.15,1,0,0);
   path([[-18,-13],[18,-13],[18,12],[-18,12]],'#073474ce','#6beaff',1.8);
   c.beginPath();c.arc(-3,0,7,t,t+5);c.strokeStyle='#7beaff';c.lineWidth=2;c.stroke();
   for(let j=0;j<4;j++)line([[7,j*4-7],[14-j,j*4-7]],'#a5faff',1.3);
   oval(-3,0,2,2,'#fff')
  }c.restore()
 }
 if(style.scarf&&!team){
  const wind=Math.sin(g.step*1.1),a=-59*cos-19,b=-39+8*wind;
  path([[-4,-58],[-31,-56+wind*5],[a,b],[a+6,b+6],[a,b+11],[-29,-44+wind*6],[0,-52]],style.scarf,'#462b21',.9);
  path([[-14,-62],[12,-60],[13,-54],[0,-52],[-14,-55]],style.scarf);
  path([[-13,-59],[1,-56],[12,-57],[1,-54]],'#fff5bb80',null)
 }
 c.translate(sin*wave*1.7+2*cos,-73);
 c.rotate((-tilt*.86+(pose?pose.look:0))*cos+(g.nod||0));
 if(g.glance&&!back){
  c.translate(-5*g.glance,0);c.scale(g.glance>.5?-1:1,1);c.rotate(-.09*g.glance)
 }
 if(yang){
  if(team)c.scale([1.37,1.28,1.02,1.12,1.13][id],[1.18,1.18,1.14,1.12,1.16][id]);else c.scale(1.13,1.13);
  oval(0,-1,15,17,'#22242c');
  if(!back){
   path([[-9,-9],[6,-14],[13,-8],[14,0],[17,4],[14,5],[12,13],[8,15],[-2,14],[-9,8]],grad(-9,16,'#b76a44','#ffca93','#ffe0ba'));
   oval(-6,3,4,5,'#d99263');oval(9,0,1.5,2,'#1b2231');
   path([[6,8],[13,7],[10,10]],'#a74537',null)
  }
  if(team){
   const cuts=[
    [[-16,6],[-19,-7],[-13,-16],[-3,-21],[8,-19],[16,-11],[18,-4],[11,-8],[10,-4],[4,-10],[3,-6],[-6,-8],[-9,4]],
    [[-15,6],[-18,-9],[-10,-17],[4,-19],[16,-14],[17,-7],[10,-8],[9,-5],[0,-9],[-7,-5],[-8,4]],
    [[-14,6],[-17,-8],[-14,-16],[-10,-14],[-7,-21],[-4,-16],[3,-23],[4,-17],[11,-19],[16,-10],[11,-7],[4,-10],[-6,-5],[-7,4]],
    [[-13,5],[-16,-10],[-9,-16],[0,-19],[14,-16],[19,-10],[9,-11],[0,-10],[-6,-6],[-8,4]],
    [[-15,7],[-19,-4],[-15,-14],[-4,-19],[9,-17],[16,-12],[19,-3],[13,-6],[13,0],[6,-9],[4,-4],[0,-11],[-5,-6],[-8,7]]
   ];
   path(cuts[id],grad(-16,14,'#101b2b','#354052','#111725'),'#0a1320')
  }else path([[-14,7],[-19,-2],[-16,-9],[-21,-10],[-12,-13],[-14,-18],[-3,-16],[1,-21],[13,-16],[19,-9],[12,-11],[15,-6],[4,-11],[-4,-6],[-6,3],[-10,1],[-11,9]],grad(-15,14,'#0f1624','#293445','#111420'));
  if(back)oval(0,3,14,11,'#1a2231');
  path([[-15,-8],[-2,-16],[6,-15],[-4,-13]],'#617085',null);
  c.strokeStyle='#161925';c.lineWidth=2.3;
  if(!back){
   c.beginPath();c.roundRect(2,-5,14,team?[10,11,9,8,12][id]:10,team&&id===4?5:3);c.stroke();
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


'use strict';
const MotionStage=(()=>{
  const mix=(a,b,t)=>a+(b-a)*t;
  function sample(tape,at){
    const frames=tape.frames,position=clamp(0,at,tape.shot.length);
    const i=Math.floor(position),a=frames[i],b=frames[i+1],t=position-i;
    if(!b||t===0)return a;
    const read=k=>mix(a[k],b[k],t);
    return {...a,x:read('x'),step:read('step'),lift:read('lift'),
      before:Figure.interpolate(a.before,b.before,t),after:Athlete.interpolate(a.after,b.after,t),
      hook:a.hook&&b.hook?{at:a.hook.at,cord:mix(a.hook.cord,b.hook.cord,t),
        angle:mix(a.hook.angle,b.hook.angle,t)}:a.hook}
  }
  const backgrounds=new Map();
  function harbor(w,h){
    const key=w+'x'+h;
    if(backgrounds.has(key))return backgrounds.get(key);
    if(backgrounds.size>5)backgrounds.clear();
    const img=document.createElement('canvas');
    img.width=w;img.height=h;const c=img.getContext('2d');
    const box=(x,y,dx,dy,color)=>{c.fillStyle=color;c.fillRect(x,y,dx,dy)};
    function path(points,color,width){
      c.beginPath();for(const [x,y] of points)c.lineTo(x*w,y*h);
      if(width){c.strokeStyle=color;c.lineWidth=width*h;c.stroke()}
      else{c.closePath();c.fillStyle=color;c.fill()}
    }
    const sky=c.createLinearGradient(0,0,0,h);
    for(const [u,col] of [[0,'#99a5d5'],[.30,'#f5b5ad'],[.60,'#ffdbad'],[.81,'#feb481'],[1,'#cf8196']])sky.addColorStop(u,col);
    box(0,0,w,h,sky);
    const x=.772*w, y=.271*h, rad=Math.min(w*.113,h*.129);
    const glow=c.createRadialGradient(x,y,rad*.86,x,y,rad*2.4);
    glow.addColorStop(0,'#ffe7acac');glow.addColorStop(1,'#ffcd9b00');
    box(0,0,w,h,glow);c.fillStyle='#fff1bf';c.beginPath();c.arc(x,y,rad,0,Math.PI*2);c.fill();
    const rand=i=>Math.abs(Math.sin(234.87*i+77.1)*359.2)%1;
    for(let i=0;i<27;i++){
      const u=rand(i)*1.2-.2,v=.112+.39*rand(i+80),d=.07+.18*rand(113+i);
      path([[u,v],[u+d*.28,v-.008],[u+d*.40,v-.004],[u+d,v+.005],[u+d*.26,v+.004]],'#fff1df44')
    }
    for(const [u,v,r] of [[.63,.191,.016],[.675,.154,.011],[.58,.14,.009]]){
      path([[u-r,v-r*.43],[u,v],[u+r,v-r*.77]],'#6f6388',.0023)
    }
    for(let layer=0;layer<2;layer++){
      const shape=[[0,.84]];
      for(let i=0;i<=30;i++){
        const u=i/30;
        shape.push([u,.53+.06*layer+Math.sin(u*11-layer)*.039+rand(i+100*layer)*.07])
      }
      path([...shape,[1,.84]],layer?'#b8869a6e':'#d58f9669')
    }
    for(let layer=0;layer<2;layer++){
      const col=layer?'#886e8d':'#b68291',base=(layer?.732:.687)*h;
      let left=-.01*w;
      for(let i=1;left<w;i++){
        const k=i+layer*55,ww=w*(.023+rand(k)*.051);
        const dy=(.045+.024*layer+rand(k+53)**2*(.08+.18*Math.abs(left/w-.5)))*h;
        box(left,base-dy,ww,dy,col);
        if(i%4===1){
          box(left+ww*.2,base-dy-ww*.16,ww*.55,ww*.19,col);
          box(left+ww*.52,base-dy-ww*.4,ww*.038,ww*.4,col)
        }
        for(let j=0;j<4;j++)for(let l=0;l<4;l++)if(rand(k*20+j*4+l)>.72)
          box(left+ww*(.12+.2*j),base-dy+(.012+.014*l)*h,.074*ww,h*.005,'#ffe1af88');
        left+=ww*.96
      }
    }
    const ink='#755d7e';
    // Lattice booms and high cables stay at the edges of the panel.
    for(const [u,v,z] of [[.915,.30,1],[.138,.411,-.78]]){
      const up=(a,b)=>[u+a*z,v+b*Math.abs(z)];
      path([up(-.04,.5),up(0,.16),up(.044,.5)],ink,.012);
      path([up(-.011,.19),up(-.005,.07),up(.008,.07),up(.013,.19)],ink);
      path([up(-.222,.056),up(.066,.19),up(.072,.171),up(-.218,.048)],ink);
      path([up(-.216,.048),up(0,.025),up(.071,.172)],ink,.0024);
      path([up(0,.027),up(0,.151)],ink,.007);
      path([up(-.173,.077),up(-.173,.192),up(-.15,.192),up(-.15,.091)],ink,.0017);
      path([up(-.19,.19),up(-.133,.19),up(-.133,.228),up(-.19,.228)],ink);
      path([up(-.03,.145),up(.039,.156),up(.039,.190),up(-.03,.190)],ink)
    }
    const water=c.createLinearGradient(0,h*.728,0,h);
    water.addColorStop(0,'#eda79b');water.addColorStop(1,'#6d6792');
    box(0,h*.728,w,h*.275,water);
    for(let i=0;i<100;i++){
      const u=rand(i),v=.732+.27*rand(i+84);
      box(u*w,v*h,w*(.01+.11*rand(i+398)),h*.003,
        Math.abs(u-.75)<.105?'#ffe7ad9c':i%2?'#ffd2bb6a':'#5a517b30')
    }
    backgrounds.set(key,img);
    return img
  }
  function track(c,w,h,y,offset,H,repeat,left=0,right=w){
    left=Math.max(0,left);right=Math.min(w,right);
    if(y>h||right<=left)return;
    const top=y;
    c.save();c.beginPath();c.rect(left,top,right-left,h-top);c.clip();
    const bg=c.createLinearGradient(0,top,0,top+.21*h);
    bg.addColorStop(0,'#35435a');bg.addColorStop(.6,'#222f43');bg.addColorStop(1,'#1b2333');
    c.fillStyle=bg;c.fillRect(0,top,w,h-top);
    c.fillStyle='#fff0c3';c.fillRect(0,top,w,h*.009);
    c.fillStyle='#101d31';c.fillRect(0,top+h*.016,w,h*.024);
    const d=repeat/Math.max(1,Math.round(repeat/(.53*H)));
    for(let i=-(offset%d)-d;i<w+d;i+=d){
      c.fillStyle='#ffb867';c.fillRect(i,top+h*.022,d*.64,h*.01);
      c.fillStyle='#354358';c.fillRect(i,top+h*.061,d*.031,h*.075)
    }
    c.restore()
  }
  function skeleton(c,p,x,y,H,socket,cord){
    c.save();c.translate(x,y);c.scale(H/169,H/169);c.translate(0,p.hip);
    c.lineCap=c.lineJoin='round';
    function stroke(points,width,col){
      c.strokeStyle=col;c.lineWidth=width;c.beginPath();
      for(const pt of points)c.lineTo(...pt);
      c.stroke()
    }
    const sin=Math.sin(p.tilt),cos=Math.cos(p.tilt);
    const chest=[46*sin,-46*cos],ink='#10203b',far='#495074';
    for(const [i,arm] of p.arms.entries()){
      const leg=p.legs[i],col=i?ink:far;
      const ankle=[leg.f,leg.h],toe=[leg.f+16*Math.cos(leg.boot)-6*Math.sin(leg.boot),
        leg.h+16*Math.sin(leg.boot)+6*Math.cos(leg.boot)];
      stroke([[0,0],[leg.k,leg.z],ankle,toe],10,col);
      const sh=[chest[0]+cos*(arm.shoulder-1),chest[1]+sin*(arm.shoulder-1)];
      const move=(a,ang,r)=>[a[0]+r*Math.sin(ang-p.tilt),a[1]+r*Math.cos(ang-p.tilt)];
      const elbow=move(sh,arm.a,29),fist=move(elbow,arm.b,25);
      if((p.grip??1)===2*i-1&&socket){
        const u=eased(cord),q=c.getTransform().inverse().transformPoint(socket);
        const end=[mix(fist[0],q.x,u),mix(fist[1],q.y,u)];
        stroke([fist,end],6,ink);stroke([fist,end],2,'#9afff3')
      }
      stroke([sh,elbow,fist],9,col);
      if(i===0)stroke([[0,0],[61*sin,-61*cos]],14,ink)
    }
    c.translate(73*sin+2*cos,-73*cos+2*sin);
    c.rotate(p.tilt*.14+p.look);
    c.fillStyle=ink;c.beginPath();c.arc(0,0,18,0,Math.PI*2);c.fill();
    stroke([[7,-4],[15,-4]],4,'#98fff1');
    c.restore()
  }
  function draw(c,tape,f,key,stick=false){
    const {width:w,height:h}=c.canvas;
    const {deck,id}=tape.shot,pose=f[key],drop=id==='drop',roof=id==='deck';
    const H=Math.min(w*.58,h*(drop?.323:roof?.312:.394));
    // A loop spans exactly one road repeat. For a drop, preview the
    // next ledge as the camera catches up on the outgoing stride.
    const distance=tape.frames.at(-1).x;
    const follow=eased((f.x-distance+6.4)/6.4);
    const eye=drop?.38*f.lift-.62*deck[2]*follow:roof?(.69+.31*follow)*f.lift:
      id==='jump'||id==='slide'?.16*f.lift:.39*f.lift;
    const px=w*.477,ground=h*.854+eye*H,y=ground-f.lift*H;
    const unit=Math.max(H*.31,w*.053),offset=f.x*unit,repeat=unit*distance;
    const road=(y,l,r)=>track(c,w,h,y,offset,H,repeat,l,r);
    c.drawImage(harbor(w,h),0,0);
    if(drop){
      const edge=px+(deck[1]-f.x)*unit;
      road(ground+H*deck[2],edge+repeat,w);
      road(ground,edge,edge+repeat+.5);
      road(ground-H*deck[2],0,edge+.5)
    }else{
      road(ground);
      if(roof)road(ground-H*deck[2],px+(deck[0]-f.x)*unit,w)
    }
    const support=deck&&f.x>=deck[0]&&f.x<deck[1]?deck[2]:0;
    const shadow=ground-support*H;
    c.fillStyle='#40274870';c.beginPath();
    c.ellipse(px,shadow+H*.008,H*.37/(1+Math.max(0,f.lift-support)*.5),H*.028,0,0,Math.PI*2);c.fill();
    const socket=f.hook?new DOMPoint(px+(f.hook.at-f.x)*H*ROPE_SCALE,ground-(PIVOT+1.02)*H):null;
    if(stick&&pose.form)(pose.form.open?Athlete:Figure).draw(c,{runner:4,pose,socket,motionPose:{cord:f.hook?.cord||0}},px,y,H,true);
    else if(stick)skeleton(c,pose,px,y,H,socket,f.hook?.cord);
    else{
      const span=tape.frames.at(-1).step-tape.frames[0].step;
      const progress=(f.step-tape.frames[0].step)/span;
      const streakPhase=progress*Math.round(span*.47*.13);
      const flutter=progress*Math.round(span*.47/(Math.PI*2))*Math.PI*2;
      paintRunner(c,{portrait:1,skin:0,runner:4,step:f.step,turn:0,streakPhase,flutter,
        action:f.action,hook:f.hook,motionPose:{cord:f.hook?.cord||0},pose,socket},px,y,H,0,f.lift,pose.crouch)
    }
  }
  return {sample,draw}
})();

'use strict';
const Studio=(()=>{
  const get=s=>document.querySelector(s);
  const tapes=shots.map(record);
  const keys=['before','after'],panels=keys.map(k=>get('#'+k));
  const slider=get('#seek'),toggle=get('#toggle'),variant=get('.variant');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  let clip=tapes[0],at=reduced?64:0,rate=1,stick=false,active=!reduced,last=0,pending=0;
  function render(){
    const f=MotionStage.sample(clip,at);
    panels.forEach((canvas,i)=>MotionStage.draw(canvas.getContext('2d'),clip,f,keys[i],stick));
    slider.value=Math.round(at*10);
    slider.style.setProperty('--pos',100*at/clip.shot.length+'%');
    get('#time b').textContent=(at/100).toFixed(2)
  }
  function resize(){
    const ratio=Math.min(devicePixelRatio||1,2.5);
    panels.forEach(canvas=>{
      canvas.width=Math.max(1,Math.round(canvas.clientWidth*ratio));
      canvas.height=Math.max(1,Math.round(canvas.clientHeight*ratio))
    });
    render()
  }
  function schedule(){
    if(active&&!pending&&!document.hidden)pending=requestAnimationFrame(frame)
  }
  function frame(now){
    pending=0;
    if(!active||document.hidden)return;
    if(last){
      at+=Math.min(90,now-last)*rate/10;
      if(at>=clip.shot.length)at%=clip.shot.length
    }
    last=now;render();schedule()
  }
  function play(on){
    active=on;last=0;
    toggle.dataset.on=String(on);
    toggle.setAttribute('aria-label',on?'暂停':'播放');
    schedule()
  }
  function select(index,start=0){
    clip=tapes[index];at=start;last=0;
    [...get('.tabs').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
    get('#hint').textContent=clip.shot.hint;
    slider.max=clip.shot.length*10;
    get('#time small').textContent='/ '+(clip.shot.length/100).toFixed(2)+' s';
    render()
  }
  function seek(t){
    play(false);at=clamp(0,t,clip.shot.length);render()
  }
  for(const [i,t] of tapes.entries()){
    const b=document.createElement('button');
    b.textContent=t.shot.name;b.onclick=()=>{select(i);play(!reduced)};
    get('.tabs').appendChild(b)
  }
  variant.onclick=()=>{stick=!stick;variant.setAttribute('aria-pressed',stick);render()};
  toggle.onclick=get('.lanes').onclick=()=>play(!active);
  slider.onpointerdown=()=>play(false);
  slider.oninput=()=>seek(+slider.value/10);
  const speedButtons=[...document.querySelectorAll('[data-speed]')];
  for(const b of speedButtons)b.onclick=()=>{
    rate=Number(b.dataset.speed);
    speedButtons.forEach(el=>el.setAttribute('aria-pressed',el===b));play(true)
  };
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.code==='Space'&&!e.repeat&&!e.target.matches('a,button')){
      e.preventDefault();play(!active)
    }else if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
      e.preventDefault();seek(Math.round(at)+(e.code==='ArrowLeft'?-1:1)*(e.shiftKey?10:1))
    }
  });
  document.addEventListener('visibilitychange',()=>{last=0;schedule()});
  window.addEventListener('resize',resize);
  select(Math.max(0,tapes.findIndex(t=>'#'+t.shot.id===location.hash)),at);resize();play(active);
  return {tapes}
})();
