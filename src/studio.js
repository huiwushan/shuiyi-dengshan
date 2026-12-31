'use strict';
const Options=(()=>{
 const cfg=()=>scores.display??={quality:'自动',fps:60,capture:true};
 let slow=0,limited=false,previous=0;
 function low(){return ['低','省电'].includes(cfg().quality)||cfg().quality==='自动'&&(limited||(navigator.deviceMemory||8)<=3)}
 function dpr(){
  const q=cfg().quality;
  return low()?1:q==='中'?1.45:q==='高'?Math.min(3,Math.max(2,devicePixelRatio)):Math.min(2,Math.max(1.5,devicePixelRatio))
 }
 function skip(now){
  const fps=cfg().quality==='省电'?30:cfg().fps;
  if(now-previous<1000/fps-1)return true;
  if(state==='playing'&&cfg().quality==='自动'&&!limited&&fps>=60){
   slow=now-previous>35?slow+1:Math.max(0,slow-.34);
   if(slow>55){limited=true;view.resize()}
  }
  previous=now;return false
 }
 function button(where,label,fn){const b=document.createElement('button');b.className='extras';b.textContent=label;b.onclick=fn;where.append(b);return b}
 function panel(){
  const box=document.createElement('div');box.className='displayOptions';$('body').prepend(box);
  for(const [key,label,list] of [['quality','画质',['自动','高','中','低','省电']],['fps','帧率',[30,60,120]],['capture','回放',[true,false]]]){
   const l=document.createElement('label');l.textContent=label+' ';const s=document.createElement('select');
   list.forEach((x,i)=>s.add(new Option(typeof x==='boolean'?x?'开':'关':x,i,false,x===cfg()[key])));
   s.onchange=()=>{cfg()[key]=list[s.selectedIndex];slow=0;limited=false;save();view.resize()};l.append(s);box.append(l)
  }
  box.title='实际帧率受屏幕限制。省电模式限制 30 帧，关闭回放采集。'
 }
 return {panel,skip,dpr,low,button,cfg}
})();
const Studio=(()=>{
 let film=[],highlight=[],next=0,stamp=-1,buffer,clip=0,busy=false;
 function reset(){film=[];highlight=[];next=0;stamp=-1;clip++;busy=false}
 function frame(now){
  if(!Options.cfg().capture||Options.cfg().quality==='省电'||busy||now<next||g.scene||state!=='playing')return;
  const fps=Options.low()?8:15;next=now+1000/fps-2;
  const raw=ui.canvas,scale=Math.min(1,(Options.low()?384:640)/Math.max(raw.width,raw.height));
  buffer??=document.createElement('canvas');const W=Math.round(raw.width*scale),H=Math.round(raw.height*scale);
  if(buffer.width!==W||buffer.height!==H){buffer.width=W;buffer.height=H}
  const c=buffer.getContext('2d');c.drawImage(raw,0,0,W,H);
  const serial=clip,time=g.time,mark=g.runStats.mark,title=g.runStats.title;
  busy=true;buffer.toBlob(blob=>{
   if(clip!==serial)return;busy=false;if(!blob)return;
   film.push({blob,time,mark,title});
   while(film.length>162||time-film[0].time>10)film.shift();
   if(mark!=null&&time-mark>.55&&mark!==stamp){
    stamp=mark;const rank=['NICE','GREAT','PERFECT','AMAZING','LEGENDARY'].indexOf(title);
    if(rank>=(highlight.rank??-1)){highlight=film.filter(x=>time-x.time<4);highlight.rank=rank}
   }
  },'image/jpeg',.79)
 }
 function add(){
  if(!film.length)return;
  const wrap=document.createElement('div');wrap.className='clips';$('body').append(wrap);
  const actions=document.createElement('div'),cv=document.createElement('canvas'),note=document.createElement('small');wrap.append(actions,cv,note);
  cv.hidden=true;cv.width=540;cv.height=960;let seq=0,chosen=film;
  const score=(g.practice?courses[g.track]+' · '+g.time.toFixed(2)+' 秒':Math.floor(g.m)+' 米')+' · '+g.runStats.best+' 连荡';
  async function play(list,download=false){
   const n=++seq;chosen=list;cv.hidden=false;let rec,stream;const pieces=[];
   const c=cv.getContext('2d');
   try{
    if(download){
     if(!window.MediaRecorder||!cv.captureStream)throw Error();
     stream=cv.captureStream(30);rec=new MediaRecorder(stream);rec.ondataavailable=e=>pieces.push(e.data);
     rec.onstop=()=>{if(n!==seq||!wrap.isConnected)return;
      const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(pieces,{type:rec.mimeType}));link.download='阳阳快跑-'+Date.now()+(rec.mimeType.includes('mp4')?'.mp4':'.webm');
      link.textContent='保存视频';note.replaceChildren(link);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),90000)
     };rec.start()
    }
    note.textContent=download?'正在导出，请保留页面…':'精彩回放 · 无声';cv.scrollIntoView({block:'nearest'});
    for(let i=0;i<list.length;i++){
     if(n!==seq||!wrap.isConnected||ui.panel.hidden){if(n===seq)seq++;return}
     const f=list[i],im=await createImageBitmap(f.blob);
     if(n!==seq){im.close();return}
     c.fillStyle='#061929';c.fillRect(0,0,540,960);
     const k=Math.min(540/im.width,820/im.height);c.drawImage(im,(540-im.width*k)/2,(960-im.height*k)/2,im.width*k,im.height*k);im.close();
     c.textAlign='center';c.fillStyle='#ffda70';c.font='900 34px sans-serif';c.fillText('阳阳快跑',270,49);
     c.font='bold 23px sans-serif';c.fillStyle='white';c.fillText(score,270,935);
     const delay=(list[i+1]?.time-f.time)||.07;
     await new Promise(r=>setTimeout(r,clamp(28,delay*1000,160)*(list.at(-1).time-f.time<1.25?2:1)))
    }
    if(!download)note.textContent='回放结束'
   }catch{note.textContent='当前浏览器无法播放或导出，请尝试新版浏览器'}
   finally{if(rec?.state==='recording')rec.stop();stream?.getTracks().forEach(x=>x.stop())}
  }
  Options.button(actions,'末段回放',()=>play(film));
  if(highlight.length)Options.button(actions,highlight.at(-1).title+' 精彩片段',()=>play(highlight));
  Options.button(actions,'导出竖屏',()=>play(chosen,true))
 }
 return {reset,frame,add}
})();
const Season=(()=>{
 function data(){return scores.season1??={points:0,plus:false,claim:[],trail:false,laps:0,perfect:0}}
 function earn(){
  if(g.drill||g.rewarded)return;g.rewarded=true;
  const s=data();const hits=g.runStats.hits-(g.runStats.hitsAtLap||0);s.perfect+=hits;if(g.practice)s.laps++;
  const xp=Math.min(130,Math.floor((g.practice?1440:g.m)/60)+hits*3+(g.practice?25:0));
  s.points+=xp;save();if(g.classic)return;const el=document.createElement('p');el.textContent='月湾赛季  ·  +'+xp+' 积分  ·  '+rank(s);$('body').append(el)
 }
 function rank(s){return ['青铜','白银','黄金','铂金','钻石','王者'][Math.min(5,Math.floor(s.points/200))]}
 function store(){
  const s=data(),box=document.createElement('details');box.className='season';
  const h=document.createElement('summary');h.textContent='月湾赛季  ·  '+rank(s)+'  /  '+s.points+' 分  ›';box.append(h);$('body').prepend(box);
  const desc=document.createElement('p');desc.textContent='完赛 '+s.laps+' 圈 · 精准松钩 '+s.perfect+' 次 · 通行证仅使用游戏金币';box.append(desc);
  function refresh(){save();balance();shop();document.querySelector('.season').open=true}
  if(!s.plus)Options.button(box,'解锁进阶 · 150 金币',()=>{if(scores.gold>=150){scores.gold-=150;s.plus=true;refresh()}}).disabled=scores.gold<150;
  for(const [i,[threshold,label,premium]] of [[50,'30 金币',false],[120,'星光拖尾',false],[200,'胜利挥手',false],[300,'月轮钩索',true],[500,'月冕战衣',true],[800,'星河称号',false]].entries()){
   const got=s.claim.includes(i),on=s['on'+i];const btn=Options.button(box,threshold+' 分 · '+label+(premium?' ◆':'')+(got?i?on?' · 已装备':' · 装备':' · 已领':' · 领取'),()=>{
    if(!got){s.claim.push(i);if(!i)scores.gold+=30}
    if(i)s['on'+i]=!on;refresh()
   });btn.disabled=s.points<threshold||premium&&!s.plus||got&&!i
  }
 }
 return {store,earn,data}
})();
