const task=await taskSpace('口袋里的四件仪器 · 交互与声音');
const p=task.page('p1');
await p.goto('file:///D:/python_project/manim_extend_rainbow/examples/emil-pocket-instruments/source/index.html');
await p.waitForFunction(()=>window.PocketPlayer&&document.querySelector('[aria-current="page"]'));
console.log({space:task.spaceId,page:p.label});
console.log(await p.snapshot());
