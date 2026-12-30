'use strict';
// One invite, one response. No account, signalling service or persistent room.
const Duel=(()=>{
 let pc,ch,host,track,other,stamp,myTime,theirTime,started,packetAt,opponent,peerIndex,lastSend;
 const make=(tag,text,style)=>{const el=document.createElement(tag);el.textContent=text;el.className=style||'';$('body').append(el);return el};
 function button(label,fn){
  const btn=make('button',label,'peerBtn');btn.onclick=async()=>{
   btn.disabled=true;
   try{await fn()}catch(e){if(btn.isConnected){make('p','连接码无效或网络不支持，请返回重试。','pairStatus');btn.disabled=false}}
  };return btn
 }
 function close(){
  const old=pc;pc=null;ch=null;started=false;other=null;myTime=theirTime=null;opponent=null;
  old?.close()
 }
 function leave(){
  if(!pc)return;
  if(ch?.readyState==='open')ch.send('{"quit":true}');
  close();home()
 }
 function over(msg){
  if(!pc)return;
  close();state='trained';clearKeys();
  dialog('trained','双人竞速',msg,false,[['返回选图',selectRace,'teal'],['大厅',home,'soft']])
 }
 function menu(){
  close();track=selectedTrack;
  dialog('duel','双人实时竞速',courses[track]+' · 1440 米 · 5 跳主塔',false,[['返回选图',()=>{close();selectRace()},'soft']]);
  make('p','房主把邀请发给好友，好友回传应答码。连接成功后双方自动倒数。使用房主赛道，保留被动，关闭主动技能和换人。');
  make('p','连接码含临时网络地址，只发给信任的好友。直连无中转，部分校园网、移动网络可能无法连接。');
  const lab=make('label','  跨网络连接（联系 Google 公共 STUN 获取公网地址）');
  const check=document.createElement('input');check.type='checkbox';lab.prepend(check);
  make('br','');
  button('创建对局',()=>setup(true,check.checked));button('加入好友',()=>setup(false,check.checked))
 }
 function send(x){if(ch?.readyState==='open')ch.send(JSON.stringify(x))}
 function finish(){
  if(!pc||myTime==null||theirTime==null)return;
  const msg=Math.abs(myTime-theirTime)<.01?'平局':myTime<theirTime?'你赢了':'对手获胜';
  over(msg+' · 你 '+myTime.toFixed(2)+' 秒 · 对手 '+theirTime.toFixed(2)+' 秒');Momentum.report();Season.earn();Studio.add()
 }
 function begin(delay){
  if(started||peerIndex==null)return;
  started=true;selectedTrack=track;start('practice');
  Object.assign(g,{online:true,tower:5,best:null,goAt:performance.now()+delay,networkLabel:'准备起跑',others:[]});
  updateTeam();refresh();lastSend=-100;packetAt=performance.now()
 }
 function bind(channel,conn,note){
  if(pc!==conn||ch)return;
  ch=channel;
  channel.onopen=()=>{if(pc!==conn)return;note.textContent='已连接，等待同步…';send({hello:5,r:selectedRunner})};
  channel.onclose=()=>{if(pc===conn)over('对手已断开，比赛结束')};
  channel.onmessage=e=>{
   if(pc!==conn||typeof e.data!=='string'||e.data.length>600)return;
   let m;try{m=JSON.parse(e.data)}catch{return}
   if(!m||typeof m!=='object')return;
   packetAt=performance.now();
   if(m.quit)return over('对手离开了比赛');
   if(m.hello===5&&!started&&Number.isInteger(m.r)&&m.r>=0&&m.r<5){
    peerIndex=m.r;
    if(host){stamp=performance.now();send({ping:true})}
   }
   if(!host&&m.ping)send({pong:true});
   if(host&&m.pong&&!started&&stamp!=null){const lag=Math.min(500,(performance.now()-stamp)/2);send({go:3000-lag});begin(3000)}
   if(!host&&m.go>=2500&&m.go<=3000&&typeof m.go==='number')begin(m.go);
   if(!started)return;
   if(Array.isArray(m.p)&&m.p.length===5&&m.p.every(Number.isFinite)){
    const [d,y,step,duck,face]=m.p;
    if(d<0||d>961||y<0||y>6||Math.abs(step)>1e6||duck<0||duck>1||Math.abs(face)!==1)return;
    opponent={id:host?2:1,r:peerIndex,d,y,step,duck,face};
    if(!other){other={...opponent};g.others=[other]}
   }
   if(Number.isFinite(m.done)&&m.done>0&&theirTime==null){theirTime=m.done;finish()}
  }
 }
 function frame(){
  if(!pc||!started)return;
  const now=performance.now();
  if(now-packetAt>18000&&theirTime==null)return over('连接超时');
  if(now-lastSend>48){lastSend=now;send({p:[lapAt(g.m),g.lift,g.step,g.duck,g.wall?wallDirection(g.wall.n)*way(lapAt(g.m)):g.facing||1]})}
  if(other)for(const k of ['d','y','step','duck'])other[k]+=(opponent[k]-other[k])*.48;
  const diff=(lapAt(g.m)-(opponent?.d||0))*STRETCH;
  if(other)other.face=opponent.face;
  g.networkLabel=now<g.goAt?'倒计时 '+Math.ceil((g.goAt-now)/1000):theirTime?'对手已完赛':(diff>=0?'领先 ':'落后 ')+Math.abs(diff).toFixed(1)+' 米 · '+squad[peerIndex]
 }
 window.doneRace=()=>{
  if(!pc)return;
  myTime=(performance.now()-g.goAt)/1000;send({done:myTime});
  if(theirTime!=null)return finish();
  dialog('trained','已冲线 · '+myTime.toFixed(2)+' 秒','等待对手完赛',false,[['退出比赛',leave,'soft']]);
  const conn=pc;setTimeout(()=>{if(pc===conn&&theirTime==null)over('对手未完赛')},120000)
 };
 async function setup(isHost,stun){
  close();host=isHost;peerIndex=stamp=null;
  $('body').replaceChildren();
  const note=make('p',host?'正在生成好友邀请…':'粘贴房主发来的邀请','pairStatus');
  const conn=pc=new RTCPeerConnection({iceServers:stun?[{urls:'stun:stun.l.google.com:19302'}]:[]});
  conn.onconnectionstatechange=()=>{if(pc===conn&&conn.connectionState==='failed')over('无法直连，请换网络或尝试同一 Wi-Fi')};
  const input=()=>{
   const field=make('textarea','','peerCode');field.placeholder=host?'粘贴好友应答码':'粘贴好友邀请';field.spellcheck=false;
   button(host?'确认开赛':'生成应答码',async()=>{
    const raw=field.value.trim();if(raw.length>45000||!raw.startsWith('YY5-'))throw Error();
    const m=JSON.parse(atob(raw.slice(4)));
    if(!Number.isInteger(m.track)||!courses[m.track]||m.type!==(host?'answer':'offer')||typeof m.sdp!=='string'||!m.sdp.includes('m=application')||/m=(video|audio)/.test(m.sdp))throw Error();
    if(!host)track=m.track;
    await conn.setRemoteDescription({type:m.type,sdp:m.sdp});
    if(conn!==pc)return;
    if(host)setTimeout(()=>{if(pc===conn&&!started)over('连接超时，试试同一 Wi-Fi 或勾选跨网络连接')},25000);
    note.textContent='正在连接 '+courses[track]+'…';
    if(!host)await offer()
   })
  };
  async function offer(){
   await conn.setLocalDescription(host?await conn.createOffer():await conn.createAnswer());
   if(conn.iceGatheringState!=='complete')await new Promise(resolve=>{const timer=setTimeout(resolve,5000);conn.onicegatheringstatechange=()=>{if(conn.iceGatheringState==='complete'){clearTimeout(timer);resolve()}}});
   if(pc!==conn)return;
   note.textContent=host?'① 复制邀请发给好友，② 在下方粘贴应答码':'复制应答码回传给房主，保持页面打开 · '+courses[track];
   const out=make('textarea','','peerCode');out.readOnly=true;
   out.value='YY5-'+btoa(JSON.stringify({track,type:conn.localDescription.type,sdp:conn.localDescription.sdp}));
   button(host?'复制邀请':'复制应答码',async()=>{out.select();try{await navigator.clipboard.writeText(out.value);note.textContent='已复制，请私下发给好友'}catch{note.textContent='请手动复制已选中的内容'}});
   if(host)input()
  }
  if(host){bind(conn.createDataChannel('race'),conn,note);await offer()}
  else{conn.ondatachannel=e=>bind(e.channel,conn,note);input()}
 }
 return {menu,frame,leave,close}
})();
