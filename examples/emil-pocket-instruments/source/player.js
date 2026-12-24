(() => {
  const {configs,events,sample,clamp,sun}=PocketModel;
  const $=id=>document.getElementById(id),canvas=$('film'),ctx=canvas.getContext('2d',{alpha:false});
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const capture=new URLSearchParams(location.search).has('capture');
  if(capture)document.body.classList.add('capture');
  let scene='eclipse',live=false,t=0,playing=false,manual=null,edits=[],drag=null;
  let lastTick=null,soundOn=false,cell={step:3,row:0},leverPreview=null;
  const activeEdits=()=>live?edits:events[scene];
  const state=()=>sample(scene,t,activeEdits(),live?manual:null);
  const clocked=()=>scene==='rail'||scene==='music';
  function updateKeys(){
    const visible=scene==='music'&&live;$('touch-score').hidden=!visible;
    if(!visible)return;
    const board=state().board;
    Array.from($('pitch-keys').children).forEach((b,row)=>b.setAttribute('aria-pressed',cell.row===row));
    Array.from($('beat-keys').children).forEach((b,step)=>{
      b.setAttribute('aria-pressed',board[step][cell.row]);
      b.setAttribute('aria-label',PocketModel.noteNames[cell.row]+' 第'+(step+1)+'格');
    });
  }
  function draw(){
    const s=state();
    PocketDraw.art[scene](ctx,s,t,{live,cell,leverPreview,edits:activeEdits(),focused:document.activeElement===canvas});
    return s;
  }
  function controls(){
    const duration=configs[scene].duration;
    $('time').textContent=t.toFixed(1)+' s';
    $('scrub').max=duration;$('scrub').value=Math.min(t,duration);$('scrub').disabled=live;
    $('live').setAttribute('aria-pressed',live);$('demo').setAttribute('aria-pressed',!live);
    $('playback').disabled=live&&!clocked();
    const action=playing?'暂停':!live&&t>=duration?'重播':'播放';
    $('playback').title=action;$('playback').setAttribute('aria-label',action);
    const icon='assets/'+(playing?'pause':'play')+'.svg';
    const img=$('playback').firstElementChild;if(img.getAttribute('src')!==icon)img.src=icon;
    $('sound').hidden=scene!=='music';$('sound').setAttribute('aria-pressed',soundOn);
    const soundAction=soundOn?'关闭声音':'开启声音';
    $('sound').title=soundAction;$('sound').setAttribute('aria-label',soundAction);
    const speaker='assets/'+(soundOn?'volume-2':'volume-x')+'.svg';
    if($('sound').firstElementChild.getAttribute('src')!==speaker)$('sound').firstElementChild.src=speaker;
    for(const a of document.querySelectorAll('[data-scene]')){
      if(a.dataset.scene===scene)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
    }
    const help=configs[scene].keyHelp;canvas.title=help;canvas.setAttribute('aria-label',configs[scene].name+'。'+help);
    updateKeys();
  }
  function change(id,autoplay=true){
    PocketSound.stop();drag=null;leverPreview=null;scene=Object.hasOwn(configs,id)?id:'eclipse';live=false;t=0;
    manual=null;edits=[];cell={step:3,row:0};lastTick=null;
    playing=autoplay&&!capture&&!reduced.matches;controls();draw();
  }
  function playLive(preserve){
    if(live)return;
    const s=state();
    edits=preserve?events[scene].filter(e=>e.t<=t).map(e=>({...e})):[];
    if(!preserve)t=0;
    const p=preserve?s:sample(scene,0);
    manual=scene==='eclipse'?[p.x,p.y]:scene==='type'?p.v:null;
    live=true;lastTick=null;playing=clocked()&&!reduced.matches;
    PocketSound.stop();controls();draw();
  }
  function seek(id,time){
    if(id!==scene||live)change(id,false);
    playing=false;t=clamp(time,0,configs[scene].duration);lastTick=null;
    PocketSound.stop();controls();return draw();
  }
  function animate(now){
    if(playing){
      const before=t;if(lastTick!==null)t+=(now-lastTick)/1000;
      if(!live)t=Math.min(t,configs[scene].duration);
      if(scene==='music'&&soundOn&&t>before){
        for(const e of PocketModel.strikes(Math.max(t-.18,before),t,activeEdits()))PocketSound.ring(e.row,0,t-e.t);
      }
      if(!live&&t>=configs[scene].duration){playing=false;controls();}
      draw();$('time').textContent=t.toFixed(1)+' s';if(!live)$('scrub').value=t;
    }
    lastTick=now;requestAnimationFrame(animate);
  }
  function togglePlay(){
    if(live&&!clocked())return;
    if(!live&&t>=configs[scene].duration)t=0;
    playing=!playing;lastTick=null;
    if(!playing)PocketSound.stop();
    controls();draw();
  }
  function report(text){$('status').textContent=text;}
  function setRoute(route){
    const s=state();
    if(s.request!==route)edits.push({t,route});
    const changed=draw();report(changed.pending?'改道已登记':changed.active?'开往码头':'开往天文台');
  }
  function punch(hit){
    cell=hit;edits.push({t,step:hit.step,row:hit.row});
    const s=draw();updateKeys();report('第'+(hit.step+1)+'格 '+PocketModel.noteNames[hit.row]+(s.board[hit.step][hit.row]?' 已打孔':' 已补孔'));
  }
  PocketModel.noteNames.forEach((name,row)=>{
    const key=document.createElement('button');key.textContent=name;
    key.onclick=()=>{cell={...cell,row};updateKeys();draw();};
    $('pitch-keys').append(key);
  });
  for(let step=0;step<8;step++){
    const key=document.createElement('button');key.textContent=step+1;
    key.onclick=()=>punch({step,row:cell.row});$('beat-keys').append(key);
  }
  const coords=e=>{const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*1280/r.width,(e.clientY-r.top)*720/r.height];};
  function setDrag(x,y){
    if(scene==='rail'){
      leverPreview=clamp(drag.initial+(x-drag.start)/114);
      if(Math.abs(x-drag.start)>5)drag.moved=true;
      if(drag.moved&&(leverPreview>.64||leverPreview<.36))setRoute(Number(leverPreview>.5));
    }else if(scene==='eclipse'){
      manual=[clamp(x-drag.dx,192,1218),clamp(y-drag.dy,85,597)];
    }else if(scene==='type'){
      manual=PocketType.value(x-drag.dx,drag.zone);
    }
    draw();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||drag)return;
    const [x,y]=coords(e),s=state();
    let zone;
    if(scene==='eclipse'&&Math.hypot(x-s.x,y-s.y)>PocketModel.moonR+26)return;
    if(scene==='type'&&!(zone=PocketType.zone(x,y,s.w1)))return;
    if(scene==='rail'&&(y<592||y>709||x<854||x>1206))return;
    if(scene==='music'&&!PocketPaper.hitCell(x,y,t))return;
    e.preventDefault();canvas.focus({preventScroll:true});playLive(true);
    if(scene==='rail'){
      if(x<955||x>1120){setRoute(Number(x>1120));return;}
      drag={id:e.pointerId,zone:'lever',initial:state().request,start:x,moved:false};
      canvas.setPointerCapture(e.pointerId);return;
    }
    if(scene==='music'){punch(PocketPaper.hitCell(x,y,t));return;}
    drag={id:e.pointerId,zone,dx:scene==='eclipse'?x-s.x:zone==='letter'?x-(464+s.w1+4):0,dy:scene==='eclipse'?y-s.y:0};
    canvas.setPointerCapture(e.pointerId);setDrag(x,y);
  });
  canvas.addEventListener('pointermove',e=>{if(drag&&drag.id===e.pointerId)setDrag(...coords(e));});
  function drop(e){
    if(!drag||drag.id!==e.pointerId)return;
    if(drag.zone==='lever'&&e.type==='pointerup')setRoute(drag.moved?Number(leverPreview>=.5):1-drag.initial);
    drag=null;leverPreview=null;
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
    draw();
  }
  canvas.addEventListener('pointerup',drop);canvas.addEventListener('pointercancel',drop);canvas.addEventListener('lostpointercapture',drop);
  canvas.addEventListener('focus',draw);canvas.addEventListener('blur',draw);
  canvas.addEventListener('keydown',e=>{
    const k=e.key;
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','1','2','Home','End'].includes(k))return;
    e.preventDefault();playLive(true);
    if(scene==='eclipse'){
      const step=e.shiftKey?1:10;
      if(k===' ')manual=[sun.x,sun.y];
      else {manual=[clamp(manual[0]+((k==='ArrowRight')-(k==='ArrowLeft'))*step,192,1218),
        clamp(manual[1]+((k==='ArrowDown')-(k==='ArrowUp'))*step,85,597)];}
      report(draw().phase);
    }else if(scene==='type'){
      if(k==='1'||k==='Home')manual=-1;
      else if(k==='2'||k==='End')manual=1;
      else manual=clamp(manual+((k==='ArrowRight')-(k==='ArrowLeft'))*(e.shiftKey ? .01 : .1),-1,1);
      report(draw().word);
    }else if(scene==='rail'){
      if(k===' '&&!e.repeat)setRoute(1-state().request);
      else if(k==='ArrowDown'||k==='ArrowUp')setRoute(Number(k==='ArrowDown'));
    }else if(k===' '&&!e.repeat)punch(cell);
    else{
      cell={step:clamp(cell.step+(k==='ArrowRight')-(k==='ArrowLeft'),0,7),row:clamp(cell.row+(k==='ArrowDown')-(k==='ArrowUp'),0,4)};
      draw();updateKeys();report('第'+(cell.step+1)+'格 '+PocketModel.noteNames[cell.row]);
    }
  });
  for(const link of document.querySelectorAll('[data-scene]')){
    link.addEventListener('click',e=>{
      if(e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey)change(link.dataset.scene);
    });
  }
  window.addEventListener('hashchange',()=>{
    const next=Object.hasOwn(configs,location.hash.slice(1))?location.hash.slice(1):'eclipse';
    if(next!==scene)change(next);
  });
  $('playback').onclick=togglePlay;
  $('demo').onclick=()=>change(scene);
  $('live').onclick=()=>{playLive(false);canvas.focus({preventScroll:true});};
  $('reset').onclick=()=>{const wasLive=live;change(scene,!wasLive);if(wasLive){playLive(false);canvas.focus({preventScroll:true});}};
  $('scrub').oninput=e=>seek(scene,Number(e.target.value));
  $('sound').onclick=async()=>{
    if(soundOn){soundOn=false;PocketSound.stop();}
    else{try{soundOn=await PocketSound.unlock();}catch{report('此设备未能开启声音');}}
    controls();
  };
  reduced.addEventListener('change',()=>{if(reduced.matches){playing=false;PocketSound.stop();controls();draw();}});
  document.addEventListener('visibilitychange',()=>{lastTick=null;if(document.hidden)PocketSound.stop();});
  const ready=document.fonts.ready.then(()=>{change(location.hash.slice(1));if(!capture)requestAnimationFrame(animate);return true;});
  window.PocketPlayer={ready,seek,inspect:()=>({scene,live,t,playing,soundOn,cell,state:state()})};
})();
