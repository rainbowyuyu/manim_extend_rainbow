const task=await taskSpace(96),p=task.page('p1');
await p.cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
await p.cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
await p.goto('file:///D:/python_project/manim_extend_rainbow/examples/emil-pocket-instruments/source/index.html#music');
await p.reload();await p.waitForFunction(()=>Promise.resolve(window.PocketPlayer?.ready).then(v=>v===true));
await p.click('#live');
await p.click('#pitch-keys button:nth-child(1)');await p.click('#beat-keys button:nth-child(4)');
const result=await p.evaluate(()=>{
  const b=document.querySelector('#beat-keys button:nth-child(4)'),r=b.getBoundingClientRect();
  return {width:document.documentElement.scrollWidth,hit:[r.width,r.height],on:PocketPlayer.inspect().state.board[3][0],
    label:b.getAttribute('aria-label'),button:b.getAttribute('aria-pressed')};
});
if(!result.on||result.button!=='true'||result.hit.some(v=>v<44)||result.width!==390)throw Error(JSON.stringify(result));
await p.click('#beat-keys button:nth-child(4)');
if(await p.evaluate(()=>PocketPlayer.inspect().state.board[3][0]))throw Error('repair hole');
await p.screenshot({path:'E:/Rainbow-Output/emil-pocket-instruments/tmp/mobile-final.png'});
await p.cdp('Emulation.setEmulatedMedia',{features:[]});await p.cdp('Emulation.clearDeviceMetricsOverride');
await p.click('a[data-scene="eclipse"]');
const passes=await p.evaluate(()=>[2.15,4.25,5.65,9.90].map(t=>{
  const {phase,covered}=PocketPlayer.seek('eclipse',t);return {t,phase,covered};
}));
if(passes[2].covered!==1||passes[3].covered!==0)throw Error('eclipse exit');
await p.click('a[data-scene="music"]');await p.evaluate(()=>{PocketPlayer.seek('music',4.96);});
console.log({controls:result,eclipse:passes});
