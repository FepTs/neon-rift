// 只在独立浏览器页面注入测试入口，走游戏实际的强化筛选、攻击和伤害流程。
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const root = path.resolve(import.meta.dirname, '..');
const { chromium } = await import(
  pathToFileURL(process.env.RIFT_PLAYWRIGHT || path.join(os.tmpdir(), 'rift-qa-deps/node_modules/playwright-core/index.mjs'))
);
const browser = await chromium.launch({
  executablePath: process.env.RIFT_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  args: ['--disable-gpu', '--allow-file-access-from-files']
});

const hooks = `
window.replay=()=>{
 const check=(v,msg)=>{if(!v)throw Error(msg)};
 const chosen=new Set();
 function setup(cls,weapon,ids=''){
  endDeveloperTest();loadout.classId=cls;loadout.weapons[cls]=weapon;
  openRange(-1,'dense',false,true);
  for(const id of ids.split(' ').filter(Boolean)){
    const u=D.byId(D.upgrades,id);
    check(eligibleUpgrades(u.pool).includes(u),'未进池 '+id+' '+weapon);
    applyUpgrade(u);chosen.add(id);
    if(u.max===1)check(!eligibleUpgrades(u.pool).includes(u),'重复抽取 '+id);
  }
  return enemies[0];
 }
 function tick(n){
   for(let i=0;i<n;i++){
    update(1/120);
    if(i%2===0)updateEffects(1/60);
    if(i%29===0)render();
   }
   check(state==='playing'&&Number.isFinite(p.x+p.hp+run.range.total),'战斗数值无效 '+p.weaponId);
 }
 resize();
 setup('mage','standard','dashAfterimage perfectRecast doubleCast timeDebt meteorMark symmetricTwin orbitalReserve gravityCollapse');
 p.lastThreat=run.time;dash();check(p.freeDash&&tech.hidden,'免费冲刺/诱饵');
 tick(36);p.lastThreat=run.time;dash();check(!p.freeDash&&p.dashTime>0,'免费次数递归');
 tick(104);check(!tech.hidden,'诱饵到期');
 activeSkill();check(p.skillStock===1,'储备');p.skillTime=0;activeSkill();check(!p.skillStock,'耗尽');
 chargeSkill(p.skillMax);check(p.skillStock===1,'充能');
 auxiliarySkill(0);tick(45);check(twin&&Math.abs(twin.actor.x+p.x-1440)<.01,'对称');
 tick(460);check(!twin,'双生到期');
 const targets=enemies;enemies=[];bullets=[];tick(390);check(p.reserveCount===8,'蓄弹上限');
 enemies=targets;tick(1);check(bullets.filter(b=>b.derived).length===8,'齐射');
 const meter=run.range;run.range=null;p.invuln=p.dashTime=0;
 const hp=p.hp;damagePlayer(20,'test',false,true);check(p.hp===hp,'延迟扣血');tickDebt(1);
 check(Math.abs(p.hp-(hp-5))<.01,'分期扣血');const boss={...targets[0],type:'boss',dummy:false,maxHp:1000,hp:1000,age:2,ward:0,exposed:1};
 damageEnemy(boss,99,'technique');check(boss.hp===901&&debt.length>0,'过早免除');
 damageEnemy(boss,1,'technique');check(boss.hp===900&&!debt.length,'首领累计10%免除');tickDebt(2);check(p.hp===hp-5,'停扣');run.range=meter;
 setup('mage','standard','gravityCollapse meteorMark');
 const solo=enemies[0];enemies=[solo];solo.hp=solo.maxHp=10000;p.shotTimer=100;
 const shots=n=>{for(let i=0;i<n;i++)tech.onHit(solo,false)};
 shots(6);tick(241);
 tech.onHit(solo,true);tick(121);
 check(Math.abs(10000-solo.hp-p.damage)<1e-6,'陨石倍率');
 tick(61);check(Math.abs(10000-solo.hp-p.damage)<1e-6,'超时命中不能累积');
 shots(6);tick(180);
 check(Math.abs(10000-solo.hp-p.damage*3)<1e-6,'第七次命中和黑洞倍率');
 tick(299);shots(7);check(!solo.gravityTimes.length,'冷却期不计数');
 tick(1);shots(7);tick(419);
 check(Math.abs(10000-solo.hp-p.damage*3)<1e-6,'两次黑洞不得短于六秒');
 tick(1);check(Math.abs(10000-solo.hp-p.damage*5)<1e-6,'六秒后再次触发');
 setup('mage','standard','gravityCollapse');
 const gravityTarget=enemies[0];enemies=[gravityTarget];p.shotTimer=100;
 for(const source of ['skill','drone','basic','dash','chain','technique','basic'])damageEnemy(gravityTarget,1,source);
 tick(180);check(Math.abs(10000-gravityTarget.hp-7-p.damage*2)<1e-5,'混合来源黑洞');
 setup('mage','special','wheelHold forkedReturn gravityCollapse');
 const dummy=enemies[0];enemies=[dummy];dummy.x=p.x+160;dummy.y=p.y;p.crit=0;
 attack();p.shotTimer=100;const power=bullets[0].damage;
 for(let n=0;n<100&&!bullets.some(b=>b.curve);n++)tick(1);
 const copies=bullets.filter(b=>b.curve);
 check(copies.length===2&&copies.every(b=>b.curve.x<=dummy.x&&Math.abs(b.damage-power*.75)<1e-6),'命中即分裂');
 check(bullets.some(b=>b.hold>0),'分裂不延迟驻留');
 tick(180);check(!bullets.length,'回收');
 check(Math.abs(10000-dummy.hp-power*2.5-p.damage*.8)<1e-5,'两枚各命中一次且驻留四次');
 setup('mage','special','forkedReturn');
 attack();enemies=[];p.shotTimer=100;tick(70);
 check(!bullets.some(b=>b.curve),'未命中不分裂');
 setup('blade','standard','bladeArchive');
 const bladeTarget=enemies[0];enemies=[bladeTarget];p.shotTimer=100;
 check(D.byId(D.upgrades,'bladeArchive').pool==='basic','留痕进入普通池');
 tech.remember(bladeTarget,0,50,Math.PI*2,bladeTarget,55);
 tech.remember(bladeTarget,0,50,Math.PI*2,bladeTarget,55);
 run.time+=.5;tech.rememberDash({x:bladeTarget.x-40,y:bladeTarget.y},1,0,80,10,bladeTarget,125);
 run.time+=.5;tech.remember(bladeTarget,0,50,Math.PI*2,bladeTarget,70);
 p.damage=300;p.overloadLens=true;
 tech.cast(false);tech.cast(true);
 check(Math.abs(10000-bladeTarget.hp-215)<1e-5,'普攻与拔刀共用间隔，重演第三道减半');
 run.time+=.5;tech.remember(bladeTarget,0,50,Math.PI*2,bladeTarget,80);run.time+=4;tech.cast(true);
 check(Math.abs(10000-bladeTarget.hp-215)<1e-5,'刀痕到期');
 setup('blade','standard','bladeArchive');
 const echoTarget=enemies[2];enemies=[echoTarget];p.crit=1;attack();
 const actual=10000-echoTarget.hp;check(actual>0,'刀痕初次伤害');
 p.damage*=5;p.crit=0;tech.cast(true);
 check(Math.abs(10000-echoTarget.hp-2*actual)<1e-5,'保留暴击快照，不重复乘当前倍率');
 setup('warden','laser','prismSatellite');
 check(eligibleUpgrades('basic').some(u=>u.id==='laserHalo'),'棱光星环进入普通池');
 const prism=enemies[0];enemies=[prism];const savedRng=rng;
 rng=()=>0;tech.laser(prism);tech.laser(prism);
 check(Math.abs(10000-prism.hp-p.damage*.35)<1e-5,'三束折射与冷却');
 run.time+=.55;tech.laser(prism);run.time+=.05;rng=()=>.99;tech.laser(prism);rng=savedRng;
 check(Math.abs(10000-prism.hp-p.damage*.8)<1e-5,'五束折射与首击重置');
 setup('mage','sniper','delayedExecution');
 check(D.byId(D.upgrades,'delayedExecution').pool==='mechanism','标记归入机制池');
 tech.mark({vx:1,vy:0,damage:100},enemies[0]);run.time+=1.5;tech.update(1/120);
 check(bullets.some(b=>b.derived&&b.sniper&&b.damage===40),'猎人标记原弹倍率');
 setup('mage','sniper','gravitySlingshot delayedExecution');
 check(!eligibleUpgrades('mechanism').some(c=>c.id==='gravityCollapse'),'狙击互斥');
 attack();const speed=bullets[0].speed;tick(1);check(bullets[0].speed>speed,'加速');tick(200);
 check(bullets.some(b=>b.derived&&b.sniper),'猎人标记');
 for(const [cls,weapon,cards] of [
 ['blade','standard','sheathedDraw bladeArchive crossCut'],
 ['blade','special','sheathedDraw bladeArchive faultLines'],
 ['blade','orbit','rogueBlade twinOrbits bladeArchive'],
 ['warden','standard','mirrorPrison shardRecovery'],
 ['warden','special','mirrorPrison prismFence'],
 ['warden','laser','prismSatellite']
 ]){
   setup(cls,weapon,cards+' symmetricTwin');
   if(p.sheathedDraw){p.shotTimer=1.65;tick(183);check(p.drawReady,'居合蓄势')}
   if(p.weaponId==='orbit')check(!eligibleUpgrades('basic').some(c=>c.id==='sheathedDraw'),'轮刃互斥');
   tick(250);activeSkill();tick(90);auxiliarySkill(0);tick(560);
   check(run.range.total>0,'DPS '+weapon);
   if(p.twinOrbits){
     check(p.orbitBlades===3&&p.innerTrack.orbitAngle<0&&p.outerTrack.orbitAngle<0&&p.orbitAngle>0,'三条独立轨道');
     check(!eligibleUpgrades('mechanism').some(u=>u.id==='orbitBlade'),'异轨排斥月相分裂');
   }
 }
 setup('blade','orbit','orbitBlade');
 check(!eligibleUpgrades('mechanism').some(u=>u.id==='twinOrbits'),'月相分裂排斥异轨');
 setup('warden','standard','shardRecovery');
 p.mirrorEnergy=0;
 for(let i=0;i<3;i++)tech.expire({x:p.x,y:p.y,shard:true});
 tech.update(1/120);check(p.mirrorEnergy===1,'三片回收');
 setup('warden','special','prismFence');
 const wall=enemies[0];enemies=[wall];p.shotTimer=99;
 for(const dx of [-100,100])tech.expire({x:wall.x+dx,y:wall.y,empoweredSpear:true});
 const startHP=wall.hp;tick(60);check(Math.abs(startHP-wall.hp-p.damage)<1e-5,'镜墙间隔');
 tick(20);check(Math.abs(startHP-wall.hp-p.damage*2)<1e-5,'镜墙重复触发');
 setup('mage','standard','drone drone');
 check(!eligibleUpgrades('mechanism').some(c=>c.id==='swarmCarrier'),'母舰前置');
 setup('mage','standard','drone drone drone swarmCarrier companionDrop');
 dash();check(p.dashTravel===p.dashDistance+25&&tech.deployed,'同种伴星只算一次');
 tick(2100);check(!tech.deployed,'归队');
 const build=snapshotBuild();endDeveloperTest();
 store.data.history.unshift({build,classId:'mage',difficulty:'standard'});
 openRange(0,'single',false,true);
 check(p.drones===3&&p.swarmCarrier&&p.companionDrop,'战绩复刻');
 return [...chosen].filter(id=>id!=='drone'&&id!=='orbitBlade');
};
`;
async function replay(dir) {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    let seed = 777;
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    Date.now = () => 1700000000000;
    performance.now = () => 500;
  });
  const source = fs
    .readFileSync(path.join(dir, 'src/game.js'), 'utf8')
    .replace('menu();if(store.message)', hooks + 'menu();if(store.message)')
    .replaceAll('requestAnimationFrame(frame)', 'void 0');
  await page.route('**/src/game.js', r => r.fulfill({ contentType: 'text/javascript', body: source }));
  await page.goto(pathToFileURL(path.join(dir, 'index.html')).href);
  assert.deepEqual(errors, []);
  const frames = await page.evaluate(() => window.replay());
  await page.close();
  assert.deepEqual(errors, []);
  return frames;
}

try {
  const tested = await replay(root);
  const definitions = fs.readFileSync(path.join(root, 'src/techniques.js'), 'utf8');
  const ids = Array.from(definitions.matchAll(/^[ \t]+id: '([a-zA-Z0-9_]+)'/gm), m => m[1]);
  assert.equal(ids.length, 24);
  assert.deepEqual(tested.sort(), ids.sort());
  console.log('PASS', tested.length, 'new upgrades');
} finally {
  await browser.close();
}
