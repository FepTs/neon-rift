// 仅在测试服务器返回的源码中公开探针，生产页面不挂载调试接口。
import {basename} from 'node:path';
const probes=new Map([
  ['weapons.js','consumeMirror,quakeAttack,laserAttack,laserBasicAttack,attackImpl,meleeAttack'],
  ['projectiles.js','buildEnemyGrid,queryEnemyGrid,guideShot'],
  ['progression.js','sampleUpgrades'],
  ['battle-view.js','renderJobEffects'],
  ['companions.js','companionFollowPosition']
]);
export function addCombatProbes(file,data){
  const names=probes.get(basename(file));
  if(!names)return data;
  const source=data.toString();
  const pos=source.indexOf('\n',source.indexOf('= services;'));
  if(pos<0||!source.includes('= services;'))throw Error('找不到模块入口 '+file);
  return Buffer.from(source.slice(0,pos)+'\n  Object.assign(window,{'+names+'});'+source.slice(pos));
}
