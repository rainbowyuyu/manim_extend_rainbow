(() => {
  // The live player and the WAV export use the very same recorded-in-memory plucks.
  const rate=48000, seconds=1.52;
  const ratios=[1,2.002,3.981,6.13], gains=[.49,.20,.09,.033], decay=[3.5,6.3,10.7,17];
  const notes=PocketModel.pitch.map((f,row)=>{
    const voice=new Float32Array(Math.round(rate*seconds));
    let noise=0,seed=17+row;
    for(let i=0;i<voice.length;i++){
      const t=i/rate,attack=1-Math.exp(-t*850),release=Math.min(1,(seconds-t)*40);
      let v=0;
      for(let j=0;j<ratios.length;j++)v+=gains[j]*Math.exp(-t*decay[j])*Math.sin(2*Math.PI*f*ratios[j]*t);
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      const s=seed/2147483648-1;v+=.035*(s-noise)*Math.exp(-t*210);noise=s;
      voice[i]=v*attack*release*.60;
    }
    // Short wooden-box reflections retain the attack of the reed.
    for(let i=voice.length-1;i>=0;i--)voice[i]+=(i>=1008?voice[i-1008]*.11:0)+(i>=2112?voice[i-2112]*.06:0);
    return voice;
  });
  function render(id) {
    const duration=PocketModel.configs[id].duration,pcm=new Float32Array(Math.round(duration*rate));
    for(const e of PocketModel.strikes(-1,duration,PocketModel.events[id])){
      const start=Math.round(e.t*rate),n=notes[e.row];
      for(let i=0;i<n.length&&start+i<pcm.length;i++)pcm[start+i]+=n[i];
    }
    const wav=new Uint8Array(44+pcm.length*2),v=new DataView(wav.buffer);
    const tag=(s,at)=>{for(let i=0;i<s.length;i++)v.setUint8(at+i,s.charCodeAt(i));};
    tag('RIFF',0);v.setUint32(4,wav.length-8,true);tag('WAVE',8);tag('fmt ',12);v.setUint32(16,16,true);
    v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);
    v.setUint16(32,2,true);v.setUint16(34,16,true);tag('data',36);v.setUint32(40,pcm.length*2,true);
    for(let i=0;i<pcm.length;i++){
      const fade=Math.min(1,(pcm.length-1-i)/(rate*.06));
      v.setInt16(44+i*2,Math.round(32767*Math.max(-1,Math.min(1,pcm[i]*fade))),true);
    }
    let raw='';for(let i=0;i<wav.length;i+=16384)raw+=String.fromCharCode(...wav.subarray(i,i+16384));
    return btoa(raw);
  }
  let ctx,buffers;const sources=new Set();
  async function unlock(){
    if(!ctx){ctx=new AudioContext();buffers=notes.map(samples=>{
      const buffer=ctx.createBuffer(1,samples.length,rate);buffer.copyToChannel(samples,0);return buffer;
    });}
    await ctx.resume();return ctx.state==='running';
  }
  function ring(row,delay=0,offset=0){
    if(!ctx||ctx.state!=='running'||offset>=seconds)return;
    const src=ctx.createBufferSource();src.buffer=buffers[row];src.connect(ctx.destination);
    sources.add(src);src.onended=()=>{sources.delete(src);src.disconnect();};
    src.start(ctx.currentTime+Math.max(0,delay),Math.max(0,offset));
  }
  function stop(){for(const src of sources){try{src.stop();}catch{} }sources.clear();}
  window.PocketSound={unlock,ring,stop,render};
})();
