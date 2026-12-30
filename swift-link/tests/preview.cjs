'use strict';
// Record a live sequence or an isolated clip. Each frame is drawn by
// the in-game renderer and compressed by the browser's WebP encoder.
const {chromium,assert,open,errors}=require('./launch.cjs');
const fs=require('node:fs'),path=require('node:path');
const second=process.argv.includes('--double'),neck=process.argv.includes('--neck');
const live=['swoop','bound','escape','spring','reach','transfer','switch','turn','curve','rescue','flick','ramp','plunge','relaunch'];
const clip=[...live,'quick','bounce','tap','tuck','pull','vault','chain','slide','stand','grab','swing','release','land'].find(n=>process.argv.includes('--'+n))||'';
const hill=live.includes(clip);
const output=path.join(__dirname,'..',clip?clip+'.webp':neck?'neck.webp':second?'double.webp':'jump.webp');
function little(n,size=4){
  const b=Buffer.alloc(size);b.writeUIntLE(n,0,size);return b
}
function chunk(tag,data){
  return Buffer.concat([Buffer.from(tag),little(data.length),data,Buffer.alloc(data.length&1)])
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{
    const p=hill?await open(browser,'index.html',1920,1080):
      clip==='quick'?await open(browser,'index.html',818,818):
      await open(browser,clip?'index.html':'compare.html');
    const w=944,h=clip?420:372;
    if(hill)await p.addScriptTag({path:path.join(__dirname,'ramp.js')});
    else if(clip)await require('./relay.cjs').addRelay(p);
    if(neck)await p.addScriptTag({path:path.join(__dirname,'neck.js')});
    const size=Buffer.concat([little(w-1,3),little(h-1,3)]);
    const list=[Buffer.from('WEBP'),chunk('VP8X',Buffer.concat([little(2),size])),chunk('ANIM',Buffer.alloc(6))];
    await p.exposeFunction('supplyFrame',(str,ms)=>{
      const b=Buffer.from(str,'base64');
      assert.equal(b.toString('ascii',0,4),'RIFF');
      // The standalone frame can also include a VP8X header and ICC
      // metadata. Only the opaque image payload belongs in ANMF.
      let frame=null;
      for(let i=12;i+8<=b.length;){
        const tag=b.toString('ascii',i,i+4),n=b.readUInt32LE(i+4);
        const next=i+8+n+(n&1);
        if(tag==='VP8 '||tag==='VP8L')frame=b.subarray(i,next);
        assert.notEqual(tag,'ALPH');i=next
      }
      assert.ok(frame);
      list.push(chunk('ANMF',Buffer.concat([Buffer.alloc(6),size,little(ms,3),little(2,1),frame])))
    });
    const [count,total]=await p.evaluate(async({w,h,second,neck,clip,hill})=>{
      await document.fonts.ready;
      const cv=width=>{
        const e=document.createElement('canvas');e.width=width;e.height=h;
        return e.getContext('2d',{alpha:false})
      };
      const view=cv(w/2-1),c=cv(w);
      const tape=clip?null:Studio.tapes[second?2:0];
      const zoom=hill?rampClip(w,h,clip):
        clip==='tap'?relay(clip,w,h,...tapClip()):
        clip==='tuck'?relay(clip,w,h,...tuckClip()):
        clip==='pull'?relay(clip,w,h,...pullClip()):
        clip==='quick'?relay(clip,w,h,...quickClip()):
        clip==='bounce'?relay(clip,w,h,...rebounds()[4]):
        clip==='vault'?relay(clip,w,h,...vaultClip()):
        clip?relay(clip,w,h):neck?closeup(tape,w,h):null;
      const ms=zoom?.duration??tape.shot.length*10;
      const count=Math.round(ms*.06),time=i=>Math.round(i*ms/count);
      for(let i=0;i<count;i++){
        const frame=zoom?null:MotionStage.sample(tape,((second?121:61)+i*tape.shot.length/count)%tape.shot.length);
        c.fillStyle='#111c2a';c.fillRect(0,0,w,h);
        if(zoom)zoom.paint(c,i/count);
        else for(const [j,key] of ['before','after'].entries()){
          const x=(w/2+1)*j;
          MotionStage.draw(view,tape,frame,key);
          c.drawImage(view.canvas,x,0);
          c.fillStyle=j?'#0c3339':'#1b283dfa';
          c.beginPath();c.roundRect(x+16,16,117,34,9);c.fill();
          c.fillStyle=j?'#8cffe5':'#ffc177';
          c.beginPath();c.arc(x+32,33,3.4,0,Math.PI*2);c.fill();
          c.font='bold 15px "Microsoft YaHei UI",sans-serif';
          c.fillStyle=j?'#8cffe5':'#f1f6ff';c.textBaseline='middle';
          c.fillText(j?'新版 · 连跃':'上版 · 轻跃',x+43,33)
        }
        await supplyFrame(c.canvas.toDataURL('image/webp',.90).split(',')[1],time(i+1)-time(i))
      }
      return [count,ms]
    },{w,h,second,neck,clip,hill});
    assert.equal(list.length,count+3);
    const data=chunk('RIFF',Buffer.concat(list));
    const report=await p.evaluate(async str=>{
      const data=Uint8Array.from(atob(str),c=>c.charCodeAt(0));
      const reader=new ImageDecoder({type:'image/webp',data});
      await reader.tracks.ready;
      const track=reader.tracks.selectedTrack;
      const last=await reader.decode({frameIndex:track.frameCount-1});
      const info=[track.animated,track.frameCount,last.image.displayWidth,last.image.displayHeight,
        (last.image.timestamp+last.image.duration)/1000];
      last.image.close();reader.close();return info
    },data.toString('base64'));
    assert.deepEqual(report,[true,count,w,h,total]);
    assert.deepEqual(errors,[]);
    fs.writeFileSync(output,data);
    console.log('Verified animated WebP',report,data.length,'bytes')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
