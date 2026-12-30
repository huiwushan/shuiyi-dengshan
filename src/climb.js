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
    const {n,u}=g.wall,closing=n===wallCount()-1;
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
