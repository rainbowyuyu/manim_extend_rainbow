const task=await taskSpace(96),p=task.page('p1');
console.log(await p.evaluate(()=>({state:PocketPlayer.inspect(),hash:location.hash,focus:document.activeElement.id,signal:document.querySelector('#status').textContent})));
await p.evaluate(()=>PocketPlayer.seek('rail',3.5));
console.log('paused',await p.evaluate(()=>PocketPlayer.inspect()));
await p.focus('canvas');await p.keyboard.press('ArrowUp');
console.log('key',await p.evaluate(()=>({state:PocketPlayer.inspect(),signal:document.querySelector('#status').textContent})));
