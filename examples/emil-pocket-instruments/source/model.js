/* All times are seconds. The film and the instrument use the same event model. */
(() => {
  const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));
  const mix = (a, b, u) => a + (b - a) * u;
  const ease = u => u*u*(3-2*u);
  const lerpTrack = (points, t) => {
    let i = points.findIndex(p => p[0] > t);
    if (i < 0) return points.at(-1).slice(1);
    if (!i) return points[0].slice(1);
    const a = points[i-1], b = points[i], u = ease((t-a[0])/(b[0]-a[0]));
    return a.slice(1).map((v,j) => mix(v,b[j+1],u));
  };
  const configs = {
    eclipse: {name:'追一场日全食', duration:10, poster:5.65, keyHelp:'方向键移动月亮，空格对准太阳'},
    rail: {name:'午夜道岔', duration:12, poster:5.32, keyHelp:'空格扳动道岔，上下方向键选择目的地'},
    music: {name:'纸带八音盒', duration:10.5, poster:5.14, keyHelp:'方向键选择音孔，空格打孔或补孔'},
    type: {name:'一横之差', duration:8.5, poster:5.55, keyHelp:'左右方向键微调横长，数字一和二分别选未、末'}
  };
  const sun = {x:796,y:338,r:120}, moonR=130;
  const moonTrack=[[0,491,289],[.65,491,289],[1.68,708,288],[2.28,803,285],[2.88,827,295],[3.48,769,321],[4.35,784,334],[5.06,798,336],[6.6,798,336],[7.08,815,342],[8.65,993,402],[9.65,1063,419],[10,1063,419]];
  const typeTrack=[[0,-1],[.65,-1],[1.6,-.32],[2.12,.16],[2.56,-.20],[3.33,0],[3.88,0],[4.85,1],[6.05,1],[6.83,.18],[7.60,-1],[8.50,-1]];
  const events = {
    eclipse:[], type:[],
    rail:[{t:1.64,route:1},{t:3.53,route:0}],
    music:[{t:3.56,step:3,row:0},{t:6.72,step:6,row:4}]
  };
  const digits = (n,places=0) => n.toFixed(places);
  function coverage(d) {
    const r=sun.r, R=moonR;
    if(d>=r+R)return 0;
    if(d<=R-r)return 1;
    const a=Math.acos(clamp((d*d+r*r-R*R)/(2*d*r),-1,1));
    const b=Math.acos(clamp((d*d+R*R-r*r)/(2*d*R),-1,1));
    return clamp((r*r*(a-.5*Math.sin(2*a))+R*R*(b-.5*Math.sin(2*b)))/(Math.PI*r*r));
  }
  function eclipse(x,y) {
    const d=Math.hypot(x-sun.x,y-sun.y), covered=coverage(d);
    return {x,y,covered,d,total:d<=moonR-sun.r,phase:covered===0?'无遮挡':d<=moonR-sun.r?'全食':'偏食'};
  }
  function letter(v) {
    v=clamp(v,-1,1);
    return {v,w1:157+60*v,w2:157-60*v,word:Math.abs(v)<1e-7?'等长':v>0?'末':'未'};
  }
  // Measured from the head reaching the toe until the last wheel clears it.
  const headSpeed=193, interval=5.55, firstCross=3.30, clearance=.94;
  const trainNumber=t=>Math.floor((t-firstCross)/interval);
  const crosses=n=>firstCross+n*interval;
  const heldRoute=(edits,t) => {
    let route=0;
    for(const e of edits){if(e.t>t)break;route=e.route;}
    return route;
  };
  function railway(t,edits) {
    const n=trainNumber(t),cross=crosses(n);
    const locked=n>=0 && t<cross+clearance;
    const request=heldRoute(edits,t);
    const active=heldRoute(edits,locked?cross:t);
    const trains=[];
    for(let i=Math.max(0,n-1);i<=Math.max(0,n+1);i++){
      const dt=t-crosses(i);
      if(dt> -3.32 && dt<4.65)trains.push({i,dt,route:heldRoute(edits,Math.min(t,crosses(i)))});
    }
    return {request,active,locked,pending:locked&&request!==active,trains};
  }
  const stepTime=.40, startBeat=.56, pitch=[783.9909,659.2551,587.3295,523.2511,391.9954];
  const noteNames=['G5','E5','D5','C5','G4'], initialRows=[3,1,2,-1,4,2,1,3];
  const cycle = n => (n%8+8)%8;
  function punched(step,row,edits,t){
    let on=initialRows[step]===row;
    for(const e of edits){if(e.t>t)break;if(e.step===step&&e.row===row)on=!on;}
    return on;
  }
  function strikes(from,to,edits){
    const result=[];
    for(let n=Math.max(0,Math.floor((from-startBeat)/stepTime));n<=Math.floor((to-startBeat+1e-9)/stepTime);n++){
      const beat=startBeat+n*stepTime;
      if(beat<=from+1e-8)continue;
      for(let row=0;row<pitch.length;row++)if(punched(cycle(n),row,edits,beat))result.push({t:beat,row,step:cycle(n)});
    }
    return result;
  }
  function music(t,edits){
    const ticks=(t-startBeat)/stepTime, n=Math.floor(ticks+1e-9);
    const board=Array.from({length:8},(_,step)=>pitch.map((_,row)=>punched(step,row,edits,t)));
    return {ticks,step:n<0?-1:cycle(n),board,edits:edits.filter(e=>e.t<=t),recent:strikes(t-1.3,t,edits)};
  }
  function sample(id,t,edits=events[id],manual=null){
    if(id==='rail')return railway(t,edits);
    if(id==='music')return music(t,edits);
    if(id==='eclipse')return eclipse(...(manual||lerpTrack(moonTrack,t)));
    return letter(manual===null?lerpTrack(typeTrack,t)[0]:manual);
  }
  window.PocketModel={configs,events,sun,moonR,headSpeed,interval,clamp,mix,ease,lerpTrack,
    sample,pitch,noteNames,strikes,stepTime,startBeat,cycle,digits};
})();
