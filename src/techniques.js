// 局内强化定义。仅保存 ID，临时战场对象由每关的战斗实例持有。
(() => {
  const D = RiftData;
  for (const card of [
    {
      name: '影分身术',
      id: 'dashAfterimage',
      icon: '◌',
      pool: 'basic',
      tag: '冲刺',
      desc: '冲刺起点留下诱饵，本体隐身但仍可受伤。0.8 秒后诱饵飞回，对沿途敌人造成 80% 普攻伤害。'
    },
    {
      name: '极限折返',
      id: 'perfectRecast',
      icon: '↺',
      pool: 'mechanism',
      tag: '冲刺',
      desc: '完美闪避额外储存 1 次免费冲刺，优先消耗。免费冲刺不能再次获得免费次数。'
    },
    {
      name: '引力坍缩',
      id: 'gravityCollapse',
      icon: '◉',
      pool: 'mechanism',
      tag: '星术师',
      desc: '2 秒内命中同一目标 7 次，生成半径 110 的黑洞，牵引普通敌人 1.5 秒后造成 200% 伤害。冷却 4 秒后重新计数，最短触发间隔 6 秒。',
      only: 'mage',
      excludeWeapons: ['sniper']
    },
    {
      name: '轨道蓄弹',
      id: 'orbitalReserve',
      icon: '⁂',
      pool: 'basic',
      tag: '星术师',
      desc: '无目标时每 0.4 秒储存 1 枚星弹，至多 8 枚。锁敌后齐射，每枚造成 50% 伤害。',
      only: 'mage',
      weapon: 'standard'
    },
    {
      name: '飞叶迴斜',
      id: 'forkedReturn',
      icon: '∞',
      pool: 'mechanism',
      tag: '星术师',
      desc: '星轮命中时分裂为两枚，继续向前穿行 120，再沿心形弧线返回。每枚造成原返程 75% 伤害，可各自命中同一目标一次。',
      only: 'mage',
      weapon: 'special'
    },
    {
      name: '星轮驻留',
      id: 'wheelHold',
      icon: '◎',
      pool: 'basic',
      tag: '星术师',
      desc: '星轮在折返点驻留旋转 0.8 秒，每 0.2 秒对半径 70 内造成 20% 伤害。分裂时在原地留下驻留效果。',
      only: 'mage',
      weapon: 'special'
    },
    {
      name: '引力弹弓',
      id: 'gravitySlingshot',
      icon: '➶',
      pool: 'mechanism',
      tag: '星术师',
      desc: '狙击弹加速飞行，伤害随距离提高 25%～50%，判定加宽，击退大幅增强，命中护盾也可击退。开火产生后坐力。',
      only: 'mage',
      weapon: 'sniper'
    },
    {
      name: '猎人标记',
      id: 'delayedExecution',
      icon: '⌖',
      pool: 'mechanism',
      tag: '星术师',
      desc: '狙击枪命中后标记敌人，1.5 秒后从场边沿原方向射出贯穿弹，造成原弹 40% 伤害。目标死亡时瞄准其最后位置。',
      only: 'mage',
      weapon: 'sniper'
    },
    {
      name: '居合·藏锋',
      id: 'sheathedDraw',
      icon: '刃',
      pool: 'basic',
      tag: '断光刃',
      desc: '1.5 秒未普攻后，下次普攻改为 75° 居合斩，攻击距离 +120，造成 200% 伤害。',
      only: 'blade',
      excludeWeapons: ['orbit']
    },
    {
      name: '万象留痕',
      id: 'bladeArchive',
      icon: '影',
      pool: 'basic',
      tag: '断光刃',
      desc: '普攻或拔刀命中时留下 4 秒刀痕，记录对应动作，最小间隔 0.5 秒。释放任意技能时所有刀痕同时重演原伤害，同一目标第 3 道起伤害减半。',
      only: 'blade'
    },
    {
      name: '十字断空',
      id: 'crossCut',
      icon: '十',
      pool: 'basic',
      tag: '断光刃',
      desc: '重斩向前释放长 300 的刀气，在前方 135 处生成长 260 的横向刀气。每道造成 45% 伤害，交点半径 55 内再造成 80% 伤害。',
      only: 'blade',
      weapon: 'standard'
    },
    {
      name: '板块崩裂',
      id: 'faultLines',
      icon: '裂',
      pool: 'mechanism',
      tag: '断光刃',
      desc: '重砸产生四条随机地裂，长 300、宽 50。0.35 秒后每隔 0.12 秒爆发一条，各造成 80% 伤害，每轮最多命中同一目标 2 次。',
      only: 'blade',
      weapon: 'special'
    },
    {
      name: '脱轨飞刃',
      id: 'rogueBlade',
      icon: '↝',
      pool: 'basic',
      tag: '断光刃',
      desc: '满速命中后轮刃脱轨，依次弹射至 300 内最多 4 名其他敌人，各造成 110% 伤害。无其他目标则回穿原目标。2 秒内归位，冷却 1.5 秒。',
      only: 'blade',
      weapon: 'orbit'
    },
    {
      name: '月相异轨',
      id: 'twinOrbits',
      excludes: ['orbitBlade'],
      icon: '☽',
      pool: 'mechanism',
      tag: '断光刃',
      desc: '轮刃 +1，分入半径为 70%、100%、130% 的三条轨道，独立变速。反向旋转的轮刃在 0.5 秒内先后命中同一目标时，后一次伤害 +30%。与月相分裂互斥。',
      only: 'blade',
      weapon: 'orbit'
    },
    {
      name: '镜像监牢',
      id: 'mirrorPrison',
      icon: '△',
      pool: 'mechanism',
      tag: '折镜卫',
      desc: '折镜架势在最近目标处生成半径 140 的三角镜墙，持续 3 秒。普攻穿墙时向内反射一次，投影造成原弹 60% 伤害，同目标重复命中减半。',
      only: 'warden',
      excludeWeapons: ['laser']
    },
    {
      name: '镜刃回收',
      id: 'shardRecovery',
      icon: '◇',
      pool: 'basic',
      tag: '折镜卫',
      desc: '强化镜刃消失时各留下 1 枚镜片，持续 5 秒。进入 80 范围自动拾取，每拾取 3 枚恢复 1 镜能。',
      only: 'warden',
      weapon: 'standard'
    },
    {
      name: '钉镜成墙',
      id: 'prismFence',
      icon: '╱',
      pool: 'mechanism',
      tag: '折镜卫',
      desc: '强化镜矛消失时化身为持续 6 秒的镜桩。相邻镜桩间距不超过 600 时连成光墙，敌人触墙受到 100% 伤害。同一目标每 0.6 秒最多受击 1 次。',
      only: 'warden',
      weapon: 'special'
    },
    {
      name: '超级棱镜',
      id: 'prismSatellite',
      icon: '✧',
      pool: 'mechanism',
      tag: '折镜卫',
      desc: '激光命中折射 3～5 条长 60～200 的光束，每个折射点冷却 0.6 秒。同次折射对每个目标首击造成 25% 普攻伤害，后续每击 5%。',
      only: 'warden',
      weapon: 'laser'
    },
    {
      name: '蜂群母舰',
      id: 'swarmCarrier',
      icon: '✈',
      pool: 'mechanism',
      tag: '伴星',
      desc: '每 12 秒生成一艘可受击的母舰，最多 2 艘。每 3 秒及被毁时放出 3 架追踪自爆机，各造成 40% 范围伤害。',
      minAttackCompanions: 3
    },
    {
      name: '伴星助推',
      id: 'companionDrop',
      icon: '»',
      pool: 'basic',
      tag: '伴星',
      desc: '每种伴星使冲刺距离 +25，最多 +100。冲刺后伴星驻留起点 1.5 秒，攻速 +35%，随后直线归队。',
      minCompanions: 2
    },
    {
      name: '搏命挣扎',
      id: 'timeDebt',
      icon: '♥',
      pool: 'basic',
      tag: '战斗',
      desc: '除处决外，受伤后分 4 秒扣血。欠血期间击杀敌人或累计打掉首领最大生命的 10%，免除剩余扣血。'
    },
    {
      name: '陨落标记',
      id: 'meteorMark',
      icon: '✦',
      pool: 'basic',
      tag: '战斗',
      desc: '普攻暴击时标记命中位置，1 秒后陨石落下，对半径 100 内造成 100% 伤害。触发间隔 1 秒，落点不跟随目标。'
    },
    {
      name: '裂隙双生',
      id: 'symmetricTwin',
      icon: '◈',
      pool: 'mechanism',
      tag: '战斗',
      desc: '释放自选主动技能，在战场中心对称位置生成同步移动和战斗的影子，持续 4 秒，造成 50% 伤害。'
    },
    {
      name: '超量存储',
      id: 'doubleCast',
      icon: 'Ⅱ',
      pool: 'basic',
      tag: '战斗',
      desc: '职业技能最多储存 2 次，逐次充能。技能生效期间不能重复释放。'
    }
  ]) {
    card.max = 1;
    card.color = card.pool === 'mechanism' ? D.colors.violet : D.colors.mint;
    card.apply = p => {
      p[card.id] = true;
      if (card.id === 'twinOrbits') p.orbitBlades++;
      if (card.id === 'doubleCast') p.skillStock = p.skillCd > 0 ? 1 : 2;
    };
    D.upgrades.push(card);
  }
})();
window.createRiftTechniques = function (live, api) {
  const {
    nearest,
    enemyTargetable,
    damageEnemy,
    dist,
    segmentDistance,
    ring,
    burst,
    slashLine,
    arcFX,
    knockback,
    resolveObstacles,
    bounds,
    clamp,
    visible
  } = api;
  const { colors: C } = RiftData,
    TAU = Math.PI * 2;
  const point = (o, a, r) => ({ x: o.x + Math.cos(a) * r, y: o.y + Math.sin(a) * r });
  const angle = (o, b) => Math.atan2(b.y - o.y, b.x - o.x);
  const now = () => live.run.time;
  let effects,
    carriers,
    drones,
    scars,
    pillars,
    decoy,
    prison,
    flight,
    deployment,
    carrierAt,
    nextScar,
    nextHole,
    pendingHole,
    nextFlight,
    nextMeteor;
  function reset() {
    effects = [];
    carriers = [];
    drones = [];
    scars = [];
    pillars = [];
    decoy = prison = flight = deployment = null;
    pendingHole = null;
    carrierAt = null;
    nextScar = nextHole = nextFlight = nextMeteor = 0;
  }
  reset();
  function fx(kind, o, life, extra = {}) {
    const v = { kind, x: o.x, y: o.y, end: now() + life, life, ...extra };
    effects.push(v);
    return v;
  }
  function each(fn) {
    const list = live.enemies;
    for (let i = 0, n = list.length; i < n; i++) if (enemyTargetable(list[i])) fn(list[i]);
  }
  function hit(e, amount, origin) {
    damageEnemy(e, amount, 'technique', false, origin);
  }
  function area(o, r, k, color) {
    ring(o.x, o.y, r, color, 0.33);
    burst(o.x, o.y, color, 9, 120);
    each(e => {
      if (dist(o, e) <= r + e.r) hit(e, live.p.damage * k, o);
    });
  }
  function cut(a, b, w, k, counts) {
    slashLine(a.x, a.y, b.x, b.y, C.gold, w > 15 ? 6 : 3);
    each(e => {
      if (segmentDistance(a.x, a.y, b.x, b.y, e.x, e.y) > e.r + w / 2) return;
      if (counts) {
        const n = counts.get(e.id) || 0;
        if (n >= 2) return;
        counts.set(e.id, n + 1);
      }
      hit(e, live.p.damage * k, a);
    });
  }
  function projectile(o, a, speed, range, damage, color, r = 4, pierce = 0) {
    const b = {
      x: o.x,
      y: o.y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      speed,
      remaining: range,
      damage,
      r,
      pierce,
      hit: new Set(),
      life: 3,
      color,
      derived: true
    };
    live.bullets.push(b);
    return b;
  }
  function collapse(target) {
    fx('hole', target, 1.5);
    nextHole = now() + 4;
    pendingHole = null;
  }
  function onHit(e, crit) {
    const p = live.p,
      t = now();
    if (p.meteorMark && crit && t >= nextMeteor) {
      nextMeteor = t + 1;
      fx('meteor', e, 1);
    }
    if (p.gravityCollapse && !pendingHole && t + 1e-8 >= nextHole) {
      const times = (e.gravityTimes ??= []);
      while (times.length && times[0] < t - 2 - 1e-8) times.shift();
      times.push(t);
      if (times.length >= 7) {
        times.length = 0;
        // 冷却后才累计命中，提前达标也要等满两秒才能再次生成。
        if (nextHole && t < nextHole + 2) pendingHole = e;
        else collapse(e);
      }
    }
  }
  function reserve(target, dt) {
    const p = live.p;
    if (!p.orbitalReserve) return;
    if (!target) {
      if ((p.reserveCount || 0) >= 8) return;
      p.reserveClock = (p.reserveClock || 0) + dt;
      if (p.reserveClock >= 0.4 - 1e-9) {
        p.reserveClock -= 0.4;
        p.reserveCount = (p.reserveCount || 0) + 1;
      }
    } else if (p.reserveCount) {
      for (let i = 0; i < p.reserveCount; i++) {
        const o = point(p, now() * 2 + (i * TAU) / 8, 46);
        projectile(o, angle(o, target), 850, dist(o, target) + 75, p.damage * 0.5, C.mint);
      }
      p.reserveCount = 0;
    }
  }
  function split(b) {
    const a = Math.atan2(b.vy, b.vx),
      duration = Math.max(
        0.32,
        ((dist(b, live.p) + 120) * 1.65) / (b.speed * RiftData.combat.weapons.wheel.returnSpeed * (live.p.wheelReap ? 1.5 : 1))
      );
    for (const side of [-1, 1]) {
      live.bullets.push({
        ...b,
        hit: new Set(),
        collisionOrigin: null,
        returned: true,
        pierce: 8,
        damage: b.damage * 0.75,
        remaining: Infinity,
        hold: 0,
        curve: { x: b.x, y: b.y, a, side, duration, lead: 120, t: 0, trail: [] },
        color: side < 0 ? C.mint : C.violet
      });
    }
    if (live.p.wheelHold) {
      // 原星轮只保留驻留脉冲，两枚返程星轮立即独立飞行。
      b.splitResidue = true;
      wheelTurn(b, 0);
    } else b.life = 0;
  }
  // 前冲后沿法线展开，两侧偏移在半程恰好达到 150，末端速度与玩家衔接。
  function moveCurve(b, dt) {
    const c = b.curve,
      p = live.p;
    // 先沿原射线穿行，两片分别保留命中记录，再从前方展开弧线。
    const advance = Math.min(c.lead, b.speed * dt);
    c.lead -= advance;
    c.x += Math.cos(c.a) * advance;
    c.y += Math.sin(c.a) * advance;
    c.t = Math.min(1, c.t + (dt - advance / b.speed) / c.duration);
    const t = c.t,
      u = 1 - t,
      s = t * t * (3 - 2 * t),
      forward = 315 * t * u * u,
      side = c.side * (6 * Math.sin(Math.PI * c.lead / 120) + 150 * 16 * t * t * u * u);
    const x = c.x + (p.x - c.x) * s + Math.cos(c.a) * forward - Math.sin(c.a) * side;
    const y = c.y + (p.y - c.y) * s + Math.sin(c.a) * forward + Math.cos(c.a) * side;
    b.vx = (x - b.x) / dt;
    b.vy = (y - b.y) / dt;
    b.x = x;
    b.y = y;
    if (!c.trail.length || dist(c.trail.at(-1), b) > 6) {
      c.trail.push({ x, y });
      if (c.trail.length > 18) c.trail.shift();
    }
    if (t >= 1) b.remaining = 0;
  }
  function wheelTurn(b, dt) {
    if (live.p.wheelHold) {
      if (!b.hold) {
        b.hold = 0.8;
        b.pulses = 0;
        return true;
      }
      b.hold -= dt;
      while (b.pulses < 4 && b.hold <= 0.6 - 0.2 * b.pulses + 1e-8) {
        area(b, 70, 0.2, C.mint);
        b.pulses++;
      }
      if (b.hold > 1e-8) return true;
      b.hold = 0;
    }
    if (b.splitResidue) {
      b.life = 0;
      return true;
    }
    return false;
  }
  function sniper(b, a) {
    if (live.shadowContext || !live.p.gravitySlingshot) return;
    b.rail = true;
    b.r += 8;
    b.basePower = b.damage;
    b.maxTravel = b.remaining;
    b.speed *= 1.2;
    b.vx = Math.cos(a) * b.speed;
    b.vy = Math.sin(a) * b.speed;
    live.p.kickX = -Math.cos(a) * 150;
    live.p.kickY = -Math.sin(a) * 150;
  }
  function railImpact(b, e, o, blocked) {
    const weak = blocked || e.ward > 0;
    knockback(e, o, weak ? 510 : 1050);
    const a = Math.atan2(b.vy, b.vx);
    const color = weak ? C.blue : C.gold;
    for (let i = -2; i <= 2; i++) {
      const end = point(e, a + i * 0.22, (3 - Math.abs(i)) * 24);
      slashLine(e.x, e.y, end.x, end.y, color, 3);
    }
    ring(e.x, e.y, e.r + 35, color, 0.18);
    burst(e.x, e.y, color, 14, 220);
    live.shake = Math.max(live.shake, weak ? 2 : 5);
  }
  function mark(b, e) {
    fx('mark', e, 1.5, { target: e, a: Math.atan2(b.vy, b.vx), power: b.damage * 0.4 });
  }
  function execute(v) {
    const dx = Math.cos(v.a),
      dy = Math.sin(v.a);
    const back = Math.min(
      dx > 0 ? v.x / dx : dx < 0 ? (v.x - 1440) / dx : Infinity,
      dy > 0 ? v.y / dy : dy < 0 ? (v.y - 900) / dy : Infinity
    );
    const o = point(v, v.a, -back);
    projectile(o, v.a, 2050, 1800, v.power, C.gold, 6, Infinity).sniper = true;
  }
  function recordScar(o, a, r, arc, e, power, dash = null) {
    if (live.shadowContext || !live.p.bladeArchive || !(power > 0)) return;
    const last = scars.at(-1), t = now();
    // 同一刀对多个目标的暴击和增伤可能不同。新进入范围的目标沿用首击。
    if (last && (dash ? last.dash === dash : !last.dash && last.time === t && last.x === o.x && last.y === o.y && last.a === a)) {
      (last.powers ??= new Map()).set(e.id, power);
      return;
    }
    if (t + 1e-8 < nextScar) return;
    nextScar = t + 0.5;
    const scar = { x: o.x, y: o.y, a, r, arc, power, dash, time: t, end: t + 4 };
    scars.push(scar);
    return scar;
  }
  function remember(o, a, r, arc, e, power) {
    recordScar(o, a, r, arc, e, power);
  }
  function rememberDash(start, dx, dy, length, width, e, power) {
    const scar = recordScar(start, Math.atan2(dy, dx), 0, 0, e, power, start);
    if (scar) {
      scar.width = width;
      scar.tip = { x: start.x + dx * length, y: start.y + dy * length };
    }
  }
  function cast(job) {
    const p = live.p;
    if (job && p.mirrorPrison) {
      const e = nearest(p.x, p.y);
      if (e)
        prison = {
          x: e.x,
          y: e.y,
          end: now() + 3,
          points: [0, 1, 2].map(i => point(e, (i * TAU) / 3 - Math.PI / 2, 140)),
          hits: new Set()
        };
    }
    if (!scars.length) return;
    const hits = new Map();
    for (const v of scars) {
      if (v.end <= now()) continue;
      fx('memory', v, 0.35, { a: v.a, r: v.r, arc: v.arc, tip: v.tip });
      if (v.tip) slashLine(v.x, v.y, v.tip.x, v.tip.y, C.gold, 5);
      else arcFX(v.x, v.y, v.a, v.r, v.arc, C.gold, true);
      each(e => {
        if (
          v.tip
            ? segmentDistance(v.x, v.y, v.tip.x, v.tip.y, e.x, e.y) > v.width + e.r
            : dist(v, e) > v.r + e.r || Math.cos(angle(v, e) - v.a) < Math.cos(v.arc / 2) || !visible(v, e)
        )
          return;
        const count = hits.get(e.id) || 0;
        const power = v.powers?.get(e.id) ?? v.power;
        if (damageEnemy(e, power * (count >= 2 ? 0.5 : 1), 'memory', false, v) > 0)
          hits.set(e.id, count + 1);
      });
    }
    scars.length = 0;
  }
  function cross() {
    const p = live.p,
      a = p.angle,
      o = point(p, a, 135);
    cut(p, point(p, a, 300), 10, 0.45);
    cut(point(o, a + Math.PI / 2, 130), point(o, a - Math.PI / 2, 130), 10, 0.45);
    area(o, 55, 0.8, C.gold);
  }
  function faults() {
    const counts = new Map(),
      a = live.rng() * TAU;
    for (let i = 0; i < 4; i++) {
      const v = fx('fault', live.p, 0.35 + 0.12 * i, { a: a + (i * TAU) / 4 + (live.rng() - 0.5) * 0.55, counts });
      v.tip = point(v, v.a, 300);
    }
  }
  function launch(i, e, o) {
    if (flight || now() < nextFlight || live.shadowContext) return false;
    const target = nearest(o.x, o.y, 300, new Set([e.id]));
    flight = {
      i,
      x: o.x,
      y: o.y,
      seen: new Set([e.id]),
      target: target || e,
      solo: !target,
      end: now() + 2,
      steps: 0,
      age: 0,
      a: angle(live.p, e)
    };
    nextFlight = now() + 1.5;
    return true;
  }
  function fly(dt) {
    const f = flight;
    if (f.end <= now()) {
      flight = null;
      return;
    }
    f.age += dt;
    if (f.solo && f.age < 0.1) {
      f.x += Math.cos(f.a) * 700 * dt;
      f.y += Math.sin(f.a) * 700 * dt;
      return;
    }
    if (f.target?.dead) f.target = nearest(f.x, f.y, 300, f.seen);
    const dest = f.target || live.p;
    const d = dist(dest, f),
      step = Math.min(d, dt * (f.target ? 1500 : 2200));
    f.x += ((dest.x - f.x) * step) / (d || 1);
    f.y += ((dest.y - f.y) * step) / (d || 1);
    if (d <= step + (dest.r || 0)) {
      if (!f.target) {
        flight = null;
        return;
      }
      hit(dest, live.p.damage * 1.1, f);
      ring(f.x, f.y, 31, C.gold, 0.16);
      f.seen.add(dest.id);
      f.target = !f.solo && ++f.steps < 4 ? nearest(f.x, f.y, 300, f.seen) : null;
    }
  }

  function laser(e) {
    if (live.shadowContext || !live.p.prismSatellite || e.prismAt > now()) return;
    e.prismAt = now() + 0.6;
    const count = 3 + Math.floor(live.rng() * 3),
      seen = new Set();
    for (let i = 0; i < count; i++) {
      const v = point(e, live.rng() * TAU, 60 + live.rng() * 140);
      slashLine(e.x, e.y, v.x, v.y, [C.mint, C.blue, C.violet][i % 3], 3);
      each(t => {
        if (segmentDistance(e.x, e.y, v.x, v.y, t.x, t.y) > t.r + 3) return;
        hit(t, live.p.damage * (seen.has(t.id) ? 0.05 : 0.25), e);
        seen.add(t.id);
      });
    }
  }
  function reflect(b, x, y) {
    if (!prison || b.reflectedWall || b.drone || b.derived || b.shadowOwner || b.reflected || b.mirrorHoming) return;
    for (let i = 0; i < 3; i++) {
      const a = prison.points[i],
        c = prison.points[(i + 1) % 3],
        dx = c.x - a.x,
        dy = c.y - a.y;
      const d = (b.x - x) * dy - (b.y - y) * dx;
      if (!d) continue;
      const t = ((a.x - x) * dy - (a.y - y) * dx) / d,
        u = ((a.x - x) * (b.y - y) - (a.y - y) * (b.x - x)) / d;
      if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      b.reflectedWall = true;
      const o = { x: x + (b.x - x) * t, y: y + (b.y - y) * t };
      // 将出射方向沿墙面反射。入射时保留朝内方向，防止投影飞向墙外。
      const normal = angle({ x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 }, prison);
      const nx = Math.cos(normal),
        ny = Math.sin(normal),
        dot = Math.min(0, b.vx * nx + b.vy * ny);
      const shot = projectile(o, Math.atan2(b.vy - 2 * dot * ny, b.vx - 2 * dot * nx), b.speed, 320, b.damage * 0.6, C.blue, b.r, 3);
      shot.prisonHits = prison.hits;
      ring(o.x, o.y, 18, C.blue, 0.2);
      break;
    }
  }
  function expire(b) {
    if (b.shadowOwner || b.derived) return;
    if (b.shard) fx('shard', b, 5);
    if (b.empoweredSpear && live.p.prismFence) pillars.push({ x: b.x, y: b.y, end: now() + 6 });
  }
  function dashBonus() {
    const p = live.p,
      types = new Set(p.companions.map(c => c.kind));
    if (p.drones) types.add('normal');
    return Math.min(100, types.size * 25);
  }
  function dash() {
    const p = live.p;
    if (p.dashAfterimage) {
      if (decoy) recall();
      decoy = { x: p.x, y: p.y, a: p.angle, end: now() + 0.8 };
    }
    if (p.companionDrop) {
      deployment = { x: p.x, y: p.y, end: now() + 1.5, positions: new Map() };
      return dashBonus();
    }
    return 0;
  }
  function recall() {
    const v = decoy;
    decoy = null;
    const p = live.p;
    fx('recall', v, 0.16, { tx: p.x, ty: p.y, a: angle(v, p) });
    cut(v, p, 2 * p.r, 0.8);
  }
  function aim(e) {
    if (decoy) return decoy;
    let dest = live.p;
    for (const c of carriers) if (dist(e, c) < dist(e, dest)) dest = c;
    return dest;
  }
  function divert(b, x, y) {
    if (!carriers.length || b.unclearable) return false;
    for (const c of carriers)
      if (c.hp > 0 && segmentDistance(x, y, b.x, b.y, c.x, c.y) <= c.r + b.r) {
        c.hp -= b.damage;
        c.flash = 0.12;
        return true;
      }
    return false;
  }
  function deploy(c) {
    for (let i = 0; i < 3; i++) {
      const a = c.a + (i * TAU) / 3;
      drones.push({ ...point(c, a, 16), a, fuel: 600, age: 0 });
    }
  }
  // 舰船和自爆机拥有独立生命周期，不参与伴星数量或护航阵型计算。
  function fleet(dt) {
    const p = live.p,
      t = now(),
      box = bounds();
    if (carrierAt === null) carrierAt = t + 12 - dt;
    if (t + 1e-8 >= carrierAt) {
      carrierAt = t + 12;
      if (carriers.length < 2) carriers.push({ x: p.x, y: p.y, a: live.rng() * TAU, r: 19, hp: 60, at: t + 3, flash: 0, contact: 0 });
    }
    for (let i = carriers.length - 1; i >= 0; i--) {
      const c = carriers[i];
      c.a += dt * (i ? -0.8 : 0.8);
      c.flash -= dt;
      const o = point(p, c.a, 130 + Math.sin(t * 2 + i) * 48);
      c.x = clamp(c.x + (o.x - c.x) * Math.min(1, dt * 2), box.left + 20, box.right - 20);
      c.y = clamp(c.y + (o.y - c.y) * Math.min(1, dt * 2), box.top + 20, box.bottom - 20);
      if (c.contact <= t && live.enemies.some(e => !e.dummy && enemyTargetable(e) && dist(c, e) < e.r + c.r)) {
        c.hp -= 15;
        c.flash = 0.12;
        c.contact = t + 0.6;
      }
      if (c.hp <= 0) {
        deploy(c);
        carriers.splice(i, 1);
        ring(c.x, c.y, 72, C.gold, 0.4);
        burst(c.x, c.y, C.gold, 14);
      } else if (t + 1e-8 >= c.at) {
        deploy(c);
        c.at += 3;
      }
    }
    for (let i = drones.length - 1; i >= 0; i--) {
      const d = drones[i];
      d.age += dt;
      if (!d.detonate) {
        if (d.age > 0.1 && (!d.target || !enemyTargetable(d.target))) d.target = nearest(d.x, d.y);
        if (d.target) d.a = angle(d, d.target);
        const step = Math.min(dt * 420, d.fuel);
        d.x += Math.cos(d.a) * step;
        d.y += Math.sin(d.a) * step;
        d.fuel -= step;
        if (d.target && dist(d, d.target) <= d.target.r + 6) d.detonate = t + 0.12;
      }
      if (d.fuel <= 0 || d.detonate <= t) {
        area(d, 68, 0.4, C.gold);
        drones.splice(i, 1);
      }
    }
  }
  function update(dt) {
    const p = live.p,
      t = now();
    if (pendingHole && t + 1e-8 >= nextHole + 2) collapse(pendingHole);
    if (flight) fly(dt);
    if (decoy && decoy.end <= t) recall();
    if (deployment && deployment.end + 0.25 <= t) deployment = null;
    if (prison && prison.end <= t) prison = null;
    if (p.swarmCarrier) fleet(dt);
    while (scars.length && scars[0].end <= t) scars.shift();
    while (pillars.length && pillars[0].end <= t) pillars.shift();
    for (let i = 1; i < pillars.length; i++) {
      const a = pillars[i - 1],
        b = pillars[i];
      if (dist(a, b) <= 600)
        each(e => {
          if (!(e.wallAt > t) && segmentDistance(a.x, a.y, b.x, b.y, e.x, e.y) < e.r + 4) {
            e.wallAt = t + 0.6;
            hit(e, p.damage, a);
          }
        });
    }
    for (let i = effects.length - 1; i >= 0; i--) {
      const v = effects[i];
      if (v.kind === 'mark') {
        v.x = v.target.x;
        v.y = v.target.y;
      }
      if (v.kind === 'shard' && dist(p, v) <= 80) {
        p.collected = (p.collected || 0) + 1;
        if (p.collected === 3) {
          p.collected = 0;
          p.mirrorEnergy = Math.min(p.mirrorMax, p.mirrorEnergy + 1);
          ring(p.x, p.y, 28, C.blue, 0.2);
        }
        effects.splice(i, 1);
        continue;
      }
      if (v.kind === 'hole')
        each(e => {
          const d = dist(v, e);
          if (d > 110 || !d || e.type === 'boss' || e.type === 'turret' || e.dummy) return;
          const k = Math.min(1, (dt * 220) / d);
          e.x += (v.x - e.x) * k;
          e.y += (v.y - e.y) * k;
          resolveObstacles(e);
        });
      if (t + 1e-8 < v.end) continue;
      if (v.kind === 'hole') area(v, 110, 2, C.violet);
      if (v.kind === 'meteor') area(v, 100, 1, C.gold);
      if (v.kind === 'mark') execute(v);
      if (v.kind === 'fault') cut(v, v.tip, 50, 0.8, v.counts);
      effects.splice(i, 1);
    }
  }
  function draw(ctx, avatar, twin, rich = true) {
    const p = live.p,
      t = now();
    ctx.save();
    ctx.shadowBlur = 0;
    function line(a, b, color, width = 2) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    function circle(o, r, color, start = 0, len = TAU, width = 2) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(o.x, o.y, r, start, start + len);
      ctx.stroke();
    }
    function gem(o, r, color, a) {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(a);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.lineTo(0, r * 0.56);
      ctx.lineTo(-r, 0);
      ctx.lineTo(0, -r * 0.56);
      ctx.fill();
      ctx.restore();
    }
    // 仅使用矢量路径，精简模式减少旋臂与光轨，不改变判定边界。
    function singularity(v, left) {
      const pull = 1 - left, phase = t * 3 + pull * pull * 3;
      ctx.save();
      ctx.translate(v.x, v.y);
      ctx.rotate(-0.35);
      const core = 14 + 8 * pull;
      const halo = ctx.createRadialGradient(0, 0, core, 0, 0, 110);
      halo.addColorStop(0, '#d9acffb8');
      halo.addColorStop(0.18, '#8b54ed70');
      halo.addColorStop(1, '#49156909');
      ctx.fillStyle = halo;
      ctx.fillRect(-110, -110, 220, 220);
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#c5a2ff91';
      ctx.beginPath();
      ctx.arc(0, 0, 110, 0, TAU);
      ctx.stroke();
      const arms = rich ? 5 : 3;
      for (let i = 0; i < arms; i++) {
        ctx.save();
        ctx.rotate(phase + i * TAU / arms);
        ctx.beginPath();
        ctx.moveTo(108, 0);
        ctx.bezierCurveTo(82, -65, -33, -72, -core, 0);
        ctx.bezierCurveTo(-12, -58, 70, -66, 108, 0);
        ctx.fillStyle = i % 2 ? '#7eeaff63' : '#c59cff82';
        ctx.fill();
        if (rich) {
          const r = 28 + 78 * (1 - (t * 1.6 + i * 0.37) % 1);
          ctx.strokeStyle = '#d7faffad';
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, 0.19);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.strokeStyle = '#dfb6ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 78, 16, 0, Math.PI, TAU);
      ctx.stroke();
      ctx.fillStyle = '#070616';
      ctx.strokeStyle = '#fff2ff';
      ctx.beginPath();
      ctx.arc(0, 0, core, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, 78, 16, 0, 0, Math.PI);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#b58bff';
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#fff8ff';
      ctx.stroke();
      if (left < 0.22) {
        ctx.beginPath();
        ctx.arc(0, 0, core + 365 * left, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }
    function bladeEcho(v, left) {
      const step = 1 - left * left;
      ctx.save();
      ctx.globalAlpha = left;
      if (v.tip) {
        const dx = v.tip.x - v.x, dy = v.tip.y - v.y;
        const head = {x:v.x + dx * step,y:v.y + dy * step,a:v.a};
        line(v, head, '#ac76ff66', 15);
        line(v, head, '#fcf5ff', 2);
        if (rich) avatar(head, left * 0.8);
        gem(head, 11, C.mint, v.a);
      } else {
        const theta = v.a + (step - 0.5) * v.arc, span = Math.min(v.arc * step, 1.6);
        circle(v, v.r, '#ad8aff80', theta - span, span, 10);
        circle(v, v.r, '#fff9dc', theta - span, span, 2);
        if (rich) circle(v, v.r * 0.89, C.mint, theta - span * 0.7, span * 0.7, 1.4);
        gem(point(v, theta, v.r), 9, '#fffbe0', theta + Math.PI / 2);
        avatar(v, left * 0.55);
      }
      ctx.restore();
    }
    if (decoy) avatar(decoy, 0.7);
    if (twin) avatar(twin, 0.52);
    for (let i = 0; i < p.reserveCount; i++) {
      const v = point(p, t * 2 + (i * TAU) / 8, 46);
      gem(v, 6, C.mint, t * 3);
      circle(v, 8, '#80ffdc66', t * 4, 4, 1);
    }
    if (p.sheathedDraw && p.drawReady) circle(p, 31, C.gold, p.angle - 0.65, 1.3);
    for (const s of scars) {
      const alpha = clamp((s.end - t) / 4, 0, 1);
      ctx.globalAlpha = 0.22 + 0.48 * alpha;
      if (s.tip) line(s, s.tip, C.violet, 1.5);
      else circle(s, s.r, '#d9baff', s.a - s.arc / 2, s.arc, 1);
      const sigil = s.tip || point(s, s.a, s.r);
      gem(sigil, 5, C.gold, s.a);
      if (rich) circle(sigil, 8, C.violet, -Math.PI / 2, TAU * alpha, 1);
      ctx.globalAlpha = 1;
    }
    for (const v of effects) {
      const left = clamp((v.end - t) / v.life, 0, 1);
      if (v.kind === 'meteor') {
        circle(v, 100, '#ffd28066');
        circle(v, 100 * left, C.gold);
        const o = { x: v.x + 90 * left, y: v.y - 270 * left };
        if (rich) {
          circle(v, 94, C.gold, t * 4, 1.1, 2);
          circle(v, 94, C.gold, t * 4 + Math.PI, 1.1, 2);
          for (const side of [-1,1]) {
            line(point(o, 0.32, side * 8), point(o, -1.25, 95), '#ff906b80', 3);
          }
        }
        gem(o, 19, '#ff9465', -1.25);
        gem(o, 12, '#fff7c7', -1.25);
        line(o, point(o, -1.25, 65), '#ffd28080', 6);
      } else if (v.kind === 'hole') {
        singularity(v, left);
      } else if (v.kind === 'shard') gem(v, 9, C.blue, t * 3);
      else if (v.kind === 'mark') {
        circle(v, v.target.r + 8, C.gold, -1.57, TAU * left);
        for (let i = 0; i < 4; i++) line(point(v, v.a + i * 1.57, v.target.r + 3), point(v, v.a + i * 1.57, v.target.r + 14), C.gold);
      } else if (v.kind === 'fault') {
        line(v, v.tip, '#ffbd481c', 50);
        let prev = v;
        for (let i = 1; i <= 10; i++) {
          const o = point(point(v, v.a, 30 * i), v.a + 1.57, Math.sin(i * 9 + v.a) * 11);
          line(prev, o, C.gold, 3 - 2 * left);
          prev = o;
        }
      } else if (v.kind === 'memory') bladeEcho(v, left);
      else if (v.kind === 'recall') avatar({ x: v.tx + (v.x - v.tx) * left, y: v.ty + (v.y - v.ty) * left, a: v.a }, left * 0.65);
    }
    if (prison)
      prison.points.forEach((a, i) => {
        line(a, prison.points[(i + 1) % 3], C.blue);
        gem(a, 9, C.mint, t * 2);
      });
    pillars.forEach((o, i) => {
      if (i && dist(o, pillars[i - 1]) <= 600) {
        line(pillars[i - 1], o, '#6ccfff45', 9);
        line(pillars[i - 1], o, C.mint);
      }
      gem(o, 16, C.blue, -1.57);
      gem(o, 8, '#ffffff', -1.57);
    });
    if (flight) {
      circle(flight, 15, '#fff0b5', t * 20, 4.5, 2);
      gem(flight, 18, C.gold, t * 20);
      if (rich) gem(flight, 10, C.mint, t * 20 + Math.PI / 2);
    }
    for (const c of carriers) {
      circle(c, 20, c.flash > 0 ? '#fff' : C.gold, t, (TAU * c.hp) / 60);
      for (let i = 0; i < 3; i++) gem(point(c, c.a + (i * TAU) / 3, 12), 10, C.gold, c.a + (i * TAU) / 3);
      gem(c, 8, C.mint, -c.a);
    }
    for (const d of drones) {
      gem(d, 7, C.gold, d.a);
      line(d, point(d, d.a, -13), '#ffc35988');
      if (d.detonate) circle(d, 22, C.pink);
    }
    ctx.restore();
  }
  function drawShot(ctx, b) {
    if (b.hold > 0) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = C.mint;
      for (let i = 0; i < 3; i++) {
        const a = (i * TAU) / 3 + now() * 14;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 36 + Math.sin(now() * 11) * 7, a, a + 1.6);
        ctx.stroke();
      }
      ctx.strokeStyle = '#80ffdc66';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 70, 0, TAU);
      ctx.stroke();
    }
    if (b.curve) {
      const trail = b.curve.trail;
      for (let i = 1; i < trail.length; i++) {
        ctx.lineWidth = (4 * i) / trail.length;
        ctx.strokeStyle = b.color + 'aa';
        ctx.beginPath();
        ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
        ctx.lineTo(trail[i].x, trail[i].y);
        ctx.stroke();
      }
    }
    if (b.rail) {
      ctx.strokeStyle = '#ffde91bb';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - (110 * b.vx) / b.speed, b.y - (110 * b.vy) / b.speed);
      ctx.stroke();
    }
  }
  return {
    dashBonus,
    rememberDash,
    derivedHit: hit,
    reset,
    onHit,
    reserve,
    moveCurve,
    split,
    wheelTurn,
    sniper,
    railImpact,
    mark,
    remember,
    cast,
    cross,
    faults,
    launch,
    laser,
    reflect,
    expire,
    dash,
    aim,
    divert,
    update,
    draw,
    drawShot,
    get hidden() {
      return !!decoy;
    },
    get deployed() {
      return deployment;
    },
    detached: i => !!flight && flight.i === i
  };
};
