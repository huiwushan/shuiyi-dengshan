'use strict';

// Port of the local dream-adventure template catalogue and seeded lane picker.
// A snow stage has four different four-row passages, always with a reachable lane.
const SnowRoute=(()=>{
const DREAM_CHUNKS=[
 {name:'山石踏浪',rows:['.R.','B..','..H','.L.']},{name:'低枝穿梭',rows:['.B.','H..','.T.','..R']},
 {name:'连环跃石',rows:['R..','..H','.L.','B..']},{name:'路障节拍',rows:['.H.','..T','R..','.P.']},
 {name:'竹架回环',rows:['..P','L..','.B.','..H']},{name:'横梁疾行',rows:['.T.','R..','..P','.L.']},
 {name:'林间折线',rows:['R..','.P.','..H','.B.']},{name:'轻盈滑步',rows:['.B.','..R','H..','..T']},
 {name:'双障抉择',rows:['RB.','..T','.H.','P.R']},{name:'跨道追风',rows:['L..','.T.','..R','H.P']},
 {name:'三线鼓点',rows:['.R.','B..','..H','.P.']},{name:'雪线冲刺',rows:['..L','.H.','B..','..P']},
 {name:'落石穿云',rows:['F..','..B','.R.','..T']},{name:'安全弯月',rows:['..H','B..','.P.','R..']},
 {name:'两难选择',rows:['R.B','..H','P..','.L.']},{name:'枝石交错',rows:['.B.','H..','..R','.T.']},
 {name:'金道守望',rows:['R..','..P','.H.','B..']},{name:'竹影连跃',rows:['..L','R..','.P.','.H.']},
 {name:'极限三步',rows:['R.B','.H.','L..','.P.']},{name:'山道回声',rows:['.H.','..B','P..','..R']},
 {name:'双轨飞跃',rows:['L..','.R.','..H','B..']},{name:'低空疾驰',rows:['.P.','.B.','R..','..T']},
 {name:'惊险避让',rows:['RP.','..B','.H.','L..']},{name:'碎石节奏',rows:['..F','.H.','R..','.T.']},
 {name:'高架穿行',rows:['..P','.R.','B..','..H']},{name:'贴地寻路',rows:['.B.','R..','..P','.H.']},
 {name:'飞索节拍',rows:['.R.','B..','..H','P..']},{name:'穿云秘径',rows:['..L','.B.','R..','..P']},
 {name:'极光连环',rows:['H..','..R','.P.','..B']},{name:'梦境终章',rows:['R.B','.H.','..P','L..']}
];
function dreamRng(seed){
 let value=(Number(seed)>>>0)||0x6d2b79f5;
 return ()=>{value=(value+0x6d2b79f5)>>>0;let t=value;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return(t^(t>>>14))>>>0;};
}
 function build(seed){
  const next=dreamRng(seed);
  const pool=DREAM_CHUNKS.slice(),rows=[],drops=[];
  let safe=1,prev=0;
  for(let section=0;section<4;section++){
   const template=pool.splice(next()%pool.length,1)[0];
   const offset=next()%3,flip=!!(next()&1);
   for(let j=0;j<4;j++){
    const m=32+section*110+27*j;
    const source=template.rows[j].split('');
    if(flip)source.reverse();
    const slots=source.map((_,i)=>source[(i+offset)%3]);
    const reachable=[0,1,2].filter(i=>Math.abs(i-safe)<=1);
    const available=reachable.filter(i=>slots[i]==='.');
    const lanes=available.length?available:reachable;
    safe=lanes[next()%lanes.length];slots[safe]='.';
    // Crystals reward passing an obstacle instead of always following the coins.
    const other=[0,1,2].filter(i=>i!==safe);
    if(!other.some(i=>slots[i]!=='.'))slots[other[next()%2]]=next()&1?'L':'B';
    if(section>0)for(const i of other)if(slots[i]==='.'&&(section===3||next()%3))slots[i]='RHLTBC'[next()%6];
    const challenge=other.filter(i=>slots[i]!=='.');
    const gem=challenge[next()%challenge.length];
    const row={m,safe,slots:slots.join(''),gem,section:template.name};
    rows.push(row);
    for(let p=prev+6;p<m-4;p+=5.5)drops.push({m:p,l:safe-1,kind:'coin'});
    drops.push({m:m+2.4,l:gem-1,kind:'crystal',level:1.35,gate:m});
    prev=m;
   }
  }
  for(let m=prev+7;m<479;m+=5.5)drops.push({m,l:safe-1,kind:'coin'});
  return {rows,drops};
 }
 return {catalogue:DREAM_CHUNKS,build,dreamRng};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=SnowRoute;
