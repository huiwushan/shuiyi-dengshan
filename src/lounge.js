'use strict';
// Edit only the uploaded recording. Two overlapping cuts close a 16-beat loop.
function lobbyMix(input,rate,cycles=1){
 const at=t=>Math.round(t*rate);
 const bar=at(201608/44100),start=at(2.76),split=at(5.54),fade=at(.115);
 const out=new Float32Array(start+bar*2*cycles);
 out.set(input.subarray(0,start));
 for(let i=start;i<out.length;i++){
  const n=(i-start)%(2*bar)+start;
  let k=n>split+bar?n-bar:n;
  const left=n<=split+bar?split+bar:start+bar;
  let value=input[k];
  if(k>left-fade&&k<=left){
   const w=.5+.5*Math.cos(Math.PI*(left-k)/fade);
   value=value*(1-w)+input[k-bar]*w
  }
  out[i]=value
 }
 return {samples:out,start:start/rate}
}
function makeLounge(url){
 let source=null,buffer=null,loading=null,offset=0,origin=0,loopStart=0,wanted=false;
 const fallback=new Audio(url);fallback.loop=true;fallback.volume=.64;
 let failed=false;
 function play(){
  wanted=true;
  if(failed){fallback.play().catch(()=>{});return}
  if(!audioCtx||source)return;
  const ctx=audioCtx;
  if(!buffer){
   if(!loading)loading=fetch(url).then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes)).then(raw=>{
    const mix=lobbyMix(raw.getChannelData(0),raw.sampleRate);
    loopStart=mix.start;
    buffer=ctx.createBuffer(1,mix.samples.length,raw.sampleRate);
    buffer.copyToChannel(mix.samples,0);
    if(wanted)play()
   }).catch(()=>{failed=true;if(wanted)play()});
   return
  }
  const gain=ctx.createGain();gain.gain.value=.64;gain.connect(ctx.destination);
  source=ctx.createBufferSource();source.buffer=buffer;source.loop=true;
  source.loopStart=loopStart;source.loopEnd=buffer.duration;source.connect(gain);
  origin=ctx.currentTime-offset;source.start(0,offset)
 }
 function pause(){
  wanted=false;fallback.pause();if(!source)return;
  offset=audioCtx.currentTime-origin;
  if(offset>=buffer.duration)offset=loopStart+(offset-loopStart)%(buffer.duration-loopStart);
  source.stop();source.disconnect();source=null
 }
 return {play,pause,get playing(){return !!source&&audioCtx.state==='running'||!fallback.paused},get duration(){return buffer?.duration},get position(){return source?audioCtx.currentTime-origin:offset}}
}
