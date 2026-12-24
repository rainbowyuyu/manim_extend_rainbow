const task=await taskSpace("Emil 交互短片实操与播放");
const page=task.page("p1");
await page.goto("file:///D:/python_project/manim_extend_rainbow/examples/emil-interaction-studies/source/index.html");
await page.waitForFunction(()=>Boolean(window.StudyPlayer),undefined,{timeout:8000});
await page.evaluate(async()=>{await StudyPlayer.ready;StudyPlayer.seek('ridge',2.15);});
console.log({taskSpaceId:task.spaceId,page:page.label,snapshot:await page.snapshot()});
console.log(await page.screenshot({path:"D:/python_project/manim_extend_rainbow/examples/emil-interaction-studies/work/ridge-ego.jpg"}));
