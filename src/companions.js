// 伴星与僚机行为
window.createRiftCompanions = function (live, services) {
  'use strict';
  const { D, C, TAU, clamp, distSq, sfx, soundPan, droneCount, nearest, ring, label, arcFX, heal, strike } = services;
  function companionList() {
    while (live.p.legacyCompanions.length < live.p.drones) live.p.legacyCompanions.push({ kind: 'normal', timer: 0, hits: {} });
    const list = live.p.legacyCompanions.slice(0, live.p.drones);
    for (const c of live.p.companions) list.push(c);
    return list;
  }
  function companionFrenzyActive() {
    return !!live.p.companionFrenzy && (live.p.skillTime > 0 || live.p.extra.some(s => s.time > 0));
  }
  function orbitOf(kind) {
    switch (kind) {
      case 'normal':
      case 'lance':
        return 'outer';
      case 'mortar':
      case 'gun':
        return 'inner';
      case 'medic':
      case 'lucky':
        return 'lucky';
      default:
        return kind;
    }
  }
  function companionFollowPosition(c, i, n, list = companionList()) {
    // 医疗与幸运伴星交替排列。按同类序号计算槽位，避免每颗伴星重建临时数组。
    const orbitGroup = orbitOf(c.kind);
    let count = 0,
      same = 0,
      rank = -1;
    for (const peer of list) {
      if (orbitOf(peer.kind) !== orbitGroup) continue;
      if (peer === c && rank < 0) rank = orbitGroup === 'lucky' ? same : count;
      if (peer.kind === c.kind) same++;
      count++;
    }
    const index = rank < 0 ? 0 : orbitGroup === 'lucky' ? rank + Math.min(count - same, rank + Number(c.kind === 'lucky')) : rank;
    const melee = c.kind === 'orbit',
      attacker = !['guard', 'medic', 'lucky'].includes(c.kind);
    const phase =
      orbitGroup === 'inner' ? Math.PI / 3 : orbitGroup === 'guard' ? Math.PI / 6 : orbitGroup === 'lucky' ? Math.PI / 4 : 0;
    const a =
      (live.run.time +
        (melee ? live.p.orbitPrecisionBonus || 0 : 0) +
        (attacker || orbitGroup === 'inner' ? live.p.frenzyOrbitBonus || 0 : 0)) *
        (melee ? D.combat.companion.meleeRotation : D.combat.companion.rotation) +
      phase +
      (index * TAU) / Math.max(1, count);
    const r = D.companions[c.kind].radius + (melee ? live.p.orbitRangeBonus : 0);
    const dock = live.tech.deployed;
    const x = live.p.x + Math.cos(a) * r,
      y = live.p.y + Math.sin(a) * r;
    if (!dock) return { x, y, a, r };
    const t = clamp((live.run.time - dock.end) / 0.25, 0, 1);
    let origin = dock.positions.get(c);
    if (!origin) {
      origin = { x: dock.x + Math.cos(a) * r, y: dock.y + Math.sin(a) * r };
      dock.positions.set(c, origin);
    }
    if (t === 0) {
      origin.x = dock.x + Math.cos(a) * r;
      origin.y = dock.y + Math.sin(a) * r;
    }
    return { x: origin.x + (x - origin.x) * t, y: origin.y + (y - origin.y) * t, a, r };
  }
  function companionPosition(c, i, n, list = companionList()) {
    return scoutPosition(c, companionFollowPosition(c, i, n, list));
  }
  function scoutPosition(c, follow) {
    return c.scout ? { ...follow, x: c.scout.x, y: c.scout.y, a: c.scout.angle ?? follow.a } : follow;
  }
  function updateSmartCompanion(c, follow, range, dt) {
    if (!live.p.guardianOrbit || ['guard', 'medic', 'lucky', 'orbit'].includes(c.kind)) return;
    let scout = c.scout;
    if (!scout && live.run.time >= (c.smartCheckAt || 0)) {
      c.smartCheckAt = live.run.time + 0.2;
      if (!nearest(follow.x, follow.y, range)) {
        const target = nearest(follow.x, follow.y, Infinity);
        if (target) {
          c.smartTarget = target;
          c.smartSeekAt = live.run.time + 0.2;
          scout = c.scout = { x: follow.x, y: follow.y, angle: follow.a, returning: false };
        }
      }
    }
    if (!scout) return;
    if (!scout.returning && (live.run.time >= (c.smartSeekAt || 0) || c.smartTarget?.dead)) {
      c.smartTarget = nearest(scout.x, scout.y, Infinity);
      c.smartSeekAt = live.run.time + 0.2;
    }
    if (!scout.returning && !c.smartTarget) scout.returning = true;
    const target = scout.returning ? follow : c.smartTarget,
      dx = (target?.x ?? scout.x) - scout.x,
      dy = (target?.y ?? scout.y) - scout.y,
      d = Math.hypot(dx, dy);
    if (scout.returning && d <= 1200 * dt + 4) {
      c.scout = null;
      c.smartTarget = null;
      return;
    }
    const desired = scout.returning ? 0 : c.kind === 'orbit' ? (target?.r || 0) * 0.3 : Math.min(range * 0.65, 160),
      step = Math.min((scout.returning ? 1200 : 420) * dt, Math.max(0, d - desired));
    if (d > 0 && step > 0) {
      scout.x += (dx / d) * step;
      scout.y += (dy / d) * step;
      scout.angle = Math.atan2(dy, dx);
    }
  }
  function updateCompanions(dt) {
    const list = companionList(),
      frenzy = companionFrenzyActive(),
      count = droneCount(),
      rangeFactor = live.p.companionCoordination ? 1 + count * 0.08 : 1,
      rateFactor = (live.p.companionCoordination ? 1 + count * 0.06 : 1) * (live.tech.deployed?.end > live.run.time ? 1.35 : 1);
    if (frenzy) live.p.frenzyOrbitBonus = (live.p.frenzyOrbitBonus || 0) + dt * 0.5;
    live.p.orbitPrecisionBonus =
      (live.p.orbitPrecisionBonus || 0) + dt * ((live.p.orbitCompanionSpeed || 1) - 1) * (1 + (frenzy ? 0.5 : 0));
    list.forEach((c, i) => {
      const d = D.companions[c.kind],
        range = (c.kind === 'orbit' ? D.combat.companion.hitRadius : d.range + (live.p.droneRange - 260)) * rangeFactor,
        follow = companionFollowPosition(c, i, list.length, list);
      if (live.tech.deployed) c.scout = null;
      else updateSmartCompanion(c, follow, range, dt);
      const pos = scoutPosition(c, follow);
      c.timer -=
        c.kind === 'medic'
          ? dt
          : dt *
            rateFactor *
            (frenzy ? 1.5 : 1) *
            (c.kind === 'gun' && live.p.gunCoolant ? 1.3 : 1) *
            (c.kind === 'gun' ? 1 : D.combat.companion.fireRate || 1);
      if (c.kind === 'guard' || c.kind === 'lucky') return;
      if (c.kind === 'medic') {
        if (c.timer <= 0) {
          c.timer = d.rate;
          heal(live.p.maxHp * d.heal);
          ring(pos.x, pos.y, 22, C.mint, 0.25);
          sfx('heal', { pan: soundPan(pos.x), power: 0.3, priority: 0 });
        }
        return;
      }
      if (c.kind === 'orbit') {
        for (const e of live.enemies)
          if (!e.dead && e.age > 0.8 && distSq(e, pos) < (e.r + range) ** 2 && (c.hits[e.id] || 0) <= live.run.time) {
            c.hits[e.id] = live.run.time + (d.rate * live.p.droneRate) / (rateFactor * (frenzy ? 1.5 : 1));
            strike(e, live.p.damage * d.power * live.p.dronePower * D.combat.companion.damageMultiplier, 'drone', 65, false, pos);
            arcFX(pos.x, pos.y, pos.a, 20, 2, C.mint);
          }
        return;
      }
      const gunTarget = c.kind === 'gun' ? nearest(pos.x, pos.y, range, null, true) : null;
      if (c.kind === 'gun') c.aimAngle = gunTarget ? Math.atan2(gunTarget.y - pos.y, gunTarget.x - pos.x) : null;
      if (c.kind === 'gun' && c.gunReloadElapsed != null) {
        c.gunReloadElapsed += dt;
        if (c.gunReloadElapsed + 1e-9 < (live.p.gunCoolant ? 1 : 3)) return;
        c.gunReloadElapsed = null;
        c.gunFireTime = 0;
        c.timer = 0;
      }
      if (c.kind !== 'gun' && c.timer > 0) return;
      const t = c.kind === 'gun' ? gunTarget : nearest(pos.x, pos.y, range, null, true);
      if (!t) return;
      if (c.kind === 'gun' && c.gunFireTime != null) {
        c.gunFireTime += dt;
        if (c.gunFireTime + 1e-9 >= (live.p.gunCoolant ? 10 : 8)) {
          c.gunReloadElapsed = 0;
          return;
        }
      }
      if (c.timer > 0) return;
      if (c.kind === 'gun' && c.gunFireTime == null) c.gunFireTime = 0;
      c.timer = d.rate * live.p.droneRate * (live.p.skillTime > 0 && live.run.synergies.includes('stars') ? 0.75 : 1);
      const a = Math.atan2(t.y - pos.y, t.x - pos.x);
      sfx(c.kind === 'gun' ? 'gun' : c.kind === 'mortar' ? 'heavy' : 'drone', {
        pan: soundPan(pos.x),
        priority: 0,
        power: c.kind === 'mortar' ? 0.5 : 0.7
      });
      live.playerShot(
        pos.x,
        pos.y,
        a,
        live.p.damage * d.power * live.p.dronePower * D.combat.companion.damageMultiplier,
        true,
        d.pierce
      );
      const b = live.bullets[live.bullets.length - 1],
        shotSpeed = d.speed;
      Object.assign(b, {
        vx: Math.cos(a) * shotSpeed,
        vy: Math.sin(a) * shotSpeed,
        speed: shotSpeed,
        remaining: range,
        color: d.color,
        companion: c.kind,
        r: c.kind === 'mortar' ? 6 : 3
      });
    });
  }
  function fireSupport() {
    const target = nearest(live.p.x, live.p.y, 2000);
    if (!target) return false;
    const center = clamp(target.y, live.TOP + 65, live.BOTTOM - 65);
    for (let i = -1; i <= 1; i++) live.supportBeams.push({ y: center + i * 48, delay: 0.8, life: 0.3, fired: false });
    label(live.p.x, live.p.y - 65, '轨道锁定', C.violet, 17);
    sfx('warning', { power: 0.5 });
    return true;
  }
  function wingmanPosition(side) {
    return { x: live.p.x + side * D.finalWingmen.offset, y: live.p.y + 5 };
  }
  function updateFinalWingmen(dt) {
    if (!live.run.finalWingmen) return;
    const boss = live.enemies.find(e => e.colossus && !e.dead);
    if (!boss) return;
    live.run.wingmanTimer -= dt;
    if (live.run.wingmanTimer > 0) return;
    live.run.wingmanTimer += D.finalWingmen.shotInterval;
    for (const side of [-1, 1]) {
      const v = wingmanPosition(side),
        a = Math.atan2(boss.y - v.y, boss.x - v.x);
      live.playerShot(v.x, v.y, a, live.p.damage * D.finalWingmen.damage, true);
      const b = live.bullets.at(-1),
        speed = D.finalWingmen.speed;
      Object.assign(b, {
        wingman: true,
        speed,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        remaining: 2400,
        life: 5,
        r: 2.5,
        color: '#a6f5ef'
      });
    }
  }
  return {
    companionList,
    companionFrenzyActive,
    companionPosition,
    updateCompanions,
    fireSupport,
    wingmanPosition,
    updateFinalWingmen
  };
};
