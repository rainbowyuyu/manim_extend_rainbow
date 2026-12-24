const task=await taskSpace(96),p=task.page('p1');
const {writeFile}=await import('node:fs/promises');
await p.reload();await p.waitForFunction(()=>window.PocketPlayer&&document.querySelector('[aria-current="page"]'));
const results={};
const inspect=()=>p.evaluate(()=>PocketPlayer.inspect());
async function go(id,t){
  await p.click('a[data-scene="'+id+'"]');
  await p.waitForFunction(id=>PocketPlayer.inspect().scene===id&&location.hash==='#'+id,id);
  await p.evaluate(([id,t])=>{PocketPlayer.seek(id,t);},[id,t]);
}
async function xy(x,y){return p.evaluate(([x,y])=>{const r=document.querySelector('canvas').getBoundingClientRect();return [r.left+x*r.width/1280,r.top+y*r.height/720];},[x,y]);}
async function drag(from,to){
  const a=await xy(...from),b=await xy(...to);
  await p.mouse.move(...a,{label:'抓住画面主体'});await p.mouse.down();await p.mouse.move(...b,{steps:4,label:'拖至新位置'});await p.mouse.up();
}
function ok(v,msg){if(!v)throw Error(msg);}
await go('eclipse',0);await drag([491,289],[796,338]);
const total=(await inspect()).state;ok(total.total&&total.covered===1,'totality');
await drag([total.x,total.y],[830,339]);const partial=(await inspect()).state;ok(partial.phase==='偏食','partial');
results.eclipse={total:total.covered,partial:partial.covered};console.log('eclipse OK');
await go('rail',3.5);await p.focus('canvas');await p.keyboard.press('ArrowUp');
const lock=(await inspect()).state;ok(lock.active===1&&lock.request===0&&lock.pending,'switch lock '+JSON.stringify(lock));
await p.waitForFunction(()=>PocketPlayer.inspect().t>=4.30);const free=(await inspect()).state;
ok(free.active===0&&free.trains.find(v=>v.i===0)?.route===1,'switch tail');
await go('rail',9.05);const next=(await inspect()).state.trains.find(v=>v.i===1);ok(next.route===0,'second destination');
await go('rail',1.1);await drag([982,647],[1096,647]);ok((await inspect()).state.request===1,'drag lever');
results.rail={held:lock.active,requested:lock.request,released:free.active,first:free.trains[0].route,second:next.route};console.log('rail OK');
await go('music',3.54);await p.click('#sound');ok((await inspect()).soundOn,'unlock');
await p.mouse.click(...await xy(929,565),{label:'在第四格打孔'});
ok((await inspect()).state.board[3][0],'paper punch');
await p.waitForFunction(()=>PocketPlayer.inspect().state.recent.some(e=>e.row===0&&Math.abs(e.t-4.96)<.001));
await go('music',6.70);await p.mouse.click(...await xy(1073,657),{label:'在第七格加和声'});
await p.waitForFunction(()=>PocketPlayer.inspect().state.recent.filter(e=>Math.abs(e.t-9.36)<.001).length===2,undefined,{timeout:6000});
results.music={newNote:4.96,chord:(await inspect()).state.recent.filter(e=>Math.abs(e.t-9.36)<.001)};console.log('music OK');
await go('type',0);await drag([565,257],[685,257]);const forward=(await inspect()).state;
ok(forward.word==='末'&&forward.v>.95,'forward glyph');
await drag([685,257],[565,257]);const back=(await inspect()).state;ok(back.word==='未'&&back.v<-.94,'return glyph');
await p.keyboard.press('2');ok((await inspect()).state.word==='末','glyph key');
await go('type',3.54);const eq=(await inspect()).state;ok(eq.word==='等长'&&eq.w1===eq.w2,'equal widths');
results.type={forward:forward.word,back:back.word,equalWidth:2*eq.w1};console.log('type OK');
await writeFile('E:/Rainbow-Output/emil-pocket-instruments/tmp/ego-events.json',JSON.stringify(results,null,2));
console.log(results);
