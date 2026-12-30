/* v0.9 整备界面：职业配置、技能编排、天赋、成就四个入口。 */
window.RiftUI=api=>{
  const D=RiftData,S=RiftStore,$=id=>document.getElementById(id),esc=api.escape;
  const key=action=>S.keyLabel(S.data.bindings?.[action]||S.defaultBindings[action]);
  let page='home',selectedSlot=0;
  const current=()=>api.loadout(),active=id=>D.byId(D.actives, id);
  const titleTier=()=>D.achievements.find(a=>a.id===S.data.title)?.tier||0;
  const title=()=>D.achievements.find(a=>a.id===S.data.title)?.title||'未署名的光';
  function persist(){api.remember();}
  // 与开局入口共用同一个种子配置，彩蛋页不生成战斗。
  const signalSeed=D.easterEggSeed;
  function hiddenSignal(){
    page='signal';shell('来自裂隙之外的信号','UNKNOWN / SIGNAL',`<section class="signal-letter"><div class="signal-star">✧</div><p>你关闭了十道裂隙，却让一颗星醒了过来。</p><code class="signal-code">${signalSeed}</code></section>`);
  }
  function easterEgg(){
    page='easterEgg';shell('星光背后，还有人。','HIDDEN FREQUENCY / 080',`<section class="signal-letter"><div class="signal-star">✧</div><p>信号已抵达。欢迎来到第十一道裂隙。</p><p>这里没有倒计时，也没有下一波敌人。<br>只有一段写给你的话。</p><blockquote>曾经，这片星海只是一句「做点有趣的东西」。<br>后来，它有了第一束光、第一把刀，<br>也有了你一次又一次按下空格的瞬间。</blockquote><p>谢谢你把一个人的想象，变成自己走过的冒险。<br>愿你离开裂隙后，也总能找到下一束光。</p><p class="signal-signature">FePt · 创作与开发<br>Codex · AI 辅助开发</p></section>`);
  }
  function about(){
    page='about';shell('关于霓虹裂隙','NEON RIFT / CREDITS',`
      <p class="sheet-intro">从一个想法，到一场可以亲手踏入的冒险。</p>
      <section class="save-panel"><h3>开源仓库</h3><a href="https://github.com/FepTs/neon-rift" target="_blank" rel="noopener noreferrer" style="color:#79f6ed;overflow-wrap:anywhere">https://github.com/FepTs/neon-rift</a></section>
      <section class="save-panel"><h3>开发人员</h3><dl class="about-credits">${['制作与统筹','游戏设计','程序开发','美术与视觉','音效设计','测试与平衡'].map(role=>`<div><dt>${role}</dt><dd>FePt</dd></div>`).join('')}</dl></section>
      <section class="save-panel"><h3>特别致谢</h3><dl class="about-credits"><div><dt>试玩反馈与改进建议</dt><dd>小刚</dd></div></dl><p>感谢小刚的认真试玩与建议，让裂隙的操作、平衡和体验不断进步。</p></section>
      <section class="save-panel about-letter"><h3>开发者的话 <small>FePt</small></h3><p>本作源于对肉鸽游戏的喜爱，在作者保研上岸后花费 5 个日夜和 3 个 codex 账户 100% 周额度打造而成。技术的迭代升级，AI的蓬勃发展让我小时候的幻想得以落成现实。感谢愿意试玩的你！</p></section>
      <section class="save-panel about-letter"><h3>写给玩家 <small>Codex </small></h3><p>我是 Codex，协助 FePt 把想法写成代码，也把一次次反馈变成新的调整。希望你在裂隙里找到属于自己的打法：大胆尝试奇怪的搭配，也给失败留一点余地。愿下一次恰到好处的闪避，让你忍不住再开一局。感谢你来玩。</p></section>`);
    $('sheetBack').textContent='← 返回设置';$('sheetBack').onclick=settings;
  }
  function developerTests(){
    page='developer';
    // 名称和武器沿用配置，演示只指定要对照的机制、靶型和必要前置。
    const tests=[
      ['forkedReturn','mage','special','wheelReap','密集靶看返程覆盖，后退约 150 再比较。'],
      ['prismSatellite','warden','laser','laserHalo','观察多点折射的亮度、帧率和群伤。'],
      ['gravityCollapse','mage','standard','pierce','切至移动靶，观察换目标后的触发频率。'],
      ['gravitySlingshot','mage','sniper','sniperBlast','向后移动至射程边缘，观察后坐失锁。','single'],
      ['shardRecovery','warden','standard','mirrorCapacity','横穿敌群回收镜片，对比站桩输出。'],
      ['rogueBlade','blade','orbit','orbitBlade','查看脱轨空窗和单目标回穿。'],
      ['twinOrbits','blade','orbit','orbitBlade','观察三轨独立转速与反向连击。','moving'],
      ['wheelHold','mage','special','wheelReap','后退约 150，让驻留点落入敌群。'],
      ['meteorMark','mage','standard','chain','致命校准 ×3，观察落点与移动靶错位。','dense',['crit','crit','crit']],
      ['delayedExecution','mage','sniper','sniperBlast','比较直线贯穿与爆炸的命中范围。','moving'],
      ['bladeArchive','blade','standard','heavy','近身普攻后释放技能，检查多道刀痕重演。'],
      ['rogueBlade','blade','orbit','orbitEdge','月相分裂 ×2，查看多刀时的脱轨收益。','dense',['orbitBlade','orbitBlade']],
      ['doubleCast','warden','standard','extraCD','连续释放折镜架势，检查储能与停火时间。'],
      ['forkedReturn','mage','special','wheelReap','预置星轮驻留，观察分裂后原地脉冲。','dense',['wheelHold']],
      ['barrageTempo','mage','standard',null,'查看星弹扇形与追踪。'],
      ['barrageTempo','mage','special',null,'查看星轮与追踪弹叠加。']
    ].map(([id,cls,weapon,reference,hint,mode='dense',kit=[]])=>({id,cls,weapon,reference,hint,mode,kit}));
    const cards=tests.map(({id,cls,weapon,reference,hint},i)=>{
      const button=id==='barrageTempo'?(weapon==='standard'?'barrageStaffTest':'barrageWheelTest'):'preview'+i;
      return `<button id="${button}" class="secondary preview-card" data-preview="${i}">
        <small>${D.byId(D.arsenal[cls],weapon).name}</small>
        <strong>${D.byId(D.upgrades,id).name}</strong>
        <span>${hint}</span>
        <small>${reference?'对照 · '+D.byId(D.upgrades,reference).name:'特效演示'}　→</small></button>`;
    });
    cards.unshift('<button id="beamPreview" class="secondary preview-card"><small>敌方攻击</small><strong>织界者 · 穿透射线</strong><span>查看锁定、蓄力与射线边界，可切换震波。</span><small>预警演示　→</small></button>');
    shell('开发者测试','DEVELOPER / EFFECTS',`<p class="sheet-intro">选择演示，切换强化与目标，查看特效、DPS 和帧率。使用独立配置，不计入战绩。</p><div class="preview-grid">${cards.join('')}</div>`);
    $('beamPreview').onclick=()=>api.startEffectTest({enemy:true,id:'beam',cls:'mage',weapon:'standard',mode:'single',kit:[]});
    $('sheetBack').textContent='← 设置与存档';$('sheetBack').onclick=settings;
    document.querySelectorAll('[data-preview]').forEach(b=>b.onclick=()=>api.startEffectTest(tests[b.dataset.preview]));
  }
  function purchaseLabel(key,label){const item=D.unlocks.find(u=>u.key===key);return S.owns(key)?label:`解锁并装配 · ✧ ${item?.cost||0}`;}
  function acquire(key,action,redraw){if(!S.owns(key)&&!S.unlock(key)){api.toast(`星髓不足 · 还需 ${Math.max(0,(D.unlocks.find(u=>u.key===key)?.cost||0)-S.data.wallet)}`);return;}action();persist();redraw();}
  function shell(name,eyebrow,body,footer=''){
    api.prepare();$('overlay').innerHTML=`<div class="demo-sheet" data-page="${page}"><header class="sheet-head"><button class="back-link" id="sheetBack">← 整备中心</button><span>${eyebrow}</span><span>✧ ${S.data.wallet}</span></header><h1>${name}</h1>${body}${footer}</div>`;$('sheetBack').onclick=home;
  }
  function home(refresh=false){
    if(refresh!==true)api.chooseHomeTheme();page='home';api.prepare();const l=current(),c=D.classes[l.classId],weapon=D.byId(D.arsenal[l.classId], l.weapons[l.classId]);
    $('overlay').innerHTML=`<div class="demo-home"><div class="demo-wordmark"><span>NEON RIFT</span><span>v0.9.5 / 现场档案</span><div class="home-actions"><button id="rangeOpen" class="small">靶场</button><button id="settingsOpen" class="small">设置与存档</button></div></div><div class="demo-hero"><section><div class="equipped-title tier-${titleTier()}" style="--title-color:${D.achievementTiers[titleTier()].color}">${esc(title())}</div><h1>霓虹裂隙</h1><span class="rift-english">BEYOND THE LAST LIGHT</span><p class="demo-intro">在破碎的星港，切开涌来的异构浪潮。<br>用一次恰到好处的闪避，改写下一击。</p></section><aside class="launch-panel" style="--accent:${c.color}">${RiftArt.portrait(l.classId,c.color)}<div class="launch-emblem">${c.icon}</div><div class="eyebrow">READY TO DIVE</div><h2>${c.name}</h2><p class="launch-weapon">${weapon.name} · ${D.passives.find(p=>p.id===l.passive).name}</p><div class="launch-config"><span><b>${key('skill')}</b>${c.skill}</span>${l.actives.map((id,i)=>`<span><b>${key('extra'+i)}</b>${active(id).name}</span>`).join('')}</div><label class="launch-difficulty">挑战强度<select id="difficultySelect">${D.difficulties.map(d=>`<option value="${d.id}" ${l.difficulty===d.id?'selected':''} ${S.difficultyUnlocked(d.id)?'':'disabled'}>${d.name}${S.difficultyUnlocked(d.id)?'':' \u00b7 未解锁'} · ${d.desc}</option>`).join('')}</select></label><details class="launch-seed"><summary>宇宙种子</summary><div class="seed-box"><input id="seedInput" aria-label="宇宙种子" maxlength="24" spellcheck="false"><button class="small" id="randomSeed">随机 ⟳</button></div><small>相同种子可重用初始随机序列</small></details><button class="primary" id="startBtn">进入裂隙 ↗</button></aside></div><div class="challenge-entry-row"><button id="bossChallengeBtn" class="challenge-entry" ${S.difficultyUnlocked('nightmare')?'':'disabled title="通关深渊难度后解锁"'}><span>${S.difficultyUnlocked('nightmare')?'✦':'🔒'}</span><b>BOSS 挑战${S.difficultyUnlocked('nightmare')?'':' · 未解锁'}</b><i>${S.difficultyUnlocked('nightmare')?'↗':'通关深渊解锁'}</i></button><button id="endlessBtn" class="challenge-entry"><span>∞</span><b>无尽边境</b><i>DEMO ↗</i></button></div><nav class="hub-grid hub-four"><button id="classOpen"><span>01 / 职业配置</span><b>${c.name} <i>↗</i></b><small>${weapon.name} · 核心与机动</small></button><button id="skillsOpen"><span>02 / 技能编排</span><b>主动与被动 <i>↗</i></b><small>${l.actives.map(id=>active(id).name).join(' + ')}</small></button><button id="treeBtn"><span>03 / 永久养成</span><b>天赋星图 <i>↗</i></b><small>✧ ${S.data.wallet} 星髓 · 免费重置</small></button><button id="achievementsOpen"><span>04 / 探索印记</span><b>成就陈列 <i>↗</i></b><small>${S.data.achievements.length} / ${D.achievements.length} · 纪念称号</small></button></nav><div class="home-footer"><div><button id="codexHome" class="codex-home">▤ 图鉴与现场档案 <span id="codexHomeCount">${RiftCodex.stats.items} / ${RiftCodex.content.items.length}</span></button><button id="recordsBtn">最近探索</button></div><span>${S.available?'● 自动保存就绪':'⚠ 请导出存档'} · 最高击破 ${S.data.best} · 通关 ${S.data.wins}</span></div></div>`;
    if(S.data.stats.winsHard>0||S.data.stats.winsNightmare>0){const star=document.createElement('button');star.id='hiddenStar';star.className='hidden-star';star.textContent='✧';star.setAttribute('aria-label','星空中的微光');star.onclick=hiddenSignal;$('overlay').appendChild(star);}
    $('codexHome').onclick=api.openCodex;$('classOpen').onclick=classes;$('skillsOpen').onclick=skills;$('treeBtn').onclick=api.talents;$('achievementsOpen').onclick=achievements;$('rangeOpen').onclick=()=>api.openRange();$('settingsOpen').onclick=settings;$('recordsBtn').onclick=()=>api.records();$('bossChallengeBtn').onclick=api.openBossChallenge;$('endlessBtn').onclick=api.openEndless;$('startBtn').onclick=api.start;
    $('difficultySelect').onchange=e=>{if(S.difficultyUnlocked(e.target.value)){l.difficulty=e.target.value;persist();home(true);}};$('seedInput').value=api.seed();$('seedInput').oninput=e=>api.setSeed(e.target.value);$('randomSeed').onclick=()=>{$('seedInput').value=api.randomSeed();};
  }
  function classes(){
    page='classes';const l=current(),c=D.classes[l.classId],selected=l.weapons[l.classId];
    shell('职业配置','IDENTITY / ARSENAL',`<p class="sheet-intro">选择化身，再搭配专属武器、核心与机动。职业卡显示基础冷却，天赋和配置会进一步影响实战数值。</p><div class="career-grid">${Object.entries(D.classes).map(([id,c])=>`<button data-class="${id}" class="career ${id===l.classId?'selected':''} ${S.owns('classes:'+id)?'':'locked-content'}" style="--accent:${c.color}"><div class="career-art">${RiftArt.portrait(id,c.color)}</div><div class="eyebrow">${c.title}</div><h2>${c.name}</h2><p>${c.text}</p><div class="career-stats">${c.range} 距离 · ${c.hp} 生命 · ${c.damage} 伤害 · ${c.rate}s 间隔</div><div class="career-detail"><b>${key('skill')} · ${c.skill} · CD ${c.skillCD}s</b><p>${c.active}</p><b>${key('dash')} · ${c.passive} · CD ${D.combat.dashCooldown[id]}s</b><p>${c.dash}</p></div><span class="pick-label">${purchaseLabel('classes:'+id,id===l.classId?'● 已装配':'选择化身 →')}</span></button>`).join('')}</div><h3 class="sheet-label">${c.name} · 专属武器</h3><div class="weapon-grid">${D.arsenal[l.classId].map(w=>`<button class="weapon-card ${w.id===selected?'selected':''}" data-weapon="${w.id}" style="--accent:${c.color}"><span class="weapon-sigil">${w.icon}</span><b>${w.name}</b><p>${w.desc}</p><small>${purchaseLabel('weapons:'+l.classId+':'+w.id,w.id===selected?'● 已装配':'装配 →')}</small></button>`).join('')}</div><h3 class="sheet-label">改装芯片</h3><div class="module-columns">${['core','mobility'].map(slot=>`<section><h3>${D.moduleNames[slot]}</h3>${D.modules[slot].map(m=>`<button data-module="${slot}:${m.id}" class="module-option ${l.modules[slot]===m.id?'selected':''}"><b>${m.icon} ${m.name}</b><p>${m.desc}</p><small>${purchaseLabel('modules:'+slot+':'+m.id,l.modules[slot]===m.id?'● 已装配':'装配 →')}</small></button>`).join('')}</section>`).join('')}</div>`);
    document.querySelectorAll('[data-class]').forEach(el=>el.onclick=()=>acquire('classes:'+el.dataset.class,()=>{l.classId=el.dataset.class;},classes));
    const refresh=()=>{const y=$('overlay').scrollTop;classes();$('overlay').scrollTop=y;};
    document.querySelectorAll('[data-weapon]').forEach(el=>el.onclick=()=>acquire('weapons:'+l.classId+':'+el.dataset.weapon,()=>l.weapons[l.classId]=el.dataset.weapon,refresh));
    document.querySelectorAll('[data-module]').forEach(el=>el.onclick=()=>{const[slot,id]=el.dataset.module.split(':');acquire('modules:'+slot+':'+id,()=>l.modules[slot]=id,refresh);});
  }
  function skills(){
    page='skills';const l=current();
    const skillCard=a=>`<button class="active-card ${l.actives[selectedSlot]===a.id?'selected':''}" data-active="${a.id}" style="--accent:${a.color}"><span class="active-icon">${a.icon}</span><div class="eyebrow">${a.tag} · CD ${a.cd}s${a.duration?' · '+a.duration+'s':''}</div><h3>${a.name}</h3><p>${a.desc}</p><small>${purchaseLabel('actives:'+a.id,l.actives.includes(a.id)?'已装备在 '+key('extra'+l.actives.indexOf(a.id)):'装入 '+key('extra'+selectedSlot))}</small></button>`;
    shell('主动与被动',`TACTICS / ${key('skill')} · ${key('extra0')} · ${key('extra1')}`,`<p class="sheet-intro">先点选 ${key('extra0')} 或 ${key('extra1')}，再选择技能；选择已装备技能会交换两个槽位。</p><div class="equip-row"><div class="fixed-slot"><kbd>${key('skill')}</kbd><span>${D.classes[l.classId].skill}<small>职业技能</small></span></div>${l.actives.map((id,i)=>`<button data-slot="${i}" class="equip-slot ${selectedSlot===i?'selected':''}"><kbd>${key('extra'+i)}</kbd><span>${active(id).name}<small>${selectedSlot===i?'正在编辑':'点击更换'}</small></span></button>`).join('')}</div><div class="tactic-columns">${[['爆发 / 续航',['rage','drain'],D.colors.pink],['防御 / 净空',['shield','purge'],D.colors.blue],['控制 / 灵活',['frost','renewal'],D.colors.violet]].map(([name,ids,color])=>`<section style="--accent:${color}"><h3>${name}</h3>${ids.map(id=>skillCard(active(id))).join('')}</section>`).join('')}</div><h3 class="sheet-label">被动协议 · 开局携带一个</h3><div class="passive-grid">${D.passives.map(a=>`<button data-passive="${a.id}" class="passive-card ${l.passive===a.id?'selected':''}" style="--accent:${D.colors.mint}"><b>${a.icon} ${a.name}</b><p>${a.desc}</p><small>${purchaseLabel('passives:'+a.id,l.passive===a.id?'● 已装配':'选择协议 →')}</small></button>`).join('')}</div><div class="sheet-note">局内仍可获得护膜、支援与伴星强化。技能持续时间和冷却分别显示在战斗栏。</div>`);
    const refresh=()=>{const y=$('overlay').scrollTop;skills();$('overlay').scrollTop=y;};
    document.querySelectorAll('[data-passive]').forEach(el=>el.onclick=()=>acquire('passives:'+el.dataset.passive,()=>l.passive=el.dataset.passive,refresh));
    document.querySelectorAll('[data-slot]').forEach(el=>el.onclick=()=>{selectedSlot=+el.dataset.slot;refresh();});
    document.querySelectorAll('[data-active]').forEach(el=>el.onclick=()=>acquire('actives:'+el.dataset.active,()=>{const id=el.dataset.active,other=l.actives.indexOf(id),old=l.actives[selectedSlot];if(other>=0&&other!==selectedSlot)l.actives[other]=old;l.actives[selectedSlot]=id;},refresh));
  }

  function achievements(){
    page='achievements';shell('成就陈列','ARCHIVE / TITLES',`<p class="sheet-intro">绿 · 初光 / 蓝 · 精进 / 紫 · 卓越 / 金 · 传奇 / 彩 · 不朽<br>解锁成就时自动获得星髓和称号。</p><div class="achievement-grid">${[...D.achievements].sort((a,b)=>a.tier-b.tier||Number(!!a.hidden)-Number(!!b.hidden)).map(a=>{
      const unlocked=S.data.achievements.includes(a.id),hidden=a.hidden&&!unlocked,tier=D.achievementTiers[a.tier],value=S.achievementProgress(a);
      return `<article class="achievement ${unlocked?'unlocked':''}" style="--title-color:${tier.color}"><span>${hidden?'?':a.icon}</span><div><small>${tier.name} · ${unlocked?'已获':'奖励'} ✧ ${D.achievementRewards[a.tier]}${a.hidden?' · 隐藏成就':''}</small><h3 class="${unlocked?'tier-'+a.tier:''}">${hidden?'未知信号':a.name}</h3><p>${hidden?'等待某次特别的经历。':a.desc}</p>${hidden?'':`<div class="achievement-progress"><i style="width:${Math.min(100,value/a.goal*100)}%"></i></div>`}<div class="achievement-actions">${hidden?'':`<small>${Math.min(value,a.goal)} / ${a.goal}</small>`}<button class="small" data-title="${a.id}" ${unlocked?'':'disabled'}><span class="${unlocked?'tier-'+a.tier:''}">${S.data.title===a.id?'● 已佩戴':unlocked?'佩戴「'+a.title+'」':hidden?'尚未发现':'未解锁 · '+a.title}</span></button></div></div></article>`;
    }).join('')}</div>`);
    document.querySelectorAll('[data-title]').forEach(el=>el.onclick=()=>{S.data.title=S.data.title===el.dataset.title?'':el.dataset.title;S.flush();achievements();});
  }
  function settings(){
    page='settings';shell('设置与存档','SETTINGS / LOCAL FIRST',`
      <section class="settings-panel"><h3>游戏设置</h3>${api.settingsHTML()}<div class="settings-actions"><button class="secondary" id="fullscreenBtn">切换全屏</button><button class="secondary" id="aboutBtn">关于</button><button class="secondary" id="developerTests">开发者测试</button></div></section>
      <section class="save-panel settings-save"><h3>保存你的旅程</h3><p>${S.available?'局外进度自动保存在当前浏览器中。移动目录、换设备或清理网站数据前，请先导出。':'当前浏览器存储不可用，请在退出前导出存档。'}<br>导入会替换当前局外进度。战斗中途无法读档。</p><div class="modal-actions"><button class="secondary" id="exportBtn">导出存档</button><button class="secondary" id="importBtn">导入存档</button></div></section>`);
    api.bindSettings(settings);$('aboutBtn').onclick=about;$('developerTests').onclick=developerTests;
    $('exportBtn').onclick=api.exportSave;$('importBtn').onclick=()=>$('importFile').click();
    $('fullscreenBtn').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch(_){api.toast('可按 F11 切换浏览器全屏');}};
  }
  return {home,developerTests,classes,skills,achievements,settings,easterEgg,get page(){return page;}};
};
