'use strict';

// Extra rings live between the ordinary girders. Only an upward jump can
// reach the catch zone. A miss leaves the original streets fully playable.
function ringSocket(p){
 if(p.lapMeters!==City.LAP||p.stun||p.action!=='w'||!p.jumped)return null;
 const s=lapAt(p.m);
 for(const q of City.cuts){
  const gap=q.at-s;
  if(gap<3||gap>q.reach||p.lift<q.feet||p.lastRail===q)continue;
  const pivot=City.point(q.at)[1]-q.rise+HAND;
  const dy=City.point(s)[1]-p.lift-pivot;
  if(dy<.46)continue;
  return {dy,dx:gap*ROPE_SCALE,at:p.m+gap,rail:q,pivot,cut:q}
 }
 return null
}
function canDive(p){
 const q=p.link;
 if(!q||p.dives||p.action!=='w'||p.stun>0||p.hook&&p.hook.age<.10)return false;
 const s=lapAt(p.m);
 return s>=q.at-2.6&&s<=q.mouth-2.15&&p.lift>=City.cutHeight(q,s)-.02
}
// A missed upper entrance may drop onto its ordinary one-way bridge.
// Follow a continuous arc to the actual lip, never snap a street runner
// onto a platform or award the faster speed of a successful chain.
function catchDeck(p,span){
 if(p.lapMeters!==City.LAP||p.lift<1.2||p.onDeck||!p.link&&p.launch<1)return null;
 const s=lapAt(p.m),speed=Math.max(5,p.speed);
 const q=City.cuts.find(c=>c.catcher&&s>=c.at-5.2&&s<=c.clear);
 if(!q)return null;
 const deck=City.spans[City.spanIndex(q.catcher)];
 const duration=Math.max(span,(deck[0]+.65-s)/speed);
 const end=s+speed*duration;
 if(duration>.39||end>deck[1]-.15||p.lift<City.bridgeAt(end)+.05)return null;
 return {span:duration,deck}
}
function aboveHazard(p){
 if(p.lapMeters!==City.LAP||!p.onDeck||p.tier!==1)return false;
 const row=p.rows[p.row],box=row&&boxes[row.slots[1]];
 return box&&Math.abs(p.m-row.m)<=box.half&&
  City.cuts.some(q=>q.catcher&&City.spanIndex(q.catcher)===City.spanIndex(lapAt(p.m)))
}
// Faster chutes feed back into the existing road at grade. They guide
// the first part of a slide, then leave both jumping and dropping free.
function enterChute(q){
 g.chute=q;g.link=null;
 g.lift=City.cutHeight(q,lapAt(g.m));g.tier=3;g.onDeck=true;
 g.dives=false;g.plunge=null;g.jumped=false;g.jumps=0;g.vy=0;
 g.lastRail=null;g.lip=0;g.land=.16;g.impact=.72;g.action='s';g.age=0;
 sound(750,.115,'triangle',.048,1360)
}
function inChute(p){
 return p.tier===3&&p.chute&&lapAt(p.m)<=p.chute.clear
}
function rideChute(){
 const s=lapAt(g.m),q=g.chute;
 if(s>=q.end){
  g.chute=null;g.inner=false;
  g.tier=q.merge||0;g.onDeck=!!g.tier;g.lift=g.onDeck?City.platform(s,g.tier):0;
  // Stay low over the seam. The next press can still jump or grapple.
  if(!g.onDeck){g.action='s';g.age=Math.min(.26,g.age)}
  return
 }
 g.lift=City.cutHeight(q,s);
 if(!g.lap||s<q.clear||g.lap.lines.includes(q.name))return;
 if(q.bend&&g.recording)g.recording.inner=true;
 g.lap.lines.push(q.name);g.lineFlash=.48
}

// One attempt belongs to one obstacle. A press is a candidate, the front
// face validates timing, and only clearing the rear face pays the reward.
function attemptDodge(jump){
 if(!g.lap||g.lapMeters!==City.LAP||g.cam>.001)return;
 const row=g.rows[g.row],type=row?.slots[1],b=boxes[type];
 if(!b||jump!==HAZARDS[type].jump||row.attempt)return;
 const gap=row.m-g.m-b.half;
 if(gap<=0||gap>g.speed*.50)return;
 const wall=City.bulkhead(lapAt(row.m),type),lead=City.edgeLead(b,g,wall);
 if(!Number.isFinite(lead))return;
 const last=City.edgeWindow+City.edgeLead(b,g,wall,City.edgeWindow);
 // An upcoming boost may be collected between the two faces. Honor a
 // lit cue even if that pickup changes the actual crossing time.
 const cue=City.approach(g,row.m,type,b,DUCK);
 if(!cue)return; // An already safe trajectory cannot earn a second dodge.
 row.attempt={start:g.time,lead,last,marked:cue.tight,jump,jumps:g.action==='w'?2:1}
}
function testEdge(row,b,dx,hit){
 const a=row.attempt;
 if(!a)return;
 // Landing on a shelf after the front has passed is fine. Starting
 // above the box, taking a hit or switching to a rope is not a dodge.
 if(hit||g.shield||g.stun||g.hook||g.dives||
    !a.safe&&(g.onDeck||(a.jump?g.action!=='w'||g.jumps!==a.jumps:g.action!=='s'))){
  row.attempt=null;return
 }
 if(!a.safe){
  // Interpolate to the instant of entry within the 100 Hz physics tick.
  const t=g.time-(b.half-dx)/Math.max(g.speed,1);
  const lead=t-a.start;
  // The silhouette is sampled once per fixed step. Allow that single
  // step of quantisation; actual contact anywhere still disqualifies.
  if(!a.marked&&(lead<a.lead-STEP||lead>a.last+STEP)){row.attempt=null;return}
  a.safe=true
 }
}
function clearEdge(row){
 if(!row.attempt?.safe||row.broken||!g.lap||g.stun||g.shield)return;
 row.attempt=null;
 ++g.lap.perfects;g.draft=City.draftTime;
 sound(1060,.105,'sine',.043,1750)
}
