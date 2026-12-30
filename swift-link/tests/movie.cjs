'use strict';
// Silent side-by-side export from the HTML viewer. Use the built-in
// WebCodecs encoder and mux a single H.264 track into a seekable MP4.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const game=process.argv.includes('--game'),links=process.argv.includes('--bounce')?'bounce':process.argv.includes('--links');
const chain=links||process.argv.includes('--relay');
const file=pathToFileURL(path.join(root,game||chain?'index.html':'compare.html')).href;
const output=path.join(root,links==='bounce'?'bounce-60fps.mp4':links?'links-60fps.mp4':chain?'relay-60fps.mp4':game?'run-60fps.mp4':'motion-60fps.mp4');
const width=1600,height=900,rate=60;
function mux(avc,frames,w,h,fps){
 const cat=(...a)=>Buffer.concat(a),z=n=>Buffer.alloc(n),t=s=>Buffer.from(s,'ascii');
 const U=(...a)=>{const b=z(4*a.length);a.forEach((x,i)=>b.writeUInt32BE(x,i*4));return b};
 const S=(...a)=>{const b=z(2*a.length);a.forEach((x,i)=>b.writeUInt16BE(x,i*2));return b};
 const box=(id,...data)=>cat(U(8+data.reduce((a,b)=>a+b.length,0)),t(id),...data);
 const full=(id,flags,...data)=>box(id,U(flags),...data);
 const n=frames.length,dur=1000*n,mat=U(65536,0,0,0,65536,0,0,0,1073741824);
 const ftyp=box('ftyp',t('isom'),U(512),t('isomiso2avc1mp41'));
 const mvhd=full('mvhd',0,U(0,0,1000*fps,dur,65536),S(256),z(10),mat,z(24),U(2));
 const tkhd=full('tkhd',7,U(0,0,1,0,dur),z(16),mat,U(w*65536,h*65536));
 const mdhd=full('mdhd',0,U(0,0,1000*fps,dur),S(0x55c4,0));
 const hdlr=full('hdlr',0,U(0),t('vide'),z(12),t('VideoHandler'),z(1));
 const vmhd=full('vmhd',1,z(8)),dinf=box('dinf',full('dref',0,U(1),full('url ',1)));
 const avc1=box('avc1',z(6),S(1),z(16),S(w,h),U(0x480000,0x480000,0),S(1),z(32),S(24,65535),box('avcC',avc));
 const stsd=full('stsd',0,U(1),avc1),stts=full('stts',0,U(1,n,1000));
 const stsc=full('stsc',0,U(1,1,n,1)),stsz=full('stsz',0,U(0,n,...frames.map(f=>f.data.length)));
 const keys=frames.flatMap((f,i)=>f.key?[i+1]:[]);assert.equal(keys[0],1);
 function header(offset){
  const stco=full('stco',0,U(1,offset)),stss=full('stss',0,U(keys.length,...keys));
  const stbl=box('stbl',stsd,stts,stsc,stsz,stco,stss);
  return box('moov',mvhd,box('trak',tkhd,box('mdia',mdhd,hdlr,box('minf',vmhd,dinf,stbl))));
 }
 const moov=header(ftyp.length+header(0).length+8);
 return cat(ftyp,moov,box('mdat',...frames.map(f=>f.data)));
}

(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:game?1.5:1});
  const errors=[],packets=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
  await page.goto(file);
  if(chain){
    await page.addScriptTag({path:path.join(__dirname,'pilot.js')});
    await require('./relay.cjs').addRelay(page)
  }else if(game){
    for(const name of ['pilot.js','reel.js'])await page.addScriptTag({path:path.join(__dirname,name)})
  }
  let config;
  await page.exposeFunction('sendPacket',(key,ts,stream,desc)=>{
    if(desc)config=Buffer.from(desc,'base64');
    packets.push({key,ts,data:Buffer.from(stream,'base64')})
  });
  const info=await page.evaluate(async({width,height,rate,game,chain,links})=>{
   await document.fonts.ready;
   const video={codec:'avc1.42002a',width,height,framerate:rate,bitrate:8200000,latencyMode:'realtime',hardwareAcceleration:'prefer-software',avc:{format:'avc'}};
   const status=await VideoEncoder.isConfigSupported(video);
   if(!status.supported)throw Error('no encoder');
   let inFlight=[],error;
   function to64(data){
    let s='';for(let i=0;i<data.length;i+=8192)s+=String.fromCharCode(...data.subarray(i,i+8192));
    return btoa(s);
   }
   const enc=new VideoEncoder({output:(part,meta)=>{
    const bin=new Uint8Array(part.byteLength);part.copyTo(bin);
    const avc=meta?.decoderConfig?.description;
    inFlight.push(sendPacket(part.type==='key',part.timestamp,to64(bin),avc?to64(new Uint8Array(avc)):''));
   },error:e=>error=e.message});
   enc.configure(video);
   window.stopFrames=async()=>{await enc.flush();await Promise.all(inFlight);enc.close();if(error)throw Error(error)};

   if(game||chain){
     const reel=await (chain?relayMovie:recordRun)(width,height,rate,async(canvas,i,cut)=>{
       const frame=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/rate),duration:Math.round(1e6/rate)});
       enc.encode(frame,{keyFrame:cut||i%rate===0});frame.close();
       if(enc.encodeQueueSize>8)await new Promise(resolve=>enc.addEventListener('dequeue',resolve,{once:true}));
       if(error)throw Error(error)
     },links);
     await stopFrames();return reel
   }
   const panelWidth=width/2-2,top=102,bottom=96;
   const make=(w,h)=>{
     const el=document.createElement('canvas');
     el.width=w;el.height=h;return el.getContext('2d',{alpha:false})
   };
   const ctx=make(width,height),view=make(panelWidth,height-top-bottom);
   const ink='#101823',light='#f1f6ff',mint='#8cffe5';
   function rect(x,y,w,h,color,r=0){
     ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()
   }
   function label(text,x,y,size,col,align='left',bold=700){
     ctx.textAlign=align;ctx.textBaseline='middle';
     ctx.font=bold+' '+size+'px "Microsoft YaHei UI","Microsoft YaHei",sans-serif';
     ctx.fillStyle=col;ctx.fillText(text,x,y)
   }
   function draw(tape,j,pos,speed){
     const {shot}=tape;
     const scene=MotionStage.sample(tape,pos);
     rect(0,0,width,height,ink);
     ctx.save();ctx.translate(40,31);ctx.transform(1,0,-.52,1,19,0);
     rect(0,0,12,39,mint);rect(18,10,12,29,mint);rect(36,24,12,15,'#ffc177');
     ctx.restore();
     label('云港环线',127,51,33,light);
     label('追风信使',292,51,31,'#99a9bd');
     label(shot.name,width*.5,51,40,light,'center');
     label(speed+'×',width-146,51,28,mint,'right');
     label('0'+(j+1)+' / 06',width-38,51,25,'#b0becf','right');
     for(const [i,key] of ['before','after'].entries()){
       const x=i*(width/2+2);
       MotionStage.draw(view,tape,scene,key);
       ctx.drawImage(view.canvas,x,top);
       rect(x+32,top+30,187,54,i?'#0c3339':'#1b283dfa',11);
       ctx.fillStyle=i?mint:'#ffc177';ctx.beginPath();ctx.arc(x+57,top+57,6,0,Math.PI*2);ctx.fill();
       label(i?'新版 · 连跃':'上版 · 轻跃',x+76,top+57,25,i?mint:light)
     }
     label(shot.hint,40,height-45,27,light,'left',600);
     const segment=115,left=width-40-6*segment;
     for(let i=0;i<6;i++){
       const x=left+segment*i,y=height-46;
       rect(x,y,segment-12,6,i<j?'#76b4af':'#3a485f',3);
       if(i===j)rect(x,y,Math.max(6,(segment-12)*pos/shot.length),6,mint,3)
     }
   }
   let index=0;const starts=[];
   for(const [j,tape] of Studio.tapes.entries()){
     starts.push(index/rate);
     const speed=1;
     const count=Math.round(tape.shot.length*rate/(100*speed));
     for(let i=0;i<count;i++){
       draw(tape,j,tape.shot.length*i/count,speed);
       const frame=new VideoFrame(ctx.canvas,{timestamp:Math.round(index*1e6/rate),duration:Math.round(1e6/rate)});
       enc.encode(frame,{keyFrame:i%rate===0});frame.close();index++;
       if(enc.encodeQueueSize>8)await new Promise(resolve=>enc.addEventListener('dequeue',resolve,{once:true}));
       if(error)throw Error(error)
     }
   }
   await stopFrames();
   return {index,starts}
  },{width,height,rate,game,chain,links});
  assert.equal(packets.length,info.index);assert.ok(config?.length>4);
  packets.forEach((f,j)=>assert.equal(f.ts,Math.round(j*1e6/rate)));
  assert.deepEqual(errors,[]);
  fs.writeFileSync(output,mux(config,packets,width,height,rate));
  await page.close();
  const watch=await browser.newPage({viewport:{width,height}});
  await watch.goto(pathToFileURL(output).href);
  await watch.waitForFunction(()=>document.querySelector('video')?.readyState>=2,null,{timeout:10000});
  const check=await watch.evaluate(()=>{
    const v=document.querySelector('video');v.pause();
    return [v.duration,v.videoWidth,v.videoHeight,v.error?.message||'']
  });
  assert(Math.abs(check[0]-info.index/rate)<.002);
  assert.deepEqual(check.slice(1),[width,height,'']);
  for(const [i,start] of info.starts.entries()){
    await watch.evaluate(x=>new Promise((resolve,reject)=>{
      const v=document.querySelector('video');
      v.onseeked=()=>resolve(true);v.onerror=()=>reject(v.error?.message);
      v.currentTime=x
    }),start+(game||chain?Math.min(1.58,(info.starts[i+1]??check[0])-start-.20):[.68,.73,1.1,1.45,1.39,1.76][i]));
    if(process.env.SHOTS)await watch.screenshot({path:path.join(process.env.SHOTS,(links==='bounce'?'bounce':links?'links':chain?'relay':game?'course':'chapter')+i+'.png')})
  }
  console.log('Verified',check,info,fs.statSync(output).size,'bytes')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
