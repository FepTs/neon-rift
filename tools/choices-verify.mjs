import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
const root = path.resolve(import.meta.dirname, '..');
const { chromium } = await import(
  pathToFileURL(process.env.RIFT_PLAYWRIGHT || path.join(os.tmpdir(), 'rift-qa-deps/node_modules/playwright-core/index.mjs'))
);
const browser = await chromium.launch({
  executablePath: process.env.RIFT_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  args: ['--disable-gpu', '--allow-file-access-from-files']
});
import assert from 'node:assert/strict';
const page = await browser.newPage({viewport:{width:390,height:844}});
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.setDefaultTimeout(4000);
const hooks = `
window.beginChoices=()=>start('CHOICES','mage','standard');
window.selected=()=>upgradeOptions.findIndex(u=>run.upgrades[u.id]);
`;
const source = fs.readFileSync(path.join(root,'src/game.js'),'utf8')
  .replace('menu();if(store.message)',hooks+'menu();if(store.message)')
  .replaceAll('requestAnimationFrame(frame)','void 0');
await page.route('**/src/game.js',r=>r.fulfill({contentType:'text/javascript',body:source}));
async function settings(){
  await page.click('#settingsOpen');
  await page.click('#bindingsBtn');
}
async function check(i, key, labels){
  await page.reload();
  await page.evaluate(()=>beginChoices());
  assert.deepEqual(await page.locator('.card .number').allTextContents(),labels);
  await page.waitForTimeout(450);
  if(labels[0]==='Q'){
    await page.keyboard.press(String(i+1));
    assert.equal(await page.evaluate(()=>selected()),-1);
  }
  await page.keyboard.press(key);
  assert.equal(await page.evaluate(()=>selected()),i);
}
try{
  await page.goto(pathToFileURL(path.join(root,'index.html')).href);
  await settings();
  await page.click('[data-binding=pick1]');
  await page.keyboard.press('w');
  assert.match(await page.innerText('#bindingHint'),/已用于/);
  await page.keyboard.press('q');
  await page.click('[data-binding=pick2]');
  await page.keyboard.press('Numpad8');
  await page.click('[data-binding=pick3]');
  await page.keyboard.press('Enter');
  for(const [i,key] of ['q','8','Enter'].entries()) await check(i,key,['Q','8','Enter']);
  await page.reload();
  await settings();
  await page.click('#resetBindings');
  await check(1,'Numpad2',['1','2','3']);
  assert.deepEqual(errors,[]);
  console.log('Choice bindings passed');
}finally{await browser.close()}
