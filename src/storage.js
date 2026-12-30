/* Versioned, validated local saves; v1 records are migrated without deleting them. */
window.RiftStore = (() => {
  const KEY = 'neon-rift-v2',
    BACKUP = 'neon-rift-v2-backup';
  const defaultBindings = {
    up: 'KeyW',
    down: 'KeyS',
    left: 'KeyA',
    right: 'KeyD',
    dash: 'Space',
    skill: 'KeyJ',
    extra0: 'KeyK',
    extra1: 'KeyL',
    pause: 'Escape',
    build: 'Tab',
    mute: 'KeyM',
    reroll: 'KeyR',
    pick1: 'Digit1',
    pick2: 'Digit2',
    pick3: 'Digit3'
  };
  const bindingNames = {
    up: '向上移动',
    down: '向下移动',
    left: '向左移动',
    right: '向右移动',
    dash: '冲刺 / 开幕跳过',
    skill: '职业技能',
    extra0: '主动技能一',
    extra1: '主动技能二',
    pause: '暂停 / 继续',
    build: '查看构筑',
    mute: '切换静音',
    reroll: '重选强化',
    pick1: '选择第 1 张',
    pick2: '选择第 2 张',
    pick3: '选择第 3 张'
  };
  const validKey = code => /^(Key[A-Z]|Digit[0-9]|Space|Tab|Escape|ShiftLeft|ShiftRight|Enter|Backspace)$/.test(code);
  const keyLabel = code =>
    ({ Space: '空格', Escape: 'Esc', Tab: 'Tab', ShiftLeft: '左 Shift', ShiftRight: '右 Shift', Enter: 'Enter', Backspace: '退格' })[
      code
    ] || code.replace(/^(Key|Digit)/, '');
  function validateBindings(raw) {
    const next = { ...defaultBindings };
    if (!raw || typeof raw !== 'object') return next;
    const values = Object.keys(next).map(action => raw[action] ?? next[action]);
    if (
      values.every(validKey) &&
      new Set(values).size === values.length &&
      Object.keys(next).every((action, i) => values[i] !== 'Escape' || action === 'pause')
    )
      Object.keys(next).forEach((action, i) => (next[action] = values[i]));
    return next;
  }
  const integer = (n, max = 100000000) => (Number.isFinite(n) ? Math.max(0, Math.min(max, Math.floor(n))) : 0);
  // 只保留可验证的构筑数据。旧战绩缺少配置时仍可读取原有的强化列表。
  function historyBuild(b, cls) {
    const D = RiftData;
    if (!b || !Object.hasOwn(D.arsenal, cls) || !D.arsenal[cls].some(w => w.id === b.weapon)) return null;
    if (
      !Array.isArray(b.actives) ||
      b.actives.length !== 2 ||
      new Set(b.actives).size !== 2 ||
      !b.actives.every(id => D.actives.some(a => a.id === id)) ||
      !D.passives.some(x => x.id === b.passive)
    )
      return null;
    const modules = {},
      talents = {};
    for (const [slot, items] of Object.entries(D.modules)) {
      if (!items.some(m => m.id === b.modules?.[slot])) return null;
      modules[slot] = b.modules[slot];
    }
    for (const t of D.talents) {
      const n = integer(b.talents?.[t.id], t.max);
      if (n) talents[t.id] = n;
    }
    const order = Array.isArray(b.order) ? b.order.slice(0, 512).filter(id => typeof id === 'string' && id.length <= 81) : [];
    return {
      weapon: b.weapon,
      actives: [...b.actives],
      passive: b.passive,
      modules,
      talents,
      order,
      level: Math.max(1, integer(b.level, 999)),
      crown: typeof b.crown === 'string' ? b.crown.slice(0, 80) : null
    };
  }
  const defaults = () => ({
    version: 2,
    demoRevision: 8,
    unlocks: [...RiftData.freeUnlocks],
    wallet: 0,
    best: 0,
    wins: 0,
    runs: 0,
    totalEarned: 0,
    talents: {},
    history: [],
    bossChallengeClears: [],
    bossChallengeUnlocks: [],
    bossChallengeOrderRevision: 4,
    achievements: [],
    title: '',
    stats: {
      kills: 0,
      dashKills: 0,
      bestCombo: 0,
      perfectRooms: 0,
      perfectDodges: 0,
      parries: 0,
      casts: 0,
      renewals: 0,
      purged: 0,
      winsStandard: 0,
      winsHard: 0,
      winsNightmare: 0,
      secretFound: 0,
      flawlessFinal: 0,
      perfectDance: 0,
      tenRoomClassesWon: [],
      nightmareClassesWon: [],
      tenRoomWins: 0,
      crystalsTriggered: 0,
      bloodFeast: 0,
      absoluteZero: 0,
      mightyStrike: 0,
      highHealth: 0,
      companionsMax: 0,
      maxMechanisms: 0,
      flawlessAbyssMid: 0,
      rapidDodges: 0,
      hardestNightmare: 0
    },
    settings: { sound: false, shake: true, range: true },
    loadout: {
      weapons: { mage: 'standard', blade: 'standard', warden: 'standard' },
      classId: 'mage',
      difficulty: 'standard',
      actives: ['rage', 'shield'],
      passive: 'stride',
      modules: { core: 'standard', mobility: 'standard' }
    }
  });
  function countUpgrades(order) {
    const levels = new Map();
    for (const id of order) if (!id.startsWith('@')) levels.set(id, (levels.get(id) || 0) + 1);
    return levels;
  }
  function upgradeLevels(order) {
    return Array.from(countUpgrades(order), ([id, level]) => ({ id, level }));
  }
  function restoreOrder(cards, order = []) {
    const counts = countUpgrades(order);
    for (const { id, level } of cards) {
      const count = counts.get(id) || 0;
      if (level <= count) continue;
      for (let i = count; i < level && order.length < 512; i++) order.push(id);
      counts.set(id, level);
    }
    return order;
  }
  function historyRecord(x) {
    const build = historyBuild(x.build, x.classId);
    const h = {
      classId: x.classId === 'engineer' ? 'engineer' : Object.hasOwn(RiftData.classes, x.classId) ? x.classId : 'mage',
      won: x.won === true,
      quit: x.quit === true,
      endedAt: integer(x.endedAt, 8640000000000000),
      cause: String(x.cause || '').slice(0, 100),
      bestCombo: integer(x.bestCombo),
      build,
      difficulty: RiftData.difficulties.some(d => d.id === x.difficulty) ? x.difficulty : null,
      kills: integer(x.kills),
      sector: integer(x.sector, 10),
      totalSectors: x.totalSectors === 10 || x.sector > 6 ? 10 : 6,
      earned: integer(x.earned),
      time: integer(x.time),
      seed: String(x.seed || '').slice(0, 24)
    };
    // 旧版可能只有等级，或获取顺序不完整。只在读取旧档时补齐。
    if (Array.isArray(x.upgrades)) {
      const cards = x.upgrades
        .slice(0, 256)
        .filter(u => typeof u?.id === 'string' && u.id && !u.id.startsWith('@'))
        .map(u => ({ id: u.id.slice(0, 80), level: integer(u.level, 999) }))
        .filter(u => u.level);
      if (!build) h.upgrades = cards;
      else restoreOrder(cards, build.order);
    } else if (!build && Array.isArray(x.build?.order)) {
      h.upgrades = upgradeLevels(x.build.order.slice(0, 512).filter(id => typeof id === 'string' && id.length <= 81));
    }
    return h;
  }
  // 将旧技能映射到现有 ID，不改写传入的存档。
  function migrateBlink(raw) {
    return {
      ...raw,
      unlocks: Array.isArray(raw.unlocks) ? raw.unlocks.map(id => (id === 'actives:blink' ? 'actives:renewal' : id)) : raw.unlocks,
      loadout: {
        ...raw.loadout,
        actives: Array.isArray(raw.loadout?.actives)
          ? raw.loadout.actives.map(id => (id === 'blink' ? 'renewal' : id))
          : raw.loadout?.actives
      },
      stats: { ...raw.stats, renewals: Math.max(integer(raw.stats?.renewals), integer(raw.stats?.blinks)) },
      achievements: Array.isArray(raw.achievements) ? raw.achievements.map(id => (id === 'blink' ? 'renewal' : id)) : raw.achievements,
      title: raw.title === 'blink' ? 'renewal' : raw.title
    };
  }
  const bossOrder = ['keeper', 'astral', 'clock', 'colossus', 'sphere'];
  function restoreChallenges(s, raw) {
    if (Array.isArray(raw.bossChallengeClears)) s.bossChallengeClears = bossOrder.filter(id => raw.bossChallengeClears.includes(id));
    if (Array.isArray(raw.bossChallengeUnlocks))
      s.bossChallengeUnlocks = bossOrder.filter(id => raw.bossChallengeUnlocks.includes(id));
    if (raw.bossChallengeOrderRevision !== 4 && Array.isArray(raw.bossChallengeClears)) {
      const oldOrder =
        raw.bossChallengeOrderRevision === 3
          ? ['keeper', 'colossus', 'astral', 'clock', 'sphere']
          : ['keeper', 'colossus', 'clock', 'astral', 'sphere'];
      for (let i = 1; i < oldOrder.length; i++)
        if (s.bossChallengeClears.includes(oldOrder[i - 1]) && !s.bossChallengeUnlocks.includes(oldOrder[i]))
          s.bossChallengeUnlocks.push(oldOrder[i]);
    }
  }
  function restoreLoadout(s, raw) {
    if (Object.hasOwn(RiftData.classes, raw.loadout?.classId)) s.loadout.classId = raw.loadout.classId;
    if (RiftData.byId(RiftData.difficulties, raw.loadout?.difficulty)) s.loadout.difficulty = raw.loadout.difficulty;
    const activeIds = (Array.isArray(raw.loadout?.actives) ? raw.loadout.actives : [])
      .filter((id, i, a) => RiftData.actives.some(x => x.id === id) && a.indexOf(id) === i)
      .slice(0, 2);
    for (const id of ['rage', 'shield']) if (activeIds.length < 2 && !activeIds.includes(id)) activeIds.push(id);
    s.loadout.actives = activeIds;
    if (raw.loadout?.classId === 'engineer') s.loadout.classId = 'warden';
    if (RiftData.passives.some(a => a.id === raw.loadout?.passive)) s.loadout.passive = raw.loadout.passive;
    for (const slot of Object.keys(RiftData.modules))
      if (RiftData.modules[slot].some(x => x.id === raw.loadout?.modules?.[slot])) s.loadout.modules[slot] = raw.loadout.modules[slot];
    const known = new Set(RiftData.unlocks.map(u => u.key));
    const oldEquipped =
      raw.demoRevision < 3 || raw.demoRevision == null
        ? [
            'classes:' + s.loadout.classId,
            ...s.loadout.actives.map(id => 'actives:' + id),
            'passives:' + s.loadout.passive,
            ...Object.entries(s.loadout.modules).map(([slot, id]) => `modules:${slot}:${id}`)
          ]
        : [];
    s.unlocks = [
      ...new Set(
        [...RiftData.freeUnlocks, ...(Array.isArray(raw.unlocks) ? raw.unlocks : []), ...oldEquipped].filter(key => known.has(key))
      )
    ];
    if (!s.unlocks.includes('classes:' + s.loadout.classId)) s.loadout.classId = 'mage';
    s.loadout.actives = s.loadout.actives.filter(id => s.unlocks.includes('actives:' + id));
    for (const id of ['rage', 'shield'])
      if (s.loadout.actives.length < 2 && !s.loadout.actives.includes(id)) s.loadout.actives.push(id);
    if (!s.unlocks.includes('passives:' + s.loadout.passive)) s.loadout.passive = 'stride';
    for (const slot of Object.keys(s.loadout.modules))
      if (!s.unlocks.includes(`modules:${slot}:${s.loadout.modules[slot]}`)) s.loadout.modules[slot] = 'standard';
    for (const cls of Object.keys(RiftData.arsenal)) {
      const id = raw.loadout?.weapons?.[cls];
      if (RiftData.arsenal[cls].some(w => w.id === id) && s.unlocks.includes(`weapons:${cls}:${id}`)) s.loadout.weapons[cls] = id;
    }
  }
  function restoreProgress(s, raw) {
    for (const key of Object.keys(s.stats)) if (!Array.isArray(s.stats[key])) s.stats[key] = integer(raw.stats?.[key]);
    for (const key of ['tenRoomClassesWon', 'nightmareClassesWon'])
      s.stats[key] = [
        ...new Set(Array.isArray(raw.stats?.[key]) ? raw.stats[key].filter(id => Object.hasOwn(RiftData.classes, id)) : [])
      ];
    s.achievements = RiftData.achievements
      .filter(a => Array.isArray(raw.achievements) && raw.achievements.includes(a.id))
      .map(a => a.id);
    if (s.achievements.includes(raw.title)) s.title = raw.title;
    if (Array.isArray(raw.history))
      s.history = raw.history
        .slice(0, 20)
        .filter(x => x && typeof x === 'object')
        .map(historyRecord);
    for (const [id, key] of [
      ['standard', 'winsStandard'],
      ['hard', 'winsHard'],
      ['nightmare', 'winsNightmare']
    ])
      s.stats[key] = Math.max(s.stats[key], s.history.filter(h => h.won && h.difficulty === id).length);
    // 十关通关与六关通关分开统计；仅继承能够从旧档确认的职业与难度。
    const tenRoomHistory = s.history.filter(h => h.won && h.sector === 10);
    s.stats.tenRoomWins = Math.max(
      s.stats.tenRoomWins,
      tenRoomHistory.length,
      s.stats.winsHard + s.stats.winsNightmare,
      (raw.demoRevision || 0) < 6 ? integer(raw.stats?.demoWins) : 0
    );
    for (const h of tenRoomHistory) {
      if (Object.hasOwn(RiftData.classes, h.classId) && !s.stats.tenRoomClassesWon.includes(h.classId))
        s.stats.tenRoomClassesWon.push(h.classId);
      if (
        h.difficulty === 'nightmare' &&
        Object.hasOwn(RiftData.classes, h.classId) &&
        !s.stats.nightmareClassesWon.includes(h.classId)
      )
        s.stats.nightmareClassesWon.push(h.classId);
    }
    if ((raw.demoRevision || 0) < 6)
      s.stats.tenRoomClassesWon = [
        ...new Set([
          ...s.stats.tenRoomClassesWon,
          ...(Array.isArray(raw.stats?.classesWon) ? raw.stats.classesWon.filter(id => Object.hasOwn(RiftData.classes, id)) : [])
        ])
      ];
    s.stats.bestCombo = Math.max(s.stats.bestCombo, integer(raw.stats?.flawlessCombo));
    // 修订 8 以前只有解锁记录。按已去重的成就补发，修订号与余额一起保存。
    if ((raw.demoRevision || 0) < 8) {
      for (const a of RiftData.achievements) if (s.achievements.includes(a.id)) awardAchievement(s, a);
    }
    unlockAchievements(s);
    if (!difficultyUnlocked(s.loadout.difficulty, s)) s.loadout.difficulty = 'standard';
    s.achievements = RiftData.achievements.filter(a => s.achievements.includes(a.id)).map(a => a.id);
  }
  // 旧天赋退款先于成就结算，退役芯片退款在结算后，保留历史顺序。
  function refundRetiredTalents(s, raw) {
    if ((raw.demoRevision || 0) < 5) {
      const levels = integer(raw.talents?.vigor, 2);
      for (let i = 0; i < levels; i++) s.wallet += 70 + i * Math.round(70 * RiftData.balance.talentCostGrowth);
      const extra = Math.max(0, integer(raw.talents?.protocol, 3) - 2);
      if (extra) s.wallet += 65 + 2 * Math.round(65 * RiftData.balance.talentCostGrowth);
    }
  }
  function refundRetiredChips(s, raw) {
    // v0.3 weapon chips are retired; reimburse each purchased chip once.
    if ((raw.demoRevision || 0) < 4) {
      for (const id of ['heavy', 'light', 'scope'])
        if (
          (Array.isArray(raw.unlocks) && raw.unlocks.includes('modules:weapon:' + id)) ||
          ((raw.demoRevision || 0) < 3 && raw.loadout?.modules?.weapon === id)
        )
          s.wallet += 30;
    }
  }
  function validate(raw, strict = false) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || (strict && raw.version !== 2)) throw Error('这不是有效的 v2 存档。');
    if (strict && (!Number.isFinite(raw.wallet) || !raw.talents || typeof raw.talents !== 'object'))
      throw Error('存档缺少货币或天赋数据。');
    raw = migrateBlink(raw);
    const s = defaults();
    restoreChallenges(s, raw);
    s.bindings = validateBindings(raw.bindings);
    for (const k of ['wallet', 'best', 'wins', 'runs', 'totalEarned']) s[k] = integer(raw[k]);
    refundRetiredTalents(s, raw);
    for (const t of RiftData.talents) {
      s.talents[t.id] = integer(raw.talents?.[t.id], t.max);
      if (t.parent && !s.talents[t.parent]) s.talents[t.id] = 0;
    }
    for (const k of Object.keys(s.settings)) if (typeof raw.settings?.[k] === 'boolean') s.settings[k] = raw.settings[k];
    restoreLoadout(s, raw);
    restoreProgress(s, raw);
    refundRetiredChips(s, raw);
    return s;
  }
  let data = defaults(),
    available = true,
    message = '',
    sandboxOriginal = null;
  try {
    let loaded = false,
      corrupt = false;
    for (const key of [KEY, BACKUP, 'neon-rift-v1']) {
      const text = localStorage.getItem(key);
      if (text === null) continue;
      try {
        data = validate(JSON.parse(text), key !== 'neon-rift-v1');
        loaded = true;
      } catch (_) {
        corrupt = true;
        continue;
      }
      if (key === BACKUP) message = '主存档缺失或损坏，已恢复上次备份。';
      else if (key === 'neon-rift-v1') message = '旧版探索记录已继承。';
      break;
    }
    if (!loaded && corrupt) message = '存档及备份无法读取，已建立新档；可导入你保存的备份。';
  } catch (_) {
    available = false;
    message = '浏览器存储不可用；请使用导出存档保存进度。';
  }
  function flush(backup = false) {
    if (sandboxOriginal) return true;
    try {
      const text = JSON.stringify(data);
      localStorage.setItem(KEY, text);
      if (backup)
        try {
          localStorage.setItem(BACKUP, text);
        } catch (_) {}
      available = true;
      message = '';
      return true;
    } catch (_) {
      available = false;
      message = '自动保存失败，请使用导出存档保存进度。';
      return false;
    }
  }
  function checkpoint() {
    return flush(true);
  }
  function beginSandbox() {
    if (!sandboxOriginal) {
      sandboxOriginal = data;
      data = structuredClone(data);
    }
  }
  function endSandbox() {
    if (sandboxOriginal) {
      data = sandboxOriginal;
      sandboxOriginal = null;
    }
  }
  function cost(t, level = data.talents[t.id] || 0) {
    return t.cost + level * (t.costStep ?? Math.round(t.cost * RiftData.balance.talentCostGrowth));
  }
  function purchase(id) {
    const t = RiftData.byId(RiftData.talents, id);
    if (!t) return false;
    const n = data.talents[id] || 0,
      c = cost(t, n);
    if (n >= t.max || data.wallet < c || (t.parent && !data.talents[t.parent])) return false;
    data.wallet -= c;
    data.talents[id] = n + 1;
    checkpoint();
    return true;
  }
  function refund() {
    let sum = 0;
    for (const t of RiftData.talents) {
      for (let i = 0; i < (data.talents[t.id] || 0); i++) sum += cost(t, i);
    }
    data.wallet += sum;
    data.talents = {};
    checkpoint();
    return sum;
  }
  function importSave(raw) {
    const next = validate(typeof raw === 'string' ? JSON.parse(raw) : raw, true);
    if (!sandboxOriginal)
      try {
        localStorage.setItem(BACKUP, JSON.stringify(data));
      } catch (_) {}
    data = next;
    flush();
    return data;
  }
  function difficultyUnlocked(id, s = data) {
    return (
      id === 'standard' ||
      (id === 'hard' && s.stats.winsStandard + s.stats.winsHard + s.stats.winsNightmare > 0) ||
      (id === 'nightmare' && s.stats.winsHard + s.stats.winsNightmare > 0)
    );
  }
  function awardAchievement(s, a) {
    const amount = RiftData.achievementRewards[a.tier];
    s.wallet += amount;
    s.totalEarned += amount;
    return amount;
  }
  function unlockAchievements(s = data) {
    let fresh, reward = 0;
    // 奖励也计入“淘光者”，同次结算中可继续解锁。
    do {
      fresh = false;
      for (const a of RiftData.achievements) {
        if (s.achievements.includes(a.id) || achievementProgress(a, s) < a.goal) continue;
        s.achievements.push(a.id);
        reward += awardAchievement(s, a);
        fresh = true;
      }
    } while (fresh);
    return reward;
  }
  function achievementProgress(a, s = data) {
    if (a.stat === 'totalEarned') return s.totalEarned;
    if (a.stat === 'bossChallengeCount')
      return ['keeper', 'colossus', 'astral', 'clock', 'sphere'].filter(id => s.bossChallengeClears.includes(id)).length;
    if (a.stat === 'weaponsUnlocked')
      return Object.entries(RiftData.arsenal).reduce(
        (count, [cls, weapons]) =>
          count +
          (s.unlocks.includes('classes:' + cls) ? weapons.filter(w => s.unlocks.includes('weapons:' + cls + ':' + w.id)).length : 0),
        0
      );
    const value = s.stats[a.stat];
    return Array.isArray(value) ? value.length : value || 0;
  }
  function owns(key) {
    return data.unlocks.includes(key);
  }
  function entryHealth(loadout = data.loadout) {
    const cls = RiftData.classes[loadout.classId] || RiftData.classes.mage;
    const talent = loadout.difficulty === 'nightmare' ? 0 : (data.talents.vital || 0) * RiftData.balance.talentEffects.vital;
    const base = cls.hp + talent;
    return { base: cls.hp, talent, health: base };
  }
  function unlock(key) {
    const item = RiftData.unlocks.find(u => u.key === key);
    if (!item) return false;
    if (owns(key)) return true;
    if (data.wallet < item.cost) return false;
    data.wallet -= item.cost;
    data.unlocks.push(key);
    checkpoint();
    return true;
  }
  data.bindings ||= { ...defaultBindings };
  return {
    get data() {
      return data;
    },
    get available() {
      return available;
    },
    get message() {
      return message;
    },
    defaultLoadout: () => defaults().loadout,
    defaultBindings,
    bindingNames,
    keyLabel,
    validKey,
    validateBindings,
    beginSandbox,
    endSandbox,
    flush,
    checkpoint,
    cost,
    purchase,
    refund,
    importSave,
    validate,
    upgradeLevels,
    restoreOrder,
    owns,
    unlock,
    difficultyUnlocked,
    achievementProgress,
    unlockAchievements,
    entryHealth
  };
})();
