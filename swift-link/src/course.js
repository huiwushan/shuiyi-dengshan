'use strict';
// The stairwell uses the same body and limb lengths. The contacting
// foot stays at the wall during loading, then trails the advancing hip.
const Climb=(()=>{
  const blend=(a,b,t)=>Parkour.interpolate(a,b,eased(t));
  function frame(hip,tilt,look,L,R,far,near){
    const legs=[L,R].map(([x,y,angle],i)=>Parkour.leg(x,y,angle,2*i-1));
    const arms=[far,near].map(([a,b],i)=>({
      a:tilt+a,b:tilt+b,shoulder:i?4:-3,swing:Math.sin(a)
    }));
    return {hip,tilt,look,legs,arms,crouch:0,grip:1}
  }
  const contact=frame(-50,.19,.01,[-39,24,-1.00],[16,32,-.33],
    [-1.49,-2.28],[.98,2.47]);
  const stretch=frame(-74,.42,-.20,[-60,43,-.58],[41,18,-.42],
    [-1.05,-.51],[1.77,2.86]);
  const fly=frame(-72,.27,-.26,[-52,36,-.51],[34,28,-.07],
    [-.89,.25],[2.16,2.83]);
  const gather=frame(-59,.42,-.02,[-21,35,-.58],[23,36,-.23],
    [-.78,.55],[.54,2.19]);
  const reach=frame(-66,.15,-.08,[-47,37,-.91],[19,38,-.34],
    [-1.14,-2.38],[1.2,2.63]);
  const exit=frame(-73,.25,-.15,[-47,38,-.58],[32,62,.02],
    [.33,1.87],[-1.26,-.5]);
  function approach(rig,pose,d){
    if(d<706.35||d>=708)return pose;
    const t=(d-706.35)/1.65;
    // The lead foot brakes before the wall. Rotate into the hold,
    // exchanging the near and far limbs as the chest faces the camera.
    const facing=eased(t)*Math.PI/2;
    const braced=blend(pose,contact,t);
    braced.hold=contact;braced.side=Math.cos(facing);braced.depth=Math.sin(facing);
    rig.arriving=true;return braced
  }
  function update(rig,g,dt){
    const {n,u}=g.wall,closing=n===2;
    let pose;
    if(!u){
      // Settle into the next hold. Breathe while waiting for the kick.
      const t=g.time;
      pose=frame(-50+1.14*Math.sin(t*4),.19+.032*Math.sin(t*4-.68),-.037,
        [-39,24-1.14*Math.sin(t*4),-1.0],[16,32,-.33],
        [-1.49,-2.28],[.98,2.47])
    }else if(u<.20)pose=blend(contact,stretch,u/.20);
    else if(u<.50)pose=blend(stretch,fly,(u-.20)/.30);
    else if(closing)pose=blend(fly,exit,(u-.5)/.50);
    else if(u<.68)pose=blend(fly,gather,(u-.50)/.18);
    else if(u<.87)pose=blend(gather,reach,(u-.68)/.19);
    else pose=blend(reach,contact,(u-.87)/.13);
    // Turn in depth before touching the opposite wall. Direction swaps
    // at the front-facing pose where the projected stride is zero.
    const turn=closing?0:eased((u-.465)/.43)*Math.PI;
    pose.side=Math.abs(Math.cos(turn));
    pose.depth=Math.sin(turn)*(turn>Math.PI/2?-1:1);
    pose.direction=(n%2?-1:1)*(turn>Math.PI/2?-1:1);
    if(n===0&&rig.arriving){
      rig.turnIn=(rig.turnIn||0)+dt;
      const a=(1-eased(rig.turnIn/.075))*Math.PI/2;
      pose.side=Math.cos(a);pose.depth=-Math.sin(a);
      if(!a)rig.arriving=false
    }
    if(closing)rig.exit=pose;

    return pose
  }
  return {approach,update}
})();

'use strict';
// A miss keeps the race distance fixed until the short restart. Finish
// the movement in local space so the body still responds to the contact.
const Impact=(()=>{
  function step(g,r,dt){
    const p=r.from,t=r.age,kind=r.o.type;
    if(reduceMotion.matches||!p)return;
    const water=kind==='gap',beam=kind==='beam',trip=kind==='box';
    const q=eased(t/.17),dip=eased((t-.105)/.155);
    if(water){
      // Move clear of the cut edge before the feet go below it.
      const drift=.23*clamp(-1,(r.o.x+r.o.end)*.5-r.x,1);
      r.shift=drift*eased(t/.15);
      r.fall=t*(3.95+4.12*t)
    }else{
      r.shift=-(beam?.41:trip?.22:.32)*(1-Math.exp(-15*t));
      r.fall=beam?Math.min(r.lift,t*(1+6*t)):Math.min(r.lift,t*(1.2+4.12*t))
    }
    const tilt=water?-.22+.54*dip:trip?.89-.34*dip:-.38+.57*dip;
    const hip=water?-67+9*dip:beam?-60:trip?-46:-50;
    const l=water||beam?[[-36,45,-.74],[23,59,-.24]]:trip?[[-42,25,-.82],[25,31,-.52]]:[[-35,32,-.55],[42,33,.19]];
    const a=water?[[-1.64,-2.67],[1.45,2.75]]:trip?[[-1.26,.02],[.83,1.55]]:[[-1.15,-.41],[.9,2.83]];
    const target={hip,tilt,crouch:0,look:water?-.12:trip?.25:-.23,grip:p.grip,
      legs:l.map(([x,y,boot],i)=>Parkour.leg(x,y,boot,2*i-1)),
      arms:a.map(([upper,lower],i)=>({a:tilt+upper,b:tilt+lower,shoulder:i?4:-3,swing:Math.sin(upper)}))};
    const pose=(p.form?.open?Athlete:Figure).blendPose(p,target,q);
    if(p.form){
      const form=(p.form.open?Athlete:Figure).advance(r,pose,g,dt);
      for(const k of Object.keys(form))form[k]=p.form[k]+(form[k]-p.form[k])*q;
      pose.form=form
    }
    pose.bank=p.bank*(1-q);pose.bankWeight=p.bankWeight;
    g.pose=pose
  }
  function foreground(view,g,at,H){
    const r=g.course.retry;
    if(!r||reduceMotion.matches||r.o.type!=='gap'||r.age<.125)return;
    const c=view.c,[x0,y0]=at(r.o.x),[x1,y1]=at(r.o.end);
    const x=at(r.x)[0]+(x0<x1?1:-1)*H*r.shift;
    const slope=(y1-y0)/(x1-x0),y=y0+(x-x0)*slope+.72*H;
    c.save();c.translate(x,y);c.transform(H,H*slope,0,H,0,0);
    const q=clamp(0,(r.age-.125)/.235,1);
    const k=c.createLinearGradient(0,0,0,.85);
    k.addColorStop(0,'#16b5c78a');k.addColorStop(1,'#075577fa');
    c.fillStyle=k;c.fillRect((x0-x)/H,0,(x1-x0)/H,2);
    c.lineCap='round';
    for(let i=0;i<13;i++){
      const side=i%2?1:-1,v=.42+.6*Math.abs(Math.sin(i*2.31));
      const dx=side*(.03+q*v*.88),dy=-2.45*v*q+2.42*q*q;
      c.globalAlpha=1-q*q;c.lineWidth=.045+v*.033;
      c.strokeStyle=i%3?'#efffff':'#55ebfc';
      c.beginPath();c.moveTo(dx,dy);c.lineTo(dx-side*.048,dy+.069*(1-2*q));c.stroke()
    }
    c.restore()
  }
  return {step,foreground}
})();

'use strict';
// Distances follow the original 960 m lap, including its two bends.
// Heights are measured from the local road in standing runner heights.
// Sections start on open ground. Only complete sections survive a retry.
const Tracks=(()=>{
  const box=(x,h=.62,w=2.2,upper=false)=>({type:'box',x,end:x+w,h,upper});
  const gate=(x,w=4.2,low=false)=>({type:'gate',x,end:x+w,h:.68,low});
  const gap=(x,w=5)=>({type:'gap',x,end:x+w});
  const ring=(pin,level=1)=>({type:'ring',pin,level});
  const deck=(a,b,lift=2.21)=>({type:'deck',x:a,end:b,
    nodes:[[a,1.15],[a+7.8,1.17],[a+15,lift],[b-6,lift],[b,1.16]]});
  const high=(x,h=.58)=>box(x,h,2.05,true);

  // Each upper line trades a second jump at the mouth for a faster
  // landing. Under it, the same structure forms the roof of a low lane.
  const harbor=[
    [0,   box(20,.52,2.0), gate(40,3.8), box(55,.60)],
    [60,  ring(82,0)],
    [100, gate(114), box(126,.62), gate(138,4.4)],
    [144, deck(157,193), gate(163,4.5,true), box(176,.61), high(179), gap(187,5)],
    [199, gap(215,6)],
    [256, box(272,.66), gate(284,4.6), gap(295,5)],
    [302, ring(324,1), gate(351,4.2)],
    [356, box(371,.68), gate(381,4.4), box(392,.62), gap(405,5)],
    [411, deck(424,458), gate(430,4.6,true), box(444), high(445,.62), gate(454,4,true)],
    [459, ring(481,1), ring(516,1), gate(544,4.5)],
    [550, gate(565,4.7), box(576,.66), gap(591,10)],
    [604, box(617,.60), gate(628,4)],
    [633, ring(654,2), gate(681,4.7), box(692,.64)],
    [744, gate(760,4.4), box(770,.64), gap(781,6), gate(795,4.3)],
    [800, ring(822,2), gate(849,4.4)],
    [854, box(868,.67), gate(878,4.5), gap(889,5), box(901,.6)],
    [904, ring(924,2), gate(948,3.8), box(957.5,.52,1.72)]
  ];
  const ridge=[
    [0,  box(23,.49,1.9), gate(46,3.5), box(65,.5)],
    [70, gap(89,4), gate(105,3.8)],
    [112,ring(137,0)],
    [154,deck(169,205,2.08), gate(176,4,true), box(189,.56), high(191,.48)],
    [208,gap(220,4)],
    [256,gate(275,3.7), box(293,.56), gate(312,4.1)],
    [319,ring(342,0)],
    [361,box(377,.61), gap(392,4), gate(407,4)],
    [416,deck(430,466), gate(436,4,true), box(449,.57), high(451,.53)],
    [471,box(486,.58), gate(501), box(515)],
    [521,ring(543,1), gate(573,4)],
    [580,gap(596,5), box(611,.58), gate(624)],
    [632,ring(655,1), box(689,.58)],
    [744,box(761,.60), gate(775), gap(790,5)],
    [800,deck(815,852), gate(822,4,true), box(834,.59), high(839,.52), gate(846,4,true)],
    [857,ring(882,1), gate(912,4)],
    [917,box(932,.56), gate(945,4.6)]
  ];
  const canal=[
    [0, gate(21,3.8), box(38,.52), gap(54,5)],
    [61,ring(84,0), box(119,.56)],
    [125,deck(139,178,2.16), gate(146,4,true), box(159,.59), high(162,.57), gap(171,5)],
    [184,gate(199,4.6), box(213,.62)],
    [255,gate(271,4.4), gap(284,5), box(299,.65)],
    [305,ring(328,1), ring(364,0), gate(393)],
    [400,box(414,.59), gate(426), gap(438,6)],
    [447,deck(461,500), gate(467,4.3,true), box(481), high(483), gate(495,4,true)],
    [506,ring(528,1), gate(555), box(566,.60)],
    [572,gap(587,5), gate(602), box(613,.63), gate(624)],
    [630,ring(652,1), gate(679,4), gap(691,5)],
    [744,gap(760,6), gate(774), box(785,.59)],
    [791,ring(813,1), gate(840,4.4)],
    [846,gate(860), box(870), box(885,.61), gate(897)],
    [903,ring(924,2), gate(950,4)]
  ];
  const spec=[
    // Feet must stay above water long enough, and below the cross-beam.
    // The coloured segment is inside the actual ballistic clearances.
    {bank:12,roof:3.14,ready:.16,late:.70,entry:15.5,lip:7},
    {bank:14,roof:2.94,ready:.25,late:.63,entry:19.5,lip:12},
    {bank:15,roof:2.77,ready:.31,late:.57,entry:20,lip:13}
  ];
  function compile(groups,id){
    const objects=[],decks=[],holes=[],rings=[],starts=[];
    for(const [index,[spawn,...parts]] of groups.entries()){
      starts.push(spawn);
      const add=o=>{o.spawn=spawn;o.section=index;o.id=objects.length;objects.push(o);return o};
      for(const part of parts){
        if(part.type==='deck'){decks.push(part);continue}
        if(part.type==='ring'){
          const pin=part.pin,r=spec[part.level];
          const hook={...part,...r,n:rings.length,start:pin-r.entry,edge:pin-r.lip,
            bank:pin+r.bank,spawn,section:index};
          rings.push(hook);
          holes.push(add({...gap(hook.edge,hook.bank-hook.edge),hook}));
          add({type:'beam',x:pin+9.7,end:pin+13.7,h:r.roof,hook});
          continue
        }
        add(part);
        if(part.type==='gap')holes.push(part)
      }
    }
    objects.sort((a,b)=>a.x-b.x);
    const deckAt=x=>decks.find(d=>x>=d.x&&x<=d.end);
    const height=x=>{const lane=deckAt(x);return lane?profile(lane.nodes,x):0};
    const holeAt=x=>holes.find(d=>x>=d.x&&x<d.end);
    return {objects,rings,decks,holes,starts,height,holeAt,id}
  }
  return [ridge,canal,harbor].map(compile)
})();

'use strict';
// Local side-view races only. The chase, online races and menus retain
// their original logic. All thresholds here use course metres / avatar H.
const Trial=(()=>{
  const RADIUS=2.62,OMEGA=1.90,OFFSET=LEG+30,LIP=.46;
  const speed=RADIUS*OMEGA/ROPE_SCALE;
  function create(id){
    return {map:Tracks[id],misses:0,attempt:0,claimed:new Set(),cleared:new Set(),
      retry:null,queued:0,firstHint:false,used:new Set(),built:false}
  }
  function ringAt(d,lead=0){
    return g.course.map.rings.find(r=>d>=r.start-lead&&d<=r.edge+LIP&&!g.course.used.has(r.n))
  }
  function pickups(){
    const c=g.course;
    if(c.built)return;
    c.built=true;
    const map=c.map;
    const coin=(d,level,high=false)=>{
      if(d>954||d<3)return;
      g.drops.push({m:d+OFFSET,l:0,kind:'coin',level,sky:true,high})
    };
    for(let d=5;d<957;d+=4){
      if(d>702&&d<750)continue;
      if(map.rings.some(r=>d>r.start-1&&d<r.bank+3))continue;
      const h=map.height(d);
      for(const upper of h?[false,true]:[false]){
        let y=upper?h+.40:.39;
        for(const o of map.objects){
          if(!!o.upper!==upper)continue;
          if(o.type==='gate'&&d>o.x-1.4&&d<o.end+1.4)y=.24;
          if(o.type==='box'||o.type==='gap'){
            const mid=(o.x+o.end)/2,span=(o.end-o.x)/2+3.7;
            if(Math.abs(d-mid)<span)y+=(o.type==='gap'&&o.end-o.x>=9?1.40:1.01)*
              (1-((d-mid)/span)**2)
          }
        }
        coin(d,y,upper)
      }
    }
    for(const r of map.rings){
      // Gold follows the free flight, while the launch rail remains clear.
      if(r.lip>9)coin(r.pin-8,.91);
      coin(r.pin-4,1.16);coin(r.pin,1.37);coin(r.pin+5,1.62);
      coin(r.pin+9,1.80);coin(r.pin+13,1.75);coin(r.bank+3.5,1.04)
    }
    for(const d of map.decks)for(const [x,h] of [[-5,1.14],[-2,1.78],[1,1.88]])coin(d.x+x,h,true);
    g.drops.sort((a,b)=>a.m-b.m)
  }
  function attach(force=false){
    const c=g.course,d=lapAt(g.m);
    if(g.hook||g.wall||g.hookDelay>0||g.dives||c.retry||!g.started||state!=='playing')return;
    const target=ringAt(d);
    if(!target){
      // A press just ahead of the painted takeoff line is buffered; a
      // key held since the previous section never catches another ring.
      if(!force&&ringAt(d,Math.min(2,g.speed*.16)))c.queued=.18;
      else if(!force&&!c.firstHint&&d<35){
        notify('蓝色助跑线内才能抓环',1);c.firstHint=true
      }
      return
    }
    const dx=target.pin-d,dy=PIVOT-g.lift,L=Math.hypot(dx*ROPE_SCALE,dy);
    const duration=dx/clamp(17,17+(g.speed-10)*.16,20);
    g.hook={sign:1,at:target.pin+OFFSET,ring:target,angle:-Math.atan2(dx*ROPE_SCALE,dy),
      length:L,initial:L,v:speed*ROPE_SCALE,reel:0,age:0,dx,start:g.m,y0:g.lift,
      duration,incoming:clamp(4,g.speed,23),entryVy:clamp(-Math.min(5,g.lift*21),g.vy,5),ready:false};
    c.used.add(target.n);c.queued=0;
    g.action='w';g.age=0;g.jumps=2;g.onDeck=false;g.land=0;
    g.chain=g.lift>.06?g.chain+1:1;g.streak=.72;
    g.jumpQueued=false;g.buffer=0;g.carry=0;g.dodge=null;
    sound(605,.105,'sine',.04,1030)
  }
  function swing(dt){
    const r=g.hook;
    r.age+=dt;
    let x,y;
    if(r.age<r.duration){
      // Hermite lead-in matches the incoming horizontal speed and the
      // tangent of the arc directly under the fixed pin.
      const u=r.age/r.duration,f=u*u*(3-2*u);
      const t=r.duration*u*(1-u);
      x=r.start+r.dx*f+t*((1-u)*r.incoming-u*speed);
      // Carry vertical speed from the previous jump or swing into
      // the first part of the pull without crossing below the road.
      const follow=r.entryVy*r.age*Math.exp(-10*r.age)*(1-u)**2;
      y=r.y0+(PIVOT-RADIUS-r.y0)*f+.12*Math.sin(u*Math.PI)**2+follow;
      r.angle=Math.atan2((x-r.at)*ROPE_SCALE,PIVOT-y);
      r.length=Math.hypot((r.at-x)*ROPE_SCALE,PIVOT-y);
      g.vy=(y-g.lift)/dt
    }else{
      const angle=r.angle=(r.age-r.duration)*OMEGA;
      r.length=RADIUS;
      x=r.at+RADIUS*Math.sin(angle)/ROPE_SCALE;
      y=PIVOT-RADIUS*Math.cos(angle);
      g.vy=r.v*Math.sin(angle)
    }
    g.lift=y;
    g.speed=Math.max(0,(x-g.m)/dt);
    const gold=r.angle>=r.ring.ready&&r.angle<=r.ring.late;
    if(gold&&!r.ready)sound(970,.075,'sine',.023,1290);
    r.ready=gold
  }
  function release(manual){
    const r=g.hook;
    g.course.queued=0;
    if(!r||g.course.retry||state==='paused')return;
    g.hook=null;g.hookDelay=.18;
    if(r.age<r.duration){
      g.carry=Math.max(3,g.speed)
    }else{
      g.vy=r.v*Math.sin(r.angle);
      g.carry=Math.max(3,r.v*Math.cos(r.angle)*1.10/ROPE_SCALE)
    }
    g.hop=.18;
    if(manual&&r.ready){
      g.bonusFlash=.22;stamp(1,'精准松钩');
      if(!g.course.claimed.has(r.ring)){earnHeat(12);g.course.claimed.add(r.ring)}
      sound(810,.11,'sine',.04,1260)
    }
  }
  function fail(o,reason){
    const c=g.course;
    if(c.retry)return;
    c.misses++;g.hits++;
    c.retry={age:0,o,reason,x:lapAt(g.m),lift:g.lift,from:g.pose,shift:0,fall:0};
    g.hook=null;g.flow=g.draft=g.hop=g.land=g.bonusFlash=g.speed=0;
    g.stun=.36;g.hookHeld=false;c.queued=0;g.jumpQueued=false;g.buffer=0;
    held.clear();swipe=null;wind(0);
    sound(154,.17,'triangle',.098,47);
    notify(reason,1.05,true)
  }
  function waiting(dt){
    const c=g.course,r=c.retry;if(!r)return false;
    r.age+=dt;
    clock+=dt;g.time+=dt;traceRace();
    g.stun=Math.max(0,.36-r.age);
    if(r.age<.36){Impact.step(g,r,dt);return true}
    const spawn=r.o.spawn;
    c.retry=null;c.attempt++;
    for(const item of c.map.rings)if(item.start>=spawn)c.used.delete(item.n);
    g.m=OFFSET+spawn;
    g.wall=null;g.action='';g.onDeck=false;g.hookHeld=false;
    resetMotion();
    g.drive=6;g.speed=6;g.step=0;g.age=0;g.stun=0;g.pose=null;
    g.draft=g.boost=g.rush=g.shield=g.recoil=g.grace=g.buffer=g.hookDelay=0;
    g.fire.ring=g.fire.burst=g.fire.pull=0;g.dodge=null;g.pending=null;
    g.motionPose={speed:g.speed,impact:.5,rem:0,prior:{}};Stride.init(g.motionPose);
    updateTeam();controls();noticeT=.78;
    return true
  }
  function after(before,dt){
    const c=g.course,map=c.map,d=lapAt(g.m);
    if(state!=='playing'||g.wall)return;
    if(c.queued>0){
      c.queued=Math.max(0,c.queued-dt);
      if(g.hookHeld&&ringAt(d))attach()
    }
    // Hit testing covers the whole horizontal footprint every substep.
    // A light gate is never sufficient proof of a successful dodge.
    const feet=g.lift,top=feet+.88-.37*g.duck;
    for(const o of map.objects){
      if(o.x>d+1)break;
      const hole=o.type==='gap',margin=hole?-.22:.29;
      // Heel still touching the painted lip is a legal last-frame grab.
      // Keep the window identical for controls, display and contact.
      const front=hole&&o.hook?o.x+LIP:o.x-margin;
      if(before>o.end+margin||d<front)continue;
      const floor=map.height(clamp(o.x,d,o.end));
      const base=o.upper?floor:0;
      if(hole){
        if(!g.hook&&feet<=0){
          const text=o.hook?(!c.used.has(o.hook.n)?'蓝线内抓住吊环':'松早了，等金色弧线'):
             o.end-o.x>=9?'空中再跳一次':'在断口前起跳';
          return fail(o,text)
        }
      }else if(o.type==='beam'){
        if(top>o.h)return fail(o,'松晚了，在横梁前放手')
      }else if(o.type==='gate'){
        // The deck may slope below the trailing edge of the shutter.
        // Check the surface at the feet, including the run-out margin.
        const above=o.low&&(g.onDeck||feet>=(map.height(d)||floor)-.045);
        if(top>o.h+.025&&!above){
          return fail(o,g.action==='s'?'滑早了，靠近再滑':feet>.12?'低闸前快落接滑行':'压低身体滑过低闸')
        }
      }else if(top>base+.015&&feet<base+o.h-.035){
        return fail(o,g.vy>0?'起跳晚了，提前一点':g.vy<0?'跳早了，靠近再跳':'起跳越过货箱')
      }
      if(d>=o.end+margin)c.cleared.add(o);
      if(!hole&&o.type!=='beam'&&d>=o.end+margin&&!c.claimed.has(o)){
        const a=g.dodge,jump=o.type==='box';
        if(!a||a.jump!==jump||g.hook||o.upper||g.onDeck)continue;
        const t=a.at;
        if(t==null||t<0||t>.12)continue;
        c.claimed.add(o);g.perfects++;g.draft=.70;earnHeat(6);
        notify('完美闪避  +10%',.55);sound(1060,.105,'sine',.043,1750)
      }
      if((o.type==='box'||o.type==='gate')&&before<o.x-margin&&g.dodge){
        const jump=o.type==='box';
        const late=jump?(4.1-Math.sqrt(4.1*4.1-16.48*(o.h-.035)))/8.24:.031;
        const ahead=g.time-g.dodge.time-(d-o.x+margin)/Math.max(1,g.speed);
        g.dodge.at=ahead-late
      }
    }
  }
  function controls(){
    const r=g.hook,d=lapAt(g.m),inRange=!!ringAt(d);
    const set=(el,value)=>{if(el.textContent!==value)el.textContent=value};
    const airborne=g.action==='w';
    set(document.querySelector('[data-dir=w] span'),g.wall?'蹬墙':airborne&&g.jumps===1&&!g.dives?'二段跳':'跳跃');
    set(document.querySelector('[data-dir=s] span'),airborne?'快落':'滑行');
    const help=$('deskhelp'),b=$('hook');
    b.classList.toggle('lit',!!r?.ready);
    help.classList.toggle('lit',!!r?.ready);
    b.style.opacity=inRange||r?'1':'.69';
    set(b.lastElementChild,r?(r.ready?'松手':'摆荡'):inRange?'抓环':'钩索');
    const text=g.wall?'按住对侧方向键，再按 W 蹬墙':r?(r.ready?'松开钩索':d<100?'摆过吊环，亮金时松手':'摆荡中'):
      inRange?(d<100?'按住 X 或空格抓环，亮金松手':'X / 空格　抓环'):'A / D 调速　 W 跳跃　 S 滑行或快落　 X / 空格 抓环';
    set(help,text)
  }
  return {create,attach,release,swing,ringAt,after,waiting,pickups,controls}
})();

'use strict';
// Paint in local runner heights. The long edge and lower lip are sampled
// from the same course positions and clearances used by Trial.after().
const CourseArt=(()=>{
  const ink='#09182e',teal='#56ffed',amber='#ffca47',ice='#e3ffff',tau=2*Math.PI;
  function draw(view,g,s,at,size,t){
    const c=view.c,run=g.course,map=run.map;
    const now=reduceMotion.matches?0:t;
    const bright=.5+.5*Math.sin(6*now),round=(x,y,w,h,r,col,stroke,width=.024)=>{
      c.beginPath();c.roundRect(x,y,w,h,r);
      c.fillStyle=col;c.fill();if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
    };
    function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
    function line(x,y,u,v,color,w){
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;c.strokeStyle=color;c.stroke()
    }
    function circle(x,y,r,fill,stroke,w=.022){
      c.beginPath();c.arc(x,y,r,0,tau);
      if(fill){c.fillStyle=fill;c.fill()}
      if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}
    }
    function grad(top,bottom,a,b){
      const k=c.createLinearGradient(0,top,0,bottom);k.addColorStop(0,a);k.addColorStop(1,b);return k
    }
    function stripe(x,y,w,h,col,pitch=.216){
      rect(x,y,w,h,col);
      c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
      for(let j=x-h-pitch;j<x+w;j+=pitch){
        c.beginPath();c.moveTo(j,y+h);c.lineTo(j+.65*h,y);
        c.lineTo(j+.65*h+pitch*.47,y);c.lineTo(j+pitch*.47,y+h);c.fillStyle=ink;c.fill()
      }
      c.restore()
    }
    function span(a,b,ya,yb,fn){
      const [x,y]=at(a),[X,Y]=at(b),len=Math.abs(X-x)/size;
      if(len<.03||Math.max(x,X)<-size||Math.min(x,X)>view.w+size)return;
      c.save();c.translate(x,y-ya*size);
      c.transform(size*(X>=x?1:-1),((Y-y)+(ya-yb)*size)/len,0,size,0,0);
      c.lineCap='round';c.lineJoin='round';fn(len);c.restore()
    }
    function arrow(w,y,up){
      const d=up?1:-1;
      for(let i=0;i<2;i++){
        const col=i?ice:ink,a=i?.043:.113;
        line(w/2-.105,y+.048*d,w/2,y-.052*d,col,a);
        line(w/2+.105,y+.048*d,w/2,y-.052*d,col,a)
      }
    }
    function crate(o,w){
      const h=o.h;
      round(-.026,-h-.022,w+.052,h+.038,.052,ink,'#ffdf8a',.022);
      round(.012,-h+.018,w-.024,h-.04,.027,grad(-h,0,'#ffae45','#de472b'));
      const l=.063,r=w-.063,y=-h+.142,H=h-.215;
      round(l,y,r-l,H,.022,'#ac3829','#ffb86c',.016);
      for(const z of [0,1]){
        line(l+.028,z?y+.035:y+H-.025,r-.028,z?y+H-.025:y+.035,'#682137',.058);
        line(l+.028,z?y+.022:y+H-.038,r-.028,z?y+H-.038:y+.022,'#ff9950',.042)
      }
      stripe(0,-h+.017,w,.089,'#ffd34d',.184);
      line(.008,-h+.012,w-.008,-h+.012,'#fffaad',.035);
      for(const v of [l,r])circle(v,-.044,.021,'#ffe7ae');
      if(s<o.x-1&&o.x<40&&!run.cleared.has(o))arrow(w,-h-.223-.042*bright,true)
    }
    function shutter(o,w){
      const beam=o.type==='beam',bottom=-o.h,top=beam?bottom-1.08:o.low?-Math.min(map.height(o.x),map.height(o.end)):-2.08;
      const glow=beam?'#ff6948':'#4df5ff',lite=beam?'#ffe8b4':ice;
      if(o.low){
        for(let i=0;i<2;i++){
          const x=i?w-.08:.08,d=o.x+(o.end-o.x)*x/w;
          line(x,-map.height(d)+.02,x,top+.05,ink,.063);
          line(x,-map.height(d)+.02,x,top+.05,'#7190a4',.026)
        }
      }else{
        for(const u of [.12,w-.12]){
          line(u,top+.02,u,top-.6,ink,.055);
          line(u,top+.02,u,top-.6,'#6887ab',.017)
        }
        round(-.085,top-.64,w+.17,.11,.027,'#32496c',ink,.035);
        rect(-.025,top-.63,w+.05,.021,glow)
      }
      round(-.028,top,w+.056,bottom-top,.046,ink,glow,.018);
      round(.026,top+.033,w-.052,bottom-top-.065,.021,grad(top,bottom,beam?'#673447':'#22587d',ink));
      for(let v=top+.085;v<bottom-.17;v+=.112){
        rect(.08,v,w-.16,.067,beam?'#934750':'#337998');
        rect(.08,v,w-.16,.015,beam?'#cb6c64':'#6dc6db')
      }
      for(const v of [.032,w-.063])rect(v,top+.055,.031,bottom-top-.212,glow);
      stripe(-.008,bottom-.151,w+.016,.107,glow);
      line(-.012,bottom-.02,w+.012,bottom-.02,lite,.036);
      for(const x of [.05,w-.05])circle(x,bottom-.032,.046,lite,ink,.013);
      if(!beam){
        rect(0,-.36,w,.353,grad(-.36,0,'#45e5ff00','#45e5ff42'));
        rect(-.025,-.045,w+.05,.051,'#65fbff');
        if(s<o.x-1&&o.x<55&&!run.cleared.has(o))arrow(w,bottom+.276+.035*bright,false)
      }
    }
    function water(o,w){
      const y=.72;
      rect(0,y,w,2.8,grad(y,y+1.4,'#139aaa','#092442'));
      rect(0,0,w,y,grad(.02,y,'#0c293300','#0933568b'));
      for(let j=0;j<3;j++){
        c.beginPath();
        for(let k=0;k<=Math.ceil(w*9);k++){
          const x=Math.min(w,k/9);
          c.lineTo(x,y+j*.19+.042*Math.sin(now*4+x*6+j))
        }
        c.strokeStyle=j===0?'#85fff2':j===1?'#31cddb':'#2098bc';c.lineWidth=.031;c.stroke()
      }
      for(const end of [false,true]){
        c.save();c.translate(end?w:0,0);if(end)c.scale(-1,1);
        round(-.227,0,.24,1.4,.035,'#1a324f',ink,.032);
        stripe(-.166,.065,.135,1.25,o.hook?teal:amber,.18);
        rect(-.04,0,.041,1.4,o.hook?teal:'#ffe47e');
        rect(-.29,-.031,.315,.069,o.hook?teal:'#ffe47e');
        c.restore()
      }
    }
    function anchor(r){
      const [x,y]=at(r.pin),Y=Math.max(view.h*.285,y-4.09*size),sign=way(r.pin);
      const held=g.hook?.ring===r,inRange=Trial.ringAt(s)===r;
      const ready=held&&g.hook.ready,highlight=ready?amber:teal;
      const armed=inRange||held;
      if(held)g.socket=c.getTransform().transformPoint({x,y:Y});
      span(r.start,r.edge,0,0,w=>{
        rect(0,-.205,w,.22,grad(-.205,.01,'#40ffe800',inRange?'#3affdf8f':'#27f2eef2'));
        round(-.03,-.072,w+.06,.159,.034,ink);
        stripe(.006,.016,w-.012,.045,teal,.30);
        line(0,-.043,w,-.043,inRange?'#ffffff':teal,.068);
        for(const v of [0,w]){
          rect(v-.035,-.196,.07,.153,ink);rect(v-.023,-.17,.046,.127,teal);
          circle(v,-.175,.036,ice)
        }
      });
      c.save();c.translate(x,Y);c.scale(size*sign,size);
      c.lineCap='round';
      for(const a of [-.105,.105]){
        line(a,-.105,a*2.3,-.61,ink,.055);
        line(a,-.105,a*2.3,-.61,'#99b7ca',.019)
      }
      round(-.53,-.67,1.06,.111,.025,ink);
      stripe(-.48,-.642,.96,.061,'#54e7d4');
      if(!run.used.has(r.n)||held){
        const glow=c.createRadialGradient(0,0,0,0,0,armed?.545:.39);
        glow.addColorStop(0,highlight+'d4');glow.addColorStop(1,highlight+'00');
        circle(0,0,.565,glow)
      }
      // A gold sector on the ring lines up with the moving notch on
      // either bend. It is a prediction, not a requirement to press a key.
      function arc(a,b,radius,col,width){
        c.beginPath();c.arc(0,0,radius,Math.PI/2-b,Math.PI/2-a);
        c.strokeStyle=col;c.lineWidth=width;c.stroke()
      }
      const lit=run.used.has(r.n)&&!held?'#688399':highlight;
      circle(0,0,.232,ink,lit,.041);
      arc(.68,tau+.17,.165,lit,.053);
      circle(0,0,.078,lit);
      circle(0,0,.041,ink);
      if(armed){
        const radius=.674;
        arc(-.88,1.10,radius,ink,.112);
        arc(-.88,1.10,radius,'#6d8399',.045);
        arc(r.ready,r.late,radius,amber,.081);
        for(const a of [r.ready,r.late])line(.61*Math.sin(a),.61*Math.cos(a),.735*Math.sin(a),.735*Math.cos(a),'#fff1b1',.029);
        if(held){
          const a=g.hook.angle;
          circle(radius*Math.sin(a),radius*Math.cos(a),.071,'white',ink,.022)
        }else circle(0,0,.33+.044*bright,null,teal,.019)
      }
      if(r.n===0&&!run.used.has(0)&&s>r.start-16&&s<r.edge){
        const str='蓝线抓环 · 亮金松手';
        const w=Math.max(1.72,122/size),h=Math.max(.31,20/size);
        c.scale(sign,1);c.translate(0,1.20);
        round(-w/2,-h/2,w,h,.07,'#071a31e8','#6fdbdf',.014);
        c.font='bold '+(h*.573)+'px "Microsoft YaHei",sans-serif';
        c.fillStyle=ice;c.textAlign='center';c.textBaseline='middle';c.fillText(str,0,0)
      }
      c.restore()
    }
    g.socket=null;
    c.save();
    for(const o of map.holes)if(o.x<s+52&&o.end>s-53)span(o.x,o.end,0,0,w=>water(o,w));
    for(const o of map.objects){
      if(o.x>s+54)break;
      if(o.type==='gap'||o.end<s-50)continue;
      const a=o.upper?map.height(o.x):0,b=o.upper?map.height(o.end):0;
      span(o.x,o.end,a,b,w=>o.type==='box'?crate(o,w):shutter(o,w))
    }
    for(const r of map.rings)if(r.pin-s<62&&s-r.pin<44)anchor(r);
    const fail=run.retry;
    if(fail&&fail.o.type!=='gap'&&!reduceMotion.matches){
      const [x,y]=at(fail.x),q=fail.age/.36;
      c.save();c.translate(x,y-(fail.lift+.19)*size);c.scale(size,size);
      c.globalAlpha=1-q;
      for(let i=0;i<12;i++){
        const a=tau*i/12,d=.31+.53*q;
        line(Math.cos(a)*d,Math.sin(a)*d,Math.cos(a)*(d+.15),Math.sin(a)*(d+.15),
          fail.o.type==='gap'?teal:amber,.043)
      }
      c.restore()
    }
    c.restore()
  }
  return {draw}
})();
