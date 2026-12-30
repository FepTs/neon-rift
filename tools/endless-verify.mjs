import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.RIFT_PLAYWRIGHT));
const root=path.resolve(import.meta.dirname,'..');
const browser=await chromium.launch({executablePath:process.env.RIFT_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
try {
  const page=await browser.newPage({viewport:{width:1280,height:780}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.join(root,'index.html')).href);
  await page.waitForSelector('#endlessBtn');
  const save=()=>page.evaluate(()=>localStorage.getItem('neon-rift-v2'));
  const before=await save();
  await page.click('#endlessBtn');
  await page.click('.front-menu .primary');
  await page.keyboard.down('d');
  await page.waitForTimeout(500);
  await page.keyboard.press('Space');
  await page.keyboard.up('d');
  await page.keyboard.press('j');
  await page.keyboard.press('Escape');
  await page.click('.front-back');
  await page.waitForSelector('#endlessBtn');
  assert.equal(await save(),before);
  const audit=await page.evaluate(source=>{
    const {seeded}=createRiftProgression({},{}),rng=seeded('SPAWN');
    const env=RiftData.environments,field=createRiftBattlefield(RiftData.battlefield,rng);
    const bounds={left:45,right:1395,top:100,bottom:680},pilot={x:720,y:390};
    const edges={},modes={stable:0,collapse:0,pulse:0};
    for(const kind of ['turret','seeker']){
      edges[kind]=0;
      for(let n=0;n<10000;n++){
        modes[field.chooseMode()]++;
        const pt=field.spawnPoint(bounds,kind,20,pilot,[],[],true);
        if(Math.hypot(pt.x-pilot.x,pt.y-pilot.y)<=260)throw Error('unsafe spawn');
        if(Math.min(pt.x-65,1375-pt.x,pt.y-120,660-pt.y)<=60)edges[kind]++;
      }
    }
    // 仅向测试副本注入加速模拟，不在发行脚本中暴露调试接口。
    const create=Function(source.replace('window.createRiftEndless =','return ').replace(
      'return {frame,key,pause};',`
      w=1150;h=720;show('play');key('KeyD',true);
      let maxFoes=0,maxShots=0,maxUsed=0;
      const seen=new Set(),initial=JSON.stringify(area.node);
      for(let n=0;n<18000;n++){
        p.hp=p.max;
        if(n%105===0)key('Space',true);
        if(n%360===0)key('KeyJ',true);
        if(n===9000)key('KeyD',false);
        if(mode==='upgrade')pick(0);
        update(1/60);
        seen.add(area.type);
        maxFoes=Math.max(maxFoes,foes.length);
        maxShots=Math.max(maxShots,shots.length);
        maxUsed=Math.max(maxUsed,used.size);
        if(chunks.size!==9||gems.length>180||foes.length>120||shots.length>260)throw Error('unbounded');
      }
      p.x=p.y=0;explore();
      if(JSON.stringify(area.node)!==initial)throw Error('map changed');
      show('over');dialog.querySelector('.primary').click();
      if(time||kills||level!==1||p.hp!==cls.hp||mode!=='play')throw Error('restart');
      return {classId,maxFoes,maxShots,maxUsed,regions:seen.size};`))();
    const runs=['mage','blade','warden'].map(classId=>create({overlay:document.createElement('div'),classId,seed:'TEST',seeded,bindingLabel:k=>k,sfx(){},exit(){}}));
    return {runs,modes,edges,weights:env.map(o=>o.weight),speed:env[3].speed};
  },fs.readFileSync(path.join(root,'src/endless.js'),'utf8'));
  console.log(audit);
  assert.deepEqual(audit.weights,[13,2,2,3]);
  assert.equal(audit.speed,.85);
  for(const [kind,n] of Object.entries(audit.edges))assert.ok(Math.abs(n-(kind==='turret'?6500:8000))<200);
  for(const [kind,n] of Object.entries(audit.modes))assert.ok(Math.abs(n-(kind==='stable'?14000:3000))<300);
  assert.ok(audit.runs.every(r=>r.regions===4));
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
