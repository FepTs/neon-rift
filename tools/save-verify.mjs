import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

const mod=process.env.RIFT_PLAYWRIGHT||path.join(os.tmpdir(),'rift-qa-deps/node_modules/playwright-core/index.mjs');
const {chromium}=await import(pathToFileURL(mod));
const browser=await chromium.launch({executablePath:process.env.RIFT_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
const url=pathToFileURL(path.resolve(import.meta.dirname,'../index.html')).href;
const upload=(page,buffer)=>page.setInputFiles('#importFile',{name:'test.json',mimeType:'application/json',buffer});
try{
  const page=await browser.newPage();
  await page.goto(url);
  await page.click('#settingsOpen');
  const legacy=await page.evaluate(()=>{
    const data=structuredClone(RiftStore.data);
    data.demoRevision=7;
    data.wallet=12345;
    data.achievements=['first'];
    const {actives,passive,modules}=data.loadout;
    const upgrades=RiftData.upgrades.slice(0,48).map(u=>({id:u.id,name:u.name,desc:u.desc||u.text||'',level:1}));
    const build={weapon:'standard',actives,passive,modules,talents:data.talents,level:49,order:upgrades.map(u=>u.id)};
    data.history=Array.from({length:20},(_,i)=>({classId:'mage',difficulty:'standard',won:i%2===0,build,upgrades,seed:String(i)}));
    return data;
  });
  const original=Buffer.from(JSON.stringify(legacy,null,2));
  assert.ok(original.length>200000);
  const migrated=await page.evaluate(raw=>{
    const h=raw.history[0];
    h.build.order=['damage','@crown','rate'];
    h.upgrades=[{id:'damage',level:2},{id:'rate',level:1}];
    return RiftStore.validate(raw,true).history[0].build.order;
  },legacy);
  assert.deepEqual(migrated,['damage','@crown','rate','damage']);
  await upload(page,original);
  // 已解锁的初光补发 10，旧胜局还原“裂隙归航”精进奖励 20。
  await page.waitForFunction(()=>RiftStore.data.wallet===12375);
  assert.equal(await page.evaluate(()=>RiftStore.data.totalEarned),30);
  const [download]=await Promise.all([page.waitForEvent('download'),page.click('#exportBtn')]);
  const compact=fs.readFileSync(await download.path());
  const next=JSON.parse(compact);
  assert.ok(compact.length<original.length/2);
  assert.ok(next.history.every(h=>!('upgrades' in h)));
  assert.deepEqual(next.history[0].build.order,legacy.history[0].build.order);
  await page.reload();
  assert.equal(await page.evaluate(()=>RiftStore.data.wallet),12375);
  const other=await browser.newPage();
  await other.goto(url);
  assert.equal(await other.evaluate(()=>RiftStore.data.wallet),0);
  await other.click('#settingsOpen');
  await upload(other,Buffer.from(JSON.stringify({...next,archive:{}})));
  await other.waitForFunction(()=>document.querySelector('#toast').textContent.includes('导入失败'));
  assert.equal(await other.evaluate(()=>RiftStore.data.wallet),0);
  await upload(other,compact);
  await other.waitForFunction(()=>document.querySelector('#toast').textContent.includes('存档已导入'));
  assert.equal(await other.evaluate(()=>JSON.parse(localStorage.getItem('neon-rift-v2-backup')).wallet),0);
  await other.reload();
  assert.deepEqual(await other.evaluate(()=>RiftStore.data.history),next.history);
  assert.equal(await other.evaluate(()=>RiftStore.data.wallet),12375);
  console.log({oldBytes:original.length,newBytes:compact.length,roundTrip:true,isolated:true});
}finally{await browser.close();}
