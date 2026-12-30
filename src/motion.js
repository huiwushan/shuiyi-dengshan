'use strict';
// Visual layer adapted from iyoyovo's swift-link. Never alter the race state.
const courierRigs=new WeakMap();
function stepCourier(actor,dt){
 if(actor.cam!==0||actor.portrait!==1||actor.online){
  courierRigs.delete(actor);return
 }
 let rig=courierRigs.get(actor);
 if(!rig){rig=Parkour.newRig();rig.bank=0;courierRigs.set(actor,rig)}
 if(actor.wall){
  actor.pose=Gait.special(rig,Climb.update(rig,actor,dt),actor,dt);
  rig.wasClimbing=true;return
 }
 if(rig.wasClimbing){
  const {exit,flex}=rig;
  rig=Object.assign(Parkour.newRig(),{exit,flex,bank:0,out:0,air:true,vy:-3.2});
  courierRigs.set(actor,rig)
 }
 const d=lapAt(actor.m);
 let pose=Parkour.update(rig,actor,dt,bridge);
 if(!actor.lift&&!actor.hook){
  const zone=Routes.lifts().find(w=>d>=w.a-1.65&&d<w.a);
  pose=Climb.approach(rig,pose,zone?708+d-zone.a:0)
 }
 if(rig.exit){
  rig.out+=dt;
  pose=Parkour.interpolate(rig.exit,pose,eased(rig.out/.13));
  if(rig.out>=.13)rig.exit=null
 }
 const {w,h}=view,scale=w/(w<h?36:55),height=Math.min(h*.116,w*.151);
 const angle=Math.atan(Math.tan(clamp(-1.08,actor.motionPose.bank,1.08))*height/(3.16*scale));
 rig.bank+=(angle-rig.bank)*(1-Math.exp(-dt*74));
 actor.pose=Gait.coursePose(rig,pose,actor,dt,bridge,169*scale*STRETCH/height,d,coursePoint)
}
