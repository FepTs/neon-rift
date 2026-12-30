// 成长、经验、随机种子与强化抽取
window.createRiftProgression = function (live, services) {
  'use strict';
  const { D, C, talentValue, droneCount, label, gainXP } = services;
  function setupProgression() {
    Object.assign(live.p, { hitGuard: 0, perfectDraw: 0, perfectSlash: false, dashEndBonus: 0 });
    live.p.range += talentValue('optics');
    live.p.crit += talentValue('precision');
    live.p.dronePower *= 1 + talentValue('orbital');
    live.p.dashGrace += talentValue('graceMemory');
    live.p.extraCD *= 1 - talentValue('tactics');
    if (live.p.classId === 'warden') live.p.skillDuration += talentValue('timing');
    live.p.supportTimer *= 1 - talentValue('protocol');
    live.run.upgradeQueue = [];
    live.run.salvagedXP = 0;
    live.run.perfectDodges = 0;
  }
  function queueUpgrade(level = live.run.level, pool = D.poolForLevel(level), reason = '升级') {
    if (live.run.finalBossDefeated || live.run.settled) return;
    live.run.upgradeQueue.push({ level, pool, reason });
    live.pendingLevels = live.run.upgradeQueue.length;
  }
  function eligibleUpgrades(pool) {
    return D.upgrades.filter(
      u =>
        !u.fallback &&
        (!u.excludes || !u.excludes.some(id => live.run.upgrades[id])) &&
        (!u.requiresCompanionType || live.p.companions.some(c => c.kind === u.requiresCompanionType)) &&
        (!u.requiresAttackCompanion ||
          live.p.drones > 0 ||
          live.p.companions.some(c => !['medic', 'guard', 'lucky'].includes(c.kind))) &&
        u.pool === pool &&
        (!u.only || u.only === live.p.classId) &&
        (!u.weapon || u.weapon === live.p.weaponId) &&
        (!u.weapons || u.weapons.includes(live.p.weaponId)) &&
        (!u.excludeWeapons || !u.excludeWeapons.includes(live.p.weaponId)) &&
        (!u.minAttackCompanions ||
          live.p.drones + live.p.companions.filter(c => !['medic', 'guard', 'lucky'].includes(c.kind)).length >=
            u.minAttackCompanions) &&
        (!u.minCompanions || droneCount() >= u.minCompanions) &&
        !(live.p.weaponId === 'orbit' && ['guard', 'heavy'].includes(u.id)) &&
        (!u.ranged || live.p.classId !== 'blade') &&
        (!u.requires || live.p[u.requires]) &&
        (!u.requiresActive || live.run.actives.includes(u.requiresActive)) &&
        (!u.requiresCompanion || droneCount() > 0) &&
        (live.run.upgrades[u.id] || 0) + (live.p.crownCompanionCard === u.id ? 1 : 0) < u.max
    );
  }
  function collectRoomXP() {
    const remaining = live.gems.filter(g => !g.taken).reduce((sum, g) => sum + g.value, 0);
    live.gems = [];
    const ratio = Math.min(1, D.balance.economy.uncollectedXP + talentValue('insight'));
    const recovered = remaining * ratio;
    if (recovered > 0) {
      live.run.salvagedXP += recovered;
      gainXP(recovered, false);
      label(live.p.x, live.p.y - 55, `清场回收 +${Math.round(recovered * 10) / 10} XP · ${Math.round(ratio * 100)}%`, C.violet, 21);
    }
    return recovered;
  }
  // 用实际击杀经验记账：随机精英、分裂小怪及场景倍率都计入，避免按平均怪数估算丢经验。
  function splitKillXP(e) {
    const full = (e.type === 'boss' ? 65 : e.type === 'mini' ? 2 : e.elite ? 10 : 5) * live.run.route.reward;
    if ((live.shadowContext?.ownerPlayer || live.p).soulAssimilation) {
      live.run.roomXPOriginal = (live.run.roomXPOriginal || 0) + full;
      return full * 1.2;
    }
    const immediate = full * D.balance.economy.killXPShare;
    live.run.roomXPDeferred = (live.run.roomXPDeferred || 0) + (full - immediate);
    live.run.roomXPOriginal = (live.run.roomXPOriginal || 0) + full;
    return immediate;
  }
  function awardRoomXP() {
    if (live.run.roomXPAwarded) return 0;
    live.run.roomXPAwarded = true;
    const amount = live.run.roomXPDeferred || 0;
    live.run.roomXPDeferred = 0;
    if (amount > 0) {
      gainXP(amount);
      label(live.p.x, live.p.y - 82, `通关奖励 +${Math.round(amount * 10) / 10} XP`, C.gold, 22);
    }
    return amount;
  }
  function seeded(seed) {
    let h = 2166136261;
    for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => {
      h += 0x6d2b79f5;
      let t = h;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  let lastAutoSeed = '';
  function freshSeed() {
    let value;
    try {
      const n = new Uint32Array(1);
      crypto.getRandomValues(n);
      value = n[0];
    } catch (_) {
      value = Math.floor(Math.random() * 0x100000000);
    }
    let seed = value.toString(36).toUpperCase().padStart(7, '0');
    if (seed === lastAutoSeed) seed = ((value + 1) >>> 0).toString(36).toUpperCase().padStart(7, '0');
    lastAutoSeed = seed;
    return seed;
  }
  function sample(pool, n) {
    const a = [...pool];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(live.rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a.slice(0, n);
  }
  function sampleUpgrades(pool, n) {
    const lucky = live.p?.companions?.filter(c => c.kind === 'lucky').length || 0;
    const bonus = lucky * 0.15 + (live.p?.crownCompanionChance || 0);
    if (!bonus) return sample(pool, n);
    const remaining = [...pool],
      result = [];
    while (remaining.length && result.length < n) {
      const companions = remaining.filter(u => u.tag?.includes('伴星') || u.id === 'dronePower' || u.id === 'drone'),
        others = remaining.filter(u => !companions.includes(u));
      const chance = Math.min(1, companions.length / remaining.length + bonus),
        group = companions.length && others.length ? (live.rng() < chance ? companions : others) : remaining;
      const chosen = group[Math.floor(live.rng() * group.length)];
      result.push(chosen);
      remaining.splice(remaining.indexOf(chosen), 1);
    }
    return result;
  }
  function sampleUpgradeOptions(pool, previous = [], reroll = false, basicPool = false, mechanismPool = []) {
    const fresh = reroll ? pool.filter(u => !previous.some(o => o.id === u.id)) : pool;
    const preferred = fresh.length >= 3 ? fresh : pool;
    let options,
      performanceHit = false,
      mechanismHit = false;
    const performance = pool.filter(u => u.basicPerformance),
      other = pool.filter(u => !u.basicPerformance);
    if (basicPool && performance.length && other.length) {
      performanceHit = live.rng() < 0.4;
      const group = performanceHit ? performance : other,
        unseen = group.filter(u => fresh.includes(u));
      const first = performanceHit
        ? sample(unseen.length ? unseen : group, 1)[0]
        : sampleUpgrades(unseen.length ? unseen : group, 1)[0];
      const remainingFresh = fresh.filter(u => u.id !== first.id),
        remaining = pool.filter(u => u.id !== first.id);
      options = [first, ...sampleUpgrades(remainingFresh.length >= 2 ? remainingFresh : remaining, 2)];
    } else options = sampleUpgrades(preferred, 3);
    const lucky = live.p?.companions?.filter(c => c.kind === 'lucky').length || 0;
    if (basicPool && mechanismPool.length && options.length >= 3 && live.rng() < Math.min(1, 0.1 + lucky * 0.08)) {
      const freshMechanisms = reroll ? mechanismPool.filter(u => !previous.some(o => o.id === u.id)) : mechanismPool;
      options[2] = sampleUpgrades(freshMechanisms.length ? freshMechanisms : mechanismPool, 1)[0];
      mechanismHit = true;
    }
    return { options, performanceHit, mechanismHit };
  }
  return {
    setupProgression,
    queueUpgrade,
    eligibleUpgrades,
    collectRoomXP,
    splitKillXP,
    awardRoomXP,
    seeded,
    freshSeed,
    sample,
    sampleUpgradeOptions
  };
};
