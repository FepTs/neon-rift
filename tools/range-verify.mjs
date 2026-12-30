/* 无头浏览器使用独立存储，页面路由中的测试钩子不写入游戏源文件。 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const root=path.resolve(import.meta.dirname,'..');
const {chromium}=await import(pathToFileURL(process.env.RIFT_PLAYWRIGHT||path.join(os.tmpdir(),'rift-qa-deps/node_modules/playwright-core/index.mjs')));
const browser=await chromium.launch({executablePath:process.env.RIFT_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--allow-file-access-from-files']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(4000);
  const hooks=`window.rangeQA={
    record(won){
      loadout.classId='mage';loadout.weapons.mage='sniper';
      store.data.unlocks.push('weapons:mage:sniper');store.data.talents.edge=1;
      start('TEST-'+won,'mage','standard');
      for(const id of ['damage','criticalDiscipline','damage','dashStock'])applyUpgrade(D.upgrades.find(u=>u.id===id));
      const relic=D.relics.find(r=>r.id==='crown');relic.apply(p,run,()=>.5);run.buildOrder.push('@crown');run.relics.push('crown');
      const result={damage:p.damage,crown:p.crownCompanionCard};
      finish(won);menu();return result;
    },
    legacy(){
      const copy=structuredClone(store.data.history[0]);copy.upgrades=historyUpgrades(copy);delete copy.build;copy.seed='LEGACY';
      const oldBlade=structuredClone(store.data.history[0]);
      oldBlade.classId='blade';oldBlade.build.weapon='special';
      oldBlade.build.order=['bloodReserve','skill','skill','skill','shieldRetaliate','quakeReach','quakeReach','quakeReach','quakeEcho','damage'];
      store.data.history.push(copy,oldBlade);store.data.talents.edge=0;loadout.weapons.mage='standard';store.data.loadout=structuredClone(loadout);store.checkpoint();
    },
    stats(){return {state,weapon:p.weaponId,damage:p.damage,crown:p.crownCompanionCard,counts:run.upgrades,slots:p.dashStockMax,charges:p.dashCharges,
      targets:enemies.length,seconds:run.range?.seconds,total:run.range?.total,kills:run.kills,hp:p.hp,r:p.r}},
    tests(){
      const results=[];
      for(const [cls,weapons] of Object.entries(D.arsenal))for(const weapon of weapons){
        endDeveloperTest();loadout.classId=cls;loadout.weapons[cls]=weapon.id;
        openRange(-1,'single',false,true);
        for(let i=0;i<360;i++)update(1/120);
        results.push([cls,weapon.id,run.range.total]);
      }
      return results;
    },
    hit(){
      run.range=RiftRange.meter();const target=enemies[0];target.hp=35;
      damageEnemy(target,100);const first=run.range.total;run.range.tick(2);damageEnemy(target,65);
      const avg=run.range.average;run.range.tick(4);
      return [first,avg,run.range.dps,target.hp,run.kills];
    }
  };`;
  const source=fs.readFileSync(path.join(root,'src/game.js'),'utf8').replace('  menu();if(store.message)',hooks+'  menu();if(store.message)');
  await page.route('**/src/game.js',r=>r.fulfill({contentType:'text/javascript',body:source}));
  await page.goto(pathToFileURL(path.join(root,'index.html')).href);
  const stats=()=>page.evaluate(()=>rangeQA.stats());
  const expected=await page.evaluate(()=>{rangeQA.record(true);const r=rangeQA.record(false);rangeQA.legacy();return r});
  await page.reload();
  const initial=await page.evaluate(()=>JSON.stringify(RiftStore.data));
  await page.click('#recordsBtn');await page.click('[data-record="0"]');await page.click('#testRecord');
  for(const i of [0,1,2]){
    if(i)await page.selectOption('#rangeSource',String(i));
    const s=await stats();
    assert.equal(s.weapon,'sniper');assert.equal(s.counts.damage,2);assert.equal(s.counts.criticalDiscipline,1);
    if(i!==2){assert.equal(s.damage,expected.damage);assert.equal(s.crown,expected.crown)}
    else assert.match(await page.innerText('.range-hint'),/旧记录/);
  }
  await page.selectOption('#rangeSource','3');
  const restored=await stats();
  assert.equal(restored.weapon,'special');
  assert.deepEqual(restored.counts,{skill:2,quakeReach:2,quakeEcho:1,damage:1});
  await page.selectOption('#rangeSource','-1');
  assert.equal((await stats()).weapon,'standard');
  await page.fill('#rangeSearch','过载核心');
  for(let i=0;i<3;i++)await page.click('[data-add="damage"]');
  assert.ok(await page.isDisabled('[data-add="damage"]'));
  await page.click('[data-remove="damage"]');await page.fill('#rangeSearch','');
  await page.click('[data-add="dashStock"]');await page.click('[data-add="microFrame"]');
  await page.click('[data-mode="dense"]');await page.click('#rangeStart');
  await page.waitForFunction(()=>rangeQA.stats().total>0);
  const s=await stats();assert.equal(s.targets,25);assert.equal(s.charges,2);assert.equal(s.counts.damage,2);assert.ok(Math.abs(s.r-6.6)<.01);
  await page.keyboard.press('Space');await page.waitForTimeout(150);assert.equal((await stats()).charges,1);
  await page.keyboard.press('Escape');const paused=await stats();await page.waitForTimeout(200);assert.deepEqual(await stats(),paused);
  await page.keyboard.press('Escape');await page.click('#rangeToggle');assert.equal((await stats()).targets,1);
  await page.click('#rangeReset');
  assert.deepEqual(await page.evaluate(()=>rangeQA.hit()),[35,50,13,9935,0]);
  await page.click('#rangeEdit');await page.click('#rangeClear');assert.deepEqual((await stats()).counts,{});
  await page.click('#rangeStart');await page.click('#rangeExit');
  assert.equal(await page.evaluate(()=>JSON.stringify(RiftStore.data)),initial);
  const results=await page.evaluate(()=>rangeQA.tests());
  console.log(results);assert.ok(results.every(x=>x[2]>0));assert.deepEqual(errors,[]);
  console.log('PASS: historical builds, legacy saves, editor, DPS, reset, pause, loadout and isolated storage');
}finally{await browser.close()}
