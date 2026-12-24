/* All plates draw in the same 1280 × 720 coordinate system as the film. */
(() => {
  const tau = Math.PI * 2;
  const sans = '"Microsoft YaHei","PingFang SC",Arial,sans-serif';
  const serif = '"STSong","SimSun","Songti SC",Georgia,serif';
  const mono = '"Cascadia Mono",Consolas,monospace';
  function rng(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function layer(w,h,paint) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    paint(canvas.getContext('2d'));
    return canvas;
  }
  function rect(c,x,y,w,h,color) { c.fillStyle=color; c.fillRect(x,y,w,h); }
  function dot(c,x,y,r,color) {
    if(r<=0)return;
    c.beginPath(); c.arc(x,y,r,0,tau); c.fillStyle=color; c.fill();
  }
  function line(c,x0,y0,x1,y1,color,width=1) {
    c.beginPath(); c.moveTo(x0,y0); c.lineTo(x1,y1);
    c.strokeStyle=color; c.lineWidth=width; c.stroke();
  }
  function label(c,text,x,y,size,color,opt={}) {
    c.save();
    c.font=(opt.weight||400)+' '+size+'px '+(opt.font||sans);
    c.fillStyle=color; c.textAlign=opt.align||'left';
    c.textBaseline=opt.baseline||'alphabetic'; c.fillText(text,x,y);
    c.restore();
  }
  function poly(c,points,fill) {
    c.beginPath(); c.moveTo(...points[0]); for(const p of points.slice(1))c.lineTo(...p);
    c.closePath(); c.fillStyle=fill; c.fill();
  }
  function vignette(c,x,y,ri,ro,stops) {
    const g=c.createRadialGradient(x,y,ri,x,y,ro);
    for(const [at,color] of stops)g.addColorStop(at,color);
    return g;
  }
  function wash(c,x0,y0,x1,y1,stops) {
    const g=c.createLinearGradient(x0,y0,x1,y1);
    for(const [at,color] of stops)g.addColorStop(at,color);
    return g;
  }
  function grainedPaper(c,w,h,seed,colorA,colorB,count) {
    const random=rng(seed);
    for(let i=0;i<count;i++)rect(c,random()*w,random()*h,random()*2+0.35,0.8,random()<.5?colorA:colorB);
  }
  const art = {};
  window.PocketDraw={tau,sans,serif,mono,rng,layer,rect,dot,line,label,poly,vignette,wash,grainedPaper,art};
})();
