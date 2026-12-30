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

const hooks=`
window.zoneCheck=()=>enemyZones.some(z=>z.type===run.effectTest);
window.stepBack=()=>{p.x-=120};
window.effectQA=()=>({
  x:p.x,
  cls:p.classId, weapon:p.weaponId, id:run.effectTest,
  valid:run.effectTest==='control'||run.upgrades[run.effectTest]===1,
  targets:enemies.length, mode:rangePlan.mode,
  moving:enemies.every(e=>Number.isFinite(e.x+e.y)),
  order:rangePlan.order
});
`;
const source=fs.readFileSync(path.join(root,'src/game.js'),'utf8')
  .replace('menu();if(store.message)',hooks+'menu();if(store.message)');
await page.route('**/src/game.js',r=>r.fulfill({contentType:'text/javascript',body:source}));
const click=id=>page.click('#'+id);
const check=async()=>{
  const info=await page.evaluate(()=>effectQA());
  assert.ok(info.valid&&info.moving,JSON.stringify(info));
  assert.equal(info.targets,info.mode==='single'?1:25);
  return info;
};
try{
  await page.goto(pathToFileURL(path.join(root,'index.html')).href);
  for(const width of [360,390,1440]){
    await page.setViewportSize({width,height:844});
    const [a,b]=await Promise.all(['#rangeOpen','#settingsOpen'].map(s=>page.locator(s).boundingBox()));
    assert.ok(a.x>=0&&a.x+a.width<=b.x&&Math.abs(a.y-b.y)<2&&b.x+b.width<=width+1,JSON.stringify({width,a,b}));
  }
  await page.setViewportSize({width:390,height:844});
  await click('rangeOpen');
  await click('rangeBack');
  await click('settingsOpen');
  assert.equal(await page.locator('#rangeOpen').count(),0);
  const profile=await page.evaluate(()=>JSON.stringify(RiftStore.data));
  await click('developerTests');
  assert.equal(await page.locator('#rangeOpen').count(),0);
  await click('beamPreview');
  await page.waitForFunction(()=>zoneCheck());
  await page.waitForTimeout(1300);
  await click('rangeEdit');
  await page.waitForFunction(()=>zoneCheck());
  await click('rangeExit');
  const cards=page.locator('[data-preview]');
  const count=await cards.count();
  assert.ok(count>=10);
  for(let i=0;i<count;i++){
    await cards.nth(i).click();
    const before=await check();
    if(i===0){
      await page.waitForFunction(()=>/^\d+ FPS$/.test(document.getElementById('previewFps').textContent));
      assert.ok(await page.evaluate(()=>document.getElementById('rangeHud').getBoundingClientRect().right<=innerWidth+1));
      await click('rangeToggle');
      assert.equal((await check()).mode,'moving');
      await click('rangeToggle');
      assert.equal((await check()).mode,'single');
      await click('rangeReset');
      assert.equal((await check()).mode,'single');
      await page.setViewportSize({width:1440,height:900});
    }
    if(i===0)await page.evaluate(()=>stepBack());
    await click('rangeEdit');
    const ref=await check();
    if(i===0)assert.equal(ref.x,before.x-120);
    assert.notEqual(before.id,ref.id);
    if(ref.id!=='control')await click('rangeEdit');
    assert.equal((await check()).id,'control');
    await click('rangeEdit');
    assert.equal((await check()).id,before.id);
    await click('rangeExit');
    assert.equal(await page.evaluate(()=>JSON.stringify(RiftStore.data)),profile);
  }
  await click('sheetBack');
  await click('sheetBack');
  await click('rangeOpen');
  await click('rangeStart');
  await click('rangeExit');
  assert.ok(await page.isVisible('#rangeOpen'));
  assert.deepEqual(errors,[]);
  console.log('PASS',count,'previews, comparisons, controls, FPS, menu navigation and save isolation');
}finally{await browser.close()}
