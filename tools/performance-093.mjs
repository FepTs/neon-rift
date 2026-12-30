/* Reproducible browser stress sample; set RIFT_PLAYWRIGHT to playwright-core's index.mjs. */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
const root=path.resolve(import.meta.dirname,'..');
const mod=process.env.RIFT_PLAYWRIGHT||path.join(os.tmpdir(),'rift-qa-deps/node_modules/playwright-core/index.mjs');
const {chromium}=await import(pathToFileURL(mod));
const browser=await chromium.launch({executablePath:process.env.RIFT_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-gpu','--allow-file-access-from-files']});
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
const hooks=`
  window.__perf093={
    init(count,mobs){
      startFinalBossTest();state='playing';roomIntro=null;run.introPending=false;run.spawnTimer=1e9;run.quota=1e9;run.bossSpawned=true;run.upgradeQueue=[];pendingLevels=0;
      $('overlay').innerHTML='';obstacles=[];hostile=[];enemies=[];p.invuln=1e9;p.shotTimer=1e9;p.hp=p.maxHp=1e9;p.r*=D.finalWingmen.scale;run.finalWingmen=true;run.wingmanTimer=0;
      const boss=spawnEnemy('boss',W/2,TOP+120);Object.assign(boss,{age:1,spellDone:true,phase:3,tempo:'pressure',tempoTime:1e9,pressurePattern:'wave',pressureWaveCd:1e9,specialTimer:1e9,timer:1e9});
      for(let i=0;i<mobs;i++){const e=spawnEnemy(['seeker','shooter','brute','weaver'][i%4],100+(i%10)*120,TOP+80+Math.floor(i/10)*90);e.age=1;e.hp=e.maxHp=1e9;e.timer=1e9;}
      for(let i=0;i<count;i++)hostile.push({x:100+(i*73)%1240,y:TOP+60+(i*47)%400,vx:i%2?24:-24,vy:i%3?18:-18,r:4,life:1e6,color:i%2?'#ffabc8':'#c6a8ff',damage:0,cause:'压力测试'});
      resize();
    },
    step(){const t=performance.now();update(1/120);update(1/120);render();return {cost:performance.now()-t,count:hostile.length,state};},
    runPattern(id){
      this.init(0,0);
      const pattern={pattern:id,time:0,tick:0,burst:0};
      for(let i=0;i<240;i++){
        pattern.time+=1/120;
        advanceBossPattern(enemies[0],pattern,1/120);
      }
      return {pattern:id,bullets:hostile.length,bursts:pattern.burst};
    },
    menu, get state(){return state;}
  };
`;
const source=fs.readFileSync(path.join(root,'src/game.js'),'utf8').replaceAll('requestAnimationFrame(frame);','').replace('  menu();if(store.message)',hooks+'  menu();if(store.message)');
await page.route('**/src/game.js',r=>r.fulfill({contentType:'text/javascript',body:source}));
await page.goto(pathToFileURL(path.join(root,'index.html')).href);await page.waitForFunction(()=>window.__perf093);
const checks=[];
for(const id of ['spiral','rings','crossfire']){
  const check=await page.evaluate(id=>__perf093.runPattern(id),id);
  if(check.bursts<3||check.bullets<30)throw Error('Pattern failed: '+JSON.stringify(check));
  checks.push(check);
}
const results=[];
for(const [name,count,mobs] of [['首领空场',0,0],['普通弹幕',300,0],['密集弹幕',1000,0],['高密弹幕',2000,0],['极限混合',2600,30]]){
  await page.evaluate(([n,m])=>__perf093.init(n,m),[count,mobs]);
  results.push(await page.evaluate(async name=>{const samples=[],intervals=[],counts=[];let last=0;for(let i=0;i<150;i++){const stamp=await new Promise(requestAnimationFrame);if(i>=30&&last)intervals.push(stamp-last);last=stamp;const result=__perf093.step();if(result.state!=='playing')throw Error('unexpected state '+result.state);if(i>=30){samples.push(result.cost);counts.push(result.count);}}samples.sort((a,b)=>a-b);intervals.sort((a,b)=>a-b);return {name,minBullets:Math.min(...counts),maxBullets:Math.max(...counts),meanMs:samples.reduce((a,b)=>a+b,0)/samples.length,p95Ms:samples[Math.floor(samples.length*.95)],rafFps:1000/(intervals.reduce((a,b)=>a+b,0)/intervals.length),rafP95Ms:intervals[Math.floor(intervals.length*.95)]};},name));
}
const report={date:new Date().toISOString(),browser:await browser.version(),viewport:'1440x900 @1x',mode:'headless Edge, GPU disabled; moving projectiles; 120 samples per scenario after warmup; 2 simulation steps plus render per animation frame',checks,results,errors};
for(let i=0;i<results.length;i++)if(results[i].minBullets<([0,300,1000,2000,2600][i]*.9))throw Error('Stress scenario lost its projectile population: '+JSON.stringify(results[i]));
if(errors.length)throw Error(errors.join("\n"));console.log(JSON.stringify(report,null,2));await browser.close();
