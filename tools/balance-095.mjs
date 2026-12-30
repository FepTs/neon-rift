// 只在独立浏览器页面注入测试入口，走游戏实际的强化筛选、攻击和伤害流程。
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


const cases=[
 ['dashAfterimage','mage','standard','dash'],
 ['perfectRecast','mage','standard','perfect'],
 ['gravityCollapse','mage','standard'],
 ['orbitalReserve','mage','standard'],
 ['forkedReturn','mage','special'],
 ['wheelHold','mage','special'],
 ['gravitySlingshot','mage','sniper'],
 ['delayedExecution','mage','sniper'],
 ['sheathedDraw','blade','standard'],
 ['bladeArchive','blade','standard','cast'],
 ['crossCut','blade','standard'],
 ['faultLines','blade','special'],
 ['rogueBlade','blade','orbit'],
 ['twinOrbits','blade','orbit'],
 ['mirrorPrison','warden','standard','job'],
 ['shardRecovery','warden','standard'],
 ['prismFence','warden','special'],
 ['prismSatellite','warden','laser'],
 ['swarmCarrier','mage','standard','','drone drone drone'],
 ['companionDrop','mage','standard','dash','drone drone'],
 ['timeDebt','mage','standard'],
 ['meteorMark','mage','standard'],
 ['symmetricTwin','mage','standard','extra'],
 ['doubleCast','mage','standard','job'],
 ['gravityCollapse','mage','standard','','rate rate multi'],
 ['gravityCollapse','mage','special'],
 ['orbitalReserve','mage','standard','wave'],
 ['forkedReturn','mage','special','','wheelHold'],
 ['gravitySlingshot','mage','sniper','far'],
 ['sheathedDraw','blade','standard','wave'],
 ['bladeArchive','blade','orbit','cast'],
 ['rogueBlade','blade','orbit','','orbitBlade orbitBlade'],
 ['twinOrbits','blade','orbit','','orbitEdge'],
 ['shardRecovery','warden','standard','collect'],
 ['prismFence','warden','special','sweep'],
 ['meteorMark','mage','standard','','crit crit crit'],
 ['symmetricTwin','blade','standard','extra'],
 ['symmetricTwin','warden','laser','extra'],
 ['doubleCast','blade','standard','job'],
 ['doubleCast','warden','standard','job'],
 ['damage','mage','standard'],
 ['wheelHold','mage','special','apex'],
 ['forkedReturn','mage','special','apex'],
 ['gravitySlingshot','mage','sniper','fixedFar']
];
// --compare 增加旧卡对照和 25 个分散移动靶，统计星轮去程、返程的实际命中与伤害。
const compare = process.argv.includes('--compare');
if (compare) cases.push(
  ["chain","mage","standard"],
  ["multi","mage","standard"],
  ["pierce","mage","standard"],
  ["barrageTempo","mage","standard"],
  ["vulnerability","mage","standard"],
  ["overloadLens","mage","standard"],
  ["allIn","mage","standard"],
  ["clarity","mage","standard"],
  ["wheelReap","mage","special"],
  ["multi","mage","special"],
  ["barrageTempo","mage","special"],
  ["chain","mage","special"],
  ["sniperBlast","mage","sniper"],
  ["pierce","mage","sniper"],
  ["chain","mage","sniper"],
  ["heavy","blade","standard"],
  ["katanaTempo","blade","standard"],
  ["chain","blade","standard"],
  ["heavy","blade","special"],
  ["quakeEcho","blade","special"],
  ["orbitBlade","blade","orbit"],
  ["orbitEdge","blade","orbit"],
  ["mirrorBloom","warden","standard"],
  ["mirrorCapacity","warden","standard"],
  ["mirrorBloom","warden","special"],
  ["mirrorCapacity","warden","special"],
  ["laserHalo","warden","laser"],
  ["mirrorCapacity","warden","laser"],
  ["chain","warden","laser"],
  ["vulnerability","warden","laser"],
  ["overloadLens","warden","laser"],
  ["dashBomb","mage","standard","dash"],
  ["riftShadow","mage","standard","dash"],
  ["dashBlast","mage","standard","dash"],
  ["companionFrenzy","mage","standard","cast","drone drone drone"],
  ["swarmCarrier","mage","standard","cast","drone drone drone"],
  ["dronePower","mage","standard","","drone drone drone"],
  ["vulnerability","warden","standard","collect"],
  ["mirrorBloom","warden","standard","collect"],
  ["chain","mage","standard","","crit crit crit"],
  ["allIn","mage","standard","","crit crit crit"],
  ["vulnerability","blade","standard","cast"],
  ["vulnerability","warden","special","sweep"],
  ["mirrorCapacity","warden","standard","job"],
  ["riftShadow","mage","standard","extra"],
  ["barrageTempo","mage","standard","wave"],
  ["heavy","blade","standard","wave"],
  ["mirrorDash","warden","standard","dash"],
  ["skillEdge","mage","standard","extra"],
  ["skillEdge","blade","standard","cast"],
  ["skillEdge","warden","standard","job"],
  ["extraCD","mage","standard","job"],
  ["extraCD","blade","standard","job"],
  ["extraCD","warden","standard","job"],
  ["dashStock","mage","standard","perfect"],
  ["dronePower","mage","standard","dash","drone drone"],
  ["chain","mage","standard","","rate rate multi"],
  ["wheelReap","mage","special","apex"],
  ["orbitEdge","blade","orbit","","orbitBlade orbitBlade"],
  ["mirrorCapacity","warden","standard","collect"],
  ["mirrorCapacity","warden","special","sweep"],
  ["skillEdge","blade","standard","extra"],
  ["skillEdge","warden","laser","extra"],
  ["skillEdge","blade","orbit","cast"]
);
const hooks=`
window.testCase=([id,cls,weapon,mode,kit=''],density,seed,on)=>{
 endDeveloperTest();loadout.classId=cls;loadout.weapons[cls]=weapon;
 openRange(-1,density==='moving'?'dense':density,false,true);
 window.wheelStats=[0,0,0,0];
 rng=seeded('balance-'+seed);
 for(const k of [...kit.split(' ').filter(Boolean),...(on?[id]:[])]){
  const u=D.byId(D.upgrades,k);
  if(!eligibleUpgrades(u.pool).includes(u))throw Error('ineligible: '+k);
  applyUpgrade(u);
 }
 const targets=enemies.slice(),baseX=p.x,baseY=p.y;
 let casts=0,dashes=0,spent=0;
 if(mode==='apex')for(const e of targets)e.x+=150;
 if(mode==='far'||mode==='fixedFar')for(const e of targets)e.x+=360;
 if(density==='moving')RiftRange.spread(targets);
 for(let i=0;i<4320;i++){
  if(density==='moving')RiftRange.move(targets,i/120,seed);
  if(mode==='fixedFar')p.x=baseX;
  if(mode==='wave')enemies=i%720<300?[]:targets;
  if(mode==='collect')p.x=baseX+Math.sin(i/120*Math.PI/2)*245+90;
  if(mode==='sweep')p.y=baseY+Math.sin(i/120*Math.PI/2)*110;
  if((mode==='perfect'||mode==='dash')&&i%480===0){
    p.x=baseX;p.y=baseY;p.angle=0;
    if(mode==='perfect')p.lastThreat=run.time;
    dash();if(p.dashTime>0)dashes++;
  }
  if(mode==='perfect'&&i%480===100){
    p.angle=Math.PI;dash();if(p.dashTime>0)dashes++;
  }
  if(i%12===0&&i>=360){
    if((mode==='cast'||mode==='job')&&!p.skillTime&&(p.doubleCast?p.skillStock:!p.skillCd)){activeSkill();casts++}
    if(mode==='cast'||mode==='extra')for(let j=0;j<2;j++)if(!p.extra[j].time&&!p.extra[j].cd)auxiliarySkill(j);
  }
  const prev=p.mirrorEnergy;
  update(1/120);
  if(p.mirrorEnergy<prev)spent+=prev-p.mirrorEnergy;
  if(i%2===1)updateEffects(1/60);
 }
 if(state!=='playing'||!Number.isFinite(run.range.total))throw Error(id+' '+state);
 return [run.range.total/36,casts,dashes,spent,...wheelStats];
};
`;
const page=await browser.newPage({viewport:{width:1440,height:900}});
const source=fs.readFileSync(path.join(root,'src/game.js'),'utf8').replace('menu();if(store.message)',hooks+'menu();if(store.message)').replaceAll('requestAnimationFrame(frame)','void 0');
await page.route('**/src/game.js',r=>r.fulfill({contentType:'text/javascript',body:source}));
if (compare) {
  const shots=fs.readFileSync(path.join(root,'src/projectiles.js'),'utf8')
    .replace('          strike(', '          const prior=live.run.range.total;\n          strike(')
    .replace('          if (b.wheel && !b.returned && live.p.forkedReturn)', `          if(b.wheel){
            const k=b.returned?1:0;
            wheelStats[k]++;
            wheelStats[k+2]+=live.run.range.total-prior;
          }
          if (b.wheel && !b.returned && live.p.forkedReturn)`);
  await page.route('**/src/projectiles.js',r=>r.fulfill({contentType:'text/javascript',body:shots}));
}
const result=[];
try{
 await page.goto(pathToFileURL(path.join(root,'index.html')).href);
 for(const c of cases){
  const row=await page.evaluate(({c,compare})=>{
   return (compare?['single','dense','moving']:['single','dense']).map(m=>{
    const totals=[0,0],pairs=[];
    for(let i=0;i<5;i++){
      const pair=[false,true].map((on,k)=>{const r=testCase(c,m,i,on);totals[k]+=r[0]/5;return r});
      pairs.push(pair);
    }
    return {totals,delta:100*(totals[1]/totals[0]-1),pairs};
   })
  },{c,compare});
  result.push({c,row});
  console.log(c.join(' '),row.map(r=>r.delta.toFixed(1)).join(' / '));
 }
 fs.writeFileSync(process.argv.slice(2).find(arg=>arg!=='--compare')||path.join(root,'docs/balance-095.json'),JSON.stringify(result));
}finally{await browser.close()}

