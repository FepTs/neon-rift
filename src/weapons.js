// 武器攻击与命中判定
window.createRiftWeapons = function (live, services) {
  'use strict';
  const {
    D,
    store,
    C,
    TAU,
    clamp,
    dist,
    distSq,
    sfx,
    soundPan,
    weaponSound,
    hitOrder,
    applyEnemySlow,
    battlefield,
    hitPylon,
    config,
    currentRange,
    attackSpeed,
    clearBullets,
    shieldBlocks,
    bladeImpact,
    segmentDistance,
    circleEntry,
    visible,
    enemyTargetable,
    nearest,
    burst,
    ring,
    arcFX,
    slashLine,
    heal,
    strike
  } = services;
  const laserHits = [],
    laserHitPool = [];
  function weaponVisualPower() {
    if (!live.p) return 1;
    return Math.min(5, (live.p.weaponVfx || 1) + Math.max(0, live.p.damage / config().damage - 1) * 1.25 + (live.p.crit - 0.1) * 1.2);
  }
  function sniperExplosion(target, shot) {
    const radius = D.combat.weapons.sniper.blastRadius;
    ring(target.x, target.y, radius, C.gold, 0.45);
    ring(target.x, target.y, 60, '#fff5de', 0.22);
    burst(target.x, target.y, C.gold, 32, 330);
    live.shake = Math.max(live.shake, 7);
    sfx('blast', { pan: soundPan(target.x), power: 0.8 });
    for (
      let enemyIndex = 0, enemyLimit = live.enemies.length, e;
      enemyIndex < enemyLimit && ((e = live.enemies[enemyIndex]), true);
      enemyIndex++
    )
      if (!e.dead && distSq(e, target) < (radius + e.r) ** 2)
        strike(e, shot.damage * D.combat.weapons.sniper.blastDamage * live.p.sniperBlast, 'blast', 220, false, target);
  }
  function consumeMirror() {
    if (live.p.mirrorEnergy <= 0) return false;
    live.p.mirrorEnergy--;
    if (live.p.mirrorHeal) heal(live.p.mirrorHeal);
    return true;
  }
  function laserAttack(beamSeconds = 0) {
    const channel = beamSeconds > 0;
    const halo = channel && live.p.laserHalo,
      width = (live.p.laserWidth + (channel ? D.combat.weapons.laser.mirrorWidth : 0)) * (halo ? 2.5 : 1);
    for (let i = 0; i < live.p.count; i++) {
      const angle = live.p.angle + (i ? Math.ceil(i / 2) * 0.16 * (i % 2 ? 1 : -1) : 0),
        dx = Math.cos(angle),
        dy = Math.sin(angle);
      const maxLength = currentRange() * (halo ? 2 : 1);
      let length = maxLength,
        tx = live.p.x + dx * length,
        ty = live.p.y + dy * length;
      for (const o of live.obstacles) {
        const t = circleEntry(live.p.x, live.p.y, tx, ty, o.x, o.y, o.r);
        if (t !== Infinity) length = Math.min(length, maxLength * t);
      }
      tx = live.p.x + dx * length;
      ty = live.p.y + dy * length;
      const crystal = battlefield.firstHit(live.p.x, live.p.y, tx, ty, width / 2, circleEntry);
      if (crystal) {
        length *= crystal.t;
        tx = live.p.x + dx * length;
        ty = live.p.y + dy * length;
        hitPylon(crystal.o);
      }
      const hits = laserHits;
      hits.length = 0;
      for (const e of live.enemies) {
        if (!enemyTargetable(e)) continue;
        const t = circleEntry(live.p.x, live.p.y, tx, ty, e.x, e.y, e.r + width / 2);
        if (t === Infinity) continue;
        const hit = laserHitPool[hits.length] || (laserHitPool[hits.length] = {});
        hit.e = e;
        hit.t = t;
        hits.push(hit);
      }
      hits.sort(hitOrder);
      let procs = true;
      const damage =
        live.p.damage *
        (channel ? D.combat.weapons.laser.channelDamage * (1 + live.p.mirrorForce * 0.3) : D.combat.weapons.laser.damage) *
        live.p.laserPower *
        live.p.attackBoost *
        (i ? 0.65 : 1);
      for (const { e } of hits) {
        if (shieldBlocks(e, live.p)) {
          length = Math.min(length, Math.max(0, dist(live.p, e) - e.r));
          break;
        }
        strike(e, damage, 'basic', 45, procs, live.p, 0, false);
        live.tech.laser(e);
        if (procs && live.p.laserPrism) refractLaser(e, damage, width, channel);
        procs = false;
      }
      for (const hit of hits) hit.e = null;
      hits.length = 0;
      live.laserRays.push({
        x: live.p.x,
        y: live.p.y,
        tx: live.p.x + dx * length,
        ty: live.p.y + dy * length,
        width,
        power: weaponVisualPower(),
        life: halo ? 0.6 : 0.22,
        max: halo ? 0.6 : 0.22,
        halo,
        color: channel ? C.violet : C.blue
      });
    }
    if (live.laserRays.length > 35) live.laserRays.splice(0, live.laserRays.length - 35);
    if (!channel) ring(live.p.x, live.p.y, 38, C.blue, 0.2);
  }
  function laserBasicAttack(seconds = 0) {
    if (live.p.killChargeReady) {
      live.p.killChargeReady = false;
      live.p.laserChargeTicks = 3;
    }
    if (live.p.nextStrike > 0) {
      live.p.laserStrikeTicks = 3;
      live.p.laserStrikeBonus = live.p.nextStrike;
      live.p.nextStrike = 0;
    }
    live.expansion.beginAttack();
    if (live.p.attackFocusDamage || live.p.attackFocusCrit) {
      live.p.laserFocusTicks = 3;
      live.p.laserFocusDamage = live.p.attackFocusDamage;
      live.p.laserFocusCrit = live.p.attackFocusCrit;
    }
    live.p.attackFocusCrit = live.p.laserFocusTicks > 0 ? live.p.laserFocusCrit : 0;
    live.p.attackGuaranteedCrit = live.p.laserChargeTicks > 0;
    try {
      live.p.attackBoost =
        (1 + (live.p.laserFocusTicks > 0 ? live.p.laserFocusDamage : 0)) *
        (1 +
          (live.p.attackGuaranteedCrit ? 0.5 : 0) +
          (live.p.laserStrikeTicks > 0 ? live.p.laserStrikeBonus : 0) +
          (live.p.skillEdgeTime > 0 ? 0.35 * live.p.skillEdge : 0)) *
        (live.p.hp / live.p.maxHp < 0.4 ? 1 + live.p.lastStand * 0.15 : 1);
      live.p.attacks++;
      laserAttack(seconds);
    } finally {
      live.p.attackGuaranteedCrit = false;
      live.expansion.endAttack();
      for (const key of ['laserChargeTicks', 'laserStrikeTicks', 'laserFocusTicks']) if (live.p[key] > 0) live.p[key]--;
    }
  }
  function updateLaserChannel(dt, target) {
    if (live.p.weaponId !== 'laser' || !target || live.p.dashTime > 0 || (live.p.classId === 'warden' && live.p.skillTime > 0))
      return false;
    const c = D.combat.weapons.laser;
    if (!live.p.laserChannel && live.p.mirrorEnergy >= 4) {
      live.p.laserChannel = true;
      live.p.laserChannelTick = 0;
      live.p.laserEnergyClock = 0;
      sfx('laser', { power: 0.8 });
    }
    if (!live.p.laserChannel) return false;
    if (live.p.mirrorEnergy <= 0) {
      live.p.laserChannel = false;
      return false;
    }
    let left = dt;
    while (left > 1e-9 && live.p.laserChannel) {
      const step = Math.min(left, c.energyInterval - live.p.laserEnergyClock);
      live.p.laserChannelTick += step;
      live.p.laserEnergyClock += step;
      left -= step;
      while (live.p.laserChannelTick + 1e-9 >= c.channelTick) {
        live.p.laserChannelTick = Math.max(0, live.p.laserChannelTick - c.channelTick);
        laserBasicAttack(c.channelTick);
      }
      if (live.p.laserEnergyClock + 1e-9 >= c.energyInterval) {
        live.p.laserEnergyClock = 0;
        consumeMirror();
        if (live.p.mirrorEnergy <= 0) {
          live.p.laserChannel = false;
          live.p.laserChannelTick = 0;
        }
      }
    }
    return true;
  }
  function refractLaser(origin, damage, width, channel = false) {
    const seen = new Set([origin.id]);
    for (let i = 0; i < 2; i++) {
      const target = nearest(origin.x, origin.y, 200, seen, true);
      if (!target) break;
      seen.add(target.id);
      strike(target, damage * 0.4, 'basic', 30, false, origin, 0, false);
      live.laserRays.push({
        x: origin.x,
        y: origin.y,
        tx: target.x,
        ty: target.y,
        width: Math.max(2, width * 0.6),
        power: weaponVisualPower(),
        life: channel ? 0.2 : 0.22,
        max: channel ? 0.2 : 0.22,
        color: channel ? '#8feaff' : C.violet,
        refracted: true
      });
    }
  }
  function mirrorBloomAttack() {
    for (let i = 0; i < 3; i++) consumeMirror();
    const empowered = 0.8 * (1 + live.p.mirrorForce * 0.3) * live.p.skillPower;
    clearBullets(220);
    ring(live.p.x, live.p.y, 220, C.blue, 0.55);
    arcFX(live.p.x, live.p.y, 0, 190, TAU, C.blue, true);
    const damage = live.p.damage * live.p.attackBoost * empowered * 0.5;
    fireMirrorBloom(damage, live.p.attackGuaranteedCrit);
    live.p.mirrorBloomPending = { at: live.run.time + 0.18, damage, guaranteedCrit: live.p.attackGuaranteedCrit };
    sfx('shield', { power: 1.15 });
  }
  function fireMirrorBloom(damage, guaranteedCrit = false) {
    for (let i = 0; i < 14; i++) {
      playerShot(live.p.x, live.p.y, (i * TAU) / 14, damage, false, 8);
      const b = live.bullets.at(-1);
      if (live.p.weaponId === 'special') b.pierce -= 2;
      b.mirrorHoming = true;
      b.remaining = b.speed * 5;
      b.life = 5;
      b.guaranteedCrit = !!guaranteedCrit;
      b.color = C.blue;
      b.spear = false;
      b.r = 5;
    }
  }
  function orbitWeaponStats(track = live.p) {
    const c = D.combat.weapons.orbit,
      baseRadius = config().range * c.radius,
      radius = currentRange() * c.radius;
    const hitRadius = c.hitRadius + Math.max(0, radius - baseRadius);
    const attackMultiplier = (config().rate / live.p.rate) * attackSpeed();
    const floor = clamp(c.minSpeed + Math.max(0, attackMultiplier - 1) * c.floorGain, c.minSpeed, 0.7),
      momentum = clamp(track.orbitMomentum ?? 1, floor, 1);
    const charge = (momentum - floor) / (1 - floor),
      topSpeed = c.rotation * Math.max(0.2, 1 + (attackMultiplier - 1) * c.speedGain);
    return {
      radius,
      hitRadius,
      scale: c.bladeScale * Math.min(1.35, Math.sqrt(hitRadius / c.hitRadius)),
      floor,
      momentum,
      charge,
      topSpeed,
      speed: topSpeed * momentum,
      damage: c.minDamage + (c.damage - c.minDamage) * charge,
      resistance: Math.max(1, attackMultiplier),
      interval: Math.max(0.09, c.hitInterval / attackMultiplier)
    };
  }
  function updateOrbitWeapon(dt) {
    if (live.p.weaponId !== 'orbit') return;
    updateTrack(dt, live.p, 0);
    if (live.p.twinOrbits) {
      const inner = (live.p.innerTrack ??= { orbitMomentum: 1, orbitAngle: TAU / 3, orbitHits: new Map() });
      const outer = (live.p.outerTrack ??= { orbitMomentum: 1, orbitAngle: 2 * TAU / 3, orbitHits: new Map() });
      updateTrack(dt, inner, 1);
      updateTrack(dt, outer, 2);
    }
  }
  function updateTrack(dt, track, lane) {
    const c = D.combat.weapons.orbit,
      oldDelay = track.orbitRecoveryDelay || 0;
    track.orbitContactLock = Math.max(0, (track.orbitContactLock || 0) - dt);
    track.orbitRecoveryDelay = Math.max(0, oldDelay - dt);
    const initial = orbitWeaponStats(track);
    track.orbitMomentum = Math.min(1, initial.momentum + Math.max(0, dt - oldDelay) * c.recovery);
    const previous = track.orbitAngle,
      { speed, radius: base, hitRadius, interval, damage } = orbitWeaponStats(track);
    const radius = base * (lane === 1 ? 0.7 : lane === 2 ? 1.3 : 1);
    const count = live.p.twinOrbits ? 1 : live.p.orbitBlades;
    let contact = false;
    track.orbitAngle += (lane ? -speed : speed) * dt;
    for (const [id, time] of track.orbitHits) {
      if (time <= live.run.time) track.orbitHits.delete(id);
    }
    for (let i = 0; i < count; i++) {
      const slot = lane + i;
      if (!live.shadowContext && live.tech.detached(slot)) continue;
      const a = track.orbitAngle + (i * TAU) / count,
        old = previous + (i * TAU) / count;
      const x0 = live.p.x + Math.cos(old) * radius,
        y0 = live.p.y + Math.sin(old) * radius;
      // 圆弧扫掠避免高速旋转时用一条弦检测而漏掉外圈敌人。
      const sweptHit = e => {
        const steps = Math.max(1, Math.ceil(Math.min(TAU, Math.abs(a - old)) / 0.15));
        let sx = x0,
          sy = y0;
        for (let j = 1; j <= steps; j++) {
          const t = old + ((a - old) * j) / steps,
            tx = live.p.x + Math.cos(t) * radius,
            ty = live.p.y + Math.sin(t) * radius;
          if (segmentDistance(sx, sy, tx, ty, e.x, e.y) < e.r + hitRadius) return true;
          sx = tx;
          sy = ty;
        }
        return false;
      };
      for (
        let enemyIndex = 0, enemyLimit = live.enemies.length, e;
        enemyIndex < enemyLimit && ((e = live.enemies[enemyIndex]), true);
        enemyIndex++
      )
        if (
          !e.dead &&
          e.age >= 0.75 &&
          !track.orbitHits.has(live.p.independentOrbit ? i + ':' + e.id : e.id) &&
          Math.abs(dist(live.p, e) - radius) < e.r + hitRadius &&
          visible(live.p, e) &&
          sweptHit(e)
        ) {
          track.orbitHits.set(
            live.p.independentOrbit ? i + ':' + e.id : e.id,
            live.run.time + interval * (live.p.orbitEdge && (e.type === 'boss' || e.elite) ? 0.75 : 1)
          );
          const guaranteedCrit = !!live.p.killChargeReady;
          live.p.killChargeReady = false;
          live.p.attacks++;
          live.p.attackBoost =
            (1 + (guaranteedCrit ? 0.5 : 0) + live.p.nextStrike + (live.p.skillEdgeTime > 0 ? 0.35 * live.p.skillEdge : 0)) *
            (live.p.hp / live.p.maxHp < 0.4 ? 1 + live.p.lastStand * 0.15 : 1);
          live.p.nextStrike = 0;
          contact = true;
          let combo = 1;
          if (live.p.twinOrbits && !live.shadowContext) {
            if (live.run.time - (lane ? e.forwardAt : e.reverseAt) <= 0.5) combo = 1.3;
            if (lane) e.reverseAt = live.run.time;
            else e.forwardAt = live.run.time;
          }
          const power = strike(
            e,
            live.p.damage * damage * combo * (live.p.orbitEdge ? 1.15 : 1) * live.p.attackBoost,
            'basic',
            90,
            true,
            { x: x0, y: y0 },
            0,
            false,
            false,
            guaranteedCrit
          );
          arcFX(live.p.x, live.p.y, a, radius, 0.65, C.gold, false);
          live.p.recoil = 0.4;
          live.tech.remember({ x: x0, y: y0 }, a, hitRadius, TAU, e, power);
          if (live.p.rogueBlade && track.orbitMomentum >= 1 && live.tech.launch(slot, e, { x: x0, y: y0 })) break;
        }
    }
    // 同一批命中只损失一次转速，避免敌人数和帧率放大惩罚；伤害按接触前的转速结算。
    if (contact) {
      sfx('orbit', { power: 0.7, gap: 0.12 });
      track.orbitRecoveryDelay = c.recoveryDelay;
      if (track.orbitContactLock <= 0) {
        const stats = orbitWeaponStats(track);
        track.orbitMomentum = Math.max(stats.floor, stats.momentum - c.contactLoss / stats.resistance);
        track.orbitContactLock = c.contactWindow;
      }
    }
  }
  function setupArsenal() {
    const selected = live.loadout.weapons?.[live.p.classId] || 'standard';
    live.p.renderAngle = live.p.angle;
    live.p.weaponId = store.owns(`weapons:${live.p.classId}:${selected}`) ? selected : 'standard';
    if (live.p.classId === 'blade' && live.p.weaponId === 'standard') live.p.rate *= D.combat.weapons.katana.interval;
    if (live.p.weaponId === 'special') {
      if (live.p.classId === 'mage') live.p.range += D.combat.weapons.wheel.range - config().range;
      live.p.rate *=
        live.p.classId === 'mage'
          ? D.combat.weapons.wheel.interval
          : live.p.classId === 'blade'
            ? D.combat.weapons.heavy.interval
            : 1.2;
      if (live.p.classId === 'blade') live.p.damage *= D.combat.weapons.heavy.normalDamage;
    }
    Object.assign(live.p, {
      bladeRequired: 3,
      bladeCharge: 0,
      bladeEmpowered: false,
      sniperBlast: 0,
      sniperEmpowered: false,
      orbitBlades: 2,
      orbitAngle: 0,
      orbitMomentum: 1,
      orbitContactLock: 0,
      orbitRecoveryDelay: 0,
      orbitHits: new Map(),
      chainReadyAt: 0,
      mirrorBloomPending: null,
      laserPower: 1,
      laserWidth: 5,
      laserChannel: false,
      laserChannelTick: 0,
      laserEnergyClock: 0,
      independentOrbit: false,
      weaponVfx: 1
    });
    live.laserRays = [];
    if (live.p.weaponId === 'sniper') {
      live.p.rate *= D.combat.weapons.sniper.interval;
      live.p.range += D.combat.weapons.sniper.range - config().range;
    }
    if (live.p.weaponId === 'laser') {
      live.p.rate *= D.combat.weapons.laser.interval;
      live.p.range += D.combat.weapons.laser.range - config().range;
    }
  }
  function quakeAttack() {
    const radius = currentRange() * D.combat.quakeRadius * live.p.quakeScale;
    arcFX(live.p.x, live.p.y, live.p.angle, radius, TAU, C.gold, true);
    ring(live.p.x, live.p.y, radius, C.gold, 0.42);
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      slashLine(
        live.p.x + Math.cos(a) * 22,
        live.p.y + Math.sin(a) * 22,
        live.p.x + Math.cos(a) * radius,
        live.p.y + Math.sin(a) * radius,
        C.gold,
        3
      );
    }
    let hit = false,
      procs = true;
    for (
      let enemyIndex = 0, enemyLimit = live.enemies.length, e;
      enemyIndex < enemyLimit && ((e = live.enemies[enemyIndex]), true);
      enemyIndex++
    )
      if (!e.dead && e.age >= 0.75 && distSq(e, live.p) < (radius + e.r) ** 2 && visible(live.p, e)) {
        const power = strike(
          e,
          (live.p.damage / D.combat.weapons.heavy.normalDamage) *
            (D.combat.weapons.heavy.thirdDamage + live.p.heavy * 0.45) *
            live.p.attackBoost *
            (live.p.quakeEcho ? 1.2 : 1),
          'basic',
          330,
          procs
        );
        live.tech.remember(live.p, live.p.angle, radius, TAU, e, power);
        if (live.p.quakeEcho && e.type !== 'boss') {
          e.stun = Math.max(e.stun || 0, 0.1);
          applyEnemySlow(e, 'quakeEcho', 2);
        }
        procs = false;
        hit = true;
      }
    if (live.p.parry)
      for (const b of live.hostile)
        if (!b.unclearable && distSq(b, live.p) < radius * radius) {
          b.life = 0;
          burst(b.x, b.y, C.blue, 3, 75);
        }
    if (live.p.faultLines && !live.shadowContext) live.tech.faults();
    if (hit) bladeImpact(false);
    sfx('blast', { power: 0.55 });
  }
  function playerShot(x, y, angle, damage, drone = false, extraPierce = 0) {
    if (!drone && live.p.classId === 'mage' && live.p.weaponId === 'standard') damage *= 1 + live.run.cleared * 0.02;
    const range = drone ? live.p.droneRange : currentRange(),
      speed = drone ? 610 : 710;
    live.bullets.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      speed,
      remaining: range,
      r: drone ? 3 : 4,
      damage,
      pierce: (drone ? 0 : live.p.pierce + (live.p.classId === 'mage' && live.p.skillTime > 0 ? 1 : 0)) + extraPierce,
      hit: new Set(),
      life: 2,
      color: drone ? C.gold : live.p.frost || live.p.winter ? C.blue : config().color,
      drone
    });
    const shot = live.bullets[live.bullets.length - 1];
    shot.shadowOwner = live.shadowContext;
    shot.guaranteedCrit = !drone && !!live.p.attackGuaranteedCrit;
    shot.phaseKnockback = !drone && live.p.classId === 'mage' && !!live.p.phasePierce;
    shot.ignoreWard = !drone && live.p.classId === 'mage' && !!live.p.phasePierce;
    shot.critBonus = drone ? 0 : live.p.attackFocusCrit;
    shot.vfx = weaponVisualPower();
    if (!drone && live.p.weaponId === 'sniper') {
      const empowered = !!live.p.sniperEmpowered;
      live.p.sniperEmpowered = false;
      shot.damage *= empowered ? (D.combat.weapons.sniper.empoweredDamage ?? 4.2) : D.combat.weapons.sniper.damage;
      shot.empowered = empowered;
      shot.speed = D.combat.weapons.sniper.speed;
      shot.vx = Math.cos(angle) * shot.speed;
      shot.vy = Math.sin(angle) * shot.speed;
      shot.sniper = true;
      shot.r = empowered ? 7 : 5;
      live.tech.sniper(shot, angle);
      shot.color = empowered ? '#fff2aa' : C.gold;
      slashLine(
        x,
        y,
        x + Math.cos(angle) * (empowered ? 85 : 65),
        y + Math.sin(angle) * (empowered ? 85 : 65),
        empowered ? '#fff2aa' : C.gold,
        empowered ? 10 : 7
      );
      live.p.recoil = empowered ? 2.6 : 2;
    }
    if (!drone && live.p.weaponId === 'special') {
      if (live.p.classId === 'mage') {
        shot.wheel = true;
        shot.startX = x;
        shot.startY = y;
        shot.remaining = range;
        shot.life = Math.max(2, (range * 2) / speed + 0.3);
        shot.damage *= D.combat.weapons.wheel.damage;
        shot.pierce += 8;
        shot.r = 8;
      } else if (live.p.classId === 'warden') {
        shot.pierce += 2;
        shot.r = 5;
        shot.spear = true;
      }
    }
  }
  function meleeAttack() {
    const draw = !!live.p.drawReady;
    const heavy = !draw && live.p.bladeEmpowered,
      katana = heavy && live.p.weaponId === 'standard',
      c = D.combat.weapons.katana,
      radius = currentRange() + (draw ? 120 : katana ? c.extraRange : 0),
      arc = draw ? (Math.PI * 75) / 180 : live.p.arc + (katana ? (c.extraArc * Math.PI) / 180 : 0);
    arcFX(live.p.x, live.p.y, live.p.angle, radius, arc, heavy || draw ? '#fff1c4' : C.gold, heavy || draw);
    if (draw)
      slashLine(live.p.x, live.p.y, live.p.x + Math.cos(live.p.angle) * radius, live.p.y + Math.sin(live.p.angle) * radius, C.gold, 5);
    let hit = false,
      procs = true;
    for (
      let enemyIndex = 0, enemyLimit = live.enemies.length, e;
      enemyIndex < enemyLimit && ((e = live.enemies[enemyIndex]), true);
      enemyIndex++
    ) {
      const a = Math.atan2(e.y - live.p.y, e.x - live.p.x),
        delta = Math.atan2(Math.sin(a - live.p.angle), Math.cos(a - live.p.angle));
      if (!e.dead && e.age >= 0.75 && distSq(e, live.p) <= (radius + e.r) ** 2 && Math.abs(delta) < arc / 2 && visible(live.p, e)) {
        const power = strike(
          e,
          live.p.damage * live.p.attackBoost * (draw ? 2 : heavy ? (katana ? c.empoweredDamage : 1.45) + live.p.heavy * 0.45 : 1),
          'basic',
          heavy ? 240 + live.p.heavy * 35 : 130,
          procs
        );
        live.tech.remember(live.p, live.p.angle, radius, arc, e, power);
        hit = true;
        procs = false;
      }
    }
    if (katana && live.p.crossCut && !live.shadowContext) live.tech.cross();
    if (heavy && live.p.weaponId === 'standard')
      for (const b of live.hostile) {
        const a = Math.atan2(b.y - live.p.y, b.x - live.p.x),
          delta = Math.atan2(Math.sin(a - live.p.angle), Math.cos(a - live.p.angle));
        if (!b.unclearable && dist(b, live.p) <= radius && Math.abs(delta) < arc / 2) {
          b.life = 0;
          burst(b.x, b.y, C.blue, 3, 75);
        }
      }
    if (hit) {
      live.shake = Math.max(live.shake, heavy ? 4.5 : 1.8);
    }
  }
  function attack() {
    if (live.p.weaponId !== 'orbit') sfx(weaponSound(), { power: live.p.sniperEmpowered ? 1.4 : 1 });
    if (live.p.weaponId === 'laser') {
      laserBasicAttack();
      return;
    }
    live.p.attackGuaranteedCrit = !!live.p.killChargeReady;
    live.p.killChargeReady = false;
    live.expansion.beginAttack();
    try {
      attackImpl();
    } finally {
      live.p.attackGuaranteedCrit = false;
      live.expansion.endAttack();
    }
  }
  function attackImpl() {
    if (live.p.weaponId === 'orbit') return;
    live.p.attackBoost =
      (1 + live.p.attackFocusDamage) *
      (1 + (live.p.attackGuaranteedCrit ? 0.5 : 0) + live.p.nextStrike + (live.p.skillEdgeTime > 0 ? 0.35 * live.p.skillEdge : 0)) *
      (live.p.hp / live.p.maxHp < 0.4 ? 1 + live.p.lastStand * 0.15 : 1);
    live.p.nextStrike = 0;
    live.p.attacks++;
    live.p.recoil = 1;
    if (
      live.p.classId === 'warden' &&
      live.p.weaponId !== 'laser' &&
      live.p.mirrorBloom &&
      live.p.mirrorEnergy >= 6 &&
      !live.p.mirrorBloomPending
    ) {
      mirrorBloomAttack();
      return;
    }
    if (live.p.weaponId === 'laser') {
      laserAttack();
      return;
    }
    if (live.p.classId === 'blade') {
      live.p.drawIdle = 0;
      if (live.p.drawReady) {
        live.p.bladeEmpowered = false;
        meleeAttack();
        live.p.drawReady = false;
        return;
      }
      live.p.bladeEmpowered = live.p.bladeCharge >= live.p.bladeRequired;
      live.p.bladeCharge = live.p.bladeEmpowered ? 0 : live.p.bladeCharge + 1;
      if (live.p.weaponId === 'special' && live.p.bladeEmpowered) {
        quakeAttack();
        return;
      }
      meleeAttack();
      return;
    }
    if (live.p.classId === 'warden' && consumeMirror()) {
      const power = (1 + live.p.mirrorForce * 0.3) * live.p.skillPower * live.p.attackBoost;
      if (live.p.weaponId === 'special') {
        playerShot(live.p.x, live.p.y, live.p.angle, live.p.damage * 2 * power, false, 5);
        const shot = live.bullets.at(-1);
        shot.empoweredSpear = true;
        shot.speed = 1100;
        shot.vx = Math.cos(live.p.angle) * shot.speed;
        shot.vy = Math.sin(live.p.angle) * shot.speed;
        shot.color = '#9cecff';
        slashLine(live.p.x, live.p.y, live.p.x + Math.cos(live.p.angle) * 78, live.p.y + Math.sin(live.p.angle) * 78, '#b9f6ff', 6);
      } else
        for (let i = -1; i <= 1; i++) {
          playerShot(live.p.x, live.p.y, live.p.angle + i * 0.1, live.p.damage * 0.8 * power, false, 2);
          live.bullets.at(-1).shard = live.p.shardRecovery;
        }
      ring(live.p.x, live.p.y, 65, C.blue, 0.3);
      arcFX(live.p.x, live.p.y, live.p.angle, 65, 1.5, C.blue, true);
      return;
    }
    if (live.p.barrageTempo && live.p.classId === 'mage' && ['standard', 'special'].includes(live.p.weaponId)) {
      if (live.p.barrageReady) {
        live.p.barrageReady = false;
        for (let i = -2; i <= 2; i++) {
          const a = live.p.angle + (i * Math.PI * 5) / 24,
            offset = live.p.r + 8;
          playerShot(live.p.x + Math.cos(a) * offset, live.p.y + Math.sin(a) * offset, a, live.p.damage * live.p.attackBoost * 0.35);
          const b = live.bullets.at(-1);
          if (b.wheel) {
            b.wheel = false;
            b.damage /= D.combat.weapons.wheel.damage;
            b.pierce -= 8;
          }
          b.micro = true;
          b.homingDelay = 0.16;
          b.life = Infinity;
          b.remaining = Infinity;
          b.r = 2.5;
          b.color = C.violet;
        }
        ring(live.p.x, live.p.y, 48, C.violet, 0.25);
      }
      live.p.barrageHits = (live.p.barrageHits || 0) + 1;
      if (live.p.barrageHits >= 5) {
        live.p.barrageHits = 0;
        live.p.barrageReady = true;
      }
    }
    const multiplier = live.p.attackBoost,
      split = live.p.classId === 'mage' ? D.balance.mechanics.splitDamage[Math.min(2, live.run.upgrades.multi || 0)] : 1;
    live.p.empower = 0;
    playerShot(live.p.x, live.p.y, live.p.angle, live.p.damage * multiplier * split);
    for (let i = 1; i < live.p.count; i++) {
      const a = live.p.angle + Math.ceil(i / 2) * 0.14 * (i % 2 ? 1 : -1);
      playerShot(live.p.x, live.p.y, a, live.p.damage * multiplier * split);
    }
    burst(live.p.x + Math.cos(live.p.angle) * 18, live.p.y + Math.sin(live.p.angle) * 18, C.mint, 2, 45);
  }
  return {
    weaponVisualPower,
    sniperExplosion,
    updateLaserChannel,
    fireMirrorBloom,
    orbitWeaponStats,
    updateOrbitWeapon,
    setupArsenal,
    playerShot,
    attack
  };
};
