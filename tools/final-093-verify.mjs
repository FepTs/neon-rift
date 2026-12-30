/* Browser integration checks for the final encounter; set RIFT_PLAYWRIGHT if needed. */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const root=path.resolve(import.meta.dirname,'..');
const dep=process.env.RIFT_PLAYWRIGHT||path.join(os.tmpdir(),'rift-qa-deps/node_modules/playwright-core/index.mjs');
const {chromium}=await import(pathToFileURL(dep));
const browser=await chromium.launch({executablePath:process.env.RIFT_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-gpu','--allow-file-access-from-files']});
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));
const hooks=`
  window.__final093={
    start:startFinalBossTest,
    snapshot(){const b=enemies.find(e=>e.colossus);return {state,r:p?.r,visual:avatarScale(),speed:p?.speed,time:run?.time,reveal:bossReveal?.elapsed,base:bossReveal?.baseRadius,wingmen:run?.finalWingmen,shots:bullets.filter(b=>b.wingman).length,bossHp:b?.hp,bossCount:enemies.filter(e=>e.colossus).length};},
    force(phase,roll){const savedRng=rng,savedHostile=hostile;let n=0;rng=()=>Array.isArray(roll)?roll[Math.min(n++,roll.length-1)]:roll;hostile=[];const e={x:W/2,y:TOP+120,colossus:true,spellDone:phase===2,specialTimer:0,specialCount:0};try{updateFinalMechanics(e,.01);const pattern=e.patternSpecial?.pattern;updateFinalMechanics(e,.02);const count=hostile.length;for(let i=0;i<600&&e.patternSpecial;i++)updateFinalMechanics(e,.01);return {pattern,count,ended:!e.patternSpecial};}finally{rng=savedRng;hostile=savedHostile;}},
    wingClasses(){const oldClass=p.classId,oldBullets=bullets,oldTimer=run.wingmanTimer;try{return ['mage','blade','warden'].map(id=>{p.classId=id;bullets=[];run.wingmanTimer=0;updateFinalWingmen(.01);return {id,count:bullets.length,damage:bullets.map(b=>b.damage)};});}finally{p.classId=oldClass;bullets=oldBullets;run.wingmanTimer=oldTimer;}},
    skip(){if(state==='intro')skipRoomIntro();else if(state==='boss-reveal')finishFinalReveal();}
  };
`;
const source=fs.readFileSync(path.join(root,'src/game.js'),'utf8').replace('  menu();if(store.message)',hooks+'  menu();if(store.message)');
await page.route('**/src/game.js',r=>r.fulfill({contentType:'text/javascript',body:source}));
await page.goto(pathToFileURL(path.join(root,'index.html')).href);await page.waitForFunction(()=>window.__final093);
await page.evaluate(()=>__final093.start());await page.waitForFunction(()=>__final093.snapshot().state==='intro');await page.evaluate(()=>__final093.skip());
await page.waitForFunction(()=>__final093.snapshot().state==='boss-reveal');const first=await page.evaluate(()=>__final093.snapshot());assert.equal(first.bossCount,1);assert.equal(first.base,11);assert.ok(first.r>first.base*.9);assert.equal(first.time,0);
await page.screenshot({path:path.join(os.tmpdir(),'rift-final-reveal-start.png')});
await page.waitForFunction(()=>__final093.snapshot().state==='playing');const end=await page.evaluate(()=>__final093.snapshot());assert.ok(Math.abs(end.r-first.base*.5)<1e-6);assert.ok(Math.abs(end.visual-.4)<1e-6);assert.equal(end.r,5.5);assert.equal(end.speed,first.speed);assert.equal(end.bossCount,1);assert.equal(end.wingmen,true);
await page.screenshot({path:path.join(os.tmpdir(),'rift-final-reveal-end.png')});
await page.waitForTimeout(1600);const firing=await page.evaluate(()=>__final093.snapshot());assert.ok(firing.bossHp<end.bossHp,'wingmen damage distant boss');
const classes=await page.evaluate(()=>__final093.wingClasses());assert.ok(classes.every(c=>c.count===2&&c.damage.every(n=>n>0)));
for(const [phase,roll,expected] of [[1,0,'spiral'],[2,0,'rings'],[2,[.1,.9],'spiral']]){const result=await page.evaluate(([a,b])=>__final093.force(a,b),[phase,roll]);assert.equal(result.pattern,expected);assert.ok(result.count>0);assert.equal(result.ended,true);}
const notTriggered=await page.evaluate(()=>__final093.force(1,.9));assert.equal(notTriggered.pattern,undefined);
await page.evaluate(()=>__final093.start());await page.waitForFunction(()=>__final093.snapshot().state==='intro');await page.evaluate(()=>__final093.skip());await page.waitForFunction(()=>__final093.snapshot().state==='boss-reveal');const beforeSkip=await page.evaluate(()=>__final093.snapshot());await page.keyboard.press('Space');const skipped=await page.evaluate(()=>__final093.snapshot());assert.equal(skipped.state,'playing');assert.ok(Math.abs(skipped.r-beforeSkip.base*.5)<1e-6);assert.equal(skipped.speed,beforeSkip.speed);assert.equal(skipped.bossCount,1);
assert.deepEqual(errors,[]);console.log(JSON.stringify({first,end,firing,checks:'reveal, size, speed, boss count, wingman damage and stage patterns passed',errors},null,2));await browser.close();
