// 投射物追踪、空间网格与连续命中检测
window.createRiftProjectiles = function (live, services) {
  'use strict';
  const {
    D,
    C,
    W,
    H,
    clamp,
    dist,
    distSq,
    battlefield,
    baseFieldBounds,
    hitPylon,
    frostProjectileSpeed,
    moveCornerStar,
    catchProjectile,
    shieldBlocks,
    sniperExplosion,
    circleEntry,
    enemyTargetable,
    nearest,
    burst,
    ring,
    damagePlayer,
    strike,
    destroyRiftShadow,
    dashProtected
  } = services;
  const projectileHits = [],
    projectileHitPool = [];
  const projectileHitOrder = (a, b) => a.t - b.t || a.order - b.order;
  // 仅对候选位置建网格；命中依然由原有连续线段检测决定。
  const enemyGrid = new Map(),
    enemyGridBuckets = [],
    enemyGridBucketPool = [],
    enemyCandidates = [];
  const enemyGridSize = 128,
    enemyGridKey = (x, y) => y * 65536 + x;
  function buildEnemyGrid() {
    const { enemies } = live;
    for (const bucket of enemyGridBuckets) {
      bucket.length = 0;
      enemyGridBucketPool.push(bucket);
    }
    enemyGridBuckets.length = 0;
    enemyGrid.clear();
    let maxRadius = 0;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!enemyTargetable(e)) continue;
      maxRadius = Math.max(maxRadius, e.r);
      const key = enemyGridKey(Math.floor(e.x / enemyGridSize), Math.floor(e.y / enemyGridSize));
      let bucket = enemyGrid.get(key);
      if (!bucket) {
        bucket = enemyGridBucketPool.pop() || [];
        enemyGrid.set(key, bucket);
        enemyGridBuckets.push(bucket);
      }
      bucket.push(i);
    }
    return maxRadius;
  }
  function queryEnemyGrid(left, top, right, bottom, padding) {
    enemyCandidates.length = 0;
    const x0 = Math.floor((left - padding) / enemyGridSize),
      x1 = Math.floor((right + padding) / enemyGridSize),
      y0 = Math.floor((top - padding) / enemyGridSize),
      y1 = Math.floor((bottom + padding) / enemyGridSize);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const bucket = enemyGrid.get(enemyGridKey(x, y));
        if (bucket) for (const index of bucket) enemyCandidates.push(index);
      }
    return enemyCandidates;
  }

  function guideShot(b, dt) {
    if (b.derived) return;
    if (b.micro && b.homingDelay > 0) {
      b.homingDelay = Math.max(0, b.homingDelay - dt);
      return;
    }
    if (b.wingman) {
      const boss = live.enemies.find(e => e.colossus && !e.dead);
      if (boss) {
        const a = Math.atan2(boss.y - b.y, boss.x - b.x);
        b.vx = Math.cos(a) * b.speed;
        b.vy = Math.sin(a) * b.speed;
      }
      return;
    }
    if (b.drone || b.returned || !(b.mirrorHoming || (live.p.classId === 'mage' && (live.p.nearHoming || b.micro)))) return;
    let target;
    if (b.mirrorHoming || b.micro) {
      if (live.run.time >= (b.homingCheckAt || 0) || b.homingTarget?.dead || (b.homingTarget && b.hit.has(b.homingTarget.id))) {
        b.homingTarget = nearest(b.x, b.y, b.mirrorHoming ? 180 : Infinity, b.hit, true);
        b.homingCheckAt = live.run.time + 0.12;
      }
      target = b.homingTarget;
      if (b.mirrorHoming && target && distSq(b, target) > 180 * 180) target = null;
    } else target = nearest(b.x, b.y, D.combat.homing.radius, b.hit, true);
    if (!target) return;
    const a = Math.atan2(b.vy, b.vx),
      desired = Math.atan2(target.y - b.y, target.x - b.x),
      delta = Math.atan2(Math.sin(desired - a), Math.cos(desired - a));
    if (!b.mirrorHoming && !b.micro && Math.abs(delta) > Math.PI * 0.6) return;
    const turnRate = b.mirrorHoming || b.micro ? 5 : D.combat.homing.turnRate,
      turn = clamp(delta, -turnRate * dt, turnRate * dt),
      angle = a + turn;
    b.vx = Math.cos(angle) * b.speed;
    b.vy = Math.sin(angle) * b.speed;
  }
  function updateProjectiles(dt, freezeHostile = false) {
    const useEnemyGrid = live.enemies.length >= 20 && live.bullets.length >= 12,
      gridMaxRadius = useEnemyGrid ? buildEnemyGrid() : 0;
    for (const b of live.bullets) {
      const previousPlayer = live.p,
        previousShadow = live.shadowContext;
      if (b.shadowOwner) {
        live.p = b.shadowOwner;
        live.shadowContext = b.shadowOwner;
      }
      try {
        if (b.life <= 0) continue;
        if (b.mirrorHoming || b.reflected) {
          b.life -= dt;
          if (b.life <= 0) continue;
        }
        if (b.hold > 0) {
          if (live.tech.wheelTurn(b, dt)) continue;
          b.remaining = 0;
        }
        guideShot(b, dt);
        if (b.rail) {
          const ratio = 1 + dt * 0.95;
          b.speed *= ratio;
          b.vx *= ratio;
          b.vy *= ratio;
        }
        const travel = Math.min(b.remaining, b.speed * dt),
          x1 = b.x,
          y1 = b.y;
        if (b.curve) live.tech.moveCurve(b, dt);
        else {
          b.x += (b.vx / b.speed) * travel;
          b.y += (b.vy / b.speed) * travel;
          b.remaining -= travel;
        }
        if (b.rail) b.damage = b.basePower * (1.25 + 0.25 * (1 - b.remaining / b.maxTravel));
        if (live.p.mirrorPrison) live.tech.reflect(b, x1, y1);
        let wallT = Infinity;
        for (const o of live.obstacles) wallT = Math.min(wallT, circleEntry(x1, y1, b.x, b.y, o.x, o.y, o.r + b.r));
        const crystal = battlefield.firstHit(x1, y1, b.x, b.y, b.r, circleEntry);
        if (crystal) wallT = Math.min(wallT, crystal.t);
        const hits = projectileHits;
        hits.length = 0;
        const left = Math.min(x1, b.x),
          right = Math.max(x1, b.x),
          top = Math.min(y1, b.y),
          bottom = Math.max(y1, b.y);
        const candidates = useEnemyGrid ? queryEnemyGrid(left, top, right, bottom, gridMaxRadius + b.r) : null,
          limit = candidates ? candidates.length : live.enemies.length;
        for (let i = 0; i < limit; i++) {
          const index = candidates ? candidates[i] : i,
            e = live.enemies[index];
          if (!enemyTargetable(e) || b.hit.has(e.id) || (b.wingman && !e.colossus)) continue;
          const radius = e.r + b.r;
          if (e.x + radius < left || e.x - radius > right || e.y + radius < top || e.y - radius > bottom) continue;
          const t = circleEntry(x1, y1, b.x, b.y, e.x, e.y, radius);
          if (t < wallT) {
            const item = projectileHitPool[hits.length] || (projectileHitPool[hits.length] = {});
            item.e = e;
            item.t = t;
            item.order = index;
            hits.push(item);
          }
        }
        hits.sort(projectileHitOrder);
        const origin = b.collisionOrigin || (b.collisionOrigin = {});
        origin.x = x1;
        origin.y = y1;
        for (const { e, t } of hits) {
          if (e.dead) continue;
          if (b.rail && b.tail != null && t * travel > b.tail) break;
          b.hit.add(e.id);
          if (shieldBlocks(e, origin)) {
            if (b.rail) live.tech.railImpact(b, e, origin, true);
            b.life = 0;
            break;
          }
          if (b.derived) {
            let factor = 1;
            if (b.prisonHits) {
              if (b.prisonHits.has(e.id)) factor = 0.5;
              b.prisonHits.add(e.id);
            }
            live.tech.derivedHit(e, b.damage * factor, origin);
            if (b.pierce-- <= 0) {
              b.life = 0;
              break;
            }
            continue;
          }
          if (b.rail) live.tech.railImpact(b, e, origin, false);
          if (b.sniper && live.p.delayedExecution && !live.shadowContext) live.tech.mark(b, e);
          strike(
            e,
            b.damage * (live.p.criticalDiscipline && b.sniper && distSq(live.p, e) > 480 * 480 ? 1.35 : 1),
            b.reflected ? 'reflect' : b.drone ? 'drone' : 'basic',
            (b.rail ? 0 : b.sniper ? D.combat.weapons.sniper.knockback : b.companion === 'mortar' ? 260 : b.drone ? 20 : 60) *
              (b.phaseKnockback ? 1.5 : 1),
            !b.drone,
            origin,
            (b.critBonus || 0) + (b.returned && live.p.wheelReap ? 0.2 : 0),
            false,
            !!b.ignoreWard,
            !!b.guaranteedCrit
          );
          if (b.wheel && !b.returned && live.p.forkedReturn) {
            b.x = x1 + (b.x - x1) * t;
            b.y = y1 + (b.y - y1) * t;
            live.tech.split(b);
            break;
          }
          if (b.sniper && live.p.sniperBlast) sniperExplosion(e, b);
          if (b.companion === 'mortar') {
            ring(e.x, e.y, 85, C.violet, 0.35);
            burst(e.x, e.y, C.violet, 20, 160);
            for (let i = 0, limit = live.enemies.length; i < limit; i++) {
              const other = live.enemies[i];
              if (!other.dead && distSq(e, other) < (85 + other.r) ** 2) strike(other, b.damage * 2, 'drone', 190, false, e);
            }
          }
          if (b.rail && b.tail == null && b.pierce <= 0) {
            b.tail = t * travel + 45;
            b.pierce = Infinity;
          }
          if (b.pierce-- <= 0) {
            b.life = 0;
            break;
          }
        }
        if (b.splitResidue) continue;
        if (wallT !== Infinity) {
          if (b.life > 0 && crystal && crystal.t === wallT) hitPylon(crystal.o);
          b.life = 0;
          burst(x1 + (b.x - x1) * wallT, y1 + (b.y - y1) * wallT, C.blue, 3, 45);
        }
        if (b.tail != null && (b.tail -= travel) <= 0) b.life = 0;
        if (b.remaining <= 0.001) {
          if (b.wheel && !b.returned && b.life > 0) {
            if (!b.pulses && live.p.wheelHold && live.tech.wheelTurn(b, 0)) continue;
            b.returned = true;
            b.hit.clear();
            b.speed *= D.combat.weapons.wheel.returnSpeed * (live.p.wheelReap ? 1.5 : 1);
            const dx = b.startX - b.x,
              dy = b.startY - b.y,
              d = Math.hypot(dx, dy) || 1;
            b.vx = (dx / d) * b.speed;
            b.vy = (dy / d) * b.speed;
            b.remaining = d;
          } else b.life = 0;
        }
        if (b.micro && b.life > 0) {
          if (b.x <= 1 || b.x >= W - 1) {
            b.x = clamp(b.x, 1, W - 1);
            b.vx = b.x <= 1 ? Math.abs(b.vx) : -Math.abs(b.vx);
          }
          if (b.y <= 1 || b.y >= H - 1) {
            b.y = clamp(b.y, 1, H - 1);
            b.vy = b.y <= 1 ? Math.abs(b.vy) : -Math.abs(b.vy);
          }
        }
      } finally {
        live.p = previousPlayer;
        live.shadowContext = previousShadow;
      }
    }
    if (freezeHostile) {
      finishPlayerShots();
      return;
    }
    const { p, expansion, obstacles } = live;
    const hasEscorts = expansion.prepareEscorts();
    const hostileSpeedScale = frostProjectileSpeed();
    const danceBottom = battlefield.bounds(baseFieldBounds()).bottom;
    for (const b of live.hostile) {
      if (b.life <= 0) continue;
      if (b.inbound != null) {
        const target = live.enemies.find(e => e.id === b.inbound && !e.dead);
        if (!target || dist(b, target) < target.r) {
          b.life = 0;
          continue;
        }
        const a = Math.atan2(target.y - b.y, target.x - b.x) + Math.sin(b.life * 2) * b.bend;
        b.vx = Math.cos(a) * b.speed;
        b.vy = Math.sin(a) * b.speed;
      }
      const x1 = b.x,
        y1 = b.y;
      if (b.cornerStar) moveCornerStar(b, dt * hostileSpeedScale);
      else {
        b.x += b.vx * dt * hostileSpeedScale;
        b.y += b.vy * dt * hostileSpeedScale;
      }
      b.life -= dt;
      let wallT = Infinity;
      if (!b.unclearable && obstacles.length)
        for (const o of obstacles) wallT = Math.min(wallT, circleEntry(x1, y1, b.x, b.y, o.x, o.y, o.r + b.r));
      const crystal = b.unclearable || !battlefield.pylons.length ? null : battlefield.firstHit(x1, y1, b.x, b.y, b.r, circleEntry);
      if (crystal) wallT = Math.min(wallT, crystal.t);
      const hitRadius =
          p.r +
          b.r +
          (!b.unclearable && p.classId === 'warden' && (p.skillTime > 0 || p.dashCatch > 0) ? D.balance.warden.catchExtraRadius : 0),
        nearPlayer =
          Math.max(x1, b.x) + hitRadius >= p.x &&
          Math.min(x1, b.x) - hitRadius <= p.x &&
          Math.max(y1, b.y) + hitRadius >= p.y &&
          Math.min(y1, b.y) - hitRadius <= p.y;
      const hitT = nearPlayer ? circleEntry(x1, y1, b.x, b.y, p.x, p.y, hitRadius) : Infinity;
      const shadowT = live.riftShadow
        ? circleEntry(x1, y1, b.x, b.y, live.riftShadow.actor.x, live.riftShadow.actor.y, live.riftShadow.actor.r + b.r)
        : Infinity;
      if (live.p.swarmCarrier && wallT === Infinity && live.tech.divert(b, x1, y1)) {
        b.life = 0;
        continue;
      }
      if (hasEscorts && expansion.intercept(b, x1, y1, b.x, b.y, wallT, Math.min(hitT, shadowT))) {
        b.life = 0;
        continue;
      }
      if (shadowT !== Infinity && shadowT < wallT && shadowT <= hitT) {
        destroyRiftShadow();
        b.life = 0;
        continue;
      }
      if (hitT !== Infinity && hitT < wallT && (!b.unclearable || (!dashProtected() && p.invuln <= 0))) {
        if (!catchProjectile(b)) {
          damagePlayer(b.damage, b.cause);
        }
        b.life = 0;
      }
      if (wallT !== Infinity) {
        if (b.life > 0 && crystal && crystal.t === wallT) hitPylon(crystal.o);
        b.life = 0;
      }
      if (live.state !== 'playing') return;
    }
    let write = 0;
    finishPlayerShots();
    const { hostile, TOP } = live;
    for (const b of hostile)
      if (
        b.life > 0 &&
        (!b.riftDance || b.y - b.r <= danceBottom) &&
        (!b.cornerStar || (b.y - b.r <= danceBottom + 32 && b.y + b.r >= TOP - 32)) &&
        (b.inbound != null || (b.x > 0 && b.x < W && b.y > 0 && b.y < H))
      )
        hostile[write++] = b;
    hostile.length = write;
  }
  function finishPlayerShots() {
    const { bullets } = live;
    let write = 0;
    for (const b of bullets) {
      const keepWheel = b.wheel && !b.returned && live.p.wheelHold;
      if (b.life > 0 && (keepWheel || b.curve || (b.x > 0 && b.x < W && b.y > 0 && b.y < H))) bullets[write++] = b;
      else if (b.shard || b.empoweredSpear) live.tech.expire(b);
    }
    bullets.length = write;
    for (const hit of projectileHits) hit.e = null;
    projectileHits.length = 0;
  }
  return { updateProjectiles };
};
