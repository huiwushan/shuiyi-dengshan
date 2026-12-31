'use strict';
// Host owns the roster, round transitions, pickup rolls and series score.
// The local transport is for same-browser playtesting and never contacts a service.
const Rooms=(()=>{
 const names=['冰冻弹','牵引钩','烟雾弹','反向磁场','能量护盾','时空回溯','引力炸弹'];
 const now=()=>performance.now(),prefix='yykr64-',good=n=>Number.isInteger(n)&&n>=0&&n<5;
 let room=null,loader=null;
 function lib(){
  if(window.Peer)return Promise.resolve();
  if(!loader)loader=new Promise((ok,fail)=>{
   const s=document.createElement('script');s.src=(location.pathname.endsWith('/src/index.html')?'../':'')+'peer-1.5.5.min.js';
   if(location.protocol!=='file:')s.integrity='sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu';
   s.onload=ok;s.onerror=()=>{loader=null;fail()};document.head.append(s)
  });
  return loader
 }
 const text=(v,tag='p')=>{const e=document.createElement(tag);e.textContent=v;$('body').append(e);return e};
 const button=(name,fn)=>Options.button($('body'),name,fn);
 function close(){
  const r=room;if(!r)return;room=null;clearInterval(r.timer);r.peer?.destroy();r.bus?.close();$('itemBtn').hidden=true;$('spectator').hidden=true;$('haze').hidden=true
 }
 function leave(){if(room)send('leave');close();home()}
 function stop(reason){
  close();state='trained';clearKeys();dialog('trained','房间已关闭',reason,false,[['返回选图',selectRace,'teal'],['首页',home,'soft']])
 }
 function menu(invite=''){
  close();dialog('rooms','竞速房间','邀请好友 · 2–5 人',false,[['返回大厅',home,'soft']]);
  text('六位房间号仅分享给朋友。联网使用 PeerJS 公共配对服务和 WebRTC，可能向参与者公开网络地址。网络受限时可用双人直连。');
  const select=(arr,label)=>{const s=text('','select');s.setAttribute('aria-label',label);arr.forEach(x=>s.add(new Option(x)));s.className='extras';return s};
  const net=select(['联网配对','同浏览器多标签测试'],'连接方式'),mode=select(['纯竞速','道具赛','落后淘汰'],'模式'),round=select(['一局定胜负','三局两胜','五局三胜'],'赛制');
  text('房主选图与圈数');const track=select(courses,'选择地图'),laps=select(['1 圈','3 圈','5 圈'],'圈数'),runner=select(squad,'选择角色');
  track.selectedIndex=selectedTrack;runner.selectedIndex=selectedRunner;track.onchange=()=>selectedTrack=track.selectedIndex;runner.onchange=()=>selectedRunner=runner.selectedIndex;
  const rules=text('');mode.onchange=()=>rules.textContent=['先到终点获胜，可选择多圈或系列赛。','每 150 米获得道具，按 F 使用。地面滑铲超车可使对手短暂减速。','保护 8 秒。淘汰线从 90 米逐渐收至 55 米，越线 4 秒出局。滑铲超车可干扰对手。'][mode.selectedIndex];mode.onchange();
  button('创建房间',()=>open(true,String(100000+Math.floor(Math.random()*900000)),!!net.selectedIndex,mode.selectedIndex===1,round.selectedIndex+1,1+2*laps.selectedIndex,mode.selectedIndex===2));
  const box=text('','div');const input=document.createElement('input');input.placeholder='六位房间号';input.inputMode='numeric';input.maxLength=6;input.className='codeIn';box.append(input);input.value=invite;
  button('备用双人直连',Duel.menu);Options.button(box,'加入房间',()=>{if(/^\d{6}$/.test(input.value))open(false,input.value,!!net.selectedIndex);else input.placeholder='请输入六位数字'});
 }
 function open(host,code,local,items=false,target=1,laps=1,knock=false){
  const id=host?'host':crypto.getRandomValues(new Uint32Array(3)).join('-');
  const r=room={knock,host,id,code,local,items,target,laps,track:selectedTrack,roster:[],rosterById:new Map(),links:new Map(),round:0,status:'wait',last:now(),lastWire:0,my:host?0:-1,seen:0};
  dialog('rooms','房间 '+code,local?'本机多标签测试':'连接配对服务…',false,[['退出房间',leave,'soft']]);text('连接中，请保持页面打开。');
  if(host)join('host',selectedRunner);
  if(local){
   r.bus=new BroadcastChannel(prefix+code);
   r.bus.onmessage=e=>{const {from,to,m}=e.data||{};if(room!==r||to!==id)return;if(host)hostIn(from,m);else if(from==='host')client(m)};
   if(host)broadcast();else send('join',{runner:selectedRunner})
  }else lib().then(()=>{
   if(room!==r)return;
   const peer=r.peer=host?new Peer(prefix+code):new Peer();
   peer.on('open',()=>{if(room!==r)return;r.open=true;if(host)broadcast();else connect()});
   peer.on('connection',c=>{
    if(room!==r||!host||r.links.size>=8){c.close();return}
    c.on('open',()=>{if(room!==r)return;c.on('data',m=>{
     if(room!==r||!m||typeof m!=='object')return;
     if(!c.uid&&m.t==='join'&&typeof m.uid==='string'&&/^\d{1,10}-\d{1,10}-\d{1,10}$/.test(m.uid)){c.uid=m.uid;r.links.set(c.uid,c)}
     if(c.uid&&r.links.get(c.uid)===c)hostIn(c.uid,m)
    })});
    c.on('close',()=>{if(r.links.get(c.uid)===c)r.links.delete(c.uid)})
   });
   peer.on('disconnected',()=>{if(room===r&&!peer.destroyed)try{peer.reconnect()}catch{}});
   peer.on('error',e=>{if(room===r&&(!r.open||e.type==='unavailable-id'))stop('配对服务不可达或房间号被占用，请重试')})
  }).catch(()=>{if(room===r)stop('无法加载配对组件，请改用双人直连')});
  r.timer=setInterval(()=>loop(r),120);
  function connect(){
   r.retry=now();const c=r.peer.connect(prefix+code,{reliable:true,serialization:'json'});r.out=c;
   c.on('open',()=>{if(room===r&&r.out===c)send('join',{runner:selectedRunner})});
   c.on('data',m=>{if(room===r&&r.out===c)client(m)});c.on('error',()=>{})
  }
  r.connect=connect
 }
 function wire(to,m){
  const r=room;if(!r)return;
  if(to===r.id){client(m);return}
  if(r.local)r.bus.postMessage({from:r.id,to,m});
  else{const c=r.host?r.links.get(to):r.out;if(c?.open)c.send(m)}
 }
 function send(t,msg={}){
  const r=room;if(!r)return;const m={...msg,t,uid:r.id,round:r.round};
  if(r.host)hostIn('host',m);else wire('host',m)
 }
 function join(id,i){
  const r=room;let p=r.rosterById.get(id);
  if(!p){
   if(r.status==='race'||r.rosterById.size>=5||!good(i))return wire(id,{t:'stop',reason:'已开赛或房间已满'});
   const slot=[0,1,2,3,4].find(x=>![...r.rosterById.values()].some(p=>p.slot===x));
   p={slot,r:i,wins:0,ready:false,d:0,y:0,duck:0,face:1,step:0};r.rosterById.set(id,p)
  }
  p.last=now();p.away=false;
  if(id!=='host')wire(id,{t:'welcome',slot:p.slot,knock:r.knock,track:r.track,items:r.items,laps:r.laps,target:r.target,round:r.round});
  if(id!=='host')broadcast()
 }
 function broadcast(){
  const r=room;
  const m={t:'list',players:[...r.rosterById.values()].map(p=>({...p,last:0})),round:r.round,phase:r.status,limit:r.limit,winner:r.winner,champ:r.champ,elapsed:now()-r.start};
  for(const id of [...r.rosterById.keys()].reverse())wire(id,m)
 }
 function hostIn(id,m){
  const r=room;if(!r||!m)return;
  if(m.t==='join')return join(id,m.runner);
  const p=r.rosterById.get(id);if(!p)return;
  p.last=now();p.away=false;
  if(m.t==='leave'){
   if(id==='host'){for(const key of r.rosterById.keys())if(key!==id)wire(key,{t:'stop',reason:'房主已离开'});return}
   r.rosterById.delete(id);r.links.get(id)?.close();broadcast();return
  }
  if(m.round!==r.round)return;
  if(r.status!=='race'){
   if(m.t==='ready'){p.ready=!p.ready;broadcast()}
   if(m.t==='start'&&id==='host'&&r.rosterById.size>=2&&[...r.rosterById.values()].every(v=>v.ready&&!v.away)){
    r.limit=90;r.round++;r.start=now()+3200;r.status='race';r.winner=null;
    for(const v of r.rosterById.values()){
     if(r.champ!=null)v.wins=0;
     Object.assign(v,{prev:0,sliding:false,immune:0,hitAt:0,out:false,danger:0,warning:0,lower:false,done:0,d:0,y:0,step:0,item:-1,next:75,guard:0,ready:false})
    }
    r.champ=null;broadcast()
   }
   return
  }
  if(now()<r.start||p.done||p.out)return;
  if(m.t==='pos'){
   const a=m.a;if(!Array.isArray(a)||a.length!==5||!a.every(Number.isFinite))return;
   p.sliding=m.sliding===true;p.lower=m.lower===true;p.d=clamp(0,a[0],960*r.laps);p.y=clamp(0,a[1],4);p.step=a[2]%10000;p.duck=clamp(0,a[3],1);p.face=a[4]===-1?-1:1;
   if(r.items&&p.d>=p.next){p.next+=100;if(p.item<0)p.item=Math.floor(Math.random()*7)}
  }
  if(m.t==='done'&&p.d>960*r.laps-15){p.done=Math.max(.001,(now()-r.start)/1000);p.d=960*r.laps;broadcast()}
  if(m.t==='use'&&r.items&&p.item>=0){
   const k=p.item;p.item=-1;
   if(k===4){p.guard=1;return}
   const enemies=[...r.rosterById].filter(([,v])=>v!==p&&!v.done).sort((a,b)=>b[1].d-a[1].d);
   const targets=k===5?[[id,p]]:k===6?enemies.filter(([,v])=>Math.abs(p.d-v.d)<42):k===2?enemies.filter(([,v])=>v.d<=p.d):enemies.slice(0,1);
   for(const [to,v] of targets){
    if(v.guard&&v!==p){v.guard=0;continue}
    wire(to,{t:'hit',k,round:r.round,dir:Math.sign(p.d-v.d)})
   }
  }
 }
 function lobby(){
  const r=room;if(!r)return;
  const previous=r.status==='end',win=previous&&r.winner===r.my;
  state='home';clearKeys();ui.hud.hidden=true;ui.home.hidden=false;ui.canvas.hidden=true;$('itemBtn').hidden=$('spectator').hidden=$('haze').hidden=true;
  dialog('rooms','房间 '+r.code,courses[r.track]+' · '+r.laps+' 圈 · '+(r.knock?'落后淘汰':r.items?'道具赛':'纯竞速')+' · '+(r.target===1?'单局':r.target===2?'三局两胜':'五局三胜'),false,[['退出房间',leave,'soft']]);
  if(r.host&&!r.local)button('复制邀请链接',async()=>{const url=(location.protocol==='file:'?'https://huiwushan.github.io/shuiyi-dengshan/?v=640':location.origin+location.pathname+'?v=640')+'#room='+r.code;try{await navigator.clipboard.writeText(url);$('eyebrow').textContent='已复制，发给朋友即可加入'}catch{const f=text('','input');f.value=url;f.select()}});
  if(r.knock)text(previous?(win?'你赢了！':'本局胜者 '+(r.winner==null?'无':'P'+(r.winner+1))):'保护 8 秒 · 淘汰线 90 → 55 米 · 越线 4 秒出局，追回解除');
  if(previous)text(r.champ!=null?'系列冠军 P'+(r.champ+1):win?'本局胜利':'本局结束');
  for(const p of r.roster)text('P'+(p.slot+1)+' '+squad[p.r]+(p.slot===r.my?'（你）':'')+' · '+p.wins+' 胜 '+(p.out?' · 已淘汰 ':p.done?' · '+p.done.toFixed(2)+' 秒 ':'')+(p.away?'掉线':p.ready?'✓ 已准备':'待准备'));
  const me=r.roster.find(p=>p.slot===r.my);
  button(me?.ready?'取消准备':previous?'再来一局':'准备',()=>send('ready'));
  if(r.host)button('开始比赛',()=>send('start')).disabled=r.roster.length<2||r.roster.some(p=>!p.ready||p.away);
  if(previous&&g?.room){if(!r.rewarded&&(r.finished&&!r.outOfRace||r.knock&&win)){Season.earn();r.rewarded=true}Studio.add()}
 }
 function client(m){
  const r=room;if(!r||!m)return;r.last=now();
  if(m.t==='stop')return stop(String(m.reason).slice(0,50));
  if(m.t==='welcome'&&good(m.slot)&&Number.isInteger(m.track)&&courses[m.track]){
   Object.assign(r,{my:m.slot,knock:!!m.knock,track:m.track,items:!!m.items,laps:[1,3,5].includes(m.laps)?m.laps:1,target:m.target});return
  }
  if(m.t==='slide'&&r.status==='race'&&m.round===r.round&&g?.room&&!r.finished){
   if(m.pass)notify('滑铲超车',.65);
   else if(!g.wall&&!g.hook&&g.lift<.36){g.trippedUntil=g.time+.52;notify('被滑铲 · 起跳可躲',.72)}
   return
  }
  if(m.t==='hit'&&g?.room&&r.round===m.round&&Number.isInteger(m.k)&&names[m.k]){
   if(g.shield>0&&m.k!==5)return;
   const k=m.k;notify(names[k],.95);
   if(k===0)g.freeze=.62;
   if(k===2)g.smoke=1.45;
   if(k===3)g.reverse=2;
   if(k===1||k===6||k===5){
    const old=g.history?.[0];if(g.wall||g.tunnel)return;
    const here=lapAt(g.m),zones=[...Routes.lifts(),{a:708,b:744}];
    const lo=Math.max(0,...zones.filter(z=>z.b<=here).map(z=>z.b)),hi=Math.min(959,...zones.filter(z=>z.a>here).map(z=>z.a-.1));
    const dest=k===5&&old?old.d:here+(k===1?-9:Math.sign(+m.dir||0)*7);
    g.m=loopMetres(clamp(lo,dest,hi));g.express=null;resetMotion();g.action='';g.onDeck=false
   }
   return
  }
  if(m.t!=='list'||!Array.isArray(m.players)||m.players.length>5||!Number.isInteger(m.round))return;
  if(m.players.some(p=>!p||!good(p.slot)||!good(p.r)||![p.d,p.step,p.face,p.y,p.duck,p.wins,p.done||0].every(Number.isFinite)))return;
  r.limit=Number.isFinite(m.limit)?clamp(55,m.limit,90):90;r.roster=m.players;r.status=m.phase;r.round=m.round;r.winner=m.winner;r.champ=m.champ;
  if(m.phase!=='race'){
   const key=JSON.stringify([m.phase,m.players.map(p=>[p.slot,p.ready,p.away,p.wins])]);
   if(key!==r.shown){r.shown=key;lobby()}
   return
  }
  if(r.seen!==r.round){
   r.seen=r.round;r.shown=null;r.outOfRace=false;r.finished=false;r.rewarded=false;r.live=now()-m.elapsed;
   selectedTrack=r.track;start('practice');
   Object.assign(g,{room:true,lapLimit:r.laps,online:true,tower:5,best:null,goAt:r.live,others:[],items:r.items,networkLabel:'准备',history:[]});updateTeam();refresh()
  }
  if(r.knock&&!r.finished&&r.roster.some(p=>p.slot===r.my&&p.out)){r.outOfRace=r.finished=true;state='trained';clearKeys();g.hookHeld=false;g.networkLabel='已淘汰';refresh()}
  g.others=r.roster.filter(p=>p.slot!==r.my&&!p.out).map(p=>({...p,total:p.d,d:p.d%960,id:p.slot+1}));
  if(r.finished)spectate()
 }
 // The host compares two snapshots together, so packet arrival order cannot score a pass.
 function passes(r,t){
  const racers=[...r.rosterById].filter(([,p])=>!p.done&&!p.out&&!p.away);
  for(const [id,p] of racers){
   if(t-r.start<3000||!p.sliding||p.y>.17||p.duck<.38||p.hitAt>t||p.d-p.prev>6||t-p.last>350)continue;
   for(const [to,q] of racers){
    if(q===p||q.lower!==p.lower||q.sliding||q.y>.22||q.immune>t||q.d-q.prev>6||t-q.last>350)continue;
    if(p.d<q.prev||q.d<q.prev)continue;
    if(!p.lower&&Routes.nearWall(q.d%960,2))continue;
    if(p.prev>q.prev||p.d<=q.d||p.d-q.d>4||p.d<=p.prev)continue;
    q.immune=t+2800;p.hitAt=t+1800;
    if(q.guard){q.guard=0;break}
    wire(to,{t:'slide',round:r.round});wire(id,{t:'slide',pass:true,round:r.round});break
   }
  }
  for(const [,p] of racers)p.prev=p.d
 }
 function loop(r){
  if(room!==r)return;
  const t=now();
  if(!r.host){
   if(t-r.last>24000)return stop('连接超时，请确认房间号及网络');
   if(!r.local&&r.open&&t-r.last>2000&&t-r.retry>3000){r.out?.close();r.connect()}
   if(!r.wire||t-r.wire>850){r.wire=t;send('alive')}
   return
  }
  if(!r.local&&!r.open){if(t-r.last>18000)stop('公共配对服务暂时不可达');return}
  const entries=r.rosterById;
  for(const [id,p] of entries)if(id!=='host'){p.away=t-p.last>3000;if(t-p.last>21000)entries.delete(id)}
  if(r.status==='race'){
   const order=[...entries.values()].sort((a,b)=>(a.done||Infinity)-(b.done||Infinity));
   if(r.knock||r.items)passes(r,t);
   if(r.knock){
    r.limit=90-Math.floor(35*clamp(0,(t-r.start-20000)/55000,1));
    const live=order.filter(p=>!p.out).sort((a,b)=>b.d-a.d);
    const first=live[0];
    for(const p of live){
     if(t-r.start<8000||!first||(first.d-p.d)*STRETCH<r.limit){p.danger=p.warning=0;continue}
     p.danger ||= t;
     p.warning=Math.ceil((4000-t+p.danger)/100)/10;
     if(p.warning<=0){p.out=true;p.warning=0}
    }
    const survivors=live.filter(p=>!p.out);
    if(order[0]?.done||survivors.length<=1||t-r.start>240000*r.laps){
     const win=order.find(p=>p.done)||survivors[0];r.status='end';r.winner=win?.slot??null;
     if(win&&++win.wins>=r.target)r.champ=win.slot
    }
   }else if(order.length<2||order.every(p=>p.done)||t-r.start>240000*r.laps||order[0].done&&t-r.start>order[0].done*1000+60000*r.laps){
    const win=order[0];r.status='end';r.winner=win.done?win.slot:null;
    if(win.done&&++win.wins>=r.target)r.champ=win.slot
   }
  }
  if(r.status==='race'||(r.status==='end'&&r.shown==null)||t-r.lastWire>600){broadcast();r.lastWire=t}
 }
 function frame(){
  const r=room;if(!r||r.finished)return;
  if(!r.lastPos||now()-r.lastPos>65){r.lastPos=now();send('pos',{sliding:g.action==='s'&&!g.hook&&!g.wall,lower:!!g.tunnel,a:[g.laps*960+lapAt(g.m),g.lift,g.step,g.duck,g.wall?wallDirection(g.wall.n)*way(lapAt(g.m)):g.facing||1]})}
  const me=r.roster.find(p=>p.slot===r.my);if(!me)return;
  const order=r.roster.filter(p=>!p.out).sort((a,b)=>b.d-a.d);
  g.networkLabel=now()<g.goAt?'倒计时 '+Math.ceil((g.goAt-now())/1000):'P'+(r.my+1)+' · 第 '+(order.indexOf(me)+1)+' / '+order.length+' 名 · '+Math.max(0,(order[0].d-me.d)*STRETCH).toFixed(0)+' m'+(me.guard?' · 护盾':'');
  g.pack={order,my:r.my,limit:r.knock?r.limit:90,knock:r.knock,warning:me.warning,protected:now()-g.goAt<8000};
  if(r.knock&&now()>=g.goAt){
   const left=Math.ceil((g.goAt+8000-now())/1000);
   g.networkLabel=me.warning>0?'⚠ 淘汰倒计时 '+me.warning.toFixed(1)+' 秒 · 快追！':g.networkLabel+(left>0?' · 保护 '+left+'s':' · 存活 '+order.length);
   const warn=$('spectator');warn.hidden=!(me.warning>0);
   if(!warn.hidden)warn.textContent='追进黄线内即可解除警报'
  }
  $('itemBtn').hidden=!r.items;$('itemBtn').textContent=names[me.item]?names[me.item]+' F':'道具待补';
  $('haze').hidden=!(g.smoke>0)
 }
 function step(dt){
  for(const k of ['freeze','reverse','smoke'])g[k]=Math.max(0,(g[k]||0)-dt);
  const a=g.history;if(!a.length||g.time-a.at(-1).t>.08)a.push({t:g.time,d:lapAt(g.m)});
  while(a.length&&g.time-a[0].t>2)a.shift()
 }
 function use(){if(room&&g?.room&&g.items&&state==='playing'&&now()>=g.goAt)send('use')}
 function done(){
  const r=room;if(!r||r.finished)return;r.finished=true;
  send('pos',{a:[960*r.laps,0,0,0,1]});send('done');$('itemBtn').hidden=$('haze').hidden=true;Season.earn()
 }
 function spectate(){
  const r=room;
  const p=g.others.filter(o=>!o.done).sort((a,b)=>b.total-a.total)[0];if(!p)return;
  const label=$('spectator');label.hidden=false;label.textContent=(r.outOfRace?'已淘汰':'已完赛')+' · 观战 P'+p.id+'  '+squad[p.r]+'  '+Math.floor(p.total*STRETCH)+' 米';
  view.draw({...g,pack:null,tunnel:p.lower?Routes.under(p.d):null,m:loopMetres(p.d),lift:p.y,runner:p.r,step:p.step,pose:null,hook:null,wall:null,others:[],best:null,turn:0,skin:0,courier:false},clock)
 }
 return {menu,close,leave,frame,step,done,use}
})();
