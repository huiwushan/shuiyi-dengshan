'use strict';
// Only game fields intended for transfer leave this page. Unknown fields from
// earlier projects stay on the destination device. All labels use textContent.
const Profile=(()=>{
 const tag='yangyang.local/1',limit=1024*1024;
 const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const count=(x,max=1e12)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
 const name=v=>typeof v==='string'&&v.trim().length>0&&v.length<=40;
 const assert=ok=>{if(!ok)throw Error('无效或不完整的《阳阳快跑》存档。')};
 function pack(data){
  const {gold,nick,sound,worn,skins,endless,circuitV1,rallyV1,trekV1}=data;
  return JSON.stringify({format:tag,savedAt:new Date().toISOString(),player:{
   gold,nick,sound,worn,skins,endless,circuitV1,rallyV1,trekV1
  }});
 }
 function unpack(text){
  assert(typeof text==='string'&&text.length<=limit);
  const file=JSON.parse(text);
  assert(object(file)&&file.format===tag&&object(file.player));
  const p=file.player,b=p.circuitV1,d=p.rallyV1,t=p.trekV1;
  assert(name(p.nick)&&count(p.gold)&&typeof p.sound==='boolean'&&Array.isArray(p.skins));
  assert(p.skins.includes(0)&&p.skins.includes(p.worn)&&p.skins.every(id=>count(id,SKINS.length-1)));
  assert(Array.isArray(p.endless)&&p.endless.length<=10&&p.endless.every(r=>object(r)&&count(r.m)&&
    Number.isFinite(r.time)&&r.time>=0&&(r.nick==null||typeof r.nick==='string')&&(r.date==null||typeof r.date==='string')));
  assert(object(b)&&Array.isArray(b.fast)&&Array.isArray(b.skill)&&count(b.clears));
  assert(object(d)&&object(d.days)&&Array.isArray(d.paid)&&typeof d.ghostOn==='boolean');
  assert(object(t)&&Array.isArray(t.rows)&&[t.runs,t.wins,t.hardWins,t.gems,t.combo].every(x=>count(x)));
  assert(t.hardWins<=t.wins&&t.wins<=t.runs);
  const circuitV1=Circuit.book(b),rallyV1=Rally.recordState(d),trekV1=Trek.ledger(t);
  assert(b.meters==null||b.meters===City.SHORT||b.meters===City.LAP);
  const active=b.meters===City.LAP?circuitV1:circuitV1.archive;
  assert(active.fast.length===b.fast.length&&active.skill.length===b.skill.length);
  if(b.archive){
   assert(b.meters===City.LAP&&Array.isArray(b.archive.fast)&&Array.isArray(b.archive.skill));
   assert(circuitV1.archive.fast.length===b.archive.fast.length&&circuitV1.archive.skill.length===b.archive.skill.length)
  }
  assert(d.paid.length===rallyV1.paid.length&&Object.keys(d.days).length===Object.keys(rallyV1.days).length);
  assert((!d.daily||rallyV1.daily)&&(!d.circuit||rallyV1.circuit));
  assert(trekV1.rows.length===t.rows.length&&(!t.camp||trekV1.camp));
  return {gold:p.gold,nick:p.nick,sound:p.sound,worn:p.worn,skins:[...new Set(p.skins)],
    endless:p.endless,circuitV1,rallyV1,trekV1};
 }
 // Make the recovery copy durable *before* touching the live save. If either
 // write fails, the live data and in-memory books are left as they were.
 function replace(next){
  const replacement={...scores,...next};
  localStorage.setItem(key+'.previous',pack(scores));
  localStorage.setItem(key,JSON.stringify(replacement));
  Object.assign(book,next.circuitV1);
  practiceLaps=0;
  Object.assign(rally,next.rallyV1);
  Object.assign(expeditions,next.trekV1);
  Object.assign(scores,next,{circuitV1:book,rallyV1:rally,trekV1:expeditions});
  stored=true;showSound();balance();
 }
 return {pack,unpack,replace,limit};
})();

function archiveDetails(p){
 const list=el('div','archiveList');
 const {trekV1:t,rallyV1:d,circuitV1:c}=p;
 const best=c.fast[0],prior=c.archive?.fast?.[0];
 const time=best?Circuit.seconds(best.ms)+' 秒':prior?'旧圈 '+Circuit.seconds(prior.ms)+' 秒':'暂无圈时';
 const rows=[
  ['玩家',p.nick],
  ['金币与皮肤',p.gold+' 枚　'+p.skins.length+' 套'],
  ['无尽与环线',(p.endless[0]?.m||0)+' 米　'+time],
  ['每日与梦境',d.paid.length+' 天达标　'+t.wins+' 次通关'],
  ['营地',t.camp?(t.camp.hard?'险境':'梦境')+' · 待进第 '+(t.camp.stage+2)+' 关':'暂无进度']
 ];
 for(const [label,value] of rows){
  const line=el('div');line.append(el('span','',label),el('b','',value));list.append(line);
 }
 return list;
}
function confirmProfile(next,undo=false){
 const warning=el('p','lapHint','将替换当前存档，不累加金币。会先备份现有进度，可在存档管理中恢复。');
 const apply=()=>{
  try{Profile.replace(next)}
  catch{
   setText(warning,'保存失败，当前进度未替换。请检查本地存储权限或剩余空间。');
   return
  }
  showProfile(undo?'已恢复先前存档。':'已导入存档，回到首页即可继续游戏。');
 };
 dialog('profile',undo?'恢复旧存档':'确认导入','将要使用的存档',true,
  [['取消',()=>showProfile(),'soft'],[undo?'确认恢复':'确认替换',apply,'red']]);
 const now=el('p','note','当前 · '+scores.nick+'，'+scores.gold+' 金币，梦境通关 '+expeditions.wins+' 次。');
 $('body').append(archiveDetails(next),now,warning);
}
function showProfile(msg=''){
 stopVoice();flushCoins();
 const note=el('p','archiveNote',msg||'导出 JSON 文件后，可在另一台设备或另一个目录导入。本机存储不会自动同步。');
 note.setAttribute('role','status');
 const input=el('input');input.type='file';input.accept='.json,application/json';input.hidden=true;
 const load=async()=>{
  const file=input.files?.[0];input.value='';
  if(!file)return;
  if(file.size>Profile.limit){setText(note,'文件超过 1 MB，请选择本游戏导出的 JSON 文件。');return}
  let data;
  try{data=Profile.unpack(await file.text())}
  catch{setText(note,'文件无效，请选择本游戏导出的完整 JSON 存档。');return}
  if(input.isConnected&&modal==='profile')confirmProfile(data);
 };
 input.onchange=load;
 const download=()=>{
  const link=el('a');
  try{
   const body=Profile.pack(scores);
   const blob=new Blob([body],{type:'application/json'});
   link.href=URL.createObjectURL(blob);
   link.download='yangyang-'+Rally.day()+'.json';
   document.body.append(link);link.click();
   setText(note,'已请求下载存档，请保留 JSON 文件。它包含昵称、成绩、装扮和营地。');
  }catch{setText(note,'当前浏览器不支持下载，请在常规浏览器中打开游戏。')}
  finally{
   link.remove();
   if(link.href)setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
 };
 dialog('profile','存档管理','本机 · 离线备份',true,
  [['返回',showPassport,'soft'],['导出备份',download,'teal'],['导入存档',()=>input.click(),'red']]);
 const parent=$('body'),row=el('div','profileEditor'),name=el('input');
 name.setAttribute('aria-label','玩家昵称');name.value=scores.nick;name.maxLength=10;name.autocomplete='off';
 const rename=()=>{
  const nick=name.value.trim();
  if(!nick){name.focus();setText(note,'请填写 1 至 10 个字的昵称。');return}
  scores.nick=nick.slice(0,10);save();
  showProfile(stored?'昵称已更新，下次上榜生效。':'浏览器限制存储，昵称仅本次打开有效。');
 };
 name.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();rename()}};
 row.append(name,control('修改昵称',rename,'minorBtn'));
 parent.append(row,archiveDetails(scores),note,input);
 try{
  const previous=localStorage.getItem(key+'.previous');
  if(previous){
   const data=Profile.unpack(previous);
   parent.append(control('查看导入前的存档',()=>confirmProfile(data,true)));
  }
 }catch{}
}
