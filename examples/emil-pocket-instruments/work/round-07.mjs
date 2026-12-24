const task = await taskSpace(96);
const page = task.page('p1');
const exported = 'file:///E:/Rainbow-Output/emil-pocket-instruments/tmp/library-playback-01/source/index.html#music';
const original = 'file:///D:/python_project/manim_extend_rainbow/examples/emil-pocket-instruments/source/index.html#music';
await page.goto(exported);
await page.waitForFunction(() => Promise.resolve(window.PocketPlayer?.ready).then(value => value === true));
const result = await page.evaluate(async () => {
  const { recent } = PocketPlayer.seek('music', 9.36);
  const iconState = await Promise.all([...document.querySelectorAll('button img')].map(async img => {
    await img.decode();
    return img.naturalWidth > 0;
  }));
  return {
    scene: PocketPlayer.inspect().scene,
    pitches: recent.filter(note => Math.abs(note.t - 9.36) < .001).map(note => PocketModel.noteNames[note.row]),
    icons: iconState.every(Boolean)
  };
});
if (result.scene !== 'music' || result.pitches.join(',') !== 'E5,G4' || !result.icons) {
  throw Error(JSON.stringify(result));
}
await page.goto(original);
await page.waitForFunction(() => Promise.resolve(window.PocketPlayer?.ready).then(value => value === true));
await page.evaluate(() => PocketPlayer.seek('music', 0));
console.log(result);
await task.finish({ keep: ['p1'] });
