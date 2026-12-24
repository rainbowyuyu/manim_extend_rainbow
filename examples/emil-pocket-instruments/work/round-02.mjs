const task=await taskSpace(96),p=task.page('p1');
const {writeFile}=await import('node:fs/promises');
const file='E:/Rainbow-Output/emil-pocket-instruments/tmp/ego-events.json';
const findings={};
const snap=()=>p.evaluate(()=>PocketPlayer.inspect());
async function seek(id,t){await p.evaluate(([id,t])=>{PocketPlayer.seek(id,t);},[id,t]);}
async function point(x,y){return p.evaluate(([x,y])=>{const r=document.querySelector('canvas').getBoundingClientRect();return [r.x+x*r.width/1280,r.y+y*r.height/720];},[x,y]);}
const drag=async(from,to,tag)=>{
  const a=await point(...from),b=await point(...to);
  await p.mouse.move(...a,{label:tag});await p.mouse.down();await p.mouse.move(...b,{steps:4,label:tag});await p.mouse.up();
};
function check(value,msg){if(!value)throw Error(msg);}
await p.reload();await p.waitForFunction(()=>window.PocketPlayer&&document.querySelector('[aria-current="page"]'));
await seek('eclipse',0);
await drag([491,289],[796,338],'拖月亮对准太阳');
const total=await snap();check(total.live&&total.state.total,'totality drag');
await drag([total.state.x,total.state.y],[831,338],'拖开月球一线');
const partial=await snap();check(partial.state.phase==='偏食','partial after totality');
findings.eclipse={covered:total.state.covered,after:partial.state.phase};
await p.click('a[data-scene="rail"]');await seek('rail',3.50);await p.focus('canvas');
await p.keyboard.press('ArrowUp');const occupied=await snap();
check(occupied.state.locked&&occupied.state.pending&&occupied.state.request===0&&occupied.state.active===1,'queued while occupied');
await p.waitForFunction(()=>PocketPlayer.inspect().t>=4.32);
const freed=await snap();check(!freed.state.locked&&freed.state.active===0&&freed.state.trains[0].route===1,'first train kept its branch');
await seek('rail',9.05);const train2=(await snap()).state.trains.find(e=>e.i===1);check(train2?.route===0,'second train took upper branch');
await seek('rail',1.10);await drag([982,647],[1096,647],'拖动扳道手柄');const dragged=await snap();check(dragged.state.request===1,'lever did not follow');
findings.rail={during:[occupied.state.active,occupied.state.request],after:[freed.state.active,freed.state.trains[0].route],next:train2.route,drag:dragged.state.request};
await p.click('a[data-scene="music"]');await seek('music',3.54);await p.click('#sound');
check((await snap()).soundOn,'sound unlock');
await p.mouse.click(...await point(785+3*48,565),{label:'在第四格打孔'});check((await snap()).state.board[3][0],'new note punched');
await p.waitForFunction(()=>PocketPlayer.inspect().state.recent.some(e=>e.row===0&&Math.abs(e.t-4.96)<.001));
await seek('music',6.70);await p.mouse.click(...await point(785+6*48,565+4*23),{label:'在第七格加和声'});
await p.waitForFunction(()=>PocketPlayer.inspect().state.recent.filter(e=>Math.abs(e.t-9.36)<.001).length===2,undefined,{timeout:6000});
const harmony=(await snap()).state.recent.filter(e=>Math.abs(e.t-9.36)<.001);
findings.music={soundOn:true,firstChangedBeat:4.96,harmony};
await p.click('a[data-scene="type"]');await seek('type',0);await drag([565,257],[685,257],'拖长上横端点');
const last=await snap();check(last.state.word==='末'&&last.state.v>.95,'upper horizontal right');
await drag([685,257],[565,257],'还原横画字形');const first=await snap();check(first.state.word==='未'&&first.state.v<-.95,'upper horizontal left');
await p.keyboard.press('2');check((await snap()).state.word==='末','keyboard glyph');
await seek('type',3.54);const middle=await snap();check(middle.state.word==='等长'&&middle.state.w1===middle.state.w2,'equal widths');
findings.type={dragForward:last.state.word,dragBack:first.state.word,equal:middle.state.w1};
await writeFile(file,JSON.stringify(findings,null,2));console.log(findings);
