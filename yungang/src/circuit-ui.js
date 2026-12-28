'use strict';

function icon(name){
 return '<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
}
function el(tag,cls,text){
 const item=document.createElement(tag);
 if(cls)item.className=cls;
 if(text!==undefined)item.textContent=text;
 return item;
}
function control(text,fn,cls='linkButton'){
 const b=el('button',cls,text);
 b.type='button';b.onclick=fn;return b;
}
function stampList(status,guide=false){
 const list=el('div','stampList'+(guide?' guideList':''));
 Circuit.marks.forEach((mark,i)=>{
  const result=status[i];
  const progress=result===true?'got':result===false?'miss':result||'open';
  const card=el('div','stampItem '+progress);
  const symbol=el('span','sealIcon');
  symbol.innerHTML=icon(mark.icon);
  const label=el('div');
  label.append(el('b','',mark.station+' · '+mark.at+' 米'),
    el('span','',guide?mark.hint:mark.name));
  card.append(symbol,label);
  if(!guide){
   card.append(el('em','',{got:'已拿到',miss:'错过',open:'待挑战',pending:'通过中'}[progress]));
  }
  list.append(card);
 });
 return list;
}

function refreshCircuit(){
 const lap=g.lap,row=$('sealRow'),delta=$('lapLive');
 row.hidden=!lap;$('burstBtn').hidden=true;
 if(!lap){
  delta.hidden=true;
  raceCue(g.reportUntil>g.time?g.lapMessage:'','recap');
  return
 }
 const key=lap.stamps.join(' ')+(g.plan?.code||'')+g.lapMeters;
 if(row.dataset.seals!==key){
  row.dataset.seals=key;
  // Keep the three markers in place. Recreating every rotated SVG when
  // only one seal changes invalidates the entire progress line.
  Circuit.marks.forEach((mark,i)=>{
   let node=row.children[i];
   if(!node){
    node=el('span');
    row.append(node)
   }
   node.style.left=(100*mark.at/g.lapMeters)+'%';
   const status=lap.stamps[i],cls=status+(g.plan?.goal===i?' targetSeal':'');
   if(node.className===cls)return;
   node.className=cls;
   const name={got:'已拿到',pending:'通过中',miss:'错过',open:'待挑战'}[status];
   node.setAttribute('aria-label',mark.name+' '+name);
   const glyph=status==='got'?'check':status==='miss'?'close':mark.icon;
   if(node.dataset.icon!==glyph){
    node.dataset.icon=glyph;
    node.innerHTML=icon(glyph)
   }
  });
 }
 const split=lap.splits.length-1,compare=g.mode==='circuit'&&book.fast.length>0&&split>=0&&split<2&&
  lap.elapsed-lap.splits[split]<1650;
 delta.classList.toggle('comparing',compare);
 delta.hidden=!compare||noticeT>0||state!=='playing';
 if(!delta.hidden)setText(delta,deltaText(lap.splits[split]-book.fast[0].splits[split]));
 const s=g.m-lap.base,info=lap.feedback,coach=activeCues(g)===Circuit.cues.timed;
 let message='',kind='';
 if(info?.ok&&info.until>g.time){
  message=Circuit.marks[info.i].name+' ✓';kind='success'
 }else if(coach&&s>=21&&s<36&&lap.stamps[0]==='open'&&!g.hook&&!g.onDeck&&g.lift<1.12){
  message=window.matchMedia('(pointer:coarse), (max-aspect-ratio:1/1)').matches?'长按钩索飞越':'长按空格飞越'
 }else if(coach&&s>384&&s<402&&!g.onDeck&&!g.hook&&g.jumps<2&&!g.dives){
  message=g.jumps===1?'空中再跳一次':'二段跳上金桥'
 }
 raceCue(compare?'':message,kind)
}
function deltaText(ms){
 if(!ms)return '与最佳持平';
 return (ms<0?'快 ':'慢 ')+Circuit.seconds(Math.abs(ms))+' 秒';
}

function appendTrailSwitch(parent){
 const line=el('div','trailSetting');
 const label=el('span');
 label.innerHTML=icon('spark')+'星芒尾迹';
 line.append(label);
 if(book.star){
  const toggle=control('',()=>{
   book.wear=!book.wear;paint();save();
  },'linkButton');
  function paint(){
   setText(toggle,book.wear?'已装备 · 关闭':'装备尾迹');
   toggle.setAttribute('aria-pressed',String(book.wear));
  }
  paint();line.append(toggle);
 }else line.append(el('span','note','集齐三章且零碰撞解锁'));
 parent.append(line);
}
function showCircuitGuide(){
 stopVoice();
 dialog('guide','环线手册','东站出发 · '+LAP+' 米',true,[
  ['先练一圈',()=>start('practice',Circuit.SEED),'soft'],
  ['环线挑战',()=>start('circuit'),'teal']
 ]);
 const body=$('body');
 body.append(stampList([],true));
 const goals=el('div','goals');
 for(const [key,name] of [['clears','完圈'],['clean','零碰撞'],['all','三枚印章'],['improved','刷新纪录']]){
  const item=el('span',book[key]?'done':'');
  item.innerHTML=icon(book[key]?'check':'flag')+name;goals.append(item);
 }
 body.append(goals);
 appendTrailSwitch(body);
 paceControl(body);
 const guide=learnedCues('practice')===Circuit.cues.timed?
  'W 跳跃，可二段跳。S 快落或滑行。看跳滑提示的金边掌握时机。按住空格或钩索摆荡，松开飞出。练习时按 F 或暂停可切换慢速。':
  'W 跳过橙色障碍，S 滑过蓝色闸门。按住空格或钩索摆荡。熟悉赛道后提示会减少，练习时按 F 或暂停切到慢练可恢复。';
 body.append(el('p','note',guide),
  el('p','note','追逐和正式挑战可解锁成就，仅正式挑战记录圈速和技巧。练习不入榜、不发金币。'));
}
function appendReplayTools(parent){
 const entry=g.lastLap;
 if(entry){
  const line=el('div','lapNote');
  line.append(el('b','','第 '+(entry.index+1)+' 圈 · '+Circuit.seconds(entry.ms)+' 秒'),
   el('span','',entry.count+'/3 枚 · '+entry.bumps+' 次碰撞'));
  parent.append(line,stampList(entry.stamps));
 }
 const buttons=el('div','replayActions');
 const index=entry?.index??0,seed=g.initialSeed;
 buttons.append(control('换张图跑',()=>start('endless')),
  control(entry?'重练这一圈':'练习城市环线',()=>start('practice',seed,index)));
 parent.append(buttons);
}

function raceDetails(title,...parts){
 const panel=el('details','moreStats');
 panel.append(el('summary','',title),...parts);
 return panel;
}
function lapLesson(result){
 const timed=activeCues(g)===Circuit.cues.timed;
 const hit=g.firstHit;
 if(hit){
  const target=Circuit.marks.find(mark=>mark.at===hit.m);
  if(target)return target.hint;
  const step=HAZARDS[hit.type].jump?
   (timed?'等箭头亮起金边时再跳。':'在障碍前起跳，让双脚越过后沿再落地。'):'靠近时下滑，空中按下也能快速落地。';
  return hit.m+' 米 · '+HAZARDS[hit.type].name+'。'+step
 }
 if(result.count===3&&result.lines){
  const q=City.cuts.find(q=>!result.lines.includes(q.name));
  if(q)return q.name+' · 在 '+q.jump+' 米附近从高架起跳，抓住粉环，'+(timed?'金箭头亮时下滑。':'摆到环下时下滑。');
  return timed?'三条近道全部跑通！障碍闪白时起跳或下滑，完美闪避可以再快一点。':
   '三条近道全部跑通！试着再靠近障碍一点出手，争取完美闪避。'
 }
 return Circuit.hint(result)
}
function showLapResult(result,record){
 const training=g.mode==='practice';
 const header=training?'练习结束':result.count===3&&!result.bumps?'完美环线':!result.bumps?'零碰撞完圈':'成功完圈';
 const id=g.initialSeed,index=result.index;
 dialog('result',header,MODES[g.mode]+' · '+g.lapMeters+' 米',false,[
  ['首页',home,'soft'],
  training?['正式挑战',()=>start('circuit'),'teal']:['排行榜',()=>rankings('circuit'),'teal'],
  [training?'再练一次':'再跑一圈',retryLap,'red']
 ]);
 const body=$('body');
 const left=el('div','raceSummary'),right=el('div','raceDetails');
 body.append(left,right);
 left.append(metricRow([[Circuit.seconds(result.ms),'用时 / 秒'],[result.bumps,'碰撞 / 次'],[result.count+' / 3','印章']]));
 const best=record.previous;
 let news=training?'练习不计排名，金币不入账':record.best?(best?'刷新纪录 · '+deltaText(result.ms-best.ms):'首次挑战 · 已记下圈时'):
  '个人最快 '+Circuit.seconds(best.ms)+' 秒 · '+deltaText(result.ms-best.ms);
 left.append(el('div','raceHeadline',news));
 const splits=el('div','splitTimes');
 result.splits.forEach((t,i)=>{
  const ms=t-(result.splits[i-1]||0);
  const cell=el('div');
  cell.append(el('span','',Circuit.names[i]),el('b','',Circuit.seconds(ms)+' 秒'));
  if(best&&!training){
   const delta=ms-(best.splits[i]-(best.splits[i-1]||0));
   cell.append(el('span',delta<0?'ahead':'',deltaText(delta)));
  }
  splits.append(cell);
 });
 const unlock=record.unlocked?'三章到手，已装备星芒尾迹。':'';
 let tip=unlock||lapLesson(result);
 if(record.nextCues){
  const next=record.nextCues===Circuit.cues.off?'隐藏跳滑箭头':'只留方向箭头';
  tip=unlock+(training?'下次常速练习':'下圈')+next+'。'+(unlock?'':'慢练可恢复完整提示。')
 }
 right.append(el('p','lapHint',tip));
 const summary=result.lines?'详情 · 近道 '+result.lines.length+'/'+City.cuts.length+' · 完美闪避 '+result.perfects:
   training?'分段与印章':'分段、印章与榜上昵称';
 const info=raceDetails(summary,splits,stampList(result.stamps));
 if(result.lines?.length)info.append(el('p','note',result.lines.join(' · ')));
 right.append(info);
 if(!training){
  const rank=n=>n?'第 '+n+' 名':'未进前十';
  const caption='圈速'+rank(record.rank)+' · 技巧'+rank(record.skillRank)+' · +'+g.coins+' 金币';
  info.append(el('p','note',caption));
  if(record.rank||record.skillRank){
   const label=el('label','name','榜上昵称');
   const input=el('input');input.maxLength=10;input.value=scores.nick;input.autocomplete='off';input.placeholder='登山客';
   input.oninput=()=>{
    scores.nick=input.value.trim()||'登山客';
    for(const row of [...book.fast,...book.skill])if(row.id===record.id)row.nick=scores.nick;
    save()
   };
   label.append(input);info.append(label)
  }
  if(!stored)right.append(el('div','note','当前浏览器限制存档，记录仅本次打开有效。'));
  right.append(control('练习这一圈',()=>start('practice',id,index)));
 }
}

function rankings(mode){
 stopVoice();
 const prev=state==='finished'&&modal==='result'?{
  body:Array.from($('body').childNodes),buttons:Array.from($('actions').childNodes),
  heading:$('heading').textContent,label:$('eyebrow').textContent,scroll:$('body').scrollTop
 }:null;
 function close(){
  if(!prev){home();return}
  dialog('result',prev.heading,prev.label,false,[]);
  $('body').append(...prev.body);$('actions').append(...prev.buttons);$('body').scrollTop=prev.scroll
 }
 dialog('rank','本机排行榜','个人纪录 · 前十名',true,[['返回',close,'teal']]);
 const tabs=el('div','tabs'),area=el('div','rankTable');
 $('body').append(tabs,area);
 const tables={
  endless:{label:'无尽追逐',data:scores.endless,note:'距离优先，同距离用时短者在前。'},
  fast:{label:'最快圈',data:book.fast,note:'只记独立挑战。按圈速排名，同速时碰撞更少者优先。'},
  dream:{label:'梦境',data:expeditions.rows,note:'通关优先，再按得分、距离和用时排列。险境得分 ×1.35。'},
  skill:{label:'技巧榜',data:book.skill,note:'只记独立挑战。依次比较印章数、碰撞数和圈速。'}
 };
 function show(which){
  for(const b of tabs.children){
   b.classList.toggle('active',b.dataset.tab===which);
   b.setAttribute('aria-pressed',String(b.dataset.tab===which))
  }
  area.replaceChildren();
  const table=tables[which],classic=which==='endless',dream=which==='dream';
  if(!table.data.length)area.append(el('p','noRows',classic?'还没有追逐成绩，去跑一局吧。':dream?'完成一次梦境冒险后可以在这里查看成绩。':'还没有成绩，完成一圈独立挑战即可上榜。'));
  else{
   const t=el('table');
   const headings=dream?['名次','昵称','得分','进度','连击']:classic?['名次','昵称','距离','用时','日期']:['名次','昵称','圈时','印章','碰撞'];
   const header=t.createTHead().insertRow();
   for(const item of headings)header.append(el('th','',item));
   const body=t.createTBody();
   table.data.forEach((e,i)=>{
    const row=body.insertRow();
    const cols=dream?[e.score,(e.hard?'险·':'')+(e.won?'通关':e.m+' 米'),e.combo]:classic?[e.m+' 米',format(e.time),String(e.date||'').replace(/^\d{4}\//,'')]:
      [Circuit.seconds(e.ms)+' 秒',e.count+'/3',e.bumps+' 次'];
    for(const value of [i+1,e.nick,...cols])row.insertCell().textContent=value
   });
   area.append(t);
  }
  if(book.archive[which]?.length){
   const old=book.archive[which][0];
   area.append(el('p','note','旧环线 480 米 · '+table.label+'第一名 '+old.nick+'　'+Circuit.seconds(old.ms)+' 秒'))
  }
  area.append(el('p','note',table.note+(stored?'':' 本次记录仅在关闭页面前有效。')))
 }
 for(const [key,table] of Object.entries(tables)){
  const b=control(table.label,()=>show(key),'');b.dataset.tab=key;tabs.append(b)
 }
 show(mode==='endless'?'endless':mode==='dream'?'dream':'fast');
}
