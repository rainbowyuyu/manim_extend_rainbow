(() => {
  const M=StudyMotion, canvas=document.querySelector('#film'), ctx=canvas.getContext('2d',{alpha:false});
  const el=id=>document.getElementById(id), tabs=[...document.querySelectorAll('[data-scene]')];
  const names={ridge:'山脊走读',archive:'阿波罗底片',press:'潮汐套印'};
  const keys={ridge:'左右方向键选择采样点',archive:'数字 1、2、3 归档相应照片，Z 撤回',press:'按住空格键套印，R 重新印制'};
  const params=new URLSearchParams(location.search), capture=params.get('capture')==='1';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)'), now=()=>performance.now()/1000;
  let scene='ridge', mode='demo', play=false, t=0, origin=0, live=null, held=null, loaded=false, raf=0;
  const duration=()=>M.tracks[scene].duration;
  function announce(str) { el('accessible').textContent=str; }
  function time() {return mode==='live'?Math.max(0,now()-origin):(play?M.limit(now()-origin,0,duration()):t);}
  function state(model,at) {
    if(scene==='ridge'){const p=model.at(at);return {position:p,height:M.terrainAt(p).z,gripped:!!model.grip};}
    if(scene==='archive')return {filed:[...model.order],poses:M.photoMeta.map((_,i)=>model.pose(at,i))};
    return {level:model.level(at),struck:model.struck,held:model.start!==null};
  }
  function controls(){
    const sample=mode==='demo'; canvas.dataset.mode=mode;
    el('demo').setAttribute('aria-pressed',sample); el('touch').setAttribute('aria-pressed',!sample);
    el('scrub').disabled=!sample; el('play').disabled=!sample;
    const label=play?'暂停演示':t>=duration()?'重播演示':'播放演示';
    el('play').title=label;el('play').setAttribute('aria-label',label);
    el('play').firstElementChild.src=play?'assets/pause.svg':'assets/play.svg';
    el('time').hidden=!sample;
    tabs.forEach(b=>b.setAttribute('aria-pressed',b.dataset.scene===scene));
    canvas.setAttribute('aria-label',names[scene]+'。'+keys[scene]);
  }
  function paint() {
    if(!loaded)return;
    const at=time();
    if(mode==='demo'&&play&&at>=duration()){t=duration();play=false;controls();}
    const model=mode==='demo'?M.scripted(scene,at,reduce.matches):live;
    if(scene==='press')model.advance(at);
    StudyArt.draw(ctx,scene,at,model,mode==='demo'?M.pointerAt(scene,at):null);
    if(mode==='demo'){el('scrub').value=at;el('time').value=at.toFixed(2)+' s';}
  }
  function frame(){raf=0;paint();if(!capture&&(play||mode==='live')&&!document.hidden)raf=requestAnimationFrame(frame);}
  function wake(){paint();if(!capture&&!raf&&(play||mode==='live')&&!document.hidden)raf=requestAnimationFrame(frame);}
  function select(k,autoplay=true){
    if(!M.tracks[k])return;
    scene=k;held=null;mode='demo';live=null;t=0;origin=now();play=autoplay&&!capture&&!reduce.matches;
    el('scrub').max=duration();controls();wake();
  }
  function seek(k,at){
    if(k!==scene||mode!=='demo')select(k,false);
    mode='demo';held=null;play=false;t=M.limit(at,0,duration());controls();paint();
    return t;
  }
  function useLive(inherit=false){
    const at=inherit?time():0;live=inherit?M.scripted(scene,at,reduce.matches):M.makeModel(scene,reduce.matches);
    if(inherit&&scene==='ridge'&&live.grip)live.up(at,M.pointerAt(scene,at).x,true);
    if(inherit&&scene==='press'&&live.start!==null)live.up(at);
    held=null;play=false;mode='live';origin=now()-at;controls();wake();
  }
  function local(e){
    const r=canvas.getBoundingClientRect();
    return {x:(e.clientX-r.left)*1280/r.width,y:(e.clientY-r.top)*720/r.height};
  }
  const inBox=(p,x,y,w,h)=>p.x>=x&&p.x<=x+w&&p.y>=y&&p.y<=y+h;
  function target(p,at){
    if(scene==='ridge')return inBox(p,48,169,772,427)?'map':null;
    if(scene==='press'){
      if(live.struck!==null)return inBox(p,859,544,300,62)?'reset':null;
      return inBox(p,829,462,373,75)?'press':null;
    }
    if(inBox(p,910,564,302,60))return live.order.length?'undo':null;
    if(inBox(p,888,346,336,202))return null;
    const available=M.photoMeta.map((_,id)=>({id,...live.pose(at,id)})).filter(photo=>!live.order.includes(photo.id));
    available.sort((a,b)=>b.f-a.f||b.id-a.id);
    for(const photo of available){
      const dx=p.x-photo.x,dy=p.y-photo.y,a=photo.angle;
      const x=(dx*Math.cos(a)+dy*Math.sin(a))/photo.scale,y=(-dx*Math.sin(a)+dy*Math.cos(a))/photo.scale;
      if(Math.abs(x)<=102&&Math.abs(y)<=119)return 'photo'+photo.id;
    }
    return null;
  }
  function cancelInput(){
    if(!held||mode!=='live')return;
    if(held.action==='map')live.up(time(),held.last.x,true);
    if(held.action==='press')live.up(time());
    held=null;wake();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!loaded||!e.isPrimary||e.button!==0||held)return;
    if(mode!=='live')useLive(true);
    const p=local(e),at=time(),action=target(p,at);if(action===null)return;
    e.preventDefault();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    held={id:e.pointerId,action,first:p,last:p};
    if(action==='map')live.down(at,p.x);if(action==='press')live.down(at);
    wake();
  });
  canvas.addEventListener('pointermove',e=>{
    const p=local(e);
    if(!held){if(mode==='live'){const a=target(p,time());canvas.style.cursor=a==='map'?'grab':a?'pointer':'default';}return;}
    if(e.pointerId!==held.id)return;
    held.last=p;
    if(held.action==='map'){live.move(time(),p.x);canvas.style.cursor='grabbing';}
    if(held.action==='press'&&!inBox(p,829,462,373,75))cancelInput();
    wake();
  });
  canvas.addEventListener('pointerup',e=>{
    if(!held||held.id!==e.pointerId)return;
    const p=local(e),at=time(),h=held;held=null;
    if(h.action==='map'){live.up(at,p.x);canvas.style.cursor='grab';}
    else if(h.action==='press')live.up(at);
    else if(Math.hypot(p.x-h.first.x,p.y-h.first.y)<18&&target(p,at)===h.action) {
      if(h.action==='undo')live.undo(at);
      else if(h.action==='reset')live.reset();
      else live.edit(at,Number(h.action.slice(5)));
    }
    wake();
  });
  for(const ev of ['pointercancel','lostpointercapture'])canvas.addEventListener(ev,e=>{if(held?.id===e.pointerId)cancelInput();});
  canvas.addEventListener('blur',cancelInput);
  canvas.addEventListener('keydown',e=>{
    const k=e.key.toLowerCase();
    if(!['arrowleft','arrowright','1','2','3','z','r',' ','escape'].includes(k))return;
    e.preventDefault();if(e.repeat)return;
    if(mode!=='live')useLive();const at=time();
    if(k==='escape')cancelInput();
    if(scene==='ridge'&&k.startsWith('arrow')){ live.step(at,k==='arrowright'?1:-1);announce(Math.round(M.terrainAt(live.at(at)).z)+' 米'); }
    if(scene==='archive'){
      if(k==='z')live.undo(at,true);else if(['1','2','3'].includes(k)&&!live.order.includes(Number(k)-1))live.edit(at,Number(k)-1,true);
      announce('档案袋有 '+live.order.length+' 张底片');
    }
    if(scene==='press'){
      if(k==='r')live.reset();else if(k===' '&&!held){held={id:'keyboard',action:'press'};live.down(at);}
    }
    wake();
  });
  canvas.addEventListener('keyup',e=>{
    if(mode==='live'&&scene==='press'&&e.key===' '&&held?.id==='keyboard'){live.up(time());held=null;announce(live.struck!==null?'套印完成':'已松开');wake();}
  });
  tabs.forEach(b=>b.addEventListener('click',()=>{select(b.dataset.scene);history.replaceState(null,'','#'+scene);}));
  window.addEventListener('hashchange',()=>select(names[location.hash.slice(1)]?location.hash.slice(1):'ridge'));
  el('demo').onclick=()=>select(scene);
  el('touch').onclick=()=>{useLive();canvas.focus({preventScroll:true});};
  el('reset').onclick=()=>{if(mode==='live'){useLive();canvas.focus({preventScroll:true});}else select(scene);};
  el('play').onclick=()=>{
    if(mode!=='demo')return;if(play){t=time();play=false;}else{if(t>=duration())t=0;origin=now()-t;play=true;}controls();wake();
  };
  el('scrub').oninput=()=>seek(scene,Number(el('scrub').value));
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelInput();if(play){t=time();play=false;controls();}}else wake();});
  reduce.addEventListener('change',()=>{if(mode==='live')useLive();else select(scene);});
  const ready=Promise.all([StudyArt.ready,document.fonts.ready]).then(()=>{
    loaded=true;select(names[location.hash.slice(1)]?location.hash.slice(1):'ridge');
  }).catch(error=>{el('error').hidden=false;el('error').textContent='素材载入失败 '+error.message;throw error;});
  window.StudyPlayer={ready,seek,inspect(){
    const at=time(),model=mode==='demo'?M.scripted(scene,at,reduce.matches):live;
    if(scene==='press')model.advance(at);
    return {scene,mode,playing:play,t:at,...state(model,at)};
  }};
})();
