'use strict';
// QA only. Drive the visible game with standard keyboard events. The
// player never writes position, speed, action, contacts or timers.
function pilot(opts={}){
  const used=new Set(),logs=[],arrivals=[];
  let jumpAt=Infinity,releaseX=false,priorWall=-1,deck=null;
  const stats={jumps:0,slides:0,grips:0,releases:0,decks:0,kicks:0};
  const log=(k,tag='')=>{
    logs.push([k,tag,+lapAt(g.m).toFixed(2),+g.time.toFixed(3),+g.speed.toFixed(2),+g.lift.toFixed(2),g.action,g.onDeck?1:0]);
  };
  const press=(code,down)=>document.body.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:'Key'+code,bubbles:true,cancelable:true}));
  function tap(key,tag=''){
    log(key,tag);
    press(key,true);press(key,false);
    if(key==='W')stats.jumps++;
    if(key==='S')stats.slides++
  }
  function drive(){
    if(state!=='playing'||g.course.retry)return;
    if(g.wall){
      if(!g.wall.moving&&g.wall.n!==priorWall){
        priorWall=g.wall.n;
        const k=g.wall.n%2?'A':'D';
        press(k,true);tap('W','wall'+priorWall);press(k,false);stats.kicks++
      }
      return
    }
    if(opts.speed&&!held.has('Key'+opts.speed))press(opts.speed,true);
    const m=g.course.map,d=lapAt(g.m),v=Math.max(6,g.speed),h=g.hook;
    if(h){
      if(h.angle>=(typeof opts.angle==='function'?opts.angle(h.ring):(opts.angle??.423))){
        log('up',h.ring.n);arrivals.push([h.ring.n,+h.angle.toFixed(3),h.ready]);
        press('X',false);releaseX=false;stats.releases++
      }
      return
    }
    if(releaseX)return;
    if(jumpAt<=g.time){tap('W','second');jumpAt=Infinity;return}
    if(g.onDeck&&deck!==m.decks.find(k=>d>=k.x&&d<=k.end)){
      deck=m.decks.find(k=>d>=k.x&&d<=k.end);stats.decks++;log('deck')
    }
    const r=m.rings.find(r=>d>=(opts.skipHook?r.edge-.22:r.start+(r.edge-r.start)*(opts.position??.42))&&d<r.edge+.24&&!used.has(r));
    if(r){
      used.add(r);
      if(opts.skipHook){tap('W','skip');jumpAt=g.time+opts.skipHook;return}
      log('X',r.n);press('X',true);releaseX=true;stats.grips++;return
    }
    if(opts.upper)for(const lane of m.decks){
      if(d>lane.end||used.has(lane)||d<lane.x-Math.min(v,opts.speed==='D'?11.2:opts.speed==='A'?7.9:10.8)*(opts.entrance??.80))continue;
      used.add(lane);tap('W','entry');jumpAt=g.time+(opts.second??.47);return
    }
    for(const o of m.objects){
      if(o.type==='beam'||o.hook||used.has(o)||o.end<d)continue;
      if(Boolean(o.upper)!==Boolean(opts.upper&&m.height(o.x)))continue;
      const ahead=o.x-d;
      const lead=o.type==='gate'?(opts.slide!=null?v*opts.slide:Math.min(3.35,v*(v<8?.187:.245))):o.type==='box'?v*(opts.jump??(o.upper?.325:.397)):
        o.end-o.x>8?(v<8?.62:1.32):Math.min(v*(v<8&&o.end-o.x>=6?.115:.167),1.65);
      if(ahead>lead||ahead< -1)continue;
      used.add(o);tap(o.type==='gate'?'S':'W',o.x);
      if(o.type==='gap'&&o.end-o.x>8)jumpAt=g.time+(opts.second??.62);
      return
    }
  }
  function run(limit=120,until=962){
    const dt=opts.dt??.01,frames=Math.ceil(limit/dt);
    for(let i=0;i<frames&&state==='playing'&&!g.course.retry&&lapAt(g.m)<until;i++){
      drive();
      for(let left=dt;left>1e-8&&state==='playing';left-=.01)tick(Math.min(left,.01))
    }
    return info()
  }
  function info(){
    const c=g.course;
    return {id:g.track,runner:g.runner,state,time:+g.time.toFixed(2),d:+lapAt(g.m).toFixed(2),
      coin:g.coins,misses:c.misses,perfects:g.perfects,...stats,arrivals,problem:c.retry&&[
        c.retry.o.type,c.retry.o.x,c.retry.reason,+g.lift.toFixed(3),+g.vy.toFixed(3),+g.duck.toFixed(2)],
      logs:opts.log?logs:logs.slice(-4)}
  }
  return {drive,run,info,press,tap,logs}
}
function race(opts={},until){
 selectedTrack=opts.id??2;selectedRunner=opts.runner??4;start('practice');return pilot(opts).run(155,until)
}
