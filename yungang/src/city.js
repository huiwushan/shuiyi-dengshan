'use strict';

// Lengths along the route are metres. Height is measured in standing runners.
// No display or input state is allowed to affect the simulation.
const City = (() => {
  const LEG = 240, SHORT = 480, LAP = 680, ENTRY = LEG + 30, PERIOD = ENTRY + LAP + 30;
  const gates = [
    [20,'C'], [44,'P'], [70,'D'], [91,'H'], [132,'H'], [150,'T'], [175,'G'], [196,'E'], [220,'P'],
    [249,'H'], [277,'C'], [301,'T'], [326,'D'], [372,'P'], [392,'G'], [416,'E'], [439,'P'], [462,'C'],
    [486,'P'], [531,'D'], [550,'T'], [572,'G'], [594,'C'], [632,'E'], [651,'P'], [671,'H']
  ];
  // The distance coordinate belongs to both routes. The second value is
  // clearance above the street in runner heights, not a flat Y translation.
  // Short catch shelves lead into spans that cross the dip in the street.
  const decks=[
    [[31,1.18],[44,1.24],[58,2.70],[60,2.70]],
    [[72,1.22],[80,1.22],[93,2.49],[96,2.49]],
    [[164,1.17],[175,1.26],[183,2.18],[187,2.18]],
    [[192,1.22],[198,1.50],[205,1.18]],
    [[231,1.18],[241,1.23],[252,2.71],[257,2.62]],
    [[266,1.22],[271,1.22],[283,2.86],[293,2.14]],
    [[310,1.16],[321,1.23],[333,2.44]],
    [[394,1.16],[410,1.21],[423,3.06],[428,2.44]],
    [[442,1.19],[451,1.19],[460,2.84],[472,1.18]],
    [[480,1.18],[485,1.26],[500,3.12],[503,2.85]],
    [[521,1.18],[532,1.25],[542,2.46]],
    [[561,1.17],[571,1.18],[581,2.74],[583,2.74]],
    [[586,1.33],[594,1.23],[603,3.09]],
    // A low entry catches a street swing before rising to the last ring.
    [[621,1.18],[630.5,1.26],[637.5,2.67],[642,2.14],[645,1.52]],
    [[653,1.17],[659,1.21],[669,2.78],[676,1.28]]
  ];
  // A second set of one-way catwalks crosses selected gaps. These are
  // optional: missing one always leaves a deck or the street underneath.
  const roofs=[
    [[74,3.26],[81,3.14],[94,4.38],[98,4.06]],
    [[262,3.95],[271,3.90],[283,4.65],[291,3.96]],
    [[448,3.28],[452,3.21],[463,4.69],[474,3.01]],
    [[585,3.97],[594,4.07],[603,4.83]],
    [[623,3.37],[634,4.71],[644,3.45]]
  ];
  const spans=decks.map(a=>[a[0][0],a[a.length-1][0],a[0][1]]);
  // Coordinates are the two ends of a rigid beam. A short gap between
  // beams makes each leap optional. Never put a hook on a switchback.
  const rails=[[0,15],[27,48],[69,85],[162,184],[232,250],[266,285],
    [315,330],[382,406],[443,461],[480,488],[498,503],[523,538],[562,580],
    [589,600],[628,641],[663,676]];
  const lapAt=m=>m%PERIOD-ENTRY;
  function spanIndex(s){
    for(let i=0;i<spans.length;i++){
      if(s<spans[i][0])return -1;
      if(s<=spans[i][1])return i
    }
    return -1
  }
  function bridgeAt(s){
    const i=spanIndex(s);
    return i<0?0:profile(decks[i],s)
  }
  function roofAt(s){
    for(const path of roofs){
      if(s<path[0][0])break;
      if(s<=path[path.length-1][0])return profile(path,s)
    }
    return 0
  }
  const bridge=m=>bridgeAt(lapAt(m));
  // Each suspended ring feeds one banked slide. The entrance lip, roof
  // and exit are in route metres, never in screen or animation frames.
  const cuts=[
    {name:'列车顶',jump:182,at:195,reach:11.5,rise:5.7,feet:2.30,
     mouth:202,clear:207,end:215,catcher:192,path:[[192,3.23],[201,3.23],[204,2.99],[215,0]]},
    {name:'西塔内弯',jump:329,at:340,reach:11.2,rise:5.65,feet:2.40,
     mouth:347,clear:354,end:366,bend:true,path:[[337,3.36],[342,3.36],[366,0]]},
    {name:'夜港冲刺',jump:637,at:651,reach:12,rise:6.65,feet:2.58,
     mouth:658,clear:662,end:669,merge:1,catcher:653,path:[[648,3.97],[655,3.97],[663,2.76],[669,2.78]]}
  ];
  const cutAt=s=>cuts.find(q=>s>=q.path[0][0]&&s<=q.end);
  function cutHeight(q,s){
    return profile(q.path,Math.max(q.path[0][0],Math.min(q.end,s)))
  }
  function platform(s,tier){
    if(tier===3){const q=cutAt(s);return q?cutHeight(q,s):0}
    return tier===2?roofAt(s):bridgeAt(s)
  }
  function below(p,s,feet){
    if(p.chute&&p.lapMeters===LAP){
      const h=cutHeight(p.chute,s);
      if(h<=feet+.01)return h
    }
    const high=p.lapMeters===LAP?roofAt(s):0;
    if(high&&high<=feet+.01)return high;
    const low=bridgeAt(s);
    return low&&low<=feet+.01?low:0
  }
  function railAt(s){
    for(const rail of rails)if(s>=rail[0]&&s<=rail[1])return rail;
    return null
  }
  const bulkhead=(s,type)=>(type==='T'||type==='P')&&
    ((s>=132&&s<=158)||(s>=210&&s<=233)||(s>=298&&s<=305)||(s>=546&&s<=554));
  // Each switchback is tangent to the straight portions on both ends.
  // The sky viaduct winds up and back down outside the old 480 m course.
  const east=112,west=352;
  const bends=[[east,14,98,.72,6.96,1],[west,14,-114,6.88,.64,-1],
    [512,8,24,1.75,-3.35,1],[612,8,-60,-5.60,-.5,-1]];
  const turnDistance=s=>Math.min(Math.abs(s-east),Math.abs(s-west),Math.abs(s-512),Math.abs(s-612));
  const stops=[
    [0,0],[10,0],[18,-.64],[25,-.64],[35,.22],[47,.22],
    [58,1.20],[65,1.20],[78,-.88],[84,-.88],[96,.72],[98,.72],
    [126,6.96],[137,8.14],[154,8.14],[166,6.38],[176,6.38],[188,8.28],
    [204,8.28],[215,6.36],[226,6.36],[239,8.21],[249,8.21],
    [261,6.16],[269,6.16],[281,8.48],[289,8.48],[299,7.32],
    [307,7.32],[319,5.84],[327,5.84],[338,6.88],[366,.64],
    [376,.64],[387,-1.10],[398,-1.10],[411,1.04],[424,1.04],
    [435,-.58],[444,-.58],[456,1.28],[464,1.28],[476,0],[480,0],
    [484,-.28],[489,-.28],[501,1.75],[504,1.75],[520,-3.35],[528,-5.1],[533,-5.1],
    [544,-3.95],[553,-3.95],[565,-4.44],[573,-4.44],[586,-2.87],[593,-2.87],[604,-5.6],
    [620,-.5],[630,1.61],[636,1.61],[647,-.50],[654,-.50],[665,1.07],[672,1.07],[678,0],[680,0]
  ];
  // Rounded transitions at *both* ends of a ramp. Flat sections (especially
  // around low doors) stay level. Airborne and grounded players share it.
  function profile(track,s){
    let i=1;
    while(i<track.length-1&&track[i][0]<s)i++;
    const [a,y0]=track[i-1],[b,y1]=track[i],v=(s-a)/(b-a);
    const f=.28;
    const u=(v<f?v*v/(2*f):v>1-f?1-f-(1-v)**2/(2*f):v-f/2)/(1-f);
    return y0+(y1-y0)*u;
  }
  const height=s=>profile(stops,s);
  function point(s){
    // The two camera transfers need actual lead-in and run-out pavement.
    // Only lapAt wraps the distance between completed mountain/city pairs.
    if(s<0||s>LAP)return [s<0?s:s-LAP,0];
    for(const [at,r,x,y,Y,dir] of bends){
      if(Math.abs(s-at)>r)continue;
      const a=(s-at+r)*Math.PI/(2*r);
      return [x+dir*(2*r/Math.PI)*Math.sin(a),y+.5*(Y-y)*(1-Math.cos(a))]
    }
    return [s<east?s:s<west?2*east-s:s<512?s-SHORT:s<612?544-s:s-LAP,height(s)]
  }
  // The inner line physically cuts inside the west switchback. At the
  // junctions both tangents match. A jump keeps the same projected arc.
  function cutX(s){
    if(s<=338||s>=366)return 0;
    return 3.56*Math.sin((s-338)*Math.PI/28)**2
  }
  const direction=s=>s>=east&&s<west||s>=512&&s<612?-1:1;
  // Precompute road and map samples. Only positions near the camera need projection.
  const points = Array.from({length:LAP+1}, (_,i) => point(i));
  const beams = Array.from({length:LAP}, (_,i) => bridgeAt(i));
  // These world heights are shared by the renderer and the rope solver.
  const tops = Array.from({length:LAP+1}, (_,i) => roofAt(i));
  const roofSpans=roofs.map(a=>[a[0][0],a[a.length-1][0]]);
  // The short routes keep their old hook geometry. On the long lap all
  // girders clear the upper paths, with room to swing out of the last gate.
  const sockets=upper=>new Map(rails.map(rail=>{
    const [a,b]=rail;
    const headroom=a===562?3.82:2.96;
    let top=Infinity;
    for(let i=a;i<=b;i++){
      const height=Math.max(headroom,beams[i]+1.32,upper?tops[i]+1.32:0);
      top=Math.min(top,points[i][1]-height)
    }
    return [rail,top]
  }));
  const beamY=sockets(true),lowY=sockets(false);
  const anchor=(rail,meters)=>(meters===SHORT?lowY:beamY).get(rail);
  function shape(type, def) {
    const unit = 3.2;
    if (type === 'G') return {half:1.45, width:2.90, height:0, bottom:0, top:.05};
    const half = unit * (def.jump ? .49 : .65);
    const width = 1.75*half;
    const height = def.jump ? Math.min(def.ratio, width/unit*(type==='H'?.66:type==='L'?.62:.95)) : def.ratio;
    const bottom = def.jump ? 0 : height * (type==='T' ? .78 : .63);
    return {half, width, height, bottom, top:height-(def.jump?.035:0)};
  }
  function contact(box, player) {
    if (player.onDeck) return false;
    const feet = player.lift, head = feet + .94 - .52*player.duck;
    return feet < box.top && head > box.bottom;
  }
  // Shorten the city stride in time without changing its reach in metres.
  // Mountain jumps keep their original timing and their own gravity.
  const tempo=1.08, airDrag=1.58, mountainJump=4.1, mountainGravity=8.24;
  const jumpSpeed=mountainJump*tempo, gravity=mountainGravity*tempo*tempo;
  // Slower runners spend longer over the width of a box. A small amount
  // of extra lift keeps the timing window usable without reaching a deck.
  function takeoff(speed,p){
    const threshold=p?.pace<0&&p.lapMeters===LAP?11.5:10.55;
    return jumpSpeed+Math.min(.22,Math.max(0,(threshold-speed/tempo)*.13))*tempo
  }
  // Estimate when a jump can clear both faces of a box at constant speed.
  // This cue is advisory only. The contact test still uses the actual pose.
  function cueWindow(box,speed,p) {
    const margin=box.half/Math.max(5,speed)+.012;
    if(box.bottom>0)return {min:Math.max(.31,margin+.05),max:Math.min(.73,.95-margin)};
    const vy=takeoff(speed,p),peak=vy/gravity;
    const span=Math.sqrt(Math.max(0,vy**2-2*gravity*box.top))/gravity;
    return {min:Math.max(.32,peak-span+margin),max:Math.min(.70,peak+span-margin)};
  }
  // The white rim covers only the last safe fronts. For a jump the
  // minimum lead is the first crossing of the obstacle's top, not its
  // centre. A slide must actually compress below the gate's sill.
  const edgeWindow=.105, draftTime=.70;
  // Waiting one more tenth can mean touching down and losing the
  // available second jump. Predict that change for the closing window.
  function edgeLead(box,p,wall,delay=0){
    if(p.lapMeters!==LAP||p.onDeck||p.stun||p.shield||p.hook||p.dives||p.lip)return Infinity;
    const landing=p.action==='w';
    if(landing&&(p.vy>=0||p.launch>.01))return Infinity;
    const h=landing?Math.max(0,p.lift+p.vy*delay-gravity*delay*delay*.5):0;
    if(box.bottom>0){
      if(p.duck>.1||p.action==='s')return Infinity;
      const crouch=(wall?.62:(.94-box.bottom)/.52)/15;
      return h>0?Math.max(crouch,diveTime(h)):crouch
    }
    if(landing&&(p.jumps!==1||p.lift>1.15))return Infinity;
    const vy=h>0?Math.sqrt(2*gravity*Math.max(.61,1.64-h)):takeoff(p.speed,p);
    const clearance=Math.max(0,box.top-h);
    return (vy-Math.sqrt(Math.max(0,vy*vy-2*gravity*clearance)))/gravity
  }
  function diveTime(h,room=1){
    const fall=Math.min(.19,.055+.044*h,.01+.17*h);
    return Math.min(fall+.026,.216,Math.max(fall,room),.028+h*.20)
  }
  function draft(left){
    return left>0?1+.10*Math.min(1,(draftTime-left)/.07,left/.16):1
  }
  const speedLimit=runUp=>(21+1.8*Math.max(0,runUp-1))*tempo;
  // Predict the short trip to the back face, using the same cap as the
  // runner. A bolt can be picked up on the approach or expire mid-jump.
  function approachSpeed(p,speed,meters,slide){
    if(!p.streetPace||p.dream?.burst||p.stun>0||p.onDeck)return speed;
    let bolt=Infinity;
    for(const item of p.drops){
      if(item.m>p.m+meters+.82)break;
      if(!item.gone&&item.kind==='bolt'&&Math.abs(item.l-p.x)<=.54){
        bolt=Math.max(0,(item.m-p.m-.82)/speed);break
      }
    }
    if(!p.rush&&!p.boost&&!p.runUp&&!p.carry&&!p.draft&&bolt===Infinity)return speed;
    let sum=0,carry=p.carry,v=speed;
    const dt=meters/(speed*8);
    for(let i=0;i<8;i++){
      const t=(i+.5)*dt;
      const ramp=p.rush+3.1*Math.min(p.boost,t);
      const rush=t>=bolt?Math.min(1,p.rush+3.1*(t-bolt)):
        Math.max(0,Math.min(1,ramp)-2.5*Math.max(0,t-p.boost));
      const run=p.runUp*Math.exp(-(slide?1.95:1.55)*t);
      const target=Math.min(speedLimit(run),p.streetPace*(1+.30*rush)*(1+.21*run))*draft(p.draft-t);
      if(v>target+.07&&!carry)carry=v;
      if(carry){
        const drag=carry<target?6.4:slide?2.1:airDrag;
        carry+=(target-carry)*(1-Math.exp(-drag*dt));
        if(Math.abs(target-carry)<.045)carry=0
      }
      v=carry||target;sum+=v
    }
    return Math.max(5,sum/8)
  }
  // Hide a prompt only if the current trajectory covers the full box.
  // In particular, an elevated runner may walk off the deck before a
  // crate. Their present height alone does not guarantee clearance.
  function approach(p,m,type,box,duckDuration){
    if(p.hook||p.stun>.65||p.tier===3&&p.chute?.end>=lapAt(m)+box.half)return null;
    const s=lapAt(p.m),d=m-p.m;
    let speed=Math.max(5,p.speed),edge=0,edgeFeet=p.lift;
    if(d<0||d>1.9*speed)return null;
    speed=approachSpeed(p,speed,d+box.half,box.bottom>0);
    if(p.onDeck){
      const deck=(p.tier===2?roofSpans:spans).find(([a,b])=>a<=s&&s<=b);
      if(deck){
        const remaining=deck[1]-s;
        if(remaining>=d+box.half)return null;
        edge=remaining/speed;
        edgeFeet=platform(deck[1],p.tier);
        // Leaving an express platform returns to street pace.
        speed/=1.21
      }
    }
    const t=offset=>Math.max(0,(d+offset)/speed-.21*edge);
    const seconds=t(0);
    if(seconds<=.075||seconds>=1.42)return null;
    const front=t(-box.half),back=t(box.half);
    const feet=dt=>{
      dt=Math.max(0,dt-edge);
      if(p.dives&&p.plunge&&dt+p.plunge.age>=p.plunge.span)return 0;
      return Math.max(0,edgeFeet+p.vy*dt-gravity*dt*dt*.5)
    };
    if(box.bottom>0){
      if(p.action==='s'&&p.age+back<duckDuration-.055)return null;
      if(p.dives&&feet(front)<=.05&&back<duckDuration-.055)return null;
    }
    if(!bulkhead(lapAt(m),type)){
      if(Math.min(feet(front),feet(back))>=box.top-.014)return null;
      // A descending jump may land on another platform before contact.
      if(!p.onDeck&&!p.dives&&p.action==='w'){
        // Sample the descending path against the actual ramp. A raised
        // bridge ahead is safe only after a crossing from its upper side.
        const deck=spans[spanIndex(s+d)];
        if(deck&&deck[1]>=s+d+box.half){
          const first=Math.max(0,(deck[0]-s)/speed,p.vy/gravity);
          if(first<=front){
            let above=false;
            for(let i=0;i<=8;i++){
              const when=first+(front-first)*i/8;
              const h=bridgeAt(s+speed*when);
              if(!h)continue;
              if(feet(when)>=h)above=true;
              else if(above)return null
            }
          }
        }
      }
    }
    const win=cueWindow(box,speed,p);
    const wall=bulkhead(lapAt(m),type);
    const legal=d>box.half&&front>=edgeLead(box,p,wall);
    const until=legal?front-edgeWindow-edgeLead(box,p,wall,edgeWindow)+.007:Infinity;
    // Keep the ordinary gold arrow lit right up to the white rim, even
    // on a very fast slide. The narrowing rim never opens a second window.
    const tight=until<=0;
    const now=seconds<=win.max&&(seconds>=win.min||legal);
    const focus=now&&legal?Math.max(0,Math.min(1,1-until/.25)):0;
    return {seconds,now,tight,focus}
  }
  function clearBuffer(player) {
    player.jumpQueued = false;
    player.tapAgain = false;
    player.jumpBuffer = 0;
  }
  function queueJump(player,under=false) {
    if (player.hook || player.recoil>0 || (!under&&player.lift<=0)) return false;
    player.jumpQueued = true;
    player.jumpBuffer = Math.max(.14,Math.ceil(100*(player.plunge?.span||0))/100);
    return true;
  }
  function bufferedLanding(player, dt, under=false) {
    if (!player.jumpQueued) return false;
    const ready = !under && !player.hook && !(player.recoil>0) && (player.onDeck || player.lift<=0);
    player.jumpBuffer -= dt;
    if (player.hook || player.recoil>0 || player.jumpBuffer < -1e-9) {
      clearBuffer(player);
      return false;
    }
    if (ready) clearBuffer(player);
    return ready;
  }
  return {LEG,SHORT,LAP,ENTRY,PERIOD,cuts,cutAt,cutHeight,cutX,gates,lapAt,bridge,bridgeAt,roofAt,roofSpans,tops,below,platform,bends,turnDistance,spanIndex,anchor,beamY,point,points,beams,spans,rails,railAt,bulkhead,direction,east,west,shape,contact,tempo,airDrag,mountainJump,mountainGravity,jumpSpeed,takeoff,gravity,speedLimit,cueWindow,edgeLead,edgeWindow,diveTime,draftTime,draft,approach,
    clearBuffer,queueJump,bufferedLanding};
})();
if (typeof module!=='undefined' && module.exports) module.exports=City;
