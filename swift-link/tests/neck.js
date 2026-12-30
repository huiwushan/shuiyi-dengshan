'use strict';
// Controlled comparison. Drive both versions of the neck with the
// new runner's identical arms, spine, legs, scarf tail and expression.
function closeup(tape,width,height){
  // One jump plus enough run-out to return to the same supporting foot.
  const end=214,states=[],rig={};
  for(let i=-50;i<=end;i++){
    const frame=tape.frames[i<0?end+i:i],p=frame.after;
    const state=Figure.advance(rig,p,frame,.01);
    if(i>=0)states.push({pitch:state.pitch,head:state.head})
  }
  const label=(ctx,text,x,y,ink,size,align='left')=>{
    ctx.fillStyle=ink;ctx.textAlign=align;ctx.textBaseline='middle';
    ctx.font='bold '+size+'px "Microsoft YaHei UI","Microsoft YaHei",sans-serif';
    ctx.fillText(text,x,y)
  };
  const duration=end*20;
  function paint(c,u){
    const t=(54+u*end)%end,i=Math.floor(t);
    const p=MotionStage.sample(tape,t).after;
    const pose={...p,form:{...p.form,open:0}};
    for(const k of ['pitch','head'])pose.form[k]=states[i][k]+(states[i+1][k]-states[i][k])*(t-i);
    const b=Athlete.geometry(p),a=Figure.geometry(pose);
    if(a.spine.some(([x,y],j)=>x!==b.spine[j][0]||y!==b.spine[j][1]))throw Error('Mismatched pose');
    const scale=3.62,mark=b.at(.71),W=width/2,top=49;
    const sky=c.createLinearGradient(0,top,0,height);
    sky.addColorStop(0,'#a8bdde');sky.addColorStop(.54,'#ffd5bf');sky.addColorStop(1,'#f7ac90');
    const ink='#101a29',mint='#8cffe5';
    c.fillStyle=ink;c.fillRect(0,0,width,height);
    c.fillStyle=sky;c.fillRect(0,top,width,height-top);
    for(let j=0;j<2;j++){
      const x=j*W;
      c.save();c.beginPath();c.rect(x,top,W,height-top);c.clip();
      const X=x+W*.54-scale*(.76*mark[0]+.24*15+(p.dx||0));
      const Y=top+(height-top)*.782-scale*(p.hip+mark[1]);
      (j?Athlete:Figure).draw(c,{pose:j?p:pose,runner:4},X,Y,169*scale);
      c.restore();
      c.fillStyle=j?mint:'#ffc177';c.beginPath();c.arc(x+25,25,4,0,Math.PI*2);c.fill();
      label(c,j?'新版 · 轻跃':'上版 · 追风',x+40,25,j?mint:'#eef5ff',19);
      label(c,j?'头颈特写    0.5×':'相同躯干动作',x+W-19,25,'#b4c4d7',16,'right')
    }
    c.fillStyle=ink;c.fillRect(W-1,top,2,height-top);
  }
  return {duration,paint}
}
