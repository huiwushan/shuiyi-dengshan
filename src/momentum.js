'use strict';
const Momentum=(()=>{
 const colors=['#ff7435','#aeff73','#dcbfff','#68f4ff','#65baff'];
 const fresh=()=>({peak:0,streak:0,best:0,hooks:0,hits:0,zoom:1,events:[],after:[],lastAir:-10,flash:-10,kick:-10,land:-10});
 function award(code){
  const m=g.runStats;
  m.events=m.events.filter(e=>g.time-e.t<7);m.events.push({code,t:g.time});
  if(m.events.length>=5&&new Set(m.events.map(e=>e.code)).size>=3){code='LEGENDARY';m.events=[]}
  m.title=code;m.mark=g.time
 }
 function release(){
  const m=g.runStats;m.flash=g.time;m.hits++;
  award(g.time-m.lastAir<1.8?'AMAZING':g.combo>1?'GREAT':'NICE');m.lastAir=-10
 }
 function step(dt){
  const m=g.runStats;
  if(g.cam>.99)m.peak=Math.max(m.peak,Math.abs(g.speed));
  if(g.wall){if(!g.wall.moving&&g.time-g.wall.since>(g.wall.n===0?.34:.16))g.wall.clean=false}
  else if(!g.scene&&g.cam===0){
   m.peak=Math.max(m.peak,Math.abs(g.speed));
   if((g.lift<.015||g.onDeck)&&!g.hook)m.streak=0;
   if(g.land>0&&m.falling>4)m.land=g.time;
   m.falling=-g.vy;
   if(g.portrait===1&&g.speed>23&&g.time-(m.after[0]?.t??-1)>.075){
    m.after.unshift({t:g.time,d:lapAt(g.m),lift:g.lift,step:g.step,runner:g.runner});m.after.length=Math.min(m.after.length,3)
   }
  }
  const target=reduceMotion.matches||g.wall||g.cam>.01?1:1.09-.19*clamp(0,(g.speed-9)/28,1)-.065*Math.max(0,1-(g.time-m.flash)*2);
  const pack=g.pack&&g.others.some(p=>!p.done&&Math.abs(p.total-g.laps*960-lapAt(g.m))<20);
  const widen=pack&&!reduceMotion.matches&&!g.wall ? .12 : 0;
  m.zoom+=(target-widen-m.zoom)*(1-Math.exp(-6*dt))
 }
 function report(){
  const m=g.runStats,id=g.practice?'map'+g.track+(g.online?'net':'-'+g.tower):g.teamRun?'team':'classic';
  const records=scores.techRecords??={},p=records[id]??={speed:0,chain:0};
  const improved=m.peak>p.speed+.05||m.best>p.chain;
  p.speed=Math.max(p.speed,m.peak);p.chain=Math.max(p.chain,m.best);save();
  const block=document.createElement('p');block.className='techStats';
  block.textContent='极速 '+m.peak.toFixed(1)+' 米/秒　最长连荡 '+m.best+' 次　擦地 '+(g.skims||0)+' 次　精准松钩 '+(m.hooks?Math.round(100*m.hits/m.hooks)+'% ('+m.hits+'/'+m.hooks+')':'—')+'\n'+(improved?'新纪录！':'个人最佳　')+p.speed.toFixed(1)+' 米/秒 · '+p.chain+' 连荡';
  $('body').append(block)
 }
 function fx(v,at,x,y,H,dir){
  const {c,w,h}=v,m=g.runStats;if(!m||g.bump||g.transfer)return;
  const id=g.portrait===1?g.runner??4:4,t=g.time,color=Season.data().on1?'#ffcd64':colors[id],Y=y-H*g.lift;
  c.save();
  if(!reduceMotion.matches&&!Options.low()){
   if(!g.wall&&g.portrait===1)for(const a of m.after){
    if(t-a.t>.24||Math.abs(lapAt(g.m)-a.d)>12)continue;
    const [u,z]=at(a.d);c.save();c.globalAlpha=(.24-t+a.t)*(id===2?1.5:.78);
    c.translate(u,z-a.lift*H);c.scale(dir,1);
    paintRunner(c,{runner:a.runner,portrait:1,step:a.step,skin:0,turn:0,flow:0},0,0,H,0,a.lift,0);c.restore()
   }
   const boost=clamp(0,(g.speed-20)/18,1);
   if(boost&&!g.wall){
    for(let i=0;i<14;i++){
     const a=(i*.618+t*.93)%1,b=(i*43%101)/100;
     const u=w*(dir>0?1-a:a),z=h*(b<.5?b*.55:.5+b*.49);
     c.globalAlpha=boost*.55*Math.sin(a*Math.PI);v.line(u,z,u-dir*w*.14,z+(z-h/2)*.08,i%3?'#fff':color,1.7)
    }
   }
   c.globalAlpha=1;
   if(t-g.skimAt<.36){
    const d=(t-g.skimAt)/.36;for(let j=0;j<9;j++){c.globalAlpha=1-d;v.line(x-dir*d*H*j*.27,y-8,x-dir*d*H*(j*.27+.3),y-8-d*H*(j%4)*.23,j%2?'#fff49b':'#ff9020',2)}
   }
   if(t-m.flash<.45){
    const u=(t-m.flash)/.45;c.globalAlpha=1-u;c.strokeStyle='#ffde6a';c.lineWidth=4*(1-u);c.beginPath();c.ellipse(x,Y-H*.52,H*(.2+u),H*(.3+1.4*u),0,0,7);c.stroke();
    for(let i=0;i<4;i++)v.line(x,Y-H*(.25+i*.16),x-dir*H*u*(1.6+i*.46),Y-H*(.18+i*.22),'#fff3bc',2)
   }
   c.globalAlpha=1;
   for(const [time,wall] of [[m.kick,true],[m.land,false]]){
    const u=(t-time)/.34;if(u>=1)continue;
    const [X,Z]=wall&&m.origin?at(m.origin):[x,y];c.globalAlpha=1-u;
    for(let i=0;i<12;i++){
     const dx=H*u*(wall?m.dir*(.2+i/12):(i-6)*.22),dy=H*u*(u-(i%5)*.32-.3);
     v.oval(X+dx,Z+dy,H*.05,H*(wall?.034:.065),wall?(id===0?'#ff6026':'#ffd495'):'#f9e3b9aa')
    }
   }
   c.globalAlpha=1;
   if(g.speed>12||g.wall||g.hook){
    c.translate(x,Y-H*.44);c.scale(dir,1);
    for(let i=0;i<8;i++){
     const u=(i/8+t*1.77)%1,A=-H*(.1+u*1.22),B=H*(.12*Math.sin(9*u+i)+u*(id===0?-.42:.24));
     c.globalAlpha=(1-u)*.9;c.fillStyle=color;
     if(id===1){c.beginPath();c.ellipse(A,B,H*.072,H*.031,t*6+i,0,7);c.fill()}
     else if(id===2)v.oval(A,B,H*u*.22,H*u*.16,'#c5d7ff65');
     else v.line(A,B,A-H*(id===3?.43:.15),B+(id===0?-H*.18:0),color,id===0?4:2)
    }
   }
  }
  c.restore();
  if(m.title&&t-m.mark<.82){
   c.save();c.globalAlpha=clamp(0,(.82-t+m.mark)*4,1);
   c.textAlign='center';c.font='italic 900 '+Math.min(32,w*.057)+'px sans-serif';c.lineWidth=5;c.strokeStyle='#102037';c.fillStyle=m.title==='LEGENDARY'?'#ffb537':'#fff6a0';
   const label=m.title+(m.title==='GREAT'?' ×'+g.combo:''),top=h*.35;
   c.strokeText(label,w*.5,top);c.fillText(label,w*.5,top);c.restore()
  }
 }
 return {fresh,award,release,step,report,fx}
})();
