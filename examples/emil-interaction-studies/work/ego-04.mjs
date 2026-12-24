const entries = await listTaskSpaces();
const entry = entries.find(item => item.id === 92);
if (!entry || entry.ownership !== "agent") throw Error("Space 92 has changed: " + JSON.stringify(entry));
const task = await taskSpace(92);
const page = task.page("p1");
const url = "file:///D:/python_project/manim_extend_rainbow/examples/emil-interaction-studies/work/export-check/source/index.html";
await page.goto(url);
await page.waitForFunction(() => !!window.StudyPlayer, undefined, {timeout:10000});
const result = await page.evaluate(async () => {
  await StudyPlayer.ready;
  const clips = [["ridge", 2.20], ["archive", 1.20], ["press", 4.70]].map(([id, t]) => {
    StudyPlayer.seek(id, t);
    const s = StudyPlayer.inspect();
    const measured = id === "ridge" ? s.height : id === "archive" ? s.poses[1].f : s.struck;
    if (s.scene !== id || s.t !== t || !Number.isFinite(measured)) throw Error("Invalid scene " + id);
    return {scene: s.scene, seconds: s.t, measured};
  });
  const resources = performance.getEntriesByType("resource").map(resource => resource.name);
  const external = resources.filter(name => /^https?:/.test(name));
  if (location.protocol !== "file:" || !document.querySelector("#error").hidden || external.length) {
    throw Error("Incomplete offline playback: " + external.join(", "));
  }
  return {clips, localResources: resources.length, externalResources: external.length};
});
console.log(result);
