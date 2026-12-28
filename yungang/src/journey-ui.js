'use strict';

// An optional learning aid for the current page. No timer, ranking or saved
// preference from training carries into a competitive attempt.
let slowTraining=false;
function trainingLabel(){
 return !g.training?'':slowTraining?'慢练':'练习';
}
function paintTempo(button){
 setText(button,slowTraining?'慢练 ×0.65':'常速 ×1');
 button.setAttribute('aria-pressed',String(slowTraining));
 button.setAttribute('aria-label',slowTraining?'切回常速练习':'切换到 0.65 倍慢速练习');
}
function switchTempo(){
 if(!g?.training||!['ready','playing','paused'].includes(state))return;
 slowTraining=!slowTraining;
 paintTempo($('tempoBtn'));
 const btn=$('body').querySelector('.practiceToggle');
 if(btn)paintTempo(btn);
 if(state==='playing')notify(slowTraining?'慢速练习 · ×0.65':'恢复常速 · ×1',1);
 refresh();
}
function tempoControl(parent){
 const line=el('div','paceControl'),desc=el('div');
 desc.append(el('b','','练习速度 · F'),el('span','','按模拟时间计圈，正式挑战总是常速。'));
 const btn=control('',switchTempo,'minorBtn practiceToggle');
 paintTempo(btn);line.append(desc,btn);parent.append(line);
}
function homeJourney(){
 const plan=Rally.plan(),today=rally.days[plan.date],best=expeditions.rows[0];
 setText($('bestDream'),expeditions.camp?'继续第 '+(expeditions.camp.stage+2)+' 关':best?(best.won?'通关 ':'最佳 ')+best.score+' 分':'三关冒险 · 自选能力');
 setText($('dailyStatus'),today?.stars?'今日 '+today.stars+' / 3 星':plan.name+' · +'+Rally.reward+' 金币');
}
function paceControl(parent){
 const line=el('div','paceControl');
 const desc=el('div');
 const title=el('b');title.innerHTML=icon('ghost')+'个人配速';
 desc.append(title,el('span','','跑出最快圈后，与青色光点比速度。'));
 const toggle=control('',()=>{rally.ghostOn=!rally.ghostOn;update();save()},'switch');
 function update(){
  toggle.setAttribute('aria-pressed',String(rally.ghostOn));
  setText(toggle,rally.ghostOn?'开启':'关闭');
 }
 update();line.append(desc,toggle);parent.append(line);
}
function routeHero(theme,overline,title,detail){
 const wrap=el('div','routeHero '+theme);
 // A small route postcard drawn with the same palette as the corresponding stage.
 wrap.innerHTML='<svg class="panorama" viewBox="0 0 440 120" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">'+
  '<circle cx="363" cy="46" r="35" fill="#fff6b5" opacity=".14"/><circle cx="363" cy="46" r="25" fill="#ffeda9"/>'+
  '<path fill="#fbdfae" opacity=".38" d="M166 83l43-30 28 13 23-22 24 10 34-30 22 29 25-4 22 21 53-34v84H0Z"/>'+
  '<path fill="#0d4454" opacity=".72" d="M0 66l76-10 72 27 80-12 30-18 24 28 51-14 16-9 22 10 27-21 42 8v65H0Z"/>'+
  '<path fill="#102b39" d="M0 90l83-10 127 16 63-12 23 7 46-11 36 7 62-18v51H0Z"/>'+
  '<path d="M206 120C277 114 296 106 277 101S327 91 336 94 394 87 384 78 426 60 431 58" stroke="#ffda78" fill="none" stroke-width="2"/>'+
  '<path d="M335 93V65l19 5-19 6" stroke="#ffdd96" fill="#fb6543" stroke-width="1.5"/>'+
  '<g fill="#ffefb8"><circle cx="277" cy="101" r="3.2"/><circle cx="335" cy="94" r="3.2"/><circle cx="384" cy="78" r="3.2"/>'+
  '<path d="M298 13l1.5 5L305 20l-5.5 1.7L298 27l-1.6-5.3L291 20l5.4-2Z"/><circle cx="406" cy="23" r="1.6"/><circle cx="265" cy="27" r="1.4"/></g></svg>';
 const copy=el('div','routeCopy');
 copy.append(el('span','',overline),el('b','',title),el('small','',detail));wrap.append(copy);
 return wrap;
}
function metricRow(cells){
 const row=el('div','raceStats');
 for(const [value,label] of cells){
  const d=el('div');d.append(el('b','',value),el('span','',label));row.append(d);
 }
 return row;
}
function dailyAim(plan){
 return '目标章 · '+Circuit.marks[plan.goal].name+'　三星限时 '+Circuit.seconds(plan.limit)+' 秒';
}
function medalTasks(plan,stars=0){
 const list=el('div','medalTasks');
 const mark=Circuit.marks[plan.goal];
 const goals=['完圈，碰撞不超过 6 次','再拿到'+mark.station+'「'+mark.name+'」章','同时零碰撞，'+Circuit.seconds(plan.limit)+' 秒内完成'];
 goals.forEach((txt,i)=>{
  const line=el('div',stars>i?'met':'');
  const rating=el('span');rating.innerHTML=icon('star').repeat(i+1);
  line.append(rating,el('b','',txt));
  if(stars>i)line.insertAdjacentHTML?.('beforeend',icon('check'));
  list.append(line);
 });
 return list;
}
function dayHistory(){
 const row=el('div','week');
 const today=Rally.ordinal(Rally.day());
 for(let i=6;i>=0;i--){
  const key=Rally.fromOrdinal(today-i),record=rally.days[key];
  const b=control('',()=>showDayGuide(Rally.plan(key)),(i===0?'now ':'')+(record?.stars?'stamped':''));
  b.setAttribute('aria-label',key+' '+(record?.stars||0)+' 星');
  const count=el('b','',record?.stars?record.stars:'');
  count.innerHTML+=icon('star');
  b.append(el('small','',i===0?'今天':key.slice(5).replace('-','/')),count);
  row.append(b);
 }
 return row;
}
function codeWidget(plan){
 const area=el('div','codeWidget');
 const code=el('input');code.value=plan.code;code.maxLength=16;
 code.setAttribute('aria-label','挑战码');code.spellcheck=false;code.autocomplete='off';
 const status=el('small','','粘贴好友的挑战码即可练习同一条赛道。');
 const copy=control('复制码',async()=>{
  code.value=plan.code;status.className='';
  try{
   await navigator.clipboard.writeText(plan.code);
   setText(status,'已复制 '+plan.code+'，可粘贴给朋友。')
  }catch{
   code.focus();code.select();code.setSelectionRange(0,code.value.length);
   setText(status,'已选中挑战码，长按或按 Ctrl+C 复制。');
  }
 },'minorBtn');
 const search=()=>{
  const chosen=Rally.readCode(code.value);
  if(!chosen){setText(status,'请输入有效挑战码，如 '+plan.code);status.className='error';return}
  showDayGuide(chosen,true);
 };
 code.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search()}};
 area.append(code,copy,control('查看路线',search,'minorBtn'),status);
 return area;
}
function showDayGuide(plan,fromCode=false){
 stopVoice();
 const today=plan.date===Rally.day(),training=fromCode||!today;
 const record=rally.days[plan.date],paid=rally.paid.includes(plan.date);
 dialog('daily',training?'同图训练':'每日挑战',plan.date.replaceAll('-',' / '),true,
  training?[['回到今日',()=>showDayGuide(Rally.plan()),'soft'],['练习这张图',()=>enterDaily(plan,true),'teal']]:
  [['先练一圈',()=>enterDaily(plan,true),'soft'],['开始挑战',()=>enterDaily(plan),'red']]);
 const root=$('body');
 const holder=el('div','dayPage');
 const first=el('div','dayBrief'),second=el('div','dayPicker');
 first.append(routeHero(plan.theme,'480 米  /  '+plan.gates.length+' 道障碍',plan.name,record?'个人最快 '+Circuit.seconds(record.ms)+' 秒':'目标章 · '+Circuit.marks[plan.goal].name));
 first.append(medalTasks(plan,record?.stars||0));
 const reward=training?'练习不入账，不更新每日成绩。':
  paid?'首星奖励已领，继续挑战更高星级。':'今天首次拿星，奖励 '+Rally.reward+' 金币。';
 first.append(el('p','dailyPrize',reward));
 second.append(el('div','stripLabel','近七日 · 连续达标 '+Rally.streak(rally)+' 天'),dayHistory(),codeWidget(plan));
 holder.append(first,second);root.append(holder);
}
function showDailyResult(result,report){
 const plan=g.plan,practice=g.training,stars=report.stars;
 dialog('result',practice?'训练完圈':['再试一次','一星达标','双星完圈','三星满贯'][stars],
  plan.name+' · '+plan.code,false,[
   ['首页',home,'soft'],['查看路线',()=>showDayGuide(plan),'teal'],
   [practice?'再练一次':'再次挑战',restart,'red']
  ]);
 const left=el('div','raceSummary'),right=el('div','raceDetails');
 left.append(metricRow([[Circuit.seconds(result.ms),'圈时 / 秒'],[result.bumps,'碰撞 / 次'],[stars+' / 3','星级']]));
 const past=report.prev;
 const caption=practice?'训练成绩 · 不入榜、不发金币':report.reward?'首星奖励 +'+report.reward+' 金币':stars?'今日奖励已领':'把撞击次数降到 6 次以内';
 right.append(el('div','raceHeadline',caption));
 right.append(el('div','note',past?(report.pb?'新纪录 · ':'对比最佳 · ')+deltaText(result.ms-past.ms):
   practice?'同一挑战码的障碍和加速道具相同。':'已保存今日首次圈时。'));
 const mark=Circuit.marks[plan.goal];
 const tip=!result.stamps[plan.goal]?mark.hint:result.bumps?'目标章已到手。放慢一档，留出跳滑的时间。':
  stars<3?'借青色横梁飞上高架，缩短直道用时。':'已拿满三颗星。试试超过自己的配速光点。';
 right.append(el('p','lapHint',tip),raceDetails('今日目标',medalTasks(plan,stars)));
 if(practice&&plan.date===Rally.day())right.append(control('参加今日正式赛',()=>enterDaily(Rally.plan())));
 else right.append(control('同图练习',()=>enterDaily(plan,true)));
 if(!stored)right.append(el('p','note','浏览器限制存储，纪录仅本次有效。'));
 $('body').append(left,right);
}

function stageLine(stage,i){
 const line=el('div','stageLine');
 const num=el('span','stageNum',String(i+1).padStart(2,'0'));
 const body=el('div');
 body.append(el('b','',stage.name+' · '+stage.label),el('span','',stage.tip));line.append(num,body);
 return line;
}
function showDreamGuide(){
 stopVoice();
 const camp=expeditions.camp;
 if(camp){
  dialog('dream','继续冒险',camp.hard?'险境营地':'梦境营地',true,[
   ['另开一局',()=>{
    dialog('dream','重新出发','更换地图',true,[['保留进度',showDreamGuide,'soft'],['放弃并重开',()=>enterDream(camp.hard),'red']]);
    $('body').append(el('p','','重开会放弃已通过的 '+(camp.stage+1)+' 关和本局未结算的金币。'));
   },'soft'],['继续冒险',resumeCamp,'red']
  ]);
  const stage=Trek.stages[camp.stage+1];
  $('body').append(routeHero(stage.theme,'已通过 '+(camp.stage+1)+' 关','下一关 · '+stage.name,
   '生命 '+camp.hp+'　护盾 '+camp.shields+'　能量 '+camp.energy+'%'),el('p','lapHint',stage.tip),
   el('p','note','本局已得 '+camp.score+' 分，暂存 '+camp.coins+' 枚金币。回到营地选择能力后继续。'));
  return
 }
 const hard=expeditions.wins>0;
 dialog('dream','梦境冒险','三关 · 1,440 米',true,[
  ['玩法说明',showDreamHelp,'soft'],
  ...(hard?[['险境出发',()=>enterDream(true),'violetBtn']]:[]),['开始冒险',()=>enterDream(false),'red']
 ]);
 const wrap=el('div','dreamGuide');
 const left=el('div'),right=el('div');
 const best=expeditions.rows[0];
 left.append(routeHero('violet','四颗心  /  两次选能力','逃离黑潮',best?'最佳 '+best.score+' 分 · 连过 '+best.combo+' 道':'连过障碍，蓄能后释放爆发'));
 Trek.stages.forEach((stage,i)=>right.append(stageLine(stage,i)));
 left.append(el('p','guideCall',hard?'险境只有两颗心，黑潮更快，得分 ×1.35。':'首次通关解锁险境难度与新装扮的兑换资格。'));
 wrap.append(left,right);$('body').append(wrap);
}
function showDreamHelp(){
 dialog('dream','冒险手册','出发前',true,[['返回',showDreamGuide,'soft'],['开始冒险',()=>enterDream(false),'red']]);
 const root=$('body');
 const help=[
  ['heart','四颗心，三关共用','受撞掉一颗心，连击中断。护盾可以挡一次。过关后从三张能力牌中选一张，效果持续到本局结束。'],
  ['bolt','攒满能量再冲刺','安全过障和蓝晶都能充能。按 E 或点闪电，短时加速并免伤。过关会保留未用能量。'],
  ['crystal','选路拿高分','城市可摆荡、二段跳或贴地滑。雪岭跟金币走安全道，想拿蓝晶就切去旁道并成功过障。'],
  ['wing','逃出赤霞城','黑潮追上你就会结束，护盾也挡不住。按 D 或 → 加速，直道用钩索。结算后可单独练习本关。'],
  ['badge','带回战利品','过关时保存营地。通关带回全部拾取金币，额外获得 50 枚。失败保留四分之一，重开不结算。']
 ];
 for(const [sym,title,txt] of help){
  const line=el('div','stageLine');
  const symbol=el('span','stageNum');symbol.innerHTML=icon(sym);
  const detail=el('div');detail.append(el('b','',title),el('span','',txt));
  line.append(symbol,detail);root.append(line);
 }
}
function cardNames(run){
 return run.cards.map((id,i)=>Trek.cards[i].find(c=>c.id===id).name).join(' · ');
}
function showCamp(run){
 const stage=Trek.stages[run.stage+1];
 const lap=run.results.at(-1);
 dialog('camp','选择一项能力',Trek.stages[run.stage].name+'通过 · '+Circuit.seconds(lap.ms)+' 秒',false,[]);
 const body=$('body');
 const line=el('div','campStats');
 line.append(el('b','','下一关 · '+stage.name),el('span','','生命 '+run.hp+'/'+run.maxHp+'　护盾 '+run.shields+'　能量 '+run.energy+'%'));
 const choices=el('div','cardChoices');
 Trek.cards[run.stage].forEach((card,i)=>{
  const b=control('',()=>pickCard(run,card.id),'choiceCard');
  b.dataset.skill=card.id;
  const sym=el('span','cardSymbol');sym.innerHTML=icon(card.icon);
  b.append(sym,el('b','',card.name),el('span','cardEffect',card.desc),el('small','',String(i+1)+'　选择并出发 ›'));
  choices.append(b);
 });
 body.append(line,choices,el('p','lapHint',stage.tip));
 $('actions').append(control(stored?'已存营地 · 回到首页':'暂回首页 · 仅本次打开有效',home,'campExit'));
}
function appendDreamPause(root){
 const run=g.dream;
 root.append(el('p','lapHint',Trek.stages[run.stage].tip));
 root.append(el('p','note','第 '+(run.stage+1)+' 关 · '+run.score+' 分 · '+run.combo+' 连过 · 能量 '+run.energy+'%'));
 if(run.cards.length)root.append(el('p','note','已选 · '+cardNames(run)));
 root.append(el('p','note',g.training?'单关练习不发放金币，不影响成绩与营地。':expeditions.camp?'回首页可从上一处营地继续。重开全程会放弃进度。':'按 E 或点闪电释放爆发。过关时自动保存，回首页会放弃当前关进度。'));
}
function refreshDream(){
 const run=g.dream,chased=run.stage===2;
 $('sealRow').hidden=true;$('lapLive').hidden=true;
 setText($('hpNum'),run.hp);setText($('guardNum'),run.shields);
 if(chased){
  setText($('tideLive'),'黑潮 '+Math.ceil(Math.max(0,g.chaseGap))+' 米');
  $('tideLive').classList.toggle('danger',g.chaseGap<16);
 }
 const btn=$('burstBtn');
 btn.hidden=state!=='playing'||run.energy<100||run.burst>0;
 btn.disabled=btn.hidden||g.recoil>0;
 if(!btn.hidden)setText($('burstValue'),'爆发');
 const danger=chased&&g.chaseGap<13;
 const cue=chased&&g.time<1.55&&g.pace<1?
  (window.matchMedia('(pointer:coarse), (max-aspect-ratio:1/1)').matches?'向右滑动加速':'按 D 加速'):'';
 raceCue(danger?'加速甩开黑潮':cue,danger?'missed':'')
}
function showDreamResult(run,result){
 const row=result.row;
 const title=row.won?(run.hard?'险境通关':'逃离黑潮'):run.reason==='tide'?'被黑潮追上':'梦境中断';
 dialog('result',title,(run.hard?'险境':'梦境冒险')+' · 第 '+(run.stage+1)+' 关',false,[
  ['首页',home,'soft'],['新地图',()=>enterDream(run.hard),'teal'],['同图再战',restart,'red']
 ]);
 const left=el('div','raceSummary'),right=el('div','raceDetails');
 left.append(metricRow([[row.score,'得分'],[row.m,'米'],[row.combo,'最高连击']]));
 const stages=el('div','stageResults');
 Trek.stages.forEach((stage,i)=>{
  const line=el('div',run.results[i]?'passed':'');
  const record=run.results[i];
  line.append(el('span','',(i+1)+' · '+stage.name),el('b','',record?Circuit.seconds(record.ms)+' 秒':i===run.stage?Math.floor(g.m-g.raceBase)+' 米':'未到达'));
  stages.append(line);
 });
 const extra=raceDetails('分关成绩与能力',stages);
 right.append(el('div','raceHeadline',(result.rank?'梦境榜第 '+result.rank+' 名':'未进入前十')+' · +'+result.coins+' 金币'));
 extra.append(el('p','note','蓝晶 '+run.crystals+' 颗　受撞 '+run.hits+' 次　爆发 '+run.casts+' 次'));
 if(run.cards.length)extra.append(el('p','note',cardNames(run)));
 const tip=row.won?result.first?'首次通关！已解锁险境难度。回到商店可以兑换夜航星火。':'已穿过三重梦境。试着减少受撞，保留更多生命拿额外分数。':
  run.reason==='tide'?'开局向右加速，直道摆荡，留爆发应对碰撞。':
  run.stage===1?'跟着金币换道可以绕开障碍。第一关结束后选护心镜，给自己两次机会。':'提前半秒起跳或滑行。能量满时按 E，或点闪电抵挡下一次撞击。';
 const actions=el('div','replayActions stageLinks'),entry=g.stageEntry;
 actions.append(control('查看梦境榜',()=>rankings('dream')),control('练习本关',()=>trainDreamStage(entry),'linkButton practiceStage'));
 right.append(el('p','lapHint',tip),extra,actions);
 if(!stored)right.append(el('p','note','浏览器限制存储，成绩仅本次有效。'));
 $('body').append(left,right);
}
function showStagePracticeResult(run){
 const stage=Trek.stages[run.stage],won=run.reason==='clear',chased=run.reason==='tide';
 const m=won?480:Math.max(0,Math.floor(g.m-g.raceBase));
 dialog('result',won?'练习通过':chased?'黑潮追上了':'再试一次','单关练习 · '+stage.name,false,[
  ['首页',home,'soft'],['重跑全程',()=>enterDream(run.hard,run.seed),'teal'],['再练本关',restart,'red']
 ]);
 const left=el('div','raceSummary'),right=el('div','raceDetails');
 left.append(metricRow([[m+' / 480','进度 / 米'],[Circuit.seconds(Math.round(g.time*1000)),'用时 / 秒'],[run.hits,'受撞 / 次']]),
  el('p','note','蓝晶 '+run.crystals+' 颗　最高连过 '+run.bestCombo+' 道　爆发 '+run.casts+' 次'));
 right.append(el('div','raceHeadline','本关练习 · 不入榜、不发金币'),
  el('p','lapHint',won?'已经通过这一关。选择「重跑全程」可以从第一关正式挑战同一张图。':stage.tip));
 if(run.cards.length)right.append(el('p','note','入场能力 · '+cardNames(run)));
 $('body').append(left,right);
}
function showPassport(){
 stopVoice();
 dialog('passport','成就册','松风岭 · 本机记录',true,[['返回首页',home,'soft'],['存档管理',()=>showProfile(),'violetBtn'],['前往商店',shop,'teal']]);
 const goals=[
  ['flag','初登云岭','追逐达到 500 米',scores.endless.some(x=>x.m>=500)],
  ['spark','星芒同行','环线零撞集齐三章',book.star],
  ['circuit','疾风环线','正式环线跑进 30 秒',book.fast[0]?.ms<30000],
  ['sunrise','每日启程','每日赛获得首星',rally.paid.length>0],
  ['star','摘星者','每日赛单次拿齐三星',rally.perfect],
  ['crystal','捡星人','梦境累计收集 20 蓝晶',expeditions.gems>=20],
  ['wing','凌空一线','梦境连续过障 16 道',expeditions.combo>=16],
  ['moon','破晓','完成三关梦境',expeditions.wins>0],
  ['shield','无伤远行','梦境通关不损失生命',expeditions.flawless],
  ['trophy','逆潮而上','险境难度通关',expeditions.hardWins>0]
 ];
 const grid=el('div','badges'),root=$('body');
 const earned=goals.filter(a=>a[3]).length;
 root.append(metricRow([[earned+' / '+goals.length,'已点亮'],[rally.paid.length,'每日达标'],[expeditions.wins,'梦境通关']]));
 for(const [sym,title,sub,done] of goals){
  const badge=el('div','badgeItem'+(done?' earned':''));
  const image=el('span');image.innerHTML=icon(sym);
  const txt=el('div');txt.append(el('b','',title),el('small','',sub));
  badge.append(image,txt);badge.setAttribute('aria-label',title+(done?'已点亮':'待解锁'));grid.append(badge);
 }
 root.append(grid);paceControl(root);
 root.append(el('p','note','蓝晶累计 '+expeditions.gems+' 颗 · 最高连过 '+expeditions.combo+' 道 · 险境通关 '+expeditions.hardWins+' 次'));
}
