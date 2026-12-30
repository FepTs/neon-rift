// 默认只读。--stage 新目录 会生成可独立运行的发行文件，保留所有已有目录。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {deflateRawSync} from 'node:zlib';

const root=path.resolve(import.meta.dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const html=read('index.html');
const scripts=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);
const assets=[...html.matchAll(/<link [^>]*href="([^"]+)"/g)].map(m=>m[1]);
const extras=['LICENSE','启动游戏.bat','README.md','docs/CHANGELOG.md','docs/ACHIEVEMENTS.md','docs/UPGRADES.md','docs/BALANCE_095.md'];
const files=['index.html',...scripts,...assets,...extras];
assert.equal(files.length,new Set(files).size,'发行清单存在重复文件');
for(const file of files){
  assert.ok(!file.includes('..')&&!path.isAbsolute(file)&&!file.includes(':'),file);
  assert.ok(fs.statSync(path.join(root,file)).isFile(),file);
}
assert.deepEqual([...scripts].sort(),fs.readdirSync(path.join(root,'src')).filter(f=>f.endsWith('.js')).map(f=>'src/'+f).sort());
assert.equal(scripts.at(-1),'src/game.js');
const version=html.match(/<title>.*?(v\d+\.\d+\.\d+)/)?.[1];
assert.ok(version&&read('README.md').includes(version)&&read('src/demo-ui.js').includes(version)&&read('docs/CHANGELOG.md').includes(version),'版本号与日志不匹配');
for(const file of scripts)new vm.Script(read(file),{filename:file});

function loadData(dir){
  const world=vm.createContext({structuredClone,localStorage:{getItem:()=>null}});
  world.window=world;
  const localScripts=[...fs.readFileSync(path.join(dir,'index.html'),'utf8').matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);
  for(const file of localScripts.filter(f=>/^src\/(balance|content|upgrades|storage|expansion|techniques)\.js$/.test(f))){
    vm.runInContext(fs.readFileSync(path.join(dir,file),'utf8'),world,{filename:file});
  }
  return world;
}
const {RiftData:D,RiftStore:store}=loadData(root);
// 旧档按已解锁成就补发一次；达标、导出和重新导入都不能重复结算。
const initial = store.validate(JSON.parse(read('saves/initial-save.json')), true);
assert.equal(initial.wallet, 0);
assert.equal(store.data.wallet, 0);
const legacy = store.validate({...initial,demoRevision:7, wallet:13,achievements:['first','first']},true);
assert.equal(legacy.wallet,23);
assert.equal(legacy.totalEarned,10);
assert.equal(store.validate(legacy,true).wallet,23);
const complete = store.validate({...initial,demoRevision:7,achievements:D.achievements.map(a=>a.id)},true);
const prize = D.achievements.reduce((sum,a)=>sum+D.achievementRewards[a.tier],0);
assert.equal(complete.wallet,prize);
assert.equal(store.validate(complete,true).wallet,prize);
const unlock = store.validate(initial,true);
unlock.stats.kills=100;
unlock.totalEarned=480;
assert.equal(store.unlockAchievements(unlock),30);
assert.equal(unlock.totalEarned,510);
assert.equal(store.unlockAchievements(unlock),0);
assert.equal(store.validate(unlock,true).wallet,30);
store.beginSandbox();
store.data.stats.kills=100;
store.unlockAchievements();
store.endSandbox();
assert.equal(store.data.wallet,0);
const cardRows = new Map();
let pool;
for (const line of read('docs/UPGRADES.md').split('\n')) {
  if (line.startsWith('## ')) pool = line.startsWith('## 普通强化池') ? 'basic' : line.startsWith('## 机制强化池') ? 'mechanism' : null;
  if (!pool || !line.startsWith('|')) continue;
  const row = line.split('|').map(s => s.trim());
  const english = row.splice(2, 1)[0];
  if (!/^[a-z]/.test(row[2])) continue;
  assert.ok(english, '缺少英文名 ' + row[2]);
  assert.ok(!cardRows.has(row[2]), '强化表重复 ' + row[2]);
  cardRows.set(row[2], { pool, row });
}
for (const u of D.upgrades.filter(u => Number.isFinite(u.max))) {
  const entry = cardRows.get(u.id);
  assert.ok(entry, '强化表缺少 ' + u.id);
  assert.equal(entry.pool, u.pool, u.id);
  const { row } = entry;
  assert.equal(row[1], u.name, u.id);
  assert.equal(Number(row[4]), u.max, u.id);
  assert.equal(row[5], u.desc, u.id);
}
for(const table of [D.upgrades,D.relics,D.actives,D.talents,...Object.values(D.arsenal)]){
  for(const item of table)assert.ok(item.id&&D.byId(table,item.id)===item,'配置 ID 重复或无法索引 '+item.id);
}
const option=key=>{const i=process.argv.indexOf(key);if(i<0)return;assert.ok(process.argv[i+1]&&!process.argv[i+1].startsWith('--'),key+' 缺少目录');return path.resolve(process.argv[i+1]);};
const before=option('--before');
const baseline=before&&loadData(before).RiftStore;
let checked=0;
for(let demoRevision=0;demoRevision<=8;demoRevision++)for(let order=1;order<=4;order++){
  const raw={version:2,demoRevision,wallet:23,talents:{vigor:2,protocol:3},bossChallengeOrderRevision:order,
    bossChallengeClears:['keeper','clock'],unlocks:['actives:blink','modules:weapon:heavy'],stats:{blinks:4,demoWins:3,classesWon:['mage']},
    loadout:{classId:'engineer',actives:['blink','shield'],difficulty:'hard',modules:{weapon:'scope'}},
    history:[{classId:'mage',difficulty:'standard',won:true,sector:10,upgrades:[{id:'damage',level:2}]}]};
  const normalized=store.validate(raw,true);
  if(baseline)assert.equal(JSON.stringify(normalized),JSON.stringify(baseline.validate(raw,true)));
  assert.equal(normalized.wallet,store.validate(normalized,true).wallet,'旧版退款重复触发');
  checked++;
}
console.log('PASS',version,scripts.length,'scripts,',checked,'migration cases',baseline?'(baseline matched)':'');
const stage=option('--stage');
if(stage){
  // 发行时可选的开发工具。禁用运算折叠和变量改名，保持数值、调试名称和配置键。
  const {minify}=createRequire(import.meta.url)('terser');
  const source=scripts.map(read).join('\n;\n');
  const {code}=await minify(source,{compress:false,mangle:false,format:{comments:false}});
  new vm.Script(code);
  const page=html.replace(/\s*<script src="[^"]+"><\/script>/g,'').replace('</body>','  <script src="src/game.js"></script>\n</body>');
  fs.mkdirSync(stage);
  const write=(file,data)=>{
    const target=path.join(stage,file);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target,data,{flag:'wx'});
  };
  write('index.html',page);
  write('src/game.js',code);
  for(const file of [...assets,...extras])write(file,fs.readFileSync(path.join(root,file)));
  console.log('JS bytes',Buffer.byteLength(source),'->',Buffer.byteLength(code),'deflated',deflateRawSync(code).length);
}
