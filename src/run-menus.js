// 战绩、天赋、存档及暂停页面
window.createRiftRunMenus = function (live, services) {
  'use strict';
  const {
    $,
    D,
    store,
    journal,
    clamp,
    escapeHtml,
    sfx,
    heldKeys,
    bindingLabel,
    keys,
    config,
    currentRange,
    dashPower,
    activeNow,
    attackSpeed,
    extraCooldown,
    companionFrenzyActive,
    orbitWeaponStats,
    toast,
    hideToast,
    showHUD,
    saveNow,
    settingsHTML,
    bindSettings,
    menu,
    openRange,
    pause,
    finish
  } = services;
  function keybindingsScreen(returnTo) {
    live.bindingCapture = null;
    heldKeys.clear();
    keys.clear();
    const draw = () => {
      $('overlay').innerHTML =
        `<div class="modal keybindings-panel"><div class="eyebrow">INPUT / 键位设置</div><h2>按你的习惯出发</h2><p>点击动作后按下新键。方向键始终可用于移动，Esc 始终可暂停或取消录入。键位自动保存。</p><div class="binding-grid">${Object.keys(
          store.defaultBindings
        )
          .map(
            action =>
              `<button class="secondary" data-binding="${action}"><span>${store.bindingNames[action]}</span><kbd>${bindingLabel(action)}</kbd></button>`
          )
          .join(
            ''
          )}</div><p id="bindingHint" role="status">支持字母、数字、空格、Tab、Shift、Enter、退格。小键盘数字与主键盘共用。</p><div class="modal-actions"><button class="secondary" id="resetBindings">恢复默认键位</button><button class="primary" id="backBindings">返回设置</button></div></div>`;
      document.querySelectorAll('[data-binding]').forEach(
        el =>
          (el.onclick = () => {
            live.bindingCapture = { action: el.dataset.binding, draw };
            $('bindingHint').textContent = `正在设置「${store.bindingNames[el.dataset.binding]}」：请按新键，Esc 取消。`;
          })
      );
      $('resetBindings').onclick = () => {
        store.data.bindings = { ...store.defaultBindings };
        saveNow();
        live.bindingCapture = null;
        draw();
      };
      $('backBindings').onclick = () => {
        live.bindingCapture = null;
        heldKeys.clear();
        keys.clear();
        returnTo();
      };
    };
    draw();
  }
  function formatRunTime(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    return Math.floor(total / 60) + ' 分 ' + String(total % 60).padStart(2, '0') + ' 秒';
  }
  function historyUpgrades(record) {
    const picks = record.build ? store.upgradeLevels(record.build.order) : record.upgrades;
    if (!picks) return null;
    const context = { weaponId: record.build?.weapon };
    return picks.map(({ id, level }) => {
      const u = D.byId(D.upgrades, id);
      return { id, level, name: u?.name || id, desc: u?.describe?.(context) || u?.desc || u?.text || '' };
    });
  }
  function renderUpgradeDetail(picks, title, returnLabel, onBack, record = null) {
    const contents =
      picks === null
        ? '<p>旧记录未保存本局强化详情。</p>'
        : picks.length
          ? picks
              .map(
                u =>
                  `<div class="pause-upgrade"><div><b>${escapeHtml(u.name)}</b><span>×${u.level}</span></div><p>${escapeHtml(u.desc)}</p></div>`
              )
              .join('')
          : '<p>尚未获得局内强化。</p>';
    $('overlay').innerHTML =
      `<div class="modal pause-detail"><div class="eyebrow">BUILD / 已获得强化</div><h2>${escapeHtml(title)}</h2><div class="pause-upgrade-list">${record ? RiftRange.summary(record) : ''}${contents}</div><div class="modal-actions">${record ? '<button class="primary" id="testRecord">载入靶场</button>' : ''}<button class="secondary" id="detailBackBtn">${escapeHtml(returnLabel)}</button></div></div>`;
    $('detailBackBtn').onclick = onBack;
    if (record) $('testRecord').onclick = () => openRange(store.data.history.indexOf(record));
  }
  function records(page = 0) {
    live.state = 'records';
    const size = 5,
      history = store.data.history,
      pages = Math.max(1, Math.ceil(history.length / size));
    page = clamp(page, 0, pages - 1);
    const items = history.slice(page * size, (page + 1) * size);
    $('overlay').innerHTML =
      `<div class="modal records-panel"><div class="eyebrow">FLIGHT RECORDER / 最近 ${history.length} 局</div><h2>你的裂隙回声</h2><div class="history-list">${items.length ? items.map((h, i) => `<div class="history-entry"><div><b>${h.quit ? '◇ 主动结束' : h.won ? '✧ 逃离' : '◇ 失联'} · ${h.classId === 'engineer' ? '织星械师（旧版）' : D.classes[h.classId].name}</b><span>房间 ${h.sector}/${h.totalSectors || 6} · ${h.kills} 击破 · 星髓 +${h.earned} · ${formatRunTime(h.time)}</span><small>种子 ${escapeHtml(h.seed)}</small></div><button class="secondary" data-record="${page * size + i}">查看强化</button></div>`).join('') : '<p>尚未留下探索记录。</p>'}</div><div class="records-pagination"><button class="secondary" id="recordsPrev" ${page === 0 ? 'disabled' : ''}>← 上一页</button><span>${page + 1} / ${pages}</span><button class="secondary" id="recordsNext" ${page + 1 >= pages ? 'disabled' : ''}>下一页 →</button></div><div class="modal-actions"><button class="primary" id="backBtn">返回整备</button></div></div>`;
    $('backBtn').onclick = menu;
    $('recordsPrev').onclick = () => records(page - 1);
    $('recordsNext').onclick = () => records(page + 1);
    document.querySelectorAll('[data-record]').forEach(
      b =>
        (b.onclick = () => {
          const record = history[Number(b.dataset.record)];
          if (record) renderUpgradeDetail(historyUpgrades(record), '本局强化', '返回最近探索', () => records(page), record);
        })
    );
  }
  function talentScreen() {
    live.state = 'talents';
    hideToast();
    showHUD(false);
    $('bossBar').classList.add('hidden');
    $('overlay').innerHTML =
      `<div class="talent-screen"><header class="sheet-head talent-top"><button class="back-link" id="backBtn">← 整备中心</button><span>CONSTELLATION / 永久养成</span><span>✧ ${store.data.wallet}</span></header><div class="talent-heading"><div><h1>天赋星图</h1><p>每次归来，留下一点光。</p></div><div class="talent-heading-actions"><button class="secondary" id="refundBtn">免费重置 · 全额返还</button><div class="talent-wallet"><small>可用星髓</small><strong>✧ ${store.data.wallet}</strong></div></div></div><div class="talent-branches">${[
        '生存 / 留住微光',
        '战斗 / 切开夜色',
        '探索 / 编织命运',
        '战术 / 瞬息之间'
      ]
        .map(
          (title, b) =>
            `<section class="talent-branch"><h3>${title}</h3>${D.talents
              .filter(t => t.branch === b)
              .map(t => {
                const n = store.data.talents[t.id] || 0,
                  locked = t.parent && !store.data.talents[t.parent],
                  cost = store.cost(t),
                  max = n >= t.max;
                return `<button class="talent-node ${n ? 'owned' : ''} ${locked ? 'locked' : ''}" data-talent="${t.id}" ${locked || max || store.data.wallet < cost ? 'disabled' : ''}><span class="talent-icon">${t.icon}</span><div><b>${t.name}</b><small>${n} / ${t.max}</small><p>${t.desc}</p><em>${max ? '已达上限' : locked ? '需要前置节点 1 级' : `✧ ${cost} 星髓`}</em></div></button>`;
              })
              .join('<div class="talent-link"></div>')}</section>`
        )
        .join(
          ''
        )}</div><p class="modal-hint" id="storageHint">${store.available ? '进度保存在本浏览器；可在设置中备份或导入存档。' : '自动保存不可用；请在设置中导出存档。'}</p></div>`;
    document.querySelectorAll('[data-talent]').forEach(
      el =>
        (el.onclick = () => {
          if (store.purchase(el.dataset.talent)) {
            const y = $('overlay').scrollTop;
            sfx('upgrade', { power: 0.7 });
            talentScreen();
            $('overlay').scrollTop = y;
          }
        })
    );
    $('backBtn').onclick = menu;
    $('refundBtn').onclick = () => {
      const amount = store.refund();
      talentScreen();
      toast(`已返还 ${amount} 星髓`);
    };
  }
  function exportSave() {
    const blob = new Blob([JSON.stringify({ ...store.data, archive: journal.export() })], { type: 'application/json' }),
      url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = '霓虹裂隙-存档.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('存档已导出');
  }
  $('importFile').onchange = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw Error('存档文件超过 2 MB。');
      const raw = JSON.parse(await file.text());
      const hasArchive = raw != null && Object.hasOwn(raw, 'archive');
      if (hasArchive && !journal.isArchive(raw.archive)) throw Error('图鉴数据格式错误。');
      store.importSave(raw);
      const archiveSaved = !hasArchive || journal.import(raw.archive);
      live.loadout = structuredClone(store.data.loadout);
      live.ui.settings();
      toast(store.available && archiveSaved ? '存档已导入' : '已载入，但未能完整保存到浏览器，请保留原文件。');
    } catch (err) {
      toast('导入失败：' + err.message);
    }
  };
  function renderPauseOverview() {
    live.pausePage = 'overview';
    const lifeSteal =
      (activeNow('drain') ? D.balance.drain.damageHeal : 0) + D.bloodCircuitRate(live.p);
    const damageMultiplier =
      (live.p.relicDamageMultiplier ?? 1) *
      (live.p.overloadLens ? 1.32 : 1) *
      (live.p.shatter && activeNow('frost') ? 1.35 : 1) *
      (live.p.clarity && live.p.unhurtTime >= 8 ? 1.28 : 1) *
      (live.p.lowBerserk && live.p.hp / live.p.maxHp < 0.4 ? 1.25 : 1) *
      (1 + Math.min(3, live.p.furyStacks?.length || 0) * 0.1 * live.p.dashFury);
    const companionMultiplier = live.p.dronePower * D.combat.companion.damageMultiplier * (companionFrenzyActive() ? 1.2 : 1);
    const cooldown = i => {
      const slot = live.p.extra[i],
        def = D.byId(D.actives, slot.id),
        total = slot.cd > 0 && slot.totalCd ? slot.totalCd : extraCooldown(def);
      return `${slot.cd.toFixed(1)} / ${total.toFixed(1)} 秒`;
    };
    const stats = [
      ['生命', `${Math.ceil(live.p.hp)} / ${Math.ceil(live.p.maxHp)}`],
      ['普攻伤害', live.p.damage.toFixed(1)],
      [
        '攻击速度',
        live.p.weaponId === 'orbit'
          ? `${orbitWeaponStats().speed.toFixed(1)} 弧度/秒`
          : `${(attackSpeed() / live.p.rate).toFixed(2)} 次/秒`
      ],
      ['攻击范围', Math.round(currentRange())],
      ['暴击率', `${Math.round(Math.min(1, live.p.crit + (activeNow('rage') ? 0.15 : 0)) * 100)}%`],
      ['暴击伤害', `${Math.round(live.p.critDamage * 100)}%`],
      ['移动速度', Math.round(live.p.speed)],
      ['闪避率', `${Math.round(Math.min(1, live.p.dodgeChance || 0) * 100)}%`],
      ['冲刺伤害', dashPower().toFixed(1)],
      ['冲刺距离', Math.round(live.p.dashDistance+(live.p.companionDistance||0))],
      ['当前吸血', `${Math.round(lifeSteal * 100)}%`],
      ['通用伤害倍率', `×${damageMultiplier.toFixed(2)}`],
      ['伴星伤害倍率', `×${companionMultiplier.toFixed(2)}`],
      [`职业技能 ${bindingLabel('skill')} 冷却`, `${live.p.skillCd.toFixed(1)} / ${live.p.skillMax.toFixed(1)} 秒`],
      [`主动技能 ${bindingLabel('extra0')} 冷却`, cooldown(0)],
      [`主动技能 ${bindingLabel('extra1')} 冷却`, cooldown(1)]
    ];
    const relics = live.run.relics.map(id => D.byId(D.relics, id)?.name || id).join(' · ') || '尚未取得';
    const weapon = D.byId(D.arsenal[live.p.classId], live.p.weaponId)?.name || '—';
    const upgrades = Object.values(live.run.upgrades).reduce((a, n) => a + n, 0);
    const passive = D.passives.find(a => a.id === live.run.passive)?.name || '—';
    const modules = Object.entries(live.run.modules)
      .map(([slot, id]) => D.modules[slot]?.find(m => m.id === id)?.name)
      .filter(Boolean)
      .join(' / ');
    const actives = live.run.actives
      .map(id => D.byId(D.actives, id)?.name)
      .filter(Boolean)
      .join(' / ');
    $('overlay').innerHTML =
      `<div class="modal pause-panel"><div class="pause-heading"><div><div class="eyebrow">SIGNAL ON HOLD / ${config().name}</div><h2>裂隙已暂停</h2></div><div class="pause-meta">${live.run.difficulty.name} · 第 ${live.run.sector} 关<br>本局星髓 +${live.run.earned}</div></div><div class="pause-stats">${stats.map(([name, value]) => `<div${name === '通用伤害倍率' ? ' title="不含暴击和目标状态等条件；毒伤独立结算。"' : name === '伴星伤害倍率' ? ' title="包含伴星基础系数和伴星专属加成；还会叠加通用伤害倍率。"' : ''}><span>${name}</span><b>${value}</b></div>`).join('')}</div><div class="pause-loadout"><div><span>武器 / 被动</span><b>${escapeHtml(weapon)} / ${escapeHtml(passive)}</b></div><div><span>遗物</span><b>${escapeHtml(relics)}</b></div><div class="pause-loadout-wide"><span>技能 / 调校</span><b>${escapeHtml(actives)} · ${escapeHtml(modules)}</b></div></div><div class="pause-actions"><button class="primary" id="resumeBtn">继续探索</button><button class="secondary" id="upgradesBtn">查看全部强化 · ${upgrades}</button><button class="secondary" id="pauseSettingsBtn">设置</button><button class="secondary" id="quitBtn">带回星髓 · 结束本局</button></div></div>`;
    $('resumeBtn').onclick = () => pause();
    if (live.run.range) {
      $('quitBtn').textContent = live.run.effectTest ? '退出演示' : '退出靶场';
      $('resumeBtn').textContent = '继续测试';
    }
    $('quitBtn').onclick = () => finish(false, true);
    $('upgradesBtn').onclick = renderPauseUpgrades;
    $('pauseSettingsBtn').onclick = renderPauseSettings;
  }
  function renderPauseUpgrades() {
    live.pausePage = 'upgrades';
    const picks = Object.entries(live.run.upgrades);
    $('overlay').innerHTML =
      `<div class="modal pause-detail"><div class="eyebrow">BUILD / 已获得强化</div><h2>本局强化</h2><div class="pause-upgrade-list">${
        picks.length
          ? picks
              .map(([id, n]) => {
                const u = D.byId(D.upgrades, id);
                return `<div class="pause-upgrade"><div><b>${escapeHtml(u?.name || id)}</b><span>×${n}</span></div><p>${escapeHtml(u ? (u.describe ? u.describe(live.p) : u.desc || u.text || '') : '')}</p></div>`;
              })
              .join('')
          : '<p>尚未获得局内强化</p>'
      }</div><div class="modal-actions"><button class="secondary" id="pauseBackBtn">返回暂停页面</button></div></div>`;
    $('pauseBackBtn').onclick = renderPauseOverview;
  }
  function renderPauseSettings() {
    live.pausePage = 'settings';
    $('overlay').innerHTML =
      `<div class="modal pause-detail"><div class="eyebrow">SETTINGS / 设置</div><h2>游戏设置</h2>${settingsHTML()}<div class="modal-actions"><button class="secondary" id="pauseBackBtn">返回暂停页面</button></div></div>`;
    $('pauseBackBtn').onclick = renderPauseOverview;
    bindSettings(renderPauseSettings);
  }
  return {
    keybindingsScreen,
    formatRunTime,
    historyUpgrades,
    renderUpgradeDetail,
    records,
    talentScreen,
    exportSave,
    renderPauseOverview,
    renderPauseUpgrades
  };
};
