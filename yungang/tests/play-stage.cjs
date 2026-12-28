'use strict';
// Scripted movement through actual game ticks. This file never changes player
// position, health or score, and is not bundled into the release.
function drive(api,policy={}){
 const g=api.g;
 if(api.state==='ready')api.startRace();
 if(policy.fast&&!g.snow)api.action('d');
 if(policy.slow&&!g.snow)api.action('a');
 let last,hold=0,cast=false,second=false,next=0;
 const actions=[];
 for(let i=0;i<11000&&api.state==='playing';i++){
  const row=g.rows[g.row],s=g.m-g.raceBase;
  if(s>=policy.until)break;
  if(policy.burst&&g.dream?.energy===100&&s<431)api.action('burst');
  if(!policy.idle){
   if(g.snow){
    const target=row?(policy.risk?row.gem:row.safe)-1:0;
    if(g.lane!==target)api.action(g.lane<target?'d':'a');
   }
   if(row&&last!==row&&row.m-g.m-(g.snow?1.2:0)<=(policy.early||.5)*Math.max(5,g.speed)){
    last=row;
    const gate=row.m-g.raceBase;
    const def=api.HAZARDS[row.slots[g.snow?g.lane+1:1]];
    if(def&&!(policy.skips||[]).includes(gate)&&!(policy.mixed&&(gate===44||gate===416))&&!policy.hook){
     const key=def.jump?'w':'s';
     api.action(key);actions.push([s,key]);
    }
   }
   if(!g.snow){
    if(hold&&g.time>=hold){api.detach();hold=0}
    if(policy.mixed){
     if(!cast&&s>=30){api.action('hook');hold=g.time+.47;cast=true}
     if(!second&&s>=397){api.action('w');second=true}
    }
    if(policy.hook&&g.time>=next){api.action('hook');hold=g.time+.47;next=g.time+.6}
   }
  }
  api.tick(.01);
 }
 return actions;
}
function dream(api,seed,cards=['guard','wind'],policies=[{},{},{}],hard=false){
 api.start('dream',seed,0,{hard});
 const run=api.g.dream;
 for(let i=0;i<3;i++){
  drive(api,policies[i]||{});
  if(api.state!=='camp')break;
  api.pickCard(run,cards[i]);
 }
 return run;
}
// A real run through the fifteen shelves. The marks are world distances
// and hook holds are ticks; the driver only presses and releases buttons.
const rooftops=[
 [14.55,'w'],[30,'hook',47],[59,'w'],
 [123.5,'w'],[144,'s'],[162,'hook',47],[183,'w'],[212,'s'],
 [228,'hook',50],[254,'w'],[294,'s'],[307,'hook',50],
 [363.5,'s'],[384,'w'],[397,'w'],[426,'w'],[469,'w'],[502,'w'],
 [542,'s'],[555,'hook',48],[581.8,'w'],[603.5,'w'],[644,'w']
];
// Hold the line from the middle of all four underpasses. Durations
// include the time spent sliding out before the wrist catches the beam.
const relay=rooftops.map(([m,key,t])=>{
 if(m===162)return [150,key,71];
 if(m===228)return [220,key,71];
 if(m===294)return [292.65,key];
 if(m===307)return [301,key,83];
 if(m===555)return [550,key,68];
 return [m,key,t]
}).concat([[68,'w'],[264,'w'],[435,'w'],[588,'w']]).sort(([a],[b])=>a-b);
// Three upper branches. Jump on the feeder, hold the fixed ring and
// press down during the swing. The release overlaps the beginning of the
// slide, just as when using keyboard or two fingers on the touch pad.
const shortcuts=relay.filter(([m])=>m!==644).map(([m,...rest])=>[m===14.55?15.2:m,...rest])
 .concat([[187,'hook',70],[196,'s'],[329,'w'],[333,'hook',70],[341,'s'],
          [637,'w'],[642,'hook',70],[652,'s']]).sort(([a],[b])=>a-b);
function* skyline(api,keys){
 if(api.state==='ready')api.startRace();
 const g=api.g;
 let release=0,next=0;
 for(let i=0;i<8000&&api.state==='playing';i++){
  if(i===release&&i){api.detach();release=0}
  while(keys[next]&&g.m-g.raceBase>=keys[next][0]){
   const [,key,hold]=keys[next++];
   api.action(key);if(hold)release=i+hold
  }
  api.tick(.01);
  yield next
 }
}
module.exports={drive,dream,rooftops,relay,shortcuts,skyline};
