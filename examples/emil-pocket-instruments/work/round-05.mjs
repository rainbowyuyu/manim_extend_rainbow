const task=await taskSpace(96),p=task.page('p1');
const {writeFile}=await import('node:fs/promises');
await p.cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
await p.cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
await p.goto('file:///D:/python_project/manim_extend_rainbow/examples/emil-pocket-instruments/source/index.html#music');
await p.waitForFunction(()=>window.PocketPlayer&&document.querySelector('[aria-current="page"]'));
const observed=await p.evaluate(()=>{
  const r=document.querySelector('canvas').getBoundingClientRect();
  return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,canvas:[r.width,r.height],
    soundsVisible:!document.querySelector('#sound').hidden,paused:!PocketPlayer.inspect().playing};
});
if(observed.scrollWidth!==390||!observed.paused||!observed.soundsVisible)throw Error(JSON.stringify(observed));
await p.click('#live');await p.keyboard.press('Space');
const punched=await p.evaluate(()=>PocketPlayer.inspect());
if(!punched.state.board[3][0]||punched.playing)throw Error('reduced-motion punch');
await p.click('#playback');await p.waitForFunction(()=>PocketPlayer.inspect().t>.06);
await p.click('#playback');
await p.screenshot({path:'E:/Rainbow-Output/emil-pocket-instruments/tmp/mobile.png'});
await p.cdp('Emulation.setEmulatedMedia',{features:[]});
await p.cdp('Emulation.clearDeviceMetricsOverride');
await p.click('a[data-scene="music"]');
await p.evaluate(()=>{PocketPlayer.seek('music',4.96);});
await p.screenshot({path:'E:/Rainbow-Output/emil-pocket-instruments/tmp/desktop.png'});
await writeFile('E:/Rainbow-Output/emil-pocket-instruments/tmp/ego-mobile.json',JSON.stringify({...observed,manualPlay:true,keyboardPunch:true},null,2));
console.log(observed);
