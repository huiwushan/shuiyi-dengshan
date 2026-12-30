'use strict';
// A single playthrough. Capture only the chosen intervals. The keyboard
// overlay is video-only and reflects the pilot's actual input events.
async function recordRun(w,h,rate,send){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const c=canvas.getContext('2d',{alpha:false}),light='#f1f8ff',mint='#72ffe1',gold='#ffd36c';
 const text=(value,x,y,size,ink=light,align='left')=>{
   c.textAlign=align;c.textBaseline='middle';
   c.font='bold '+size+'px "Microsoft YaHei UI","Microsoft YaHei",sans-serif';
   c.fillStyle=ink;c.fillText(value,x,y)
 };
 function pill(x,y,width,height,bg,r=14){
   c.fillStyle=bg;c.beginPath();c.roundRect(x,y,width,height,r);c.fill()
 }
 // Values are race metres and editorial crop magnification. Run at
 // game speed throughout. Only the output video has these labels.
 const list=[
   [11,33,'跑跳过箱',2.55],
   [144,206,'跃上高架，再从边缘踏空',2.12],
   [373,402,'滑行后收脚起跳',2.40],
   [451,550,'高台下落，接两次摆荡',1.55],
   [585,610,'二段跳收膝前翻，伸脚落地',2.17],
   [704,751,'西塔连续蹬墙',2.08,true],
   [885,960,'连续起跳，松钩后接滑行',1.62]
 ];
 const starts=[];
 let index=0,chapter=0,first=true;
 const ctrl=pilot({upper:true}),dt=1/rate;
 const hot={};
 window.addEventListener('keydown',e=>{hot[e.code]=g.time});
 // Measure the player in the final canvas coordinate system. The renderer
 // and the keyboard pilot run as usual, including the left-facing section.
 const original=paintRunner;let anchor;
 paintRunner=function(ctx,player,x,y,H,...rest){
   if(player===g){
     const tr=ctx.getTransform(),point=tr.transformPoint(new DOMPoint(x,y));
     anchor={x:point.x,y:point.y,h:H*Math.hypot(tr.c,tr.d),way:Math.sign(tr.a)}
   }
   return original(ctx,player,x,y,H,...rest)
 };
 function overlay(row,d){
   const source=ui.canvas,z=row[3],sw=source.width/z,sh=source.height/z;
   const tower=row[4];
   const dx=tower?(source.width-sw)/2:anchor.x-(anchor.way>0?.36:.64)*sw;
   const baseline=anchor.y+anchor.h*g.lift;
   const rise=anchor.h*g.lift/sh;
   const look=rise-.355*Math.tanh(rise/.355);
   const dy=tower?source.height*.606-sh*.5:baseline-sh*(.765+look);
   const crop=(q,limit)=>Math.min(Math.max(0,q),limit);
   c.imageSmoothingQuality='high';
   c.drawImage(source,crop(dx,source.width-sw),crop(dy,source.height-sh),sw,sh,0,0,w,h);
   const bg='#08182bea',title=row[2];
   c.font='bold 28px "Microsoft YaHei UI","Microsoft YaHei",sans-serif';
   c.save();
   if(chapter>=3&&!tower)c.translate(0,h-132);
   pill(36,33,187+Math.ceil(c.measureText(title).width),72,bg);
   pill(50,47,123,44,'#184053',9);
   text('云港  0'+(chapter+1),112,69,23,mint,'center');
   text(title,193,69,28);
   c.restore();
   pill(w-251,33,215,72,bg);
   text(Math.floor(d)+' m',w-225,69,27);
   text('1×',w-62,69,25,mint,'right');
   const low=h-91,keys=tower?[['KeyA','A','向左'],['KeyW','W','蹬墙'],['KeyD','D','向右']]:[['KeyW','W','跳跃'],['KeyS','S','滑行'],['KeyX','X','钩索']];
   let x=(w-keys.length*144+8)/2;
   for(const [key,letter,label] of keys){
     const active=key==='KeyX'?!!g.hook:g.time-(hot[key]??-100)<.26;
     const lit=key==='KeyX'&&g.hook?.ready?gold:mint;
     pill(x,low,136,60,active?lit:bg);
     pill(x+10,low+10,41,40,active?bg:'#2e425b',8);
     text(letter,x+30,low+31,25,active?lit:light,'center');
     text(label,x+88,low+31,23,active?bg:light,'center');x+=144
   }
 }
 while(state==='playing'&&g.time<115){
   const d=lapAt(g.m);
   if(g.course.misses)throw Error('Unexpected contact '+JSON.stringify(ctrl.info()));
   if(d>=list[chapter][1]&&chapter<list.length-1){chapter++;first=true}
   const row=list[chapter];
   if(d>=row[0]){
     if(first)starts.push(index/rate);
     anchor=null;refresh();view.draw(g,clock);
     if(!anchor)throw Error('No local player on frame '+index);
     overlay(row,d);await send(canvas,index++,first);
     first=false
   }
   ctrl.drive();
   for(let left=dt;left>1e-8&&state==='playing';left-=.01)tick(Math.min(left,.01))
 }
 paintRunner=original;
 if(state!=='trained'||g.course.misses||starts.length!==list.length)
   throw Error('Unexpected run '+JSON.stringify(ctrl.info()));
 return {starts,index,misses:g.course.misses,time:g.time}
}
