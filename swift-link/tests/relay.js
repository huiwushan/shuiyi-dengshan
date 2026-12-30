'use strict';
// Record both rigs on the same tick. The video magnifies the runner and
// uses the practice viewer's skyline, but all poses, hook positions and
// distances come from a single run of the playable course.
function recordRelay(sequence=null,stopAfter=null,walk=false){
  selectedTrack=2;selectedRunner=4;start('practice');
  const ctl=pilot({upper:true,angle:.423,position:.42,dt:.01});
  if(walk)ctl.press('A',true);
  else ctl.run(150,sequence?59:31);
  const take=[],events={};
  const last=stopAfter??(sequence?.[258]?402:354);
  let frame,socket;
  const update=Gait.update,draw=Athlete.draw;
  Gait.update=function(rig,reference,obj,dt,below,width){
    const after=update(rig,reference,obj,dt,below,width);
    if(obj===g)frame={after,before:rig.previousStride.prior,width,kind:rig.natural.kind};
    return after
  };
  Athlete.draw=function(c,obj,x,y,h,...rest){
    if(obj===g&&obj.socket){
      const pt=c.getTransform().inverse().transformPoint(obj.socket);
      socket=[(pt.x-x)*169/h,(pt.y-y)*169/h]
    }
    return draw(c,obj,x,y,h,...rest)
  };
  try{
    for(let i=0;i<700;i++){
      frame=socket=null;
      if(sequence){
        const key=sequence[i];
        if(key==='on'||key==='off')ctl.press('X',key==='on');
        else if(key)ctl.tap(key==='again'?'W':key)
      }else ctl.drive();
      tick(.01);
      if(!frame?.before||g.course.retry||state!=='playing')throw Error('Missed capture '+i);
      const {kind}=frame,previous=take.at(-1)?.kind;
      if(g.hook)view.draw(g,clock);
      if(kind!==previous){
        const key=kind!=='run'?kind:previous==='slide'?'stand':previous==='release'?'land':previous==='jump'?'stride':'run';
        if(events[key]===undefined)events[key]=i
      }
      take.push({...frame,m:g.m,lift:g.lift,cord:g.motionPose.cord,socket});
      if(sequence?i>=last:events.land&&i>=events.land+77)break
    }
  }finally{
    Gait.update=update;Athlete.draw=draw;
    if(walk)ctl.press('A',false)
  }
  if(sequence){
    for(const [frame,key] of Object.entries(sequence)){
      const action={W:'jump',again:'double',S:'slide',on:'rope',off:'release'}[key];
      if(take[+frame]?.kind!==action)throw Error('Bad cut at '+frame+' '+key)
    }
    if(walk){
      if(!events.stride||events.stride<=events.jump||lapAt(g.m)<24)throw Error('Missed box')
    }else if(!take[events.release-1]?.socket)throw Error('Missed hook');
    if(take.at(-1).kind!=='run')throw Error('Incomplete link');
    return {take,events}
  }
  for(const key of ['slide','stand','jump','stride','rope','release','land'])
    if(!events[key])throw Error('Missing '+key);
  if(!take[events.release-1].socket)throw Error('Missing hook point');
  return {take,events}
}
function relay(name,w,h,clip=recordRelay(),scene=null){
  const {take,events:e}=clip;
  const cuts={
    chain:[e.slide-37,e.land+59,1],
    slide:[e.slide-24,e.jump+44,.50],
    stand:[e.stand-28,e.jump+40,.36],
    grab:[e.stride-19,e.rope+54,.5],
    swing:[e.rope-32,e.land+52,.58],
    release:[e.release-22,e.land+43,.46],
    land:[e.land-29,e.land+58,.36]
  };
  const [start,stop,speed]=scene||cuts[name],duration=Math.round(10*(stop-start)/speed);
  const max=Math.max,min=Math.min,mix=(a,b,u)=>a+(b-a)*u;
  const floor=h*.827,H=h*.468,panel=w/2-1,px=panel*.485;
  const backdrop=RelayScene.harbor(panel,h);
  // During a push the game is already airborne while a shoe in
  // either panel can still be pressing the track. Follow the lower
  // of the two drawn soles until both runners have left the ground.
  const clearance=take.map(f=>{
    const bottom=Math.max(0,...[f.before,f.after].flatMap((p,j)=>{
      if(!p.turn)return p.legs.map(l=>p.hip+l.h+Gait.sole(l.boot));
      const q=(j?Athlete:Figure).project(p);
      return p.legs.map((l,i)=>p.hip+q.legs[i][2][1]+Gait.sole(l.boot+p.turn))
    }));
    return max(0,f.lift-bottom/169)
  });
  const camera=take.map((f,i)=>{
    let avg=0,n=0;
    for(let j=-12;j<=12;j++){
      const weight=13-Math.abs(j);
      avg+=weight*clearance[min(take.length-1,max(0,i+j))];n+=weight
    }
    // A drop out of a roll closes more than a character height in
    // ten ticks. Anticipate its contact before the track reaches the
    // caption bar. Ordinary running and jumping keep their framing.
    const descent=clearance[max(0,i-8)]-clearance[min(take.length-1,i+3)];
    return max(0,avg/n*.82-.09-.098*max(0,descent-.4))
  });
  for(let i=start;i<=stop;i++){
    if(floor+H*(camera[i]-clearance[i])>h*.887)throw Error('Hidden shoe at '+i)
  }
  const captions=scene?.[3]||[[e.slide,'压低滑行'],[e.stand,'收腿接跑'],[e.jump,'蹬地起跳'],
    [e.stride,'落地接跑'],[e.rope,'抓钩摆荡'],[e.release,'松钩腾空'],[e.land,'落地接跑']];
  function paint(c,fraction){
    const pos=mix(start,stop,fraction),idx=Math.floor(pos),a=take[idx],b=take[idx+1],t=pos-idx;
    const x=mix(a.m,b.m,t),lift=mix(a.lift,b.lift,t),offset=x*a.width*H/169;
    const surface=floor+H*mix(camera[idx],camera[idx+1],t),y=surface-lift*H;
    const caption=captions.filter(pair=>pair[0]<=idx).at(-1)?.[1]||'助跑';
    const at=a.socket&&b.socket?a.socket.map((v,j)=>mix(v,b.socket[j],t)):a.socket;
    const label=(value,x,y,size,color,align='left')=>{
      c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;
      c.font='bold '+size+'px "Microsoft YaHei UI","Microsoft YaHei",sans-serif';c.fillText(value,x,y)
    };
    c.fillStyle='#112431';c.fillRect(0,0,w,h);
    for(const [n,key] of ['before','after'].entries()){
      const model=n?Athlete:Figure,p=model.interpolate(a[key],b[key],t),u=h/420;
      c.save();c.translate((panel+2)*n,0);
      c.beginPath();c.rect(0,0,panel,h);c.clip();
      c.drawImage(backdrop,0,0);
      RelayScene.track(c,panel,h,surface,offset,H,H*10.6);
      c.fillStyle='#40274870';c.beginPath();
      c.ellipse(px,surface+H*.007,H*.34/(1+lift*.45),H*.024,0,0,2*Math.PI);c.fill();
      const socket=at?c.getTransform().transformPoint(new DOMPoint(px+H*at[0]/169,y+H*at[1]/169)):null;
      model.draw(c,{runner:4,pose:p,hook:socket?{}:null,socket,motionPose:{cord:mix(a.cord,b.cord,t)}},px,y,H);
      c.fillStyle=n?'#0c343c':'#1a2b43';c.beginPath();c.roundRect(15*u,15*u,112*u,36*u,9*u);c.fill();
      const ink=n?'#8dffea':'#ffcb84';c.fillStyle=ink;
      c.beginPath();c.arc(33*u,33*u,3.6*u,0,2*Math.PI);c.fill();
      label(n?'连跃版':'轻跃版',48*u,34*u,18*u,n?ink:'#f4f7ff');
      c.restore()
    }
    c.fillStyle='#112131';c.fillRect(0,h*.91,w,h*.09);
    label(caption,w*.022,h*.954,h*.042,'#f5f8ff');
    label(speed+'×',w*.974,h*.954,h*.042,'#9fefe1','right');
    c.fillStyle='#36465b';c.fillRect(w*.136,h*.95,w*.75,h*.01);
    c.fillStyle='#71e8d3';c.fillRect(w*.136,h*.95,w*.75*fraction,h*.01)
  }
  return {duration,paint,events:e}
}
// These abbreviated inputs use the same ring. Every cut begins on a
// moving frame and the two panels share the identical simulation.
function quickClip(){
  // Deliberately interrupt the slide 70 ms in, before the palm
  // touches down. Play through the entire first obstacle at low speed.
  const clip=recordRelay({250:'S',257:'W'},400,true);
  return [clip,[224,397,.4,[[224,'减速助跑'],[250,'短滑'],[257,'蹬地起跳'],[clip.events.stride,'落地接跑']]]]
}
function vaultClip(){
  const clip=recordRelay({69:'S',101:'W',105:'on',197:'off'});
  return [clip,[44,342,1,[[69,'压低滑行'],[101,'蹬地抓钩'],[138,'顺势摆荡'],[197,'松钩腾空'],[clip.events.land,'落地接跑']]]]
}
function tapClip(){
  // Let go after just one tick, before the rope can lift the runner.
  const clip=recordRelay({40:'W',64:'S',71:'on',72:'off'},118);
  const {take,events}=clip;
  if(take[70].lift||!take[69].lift||!events.land||events.land>=84)
    throw Error('Changed short catch timing '+JSON.stringify(events));
  return [clip,[23,116,.22,[[40,'蹬地起跳'],[64,'收腿快落'],[71,'点按钩索'],[events.land,'顺势落脚'],[84,'接回跑步']]]]
}
function tuckClip(){
  // The ring takes over on the very first tick after the collision.
  // The last few degrees of the turn continue until the toe plants.
  const clip=recordRelay({26:'W',70:'again',101:'S',111:'on',199:'off'});
  const {events,take}=clip;
  if(events.land!==282||take[110].lift||take[109].lift<=0||take[111].after.turn<6)
    throw Error('Changed rolling catch');
  return [clip,[7,333,.43,[[22,'落脚借力'],[26,'蹬地起跳'],[70,'收腿前翻'],
    [101,'快落伸脚'],[111,'压腿抓钩'],[145,'顺势摆荡'],[199,'松钩腾空'],[events.land,'落地接跑']]]]
}
function pullClip(){
  // First jump from 65 m. Drop while the elbows are passing one
  // another, catch the ring from the lower road, then land and run.
  const clip=recordRelay({59:'W',95:'S',105:'on',197:'off'});
  const floor=clip.take.findIndex((p,i)=>i>=95&&p.kind==='slide'&&!p.lift);
  if(floor!==102||clip.events.land!==281)throw Error('Changed fast-drop timing');
  return [clip,[30,338,.45,[[59,'蹬地起跳'],[95,'收腿快落'],[105,'抓钩借力'],
    [137,'顺势摆荡'],[197,'松钩腾空'],[clip.events.land,'落地接跑']]]]
}
function linkClips(){
  const capture=keys=>recordRelay({105:'on',197:'off',...keys});
  const pull=pullClip(),vault=vaultClip(),knee=capture({70:'W',258:'S'}),early=capture({96:'W'}),
    jump=capture({66:'W'}),low=capture({63:'S'}),
    high=recordRelay({66:'W',105:'on',210:'off'});
  return [
    vault,
    [vault[0],[56,177,.4,[[56,'压低滑行'],[101,'蹬地抓钩'],[129,'顺势摆荡']]]],
    [knee,[43,399,1,[[70,'蹬地起跳'],[105,'空中抓钩'],[197,'松钩腾空'],[258,'急落滑行'],[367,'收腿接跑']]]],
    [early,[76,150,.4,[[76,'蹬地抓钩']]]],
    [jump,[51,152,.45,[[51,'空中抓钩']]]],
    [low,[46,163,.45,[[46,'滑行抓钩']]]],
    [low,[172,334,.5,[[172,'松钩接跑']]]],
    [knee,[220,399,.55,[[220,'急落滑行'],[367,'收腿接跑']]]],
    [high,[186,353,.5,[[186,'向前摆荡'],[210,'高点松钩'],[high.events.land,'落地接跑']]]],
    [pull[0],[30,338,1,pull[1][3]]],
    [pull[0],[56,156,.3,pull[1][3]]]
  ]
}
// Use the same release and landing for all three follow-ups. Each
// performance must clear the next gate before its slow cuts are used.
function reboundClip(which='jump'){
  const action={
    jump:[{282:'W',346:'S'},479],
    late:[{290:'W',356:'S'},492],
    slide:[{285:'S',319:'W',382:'S'},504]
  }[which];
  const [keys,last]=action;
  const clip=recordRelay({69:'S',101:'W',105:'on',197:'off',...keys},last);
  if(clip.events.land!==281||clip.take[last].kind!=='run')throw Error('Missed rebound '+which);
  const beats=[[69,'压低滑行'],[101,'蹬地抓钩'],[138,'顺势摆荡'],[197,'松钩腾空'],[281,'脚掌触地']];
  if(which==='slide'){
    beats.push([285,'落地接滑'],[319,'推地起跳'],[382,'快落过闸'],[491,'收腿接跑'])
  }else if(which==='late'){
    beats.push([290,'回弹起跳'],[356,'快落过闸'],[465,'收腿接跑'])
  }else{
    beats.push([282,'落地连跳'],[346,'快落过闸'],[455,'收腿接跑'])
  }
  return [clip,[44,last-1,1,beats]]
}
function rebounds(){
  const jump=reboundClip(),slide=reboundClip('slide'),late=reboundClip('late');
  const slow=([clip,scene],a,b,v)=>[clip,[a,b,v,scene[3]]];
  return [
    jump,slow(jump,252,336,.35),
    slow(late,258,342,.35),
    [slide[0],[155,503,1,slide[1][3]]],
    slow(slide,254,360,.32),
    slow(slide,362,502,.56)
  ]
}
async function relayMovie(w,h,rate,send,links=false){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{alpha:false});
  const source=links?null:recordRelay();
  const chapters=links==='bounce'?rebounds():links?linkClips():['chain','slide','grab','release'].map(name=>[source,null,name]);
  let index=0;
  const starts=[];
  for(const [clip,scene,name] of chapters){
    const {duration,paint}=relay(name,w,h,clip,scene);
    const frames=Math.round(duration*rate/1000);
    starts.push(index/rate);
    for(let f=0;f<frames;f++){
      paint(ctx,f/frames);
      await send(canvas,index++,!f)
    }
  }
  return {index,starts}
}
