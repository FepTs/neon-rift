// 比较两个源码目录。仅在测试页面固定时钟、随机数和输入。
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const root=path.resolve(import.meta.dirname,'..');
const {chromium}=await import(pathToFileURL(process.env.RIFT_PLAYWRIGHT||path.join(os.tmpdir(),'rift-qa-deps/node_modules/playwright-core/index.mjs')));
const browser=await chromium.launch({executablePath:process.env.RIFT_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--disable-gpu','--allow-file-access-from-files']});
const hooks=`
window.replay=async()=>{
  const frames=[];
  async function capture(scene,tick){
    render();
    const bytes=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    const pixels=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('.');
    frames.push({scene,tick,state,player:[p.x,p.y,p.hp,p.damage,p.dashCharges],kills:run.kills,total:run.range?.total,
      targets:enemies.map(e=>[e.x,e.y,e.hp]),shots:[...bullets,...hostile].map(b=>[b.x,b.y,b.life]),pixels});
  }
  resize();
  for(const [cls,weapons] of Object.entries(D.arsenal))for(const weapon of weapons){
    endDeveloperTest();loadout.classId=cls;loadout.weapons[cls]=weapon.id;
    openRange(-1,'dense',false,true);
    for(let i=1;i<=360;i++){
      if(i===140){keys.add('KeyD');dash();}
      if(i===165)keys.clear();
      visualTime+=1/120;update(1/120);
      if(i%2===0)updateEffects(1/60);
      if(i===96||i===152||i===360)await capture(cls+'/'+weapon.id,i);
    }
  }
  for(const kinds of [['medic','medic','lucky'],['lucky','medic','lucky','lucky','lance','normal','gun','mortar','orbit','guard']]){
    p.companions=kinds.map(kind=>({kind,timer:0,hits:{}}));
    await capture('companions',kinds.length);
  }
  for(const sector of [6,10]){
    startFinalBossTest('blade',sector);state='playing';roomIntro=null;run.introPending=false;
    p.invuln=1e9;
    for(let i=1;i<=600;i++){
      visualTime+=1/120;update(1/120);
      if(i%2===0)updateEffects(1/60);
      if(i%200===0)await capture('boss/'+sector,i);
    }
  }
  return frames;
};
`;
async function replay(dir){
  const page=await browser.newPage({viewport:{width:960,height:600}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    let seed=777;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    Date.now=()=>1700000000000;
    performance.now=()=>500;
  });
  const source=fs.readFileSync(path.join(dir,'src/game.js'),'utf8').replace('menu();if(store.message)',hooks+'menu();if(store.message)').replaceAll('requestAnimationFrame(frame)','void 0');
  await page.route('**/src/game.js',r=>r.fulfill({contentType:'text/javascript',body:source}));
  await page.goto(pathToFileURL(path.join(dir,'index.html')).href);
  assert.deepEqual(errors,[]);
  const frames=await page.evaluate(()=>window.replay());
  await page.close();
  assert.deepEqual(errors,[]);
  return frames;
}
try{
  const before=await replay(process.argv[2]||root),after=await replay(process.argv[3]||root);
  assert.equal(after.length,35);
  for(let i=0;i<after.length;i++)assert.deepEqual(after[i],before[i],after[i].scene+' frame '+after[i].tick);
  console.log('PASS: 35 combat snapshots and pixel hashes');
}finally{await browser.close();}
