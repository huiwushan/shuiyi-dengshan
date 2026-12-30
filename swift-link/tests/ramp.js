'use strict';
// Both panels come from the actual game canvas. Play through the same
// tick twice for rendering only. No second step, rescaling of the rig,
// or extra camera pitch is applied to either runner.
function rampClip(w,h,clip='ramp'){
  const launch=clip==='curve',bend=launch||clip==='turn';
  const relaunch=clip==='relaunch',plunge=clip==='plunge'||relaunch;
  // Two legal recoveries at the first gap, a short grab on ascent
  // and another just before landing. Both finish with a running step.
  const bridge=clip==='rescue'||clip==='flick';
  const actions=clip==='rescue'?
    {26:'W',110:'on',111:'off',151:'W',236:'W'}:
    {37:'W',71:'on',73:'off',148:'W',239:'W'};
  const changes=[];
  const fast=clip==='swoop'||clip==='bound';
  const pair=fast?swoopClip(clip==='bound'):clip==='escape'?escapeClip():
    ['transfer','switch'].includes(clip)?pairedRings(clip==='switch'):
    ['spring','reach'].includes(clip)?approachClip(clip==='reach'):null;
  const dt=bridge?.01:plunge||clip==='turn'?1/180:1/120;
  let ctl;
  if(!pair){
    selectedTrack=2;selectedRunner=4;start('practice');
    ctl=pilot({upper:true,dt});
    ctl.run(150,bend?226:bridge?59:plunge?188.86:162)
  }
  let before,anchor,player;
  const original=paintRunner,update=StrideGait.update;
  StrideGait.update=function(rig,...rest){
    const pose=update(rig,...rest);
    player=rig;
    before={...pose,bank:rig.bank,bankWeight:1};
    return pose
  };
  paintRunner=function(c,obj,x,y,H,...rest){
    if(obj===g){
      const mat=c.getTransform(),pt=mat.transformPoint({x,y});
      anchor={x:pt.x,y:pt.y,h:H*Math.hypot(mat.a,mat.b)}
    }
    return original(c,obj,x,y,H,...rest)
  };
  const pane=w/2-1;
  function layer(c,k,pose){
    const prior=g.pose;
    g.pose=pose;
    try{view.draw(g,clock)}finally{g.pose=prior}
    const sw=anchor.h*(fast?3.1:bend?3.22:2.79),sh=sw*h/pane;
    const extra=fast?anchor.h*.49*eased((-prior.hip-101)/114):0;
    const source=ui.canvas;
    const x=Math.round(k*(pane+2));
    c.save();
    c.translate(x,0);
    c.imageSmoothingQuality='high';
    c.drawImage(source,anchor.x-(pair?.center?.()??(pair?.57:bend?.50:.415))*sw,anchor.y-extra-(bend?.656:fast?.73:.711)*sh,sw,sh,0,0,pane,h);
    c.fillStyle='#0a1930ee';
    c.beginPath();c.roundRect(15,15,121,34,8);c.fill();
    c.fillStyle=k?'#86ffe0':'#ffcf89';
    c.beginPath();c.arc(31,32,3.5,0,2*Math.PI);c.fill();
    c.font='bold 16px "Microsoft YaHei UI",sans-serif';
    c.textBaseline='middle';
    c.fillText(k?'新版 · 连跃':'上版 · 轻跃',43,32);
    c.restore()
  }
  let n=0,step=0,low=false,high=false,off=false,land=false;
  const frames=pair?.frames??(bend?270:bridge?396:plunge?354:408);
  let front=false,exited=false;
  let down=false,touch=false,resume=false,up=false,clear=false;
  return {duration:frames*1000/60,paint(c){
    if(pair){
      if(pair.advance(n))step=0
    }
    else if(bend){
      const s=lapAt(g.m);
      if(launch&&!down&&s>=236.4){ctl.tap('S');down=true}
      if(launch&&!up&&s>=239.01){ctl.tap('W');up=true}
    }else if(bridge){
      const key=actions[n];
      if(key==='W')ctl.tap('W');
      else if(key)ctl.press('X',key==='on')
    }else if(plunge&&lapAt(g.m)>=191.68){
      if(!down){
        if(!g.onDeck)throw Error('Missed the upper lane');
        ctl.tap('S');down=true
      }else if(relaunch&&touch&&!up){
        ctl.tap('W');up=true
      }
    }else ctl.drive();
    if(pair)pair.check(n,player.natural);
    else tick(dt);
    if(bridge&&player.natural.kind!==changes.at(-1)?.[0])changes.push([player.natural.kind,n]);
    if(down&&g.lift===0&&g.action==='s')touch=true;
    if(up&&g.lift>.94)clear=true;
    if(touch&&(!relaunch||clear)&&!g.action&&!g.lift&&g.pose.crouch<.02)resume=true;
    const d=lapAt(g.m);
    if(!before||!g.pose?.form.open||g.course.retry||state!=='playing')throw Error('Invalid ramp frame '+n);
    low||=g.onDeck&&g.pose.bank<-.48;
    high||=g.onDeck&&g.pose.bank>.56;
    off||=high&&!g.onDeck&&g.lift>1;
    land||=off&&g.lift===0;
    const after=g.pose;
    if(bend){
      front||=after.corner&&after.side<.09;
      exited||=front&&d>=249&&!after.corner&&g.lift===0
    }
    anchor=null;layer(c,0,before);layer(c,1,after);
    if(!anchor||d<=step||after!==g.pose)throw Error('Bad ramp projection');
    step=d;
    c.save();
    c.fillStyle='#0a1930ee';
    c.beginPath();c.roundRect(w*.5-69,h-47,138,32,8);c.fill();
    c.textAlign='center';c.textBaseline='middle';
    c.fillStyle='#eefbff';c.font='bold 16px "Microsoft YaHei UI",sans-serif';
    c.fillText(pair?pair.label():Math.floor(d)+(bridge?' m    0.6×':plunge||clip==='turn'?' m    ⅓×':' m    0.5×'),w*.5,h-31);
    c.restore();
    if(++n===frames){
      paintRunner=original;StrideGait.update=update;
      if(pair)pair.validate();
      else if(bend){
        if(!front||!exited||launch&&!clear)throw Error('Incomplete bend at '+d)
      }else if(bridge){
        const path=changes.map(([key])=>key).join(' ');
        if(d<98||path!=='jump run jump rope release run jump double run'||
            changes[5][1]!==(clip==='rescue'?127:133))
          throw Error('Incomplete crossing '+JSON.stringify(changes)+' '+d)
      }else if(plunge?!resume:!low||!high||!off||!land)throw Error('Missing grade or landing at '+d)
    }
  }}
}
// The inner straight has two consecutive ropes. Record both an
// immediate ground push and an airborne transfer with ordinary inputs.
function pairedRings(slow){
  const dt=slow?1/180:1/60;
  let ctl,options,air=false,caught=false,landed=false,press=-1;
  function begin(high){
    air=high;press=-1;caught=false;
    selectedTrack=2;selectedRunner=4;start('practice');
    options={dt,upper:true,position:.42,angle:r=>r.n===2?(air?.46:slow?.329:.327):.423};
    ctl=pilot(options);
    ctl.run(150,slow?467:455);
    if(slow){
      options.position=air?.15:.27;
      ctl.run(150,489)
    }
  }
  begin(false);
  function validate(){
    if(!caught||!slow&&!landed)throw Error('Incomplete transfer at '+lapAt(g.m))
  }
  return {frames:slow?432:366,
    advance(n){
      const cut=slow&&n===216;
      if(cut){validate();begin(true)}
      if(!slow&&lapAt(g.m)>=467)options.position=.27;
      ctl.drive();
      // The playable renderer also subdivides long frames.
      for(let t=dt;t>1e-8;t-=.01)tick(Math.min(.01,t));
      return cut
    },
    check(n,rig){
      if(!caught&&!g.lift&&lapAt(g.m)>495)press=n;
      if(!caught&&g.hook?.ring.n===3){
        if(air?g.lift<.75||!rig.airCatch:n-press!==1||!rig.haul?.relay)
          throw Error('Unexpected catch at '+lapAt(g.m)+' / '+press+' / '+n);
        caught=true
      }
      if(caught&&rig.kind==='run'&&lapAt(g.m)>530)landed=true
    },
    label:()=>slow?(air?'空中换钩   ⅓×':'落地接钩   ⅓×'):'连续抓钩   1×',
    validate}
}

function approachClip(slow){
  // The clipped and full-speed sequences both use the real keys.
  const dt=slow?1/180:1/60;
  const trace=[];
  let ctl,opts,ledge=false,caught=false,second=-1,press=-1;
  function step(){
    ctl.drive();
    for(let t=dt;t>1e-8;t-=.01)tick(Math.min(.01,t))
  }
  function begin(high){
    ledge=high;press=-1;caught=false;
    selectedTrack=2;selectedRunner=4;start('practice');
    opts={dt,upper:true,position:2};
    ctl=pilot(opts);
    if(high){
      opts.position=.42;
      ctl.run(155,455);opts.position=.35;
      for(let n=0;n<28;n++)step()
    }else if(slow){
      ctl.run(145,57);
      for(let j=0;j<360&&g.action&&state==='playing'&&!g.course.retry;j++)tick(dt);
      ctl.run(5,61.55);
      ctl.tap('W');
      for(let n=0;n<72;n++)step()
    }else ctl.run(125,36)
  }
  function validate(){
    if(!caught)throw Error('Missed the grip at '+lapAt(g.m));
    if(!slow&&trace.join(' ')!=='run slide run jump double run rope release run slide run jump run')
      throw Error('Unexpected route '+trace.join(' '))
  }
  begin(false);
  return {frames:slow?432:510,
    center:()=>ledge?.57:.415,
    advance(n){
      const cut=slow&&n===216;
      if(cut){validate();begin(true)}
      if(!slow&&second<0&&lapAt(g.m)>=58.3){ctl.tap('W');second=n}
      if(slow?n===105:second>=0&&n===second+62)opts.position=0;
      step();
      return cut
    },
    check(n,rig){
      if(trace.at(-1)!==rig.kind)trace.push(rig.kind);
      if(rig.kind==='run'&&!g.lift&&!caught)press=n;
      if(!caught&&g.hook){
        const contact=rig.haul?.relay&&rig.haul.foot!=null&&n-press===1;
        if(slow&&!ledge?!rig.airCatch?.skim:!contact)
          throw Error('Wrong grip at '+lapAt(g.m)+' / '+press+' / '+n);
        caught=true
      }
    },
    label:()=>slow?(ledge?'踩地抓钩   ⅓×':'擦地抓钩   ⅓×'):'二段跳抓钩  1×',
    validate}
}

// A short tap followed by S can still be saved with a late second jump.
function escapeClip(){
  let ctl,release,first,slow,rate;
  const trace=[];
  function begin(detail){
    slow=detail;rate=slow?240:60;release=first=-1;trace.length=0;
    selectedTrack=2;selectedRunner=4;start('practice');
    ctl=pilot({dt:1/rate,upper:true,angle:3,position:.055});ctl.run(120,64)
  }
  function validate(){
    const path='run rope release slide jump';
    if(trace.join(' ')!==(slow?path:path+' double run'))
      throw Error('Missed the recovery '+trace.join(' '))
  }
  begin(false);
  return {frames:486,center:()=>.415,
    advance(n){
      const reset=n===210;
      if(reset){validate();begin(true)}
      if(release<0){
        if(g.hook&&g.hook.age>=.047){ctl.press('X',false);release=n}
        else ctl.drive()
      }
      if(release>=0&&n-release===Math.round(.041*rate))ctl.tap('S');
      if(first<0&&lapAt(g.m)>=74.93){ctl.tap('W');first=n}
      if(first>=0&&n-first===Math.round(.918*rate))ctl.tap('W');
      for(let t=1/rate;t>1e-8;t-=.01)tick(Math.min(.01,t));
      return reset
    },
    check(n,r){
      if(trace.at(-1)!==r.kind)trace.push(r.kind);
      if(r.kind==='release'&&!r.tap)throw Error('Missed low catch at '+n)
    },
    label:()=>slow?'短抓入滑  ¼×':'滑行补跳  1×',
    validate}
}

// At the far lip, a player can stay low or press jump on the very
// first legal frame. Repeat the approach using ordinary controls.
function dropRoute({hz=60,skip=false,jump=false,speed=null,angle=.72,delay=.23,at=.42,recover=0}={}){
  selectedTrack=2;selectedRunner=4;start('practice');
  const dt=1/hz,ctl=pilot({dt,upper:true,speed,angle:3,position:at});
  let off=-1,slip=-1,hit=-1,push=-1,gate=false,hurdle=false;
  const step=()=>{for(let t=dt;t>1e-8;t-=.01)tick(Math.min(.01,t))};
  ctl.run(125,64);
  if(skip){
    ctl.run(6,87.7);
    if(!g.hook)throw Error('Missed hook for the replay')
  }
  return {ctl,advance(n){
    if(off<0){
      if(g.hook&&g.hook.angle>=angle){
        off=n;ctl.press('X',false)
      }else ctl.drive()
    }
    if(off>=0&&n===off+Math.round(delay*hz)){
      slip=n;ctl.tap('S')
    }
    if(jump&&hit>=0&&n===hit+1+Math.round(recover*hz)){
      push=n;ctl.tap('W')
    }
    if(lapAt(g.m)>=111.44&&!gate){ctl.tap('S');gate=true}
    if(lapAt(g.m)>=122.72&&!hurdle){ctl.tap('W');hurdle=true}
    step();
    if(hit<0&&slip>=0&&!g.lift)hit=n;
    return {off,slip,hit,push,gate,hurdle}
  }}
}

function swoopClip(full){
  let route,pass,origin,hadContact,after;
  const trace=[];
  function begin(index,n){
    pass=index;origin=n;trace.length=0;hadContact=false;after=false;
    route=dropRoute({hz:index?180:60,skip:index>0,jump:full||index===2})
  }
  function validate(){
    const want=full?'run rope release slide jump run slide run jump run':
      ['run rope release slide run','rope release slide','rope release slide jump'][pass];
    if(trace.join(' ')!==want||!hadContact||full&&!after)throw Error('Incomplete drop '+trace+' / '+lapAt(g.m))
  }
  begin(0,0);
  return {frames:full?348:540,center:()=>.426,
    advance(n){
      const cut=!full&&(n===216||n===360);
      if(cut){validate();begin(pass+1,n)}
      const key=route.advance(n-origin);
      if(key.hit>=0)hadContact=true;
      if(key.hurdle)after=true;
      return cut
    },
    check(n,r){
      if(trace.at(-1)!==r.kind)trace.push(r.kind);
      if(r.kind==='slide'&&r.dive?.swing&&r.dive.low)throw Error('Missed overhead release at '+n)
    },
    label:()=>full?'快落接跳  1×':['松钩入滑  1×','快落滑行  ⅓×','落地反弹  ⅓×'][pass],
    validate}
}
