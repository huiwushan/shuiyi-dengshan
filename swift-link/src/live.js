'use strict';

// Use the public V3.2 frame boundary. Both poses see the same simulation,
// including buffered inputs, deck crossings and substeps on slow displays.
(() => {
  const original=stepPose;
  const rigs=new WeakMap();
  const eligible=actor=>actor?.practice && actor.portrait===1 && !actor.online;
  let classic=false;
  stepPose=function(actor, dt){
    original(actor,dt);
    if(!eligible(actor))return;

    let rig=rigs.get(actor);
    if(!rig||rig.attempt!==actor.course?.attempt){
      rig=Parkour.newRig();rig.mix=classic?0:1;rig.bank=0;rig.attempt=actor.course?.attempt;
      rigs.set(actor,rig)
    }
    if(actor.wall){
      const pose=Climb.update(rig,actor,dt);
      const oldWall=StrideGait.special(rig,pose,actor,dt);
      const newWall=Gait.special(rig,pose,actor,dt);
      actor.pose=classic?oldWall:newWall;
      rig.wasClimbing=true;return
    }
    if(rig.wasClimbing){
      const {attempt,exit,flex}=rig;
      rig=Object.assign(Parkour.newRig(),{attempt,exit,flex,bank:0,out:0,air:true,vy:-3.2});
      rigs.set(actor,rig)
    }
    let fresh=Parkour.update(rig,actor,dt,bridge);
    if(!actor.lift&&!actor.hook)fresh=Climb.approach(rig,fresh,lapAt(actor.m));
    if(rig.exit){
      rig.out+=dt;
      fresh=Parkour.interpolate(rig.exit,fresh,eased(rig.out/.13));
      if(rig.out>=.13)rig.exit=null
    }
    // V3.2 already integrates the road grade, including the upper lane.
    // Keep its inertia when the feet leave an incline. Compensate for
    // the live camera aspect ratio in the original side-view projection.
    const {w,h}=view,scale=w/(w<h?36:55);
    const height=Math.min(h*.116,w*.151);
    const grade=clamp(-1.08,actor.motionPose.bank,1.08);
    const angle=Math.atan(Math.tan(grade)*height/Math.max(.001,3.16*scale));
    rig.bank+=(angle-rig.bank)*(1-Math.exp(-dt*74));
    const weight=1;
    actor.pose=fresh;
    const previous=StrideGait.update(rig,fresh,actor,dt,bridge,169*scale/height);
    const natural=Gait.coursePose(rig,fresh,actor,dt,bridge,169*scale/height,lapAt(actor.m),coursePoint);
    actor.pose=classic?previous:natural;
    if(classic)actor.pose.bank=rig.bank;actor.pose.bankWeight=weight
  };

  window.addEventListener('keydown',e=>{
    if(e.code!=='KeyV'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||
       e.target.matches('input,textarea')||state!=='playing'||!eligible(g))return;
    classic=!classic;
    notify(classic?'轻跃版':'连跃版',.8)
  });
  window.addEventListener('load',()=>{
    if(location.hash==='#tracks')return;
    selectedTrack=2;
    start('practice')
  },{once:true})
})();
