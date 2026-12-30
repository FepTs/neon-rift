(() => {
  'use strict';
  const $ = id => document.getElementById(id),
    D = RiftData,
    store = RiftStore,
    C = D.colors;
  const canvas = $('game'),
    renderer = createRiftCanvasRenderer(canvas),
    ctx = renderer.context,
    W = 1440,
    H = 900,
    TAU = Math.PI * 2;
  const renderCache = createRiftRenderCache();
  const art = RiftArt;
  const audio = createRiftAudio();
  const soundscape = createRiftSoundscape(audio);
  const journal = RiftCodex;
  let TOP = 150,
    BOTTOM = 755;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
    distSq = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const escapeHtml = s =>
    String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  let sw = innerWidth,
    sh = innerHeight,
    scale = 1,
    ox = 0,
    oy = 0,
    state = 'menu',
    p,
    run;
  let enemies = [],
    bullets = [],
    hostile = [],
    gems = [],
    obstacles = [],
    hazards = [],
    trails = [],
    dashBombs = [];
  let riftShadow = null,
    riftShadowSnapshot = null,
    shadowContext = null,
    timeStopRemaining = 0;
  function withShadowActor(actor, fn) {
    if (!actor) return fn();
    const previous = p,
      old = shadowContext;
    p = actor;
    shadowContext = actor;
    try {
      return fn();
    } finally {
      p = previous;
      shadowContext = old;
    }
  }
  let particles = [],
    rings = [],
    beams = [],
    texts = [],
    slashes = [],
    ghosts = [],
    scars = [],
    jobEffects = [];
  const explosionStack = [],
    explosionPool = [];
  let processingExplosions = false,
    achievementsDirty = false,
    batchingAchievements = false;
  const soundTimes = new Map();
  function sfx(id, options) {
    audio.setEnabled(store.data.settings.sound);
    return audio.play(id, options);
  }
  function warmCombatAudio() {
    if (!p) return;
    const material = { blade: 'Blade', mage: 'Mage', warden: 'Mirror' }[p.classId];
    audio.prewarm([weaponSound(), 'hit' + material, 'kill' + material, 'critical', 'dash', 'block'], soundscape.enabled);
  }
  function soundPan(x) {
    return p ? Math.max(-0.65, Math.min(0.65, (x - p.x) / 650)) : 0;
  }
  function weaponSound() {
    return p.classId === 'blade'
      ? p.weaponId === 'special'
        ? 'heavy'
        : p.weaponId === 'orbit'
          ? 'orbit'
          : 'katana'
      : p.classId === 'warden'
        ? p.weaponId === 'laser'
          ? 'laser'
          : p.weaponId === 'special'
            ? 'spear'
            : 'mirror'
        : p.weaponId === 'sniper'
          ? 'sniper'
          : p.weaponId === 'special'
            ? 'wheel'
            : 'plasma';
  }
  function allowSound(kind, gap = 16) {
    const now = performance.now();
    if (now - (soundTimes.get(kind) ?? -Infinity) < gap) return false;
    soundTimes.set(kind, now);
    return true;
  }
  const hitOrder = (a, b) => a.t - b.t;
  // 各来源独立刷新，强度相加；同一来源不会因连续命中反复叠加。
  function enemySlowAmount(e) {
    const effects = e.slowEffects;
    if (!effects) return e.frozen > 0 ? (e.type === 'boss' ? 0.3 : 0.55) : e.slow > 0 ? 0.3 : 0;
    let total = 0;
    for (const key in effects) {
      const effect = effects[key];
      if (effect.until > run.time) total += effect.amount;
    }
    return Math.min(1, total);
  }
  function enemyIsFrozen(e) {
    return enemySlowAmount(e) >= 1 - 1e-9;
  }
  const enemyControlDuration = (e, duration) => duration * (e.type === 'boss' ? D.balance.boss.statusDurationMultiplier : 1);
  function applyEnemySlow(e, source, duration, amount = 0.3) {
    duration = enemyControlDuration(e, duration);
    const before = enemyIsFrozen(e);
    e.slowEffects ||= {};
    const effect = e.slowEffects[source] || (e.slowEffects[source] = {});
    effect.until = run.time + duration;
    effect.amount = amount;
    e.slow = Math.max(e.slow || 0, duration);
    if (!before && enemyIsFrozen(e)) {
      ring(e.x, e.y, e.r + 32, C.blue, 0.4);
      ring(e.x, e.y, e.r + 15, '#e6fbff', 0.22);
      burst(e.x, e.y, '#bdefff', 12, 150);
      label(e.x, e.y - e.r - 15, '冰冻', C.blue, 16);
    }
  }
  function setMarkup(el, html) {
    if (el._riftMarkup !== html) {
      el.innerHTML = html;
      el._riftMarkup = html;
    }
  }
  // 物理按键跨越强化菜单保留，失焦时清空；技能仅响应新的按下事件。
  const heldKeys = new Set();
  let bindingCapture = null;
  const binding = action => store.data.bindings?.[action] || store.defaultBindings[action];
  const bindingLabel = action => store.keyLabel(binding(action));
  const choiceKeys = () => ['pick1', 'pick2', 'pick3'].map(bindingLabel).join(' / ');
  const normalizeKey = code => code.replace(/^Numpad(?=\d$)/, 'Digit');
  function actionCode(code) {
    code = normalizeKey(code);
    if (code === 'Escape') return 'Escape';
    const action = Object.keys(store.defaultBindings).find(a => binding(a) === code);
    return action ? store.defaultBindings[action] : code.startsWith('Arrow') ? code : null;
  }
  function syncMovementKeys() {
    for (const code of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) keys.delete(code);
    for (const code of heldKeys) {
      const mapped = actionCode(code);
      if (['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(mapped)) keys.add(mapped);
    }
  }
  let rng = Math.random,
    visualTime = 0,
    lastTime = 0,
    shake = 0,
    slowMo = 0,
    screenFlash = 0,
    judgmentFlash = 0,
    parryFlash = 0,
    hitTint = 0,
    pendingLevels = 0,
    nextId = 0;
  const battlefield = createRiftBattlefield(D.battlefield, () => rng());
  const baseFieldBounds = () => ({ left: 45, right: W - 45, top: TOP + 4, bottom: BOTTOM - 4 });
  function compressionProgress() {
    return !run || isBossRoom(run.sector) ? 0 : clamp(((run.compressionTime || 0) - 25) / 30, 0, 1);
  }
  function arenaBounds() {
    const base = baseFieldBounds(),
      terrain = battlefield.bounds(base),
      scale = 1 - (1 - Math.SQRT1_2) * compressionProgress(),
      insetX = ((base.right - base.left) * (1 - scale)) / 2,
      insetY = ((base.bottom - base.top) * (1 - scale)) / 2;
    return {
      left: Math.max(terrain.left, base.left + insetX),
      right: Math.min(terrain.right, base.right - insetX),
      top: Math.max(terrain.top, base.top + insetY),
      bottom: Math.min(terrain.bottom, base.bottom - insetY)
    };
  }
  function advanceCompressionClock(dt) {
    if (run && !isBossRoom(run.sector) && !run.roomCleared && run.spawned >= run.quota)
      run.compressionTime = (run.compressionTime || 0) + dt;
  }
  function constrainBattlefield() {
    const b = arenaBounds();
    p.x = clamp(p.x, b.left + p.r, b.right - p.r);
    p.y = clamp(p.y, b.top + p.r, b.bottom - p.r);
    for (const e of enemies)
      if (!e.dead && e.type !== 'boss') {
        e.x = clamp(e.x, b.left + e.r, b.right - e.r);
        e.y = clamp(e.y, b.top + e.r, b.bottom - e.r);
      }
  }
  function hitPylon(o) {
    if (!battlefield.hit(o)) {
      burst(o.x, o.y, C.violet, 5, 90);
      sfx('block', { pan: soundPan(o.x) });
      return;
    }
    store.data.stats.crystalsTriggered++;
    saveDirty = true;
    checkAchievements();
    const c = D.battlefield;
    ring(o.x, o.y, c.pylonRadius, C.violet, 0.65);
    ring(o.x, o.y, 80, '#ffffff', 0.3);
    burst(o.x, o.y, C.violet, 32, 330);
    shake = Math.max(shake, 5);
    sfx('blast', { pan: soundPan(o.x), power: 0.7 });
    let stunned = 0;
    for (const e of enemies)
      if (!e.dead && e.type !== 'boss' && dist(e, o) <= c.pylonRadius + e.r) {
        e.stun = Math.max(e.stun || 0, c.stun);
        e.charge = 0;
        e.chargePending = false;
        e.telegraph = 0;
        e.vx = e.vy = e.kx = e.ky = 0;
        stunned++;
      }
    label(o.x, o.y - 40, `裂隙震荡 · ${stunned} 击晕`, C.violet, 22);
  }
  let frameCost = 0;
  let keys = new Set(),
    perfectTime = 0,
    perfectDuration = 0.55,
    finishMarks = [],
    lastHitSound = -Infinity,
    lastKillSound = -Infinity,
    choiceHandler = null,
    saveDirty = false,
    saveTimer = 0,
    hudTimer = 0,
    dashBuffer = 0;
  let menuSeed = '',
    loadout = structuredClone(store.data.loadout),
    upgradeOptions = [],
    ui,
    developerLoadout = null;
  const rand = (a, b) => a + rng() * (b - a),
    talent = id => (run?.difficulty?.id === 'nightmare' ? 0 : store.data.talents[id] || 0),
    config = () => D.classes[p.classId];
  const talentValue = id => talent(id) * (D.balance.talentEffects[id] ?? 0);
  const campaignLength = () => run?.difficulty?.rooms || D.campaign.length;
  const currentRange = () =>
    (p.range + (p.fluidTime > 0 ? 45 : 0) + (p.cruiseRamp && p.cruiseClock >= 2 ? 35 : 0)) *
    (p.classId === 'blade' && p.skillTime > 0 ? 1 + 0.25 * p.skillPower : 1);
  const dashPower = () => (p.classId === 'blade' ? p.dashDamage * (p.damage / config().damage) : 0);
  const droneCount = () => p.drones + (p.companions?.length || 0);
  const roomConfig = (sector = run.sector) => D.campaign[clamp(sector - 1, 0, D.campaign.length - 1)];
  const isBossRoom = sector => !!roomConfig(sector).boss;
  const shieldHalfAngle = () => (D.combat.shieldAngle * Math.PI) / 360;
  const canSpawnEnemy = type => enemies.filter(e => !e.dead && e.type === type).length < (D.combat.enemyCaps?.[type] ?? Infinity);
  function selectEnemyType(types) {
    types = types.filter(canSpawnEnemy);
    if (!types.length) return null;
    const c = D.combat.spawnWeights,
      weights = types.map(t => (['shooter', 'turret', 'sniper'].includes(t) ? c.projectile : c.other));
    let ticket = rng() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < types.length; i++) {
      ticket -= weights[i];
      if (ticket < 0) return types[i];
    }
    return types.at(-1);
  }
  // 怪物种类与精英强化独立抽取，brute、weaver 等种类本身属于普通怪。
  function eliteChance() {
    const rule = D.combat.eliteSpawn;
    return Math.min(1, (rule.relativeRate / (1 + rule.relativeRate)) * (run.route.kind === 'elite' ? 1 + rule.furnaceBonus : 1));
  }
  const rollElite = () => rng() < eliteChance();
  const waveInterval = () =>
    Math.max(
      D.combat.spawnTiming.minInterval,
      (roomConfig().intervalByDifficulty?.[run.difficulty.id] ??
        roomConfig().interval + (D.combat.spawnTiming.difficulty[run.difficulty.id] || 0)) +
        (run.route.kind === 'elite' ? D.combat.spawnTiming.furnace : 0)
    );
  const dashRecharge = () => p.dashMax * (run.route.kind === 'fast' ? 0.8 : 1);
  const activeNow = id => p.extra.find(s => s.id === id && s.time > 0);
  const frostProjectileSpeed = () => (activeNow('frost') ? (p.frostBite ? 0.3 : D.balance.frostBulletSpeed) : 1);
  function attackSpeed() {
    const career = p.skillTime > 0 ? (p.classId === 'mage' ? 0.4 : p.classId === 'blade' ? 0.4 : 0) * p.skillPower : 0;
    return (
      Math.min(
        2.2,
        (1 + career) *
          (activeNow('rage') ? 1.3 : 1) *
          (p.fluidTime > 0 ? 1.15 : 1) *
          (p.skillEdgeTime > 0 ? 1.15 : 1) *
          (p.cruiseRamp && p.cruiseClock >= 2 ? 1.25 : 1)
      ) *
      (1 + (p.furyStacks?.length || 0) * 0.3 * p.dashFury)
    );
  }
  // 就地保留有效实体，维持原来的碰撞、拾取和绘制顺序。
  function compact(list, keep) {
    let write = 0;
    for (let i = 0; i < list.length; i++) if (keep(list[i])) list[write++] = list[i];
    list.length = write;
  }
  const alive = item => item.life > 0,
    pendingBomb = b => b.delay > 0,
    unclaimed = g => !g.taken;
  let enemyZones = [];
  // 平滑移动：指数趋近目标速度；帧率无关，反向转向与松手制动更快。
  function updateMovement(x, y, dt) {
    const moving = !!(x || y),
      turning = p.vx * x + p.vy * y < 0;
    const env = p.stabilizer ? {} : run.environment || {};
    const rate =
      env.id === 'drift'
        ? moving
          ? turning
            ? 12
            : env.acceleration
          : env.braking
        : moving
          ? turning
            ? D.combat.movement.turning
            : D.combat.movement.acceleration
          : D.combat.movement.braking;
    const t = 1 - Math.exp(-rate * dt);
    const renewal = activeNow('renewal'),
      burstSpeed = renewal ? D.combat.renewal.speed * clamp(renewal.time / renewal.totalTime, 0, 1) : 0;
    const wind = p.stabilizer ? { x: 0, y: 0 } : environmentWind(),
      speed = p.speed * expansion.moveFactor() * (env.speed || 1) * (p.fluidTime > 0 ? 1.25 : 1) * (1 + burstSpeed);
    p.vx += (x * speed + wind.x - p.vx) * t;
    p.vy += (y * speed + wind.y - p.vy) * t;
    if (!moving && Math.hypot(p.vx, p.vy) < 1) p.vx = p.vy = 0;
    p.lastMoveX = p.vx;
    p.lastMoveY = p.vy;
  }
  // 每段洋流单独取种，绘制帧率与敌人数量不会改变下一次风向。
  const stillWind = { x: 0, y: 0 };
  function environmentWind() {
    const env = run.environment;
    if (!env?.wind) return stillWind;
    const segment = Math.floor(run.roomTime / env.period);
    if (run.tide?.time === run.roomTime) return run.tide;
    const angle = i => seeded(run.seed + '/wind/' + run.sector + '/' + i)() * TAU;
    if (run.tide?.segment !== segment)
      run.tide = { segment, from: angle(Math.max(0, segment - 1)), to: angle(segment) };
    const tide = run.tide, t = Math.min(1, run.roomTime - segment * env.period);
    const delta = Math.atan2(Math.sin(tide.to - tide.from), Math.cos(tide.to - tide.from));
    const a = tide.from + delta * t * t * (3 - 2 * t);
    tide.time = run.roomTime;
    tide.x = Math.cos(a) * env.wind;
    tide.y = Math.sin(a) * env.wind * .6;
    return tide;
  }
  function renderEnvironment() {
    const env = run.environment;
    if (!env || env.id === 'normal') return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(32, TOP + 2, W - 64, BOTTOM - TOP - 4);
    ctx.clip();
    const wind = environmentWind(),
      angle = env.id === 'tide' ? Math.atan2(wind.y, wind.x) : -0.3;
    ctx.strokeStyle = env.id === 'dense' ? '#cfbaff22' : '#8fdbff24';
    ctx.lineWidth = 1;
    for (let i = 0; i < 24; i++) {
      const x = 40 + ((i * 137.3 + visualTime * (env.id === 'drift' ? 9 : 20)) % (W - 80)),
        y = TOP + ((i * 71.7 + visualTime * 4) % (BOTTOM - TOP));
      const length = env.id === 'dense' ? 3 : env.id === 'tide' ? 24 : 10;
      line(x, y, x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    }
    ctx.restore();
  }
  function moveEnemy(e, vx, vy, dt) {
    const env = run.environment || {},
      wind = environmentWind(),
      t = 1 - Math.exp(-(env.id === 'drift' ? 2.6 : 30) * dt);
    if (e.type === 'turret') {
      e.vx = e.vy = 0;
      return;
    }
    e.vx = (e.vx || 0) + (vx * (env.speed || 1) + wind.x - (e.vx || 0)) * t;
    e.vy = (e.vy || 0) + (vy * (env.speed || 1) + wind.y - (e.vy || 0)) * t;
    e.x += (e.vx + e.kx) * dt;
    e.y += (e.vy + e.ky) * dt;
    e.kx *= Math.exp(-10 * dt);
    e.ky *= Math.exp(-10 * dt);
  }
  function grantWards(source) {
    const c = D.warder,
      targets = enemies
        .filter(e => !e.dead && e !== source && e.type !== 'warder' && e.type !== 'boss' && e.age >= 0.8 && dist(e, source) <= c.range)
        .sort((a, b) => (a.ward || 0) - (b.ward || 0) || dist(a, source) - dist(b, source))
        .slice(0, c.targets);
    for (const e of targets) {
      e.ward = e.wardMax = Math.min(c.hpCap, e.maxHp * c.hpRatio);
      e.wardTime = c.duration;
      e.wardSource = source.id;
      beams.push({ x: source.x, y: source.y, tx: e.x, ty: e.y, life: 0.16 });
      ring(e.x, e.y, e.r + 22, C.mint, 0.4);
    }
    if (targets.length) ring(source.x, source.y, c.range, C.mint, 0.65);
  }
  function addEnemyZone(e, type, x = e.x, y = e.y) {
    const c = D.encounters;
    if (enemyZones.length >= 18) return;
    if (type === 'beam') {
      const aim = tech.aim(e),
        a = Math.atan2(aim.y - y, aim.x - x);
      enemyZones.push({
        source: e.id,
        type,
        x,
        y,
        tx: x + Math.cos(a) * 1100,
        ty: y + Math.sin(a) * 1100,
        delay: c.beamWarning,
        max: c.beamWarning,
        life: 0.28,
        width: c.beamWidth,
        damage: c.beamDamage
      });
    } else if (type === 'wave') {
      const radius = e.type === 'boss' ? Math.hypot(W, BOTTOM - TOP) : c.waveRadius;
      enemyZones.push({
        source: e.id,
        type,
        x,
        y,
        delay: c.waveWarning,
        max: c.waveWarning,
        life: radius / c.waveSpeed,
        r: 0,
        maxRadius: radius,
        damage: c.waveDamage
      });
    } else
      enemyZones.push({
        source: e.id,
        type,
        x,
        y,
        delay: c.wellWarning,
        max: c.wellWarning,
        life: c.wellDuration,
        r: c.wellRadius,
        damage: c.wellDamage
      });
  }
  function updateCaster(e, dt) {
    e.timer -= dt;
    const aim = tech.aim(e),
      dx = aim.x - e.x,
      dy = aim.y - e.y,
      d = Math.hypot(dx, dy) || 1;
    if (e.timer <= 0) {
      if (e.type === 'warder') grantWards(e);
      else addEnemyZone(e, e.type === 'weaver' ? 'beam' : 'wave');
      e.timer = e.type === 'warder' ? D.warder.interval : e.type === 'weaver' ? 3.8 : 4.5;
    }
    const speed = e.speed * (1 - enemySlowAmount(e)) * (d < 180 ? -0.3 : d > 350 ? 1 : 0);
    moveEnemy(e, (dx / d) * speed, (dy / d) * speed, dt);
    resolveObstacles(e);
    e.x = clamp(e.x, e.r + 35, W - 35 - e.r);
    e.y = clamp(e.y, TOP + e.r + 4, BOTTOM - e.r - 4);
    if (d < e.r + p.r) damagePlayer(17 * run.difficulty.damage, '异构体接触');
  }
  const pressureWaveInterval = () => D.pressureWaveInterval[run.difficulty.id] ?? 5;
  function beginPressurePattern(e) {
    e.pressurePattern = rng() < 0.5 ? 'stars' : 'wave';
    e.pressureWaveCd = pressureWaveInterval();
    e.cornerStars =
      e.pressurePattern === 'stars'
        ? { remaining: D.cornerStars.shots, timer: D.cornerStars.warning, warning: D.cornerStars.warning, order: sample([0, 1, 2], 3) }
        : null;
    if (e.cornerStars) {
      label(W / 2, TOP + 52, '角隅星雨 · 十字星不可消弹', C.gold, 20);
      sfx('warning', { power: 0.65, priority: 2 });
    }
  }
  function updateCornerStars(e, dt) {
    const volley = e.cornerStars;
    if (!volley) return;
    const c = D.cornerStars;
    volley.warning = Math.max(0, volley.warning - dt);
    volley.timer -= dt;
    while (volley.remaining > 0 && volley.timer <= 0) {
      // If a previous barrage fills the cap, delay this shot rather than lose one.
      if (hostile.length + 12 > c.cap) {
        volley.timer = 0;
        return;
      }
      const bottom = battlefield.bounds(baseFieldBounds()).bottom,
        span = Math.max(250, bottom - TOP - 32),
        order = volley.order || [0, 1, 2];
      for (let corner = 0; corner < 4; corner++) {
        const side = corner % 2,
          vertical = corner < 2 ? 1 : -1,
          originX = side ? W - c.margin : c.margin,
          originY = vertical > 0 ? TOP + 16 : bottom - 16;
        for (let lane = 0; lane < 3; lane++) {
          const index = order[(lane + corner) % 3],
            rx = (W - c.margin * 2) * c.arcWidth[lane],
            ry = span * c.arcHeight[index];
          hostile.push({
            x: originX,
            y: originY,
            vx: side ? -c.speed : c.speed,
            vy: 0,
            speed: c.speed,
            r: c.radius,
            life: 8,
            color: '#ffd49a',
            damage: c.damage * run.difficulty.damage,
            cause: '角隅十字星',
            cornerStar: true,
            unclearable: true,
            side,
            vertical,
            originX,
            originY,
            rx,
            ry,
            theta: 0
          });
        }
        ring(originX, originY, 28, C.gold, 0.2);
      }
      volley.remaining -= 12;
      volley.timer += c.gap;
    }
    if (volley.remaining <= 0) e.cornerStars = null;
  }
  function moveCornerStar(b, dt) {
    const vertical = b.vertical || 1;
    if (b.theta >= Math.PI / 2) {
      b.vx = 0;
      b.vy = vertical * b.speed;
      b.y += b.vy * dt;
      return;
    }
    const t = b.theta,
      norm = Math.hypot(b.rx * Math.cos(t), b.ry * Math.sin(t));
    const mid = t + ((b.speed * dt) / (norm || 1)) * 0.5,
      midNorm = Math.hypot(b.rx * Math.cos(mid), b.ry * Math.sin(mid));
    b.theta = Math.min(Math.PI / 2, t + (b.speed * dt) / (midNorm || 1));
    const s = b.side ? -1 : 1,
      sin = Math.sin(b.theta),
      cos = Math.cos(b.theta),
      length = Math.hypot(b.rx * cos, b.ry * sin) || 1;
    b.x = b.originX + s * b.rx * sin;
    b.y = b.originY + vertical * b.ry * (1 - cos);
    b.vx = (s * b.speed * b.rx * cos) / length;
    b.vy = (vertical * b.speed * b.ry * sin) / length;
  }
  function updateFinalMechanics(e, dt) {
    if (e.suction) {
      updateSuction(e, dt);
      return;
    }
    if (e.patternSpecial) {
      const pattern = e.patternSpecial;
      pattern.time += dt;
      advanceBossPattern(e, pattern, dt);
      if (pattern.time >= D.encounters.patternDuration) e.patternSpecial = null;
      return;
    }
    e.specialTimer = (e.specialTimer ?? 5) - dt;
    if (e.specialTimer > 0) return;
    e.specialTimer = D.encounters.finalSpecialInterval;
    e.specialCount = (e.specialCount || 0) + 1;
    if (rng() < D.encounters.patternChance) {
      const pattern = e.spellDone && rng() < 0.5 ? 'rings' : 'spiral';
      e.patternSpecial = { pattern, time: 0, tick: 0, burst: 0 };
      return;
    }
    if (e.specialCount % 4 === 0) {
      e.suction = { warning: D.suction.warning, time: D.suction.duration, tick: 0 };
      ring(e.x, e.y, 220, C.violet, 0.9);
      label(e.x, e.y + e.r + 30, '引力吞星 · 注意外侧来弹', C.violet, 22);
      return;
    }
    if (e.specialCount % 4 === 2) {
      if (run.difficulty.id === 'hard' && rng() >= D.finalLaserChance.hard) return;
      e.laserArray = { remaining: D.laserArray.shots, timer: 0 };
      e.sweep = null;
      label(e.x, e.y + e.r + 30, `断界光栅 · ${D.laserArray.shots} 连阵`, C.blue, 22);
      return;
    }
    if (e.specialCount % 4 === 1) {
      return;
    } // 附加攻击统一按当前压制方案计时，避免特殊计时器打乱震波节拍。
    else {
      addEnemyZone(e, 'well', p.x, p.y);
      if (e.phase >= 2) addEnemyZone(e, 'well', clamp(W - p.x, 130, W - 130), clamp(TOP + BOTTOM - p.y, TOP + 100, BOTTOM - 100));
      label(e.x, e.y + e.r + 30, '引力塌陷 · 离开标记', C.violet, 22);
    }
  }
  function updateLaserArray(e, dt) {
    const a = e.laserArray,
      c = D.laserArray;
    if (!a) return false;
    a.timer -= dt;
    if (a.timer > 0) return true;
    if (a.remaining <= 0) {
      e.laserArray = null;
      e.timer = 0;
      e.specialTimer = 0;
      return false;
    }
    const pattern = rng() < 0.5 ? 0 : 1;
    a.pattern = pattern;
    a.remaining--;
    a.timer += c.warning + c.active + c.gap;
    for (let x = 60 + (pattern * c.spacing) / 2; x < W - 35; x += c.spacing)
      enemyZones.push({
        source: e.id,
        type: 'laser',
        x,
        y: TOP,
        tx: x,
        ty: BOTTOM,
        front: TOP,
        width: c.width,
        delay: c.warning,
        max: c.warning,
        life: c.active,
        maxLife: c.active,
        damage: c.damage
      });
    return true;
  }
  function updateEnemyZones(dt) {
    for (const z of enemyZones) {
      if (!enemies.some(e => e.id === z.source && !e.dead)) {
        z.life = 0;
        continue;
      }
      z.delay -= dt;
      if (z.delay > 0) continue;
      z.life -= dt;
      if (!z.started) {
        z.started = true;
        sfx('warning', { pan: soundPan(z.x), power: 0.5, priority: 0, gap: 0.25 });
      }
      if (z.type === 'laser') {
        z.front = z.y + (z.ty - z.y) * clamp((z.maxLife - z.life) / 0.07, 0, 1);
        if (
          riftShadow &&
          segmentDistance(z.x, z.y, z.tx, z.front, riftShadow.actor.x, riftShadow.actor.y) < riftShadow.actor.r + z.width / 2
        )
          destroyRiftShadow();
        if (segmentDistance(z.x, z.y, z.tx, z.front, p.x, p.y) < p.r + z.width / 2)
          damagePlayer(z.damage * run.difficulty.damage, '断界光栅');
      } else if (z.type === 'beam') {
        if (
          riftShadow &&
          segmentDistance(z.x, z.y, z.tx, z.ty, riftShadow.actor.x, riftShadow.actor.y) < riftShadow.actor.r + z.width / 2
        )
          destroyRiftShadow();
        if (segmentDistance(z.x, z.y, z.tx, z.ty, p.x, p.y) < p.r + z.width / 2)
          damagePlayer(z.damage * run.difficulty.damage, '织界射线');
      } else if (z.type === 'wave') {
        const previous = z.r;
        z.r = Math.min(z.maxRadius, z.r + D.encounters.waveSpeed * dt);
        const d = dist(p, z);
        if (riftShadow) {
          const a = riftShadow.actor,
            sd = dist(a, z);
          if (sd >= previous - a.r - 8 && sd <= z.r + a.r + 8) destroyRiftShadow();
        }
        if (d >= previous - p.r - 8 && d <= z.r + p.r + 8) damagePlayer(z.damage * run.difficulty.damage, '共振震波');
        if (z.r >= z.maxRadius) z.life = 0;
      } else {
        const d = dist(p, z);
        if (riftShadow && dist(riftShadow.actor, z) < z.r * 0.62) destroyRiftShadow();
        if (d < z.r + 100 && d > 1 && p.dashTime <= 0) {
          const pull = 45 * (1 - d / (z.r + 100)) * dt;
          p.x = clamp(p.x + ((z.x - p.x) / d) * pull, 45, W - 45);
          p.y = clamp(p.y + ((z.y - p.y) / d) * pull, TOP + p.r + 4, BOTTOM - p.r - 4);
        }
        if (d < z.r * 0.62) damagePlayer(z.damage * run.difficulty.damage, '引力塌陷');
      }
      if (state !== 'playing') return;
    }
    compact(enemyZones, alive);
  }
  function setupDemo() {
    Object.assign(p, {
      skillPower: 1,
      dashDistance: p.classId === 'warden' ? 170 : D.combat.dashDistance,
      dashDuration: D.combat.dashDistance / D.combat.dashSpeed[p.classId],
      incomingMultiplier: 1,
      dodgeChance: 0,
      relicDamageMultiplier: 1,
      dashSpeed: D.combat.dashSpeed[p.classId],
      dashGrace: 0,
      dashProtectionBonus: 0,
      dashPerfect: false,
      dashStockMax: 1,
      dashCharges: 1,
      dashLeech: 0,
      killCharge: 0,
      killMeter: 0,
      nextStrike: 0,
      attackBoost: 1,
      skillEdge: 0,
      extraCD: 1,
      extraDuration: 0,
      renewalHeal: 0,
      frostBite: 0,
      purgeFlow: 0,
      perfectRefund: 0,
      skillEdgeTime: 0,
      orbitRangeBonus: 0,
      renewalCooldown: 1,
      quakeScale: 1,
      vx: 0,
      vy: 0,
      lastStand: 0,
      cleanRoom: 0,
      droneRate: 1,
      dronePower: 1,
      droneRange: 260,
      dashFury: 0,
      furyTime: 0,
      furyStacks: []
    });
    if (p.classId === 'warden') p.skillDuration = D.balance.warden.guardSeconds + (p.skillDuration - 4) * 0.08;
    run.actives = [...loadout.actives];
    run.modules = { ...loadout.modules };
    p.extra = run.actives.map(id => ({ id, cd: 0, time: 0, totalTime: 0, totalCd: 0, healed: 0 }));
    D.applyModules(p, run.modules);
    p.dashDuration = p.dashDistance / p.dashSpeed;
    setupEvolution();
    setupProgression();
    expansion.setup();
  }
  function checkAchievements(force = false) {
    if (state !== 'challenge' && run && !run.settled && p && p.hp > 240 && !store.data.stats.highHealth) {
      store.data.stats.highHealth = 1;
      saveDirty = true;
    }
    if (batchingAchievements && !force) {
      achievementsDirty = true;
      return;
    }
    achievementsDirty = false;
    const before = store.data.achievements.length;
    const reward = store.unlockAchievements();
    if (!reward) return;
    const fresh = store.data.achievements.slice(before).map(id => D.byId(D.achievements, id));
    if (run && state !== 'challenge' && !run.settled && !run.developerTest) run.earned += reward;
    sfx('upgrade', { pitch: 1.33, power: 0.4, gap: 0.6 });
    saveDirty = true;
    $('achievementToast').innerHTML =
      `<span>成就解锁</span><b>${fresh.map(a => a.icon + ' ' + a.name).join(' · ')}</b><small>星髓 +${reward} · 称号已收藏</small>`;
    $('achievementToast').classList.add('show');
    clearTimeout(checkAchievements.timer);
    checkAchievements.timer = setTimeout(() => $('achievementToast').classList.remove('show'), 3500);
  }
  function skillPulse(id) {
    const el = $(id);
    if (!el) return;
    el.classList.remove('cast-pulse');
    void el.offsetWidth;
    el.classList.add('cast-pulse');
  }
  function registerCast(id) {
    tech.cast(id === 'skillStatus');
    if (id !== 'skillStatus' && p.symmetricTwin) {
      twin = {
        end: run.time + 4,
        actor: Object.assign(Object.create(p), {
          ownerPlayer: p,
          symmetric: true,
          companions: [],
          legacyCompanions: [],
          drones: 0,
          shotTimer: 0,
          orbitHits: new Map(),
          innerTrack: null,
          outerTrack: null,
          mirrorBloomPending: null,
          laserChannel: false,
          laserChannelTick: 0,
          laserEnergyClock: 0
        })
      };
      syncTwin();
    }
    art.emit('cast', p.x, p.y, config().color);
    store.data.stats.casts++;
    saveDirty = true;
    if (p.skillEdge) p.skillEdgeTime = 2;
    skillPulse(id);
    checkAchievements();
  }
  function clearBullets(radius = Infinity) {
    let n = 0;
    for (const b of hostile)
      if (b.life > 0 && !b.unclearable && (radius === Infinity || distSq(b, p) < radius * radius)) {
        b.life = 0;
        n++;
        burst(b.x, b.y, C.mint, 4, 120);
      }
    store.data.stats.purged += n;
    saveDirty = true;
    return n;
  }
  function extraCooldown(def) {
    return Math.max(0, def.cd * p.extraCD * (def.id === 'renewal' ? p.renewalCooldown : 1) - (p.extraCooldownFlat || 0));
  }
  function auxiliarySkill(index) {
    if (state !== 'playing' || skillsSealed()) return;
    const s = p.extra[index],
      def = D.byId(D.actives, s.id);
    if (s.time > 0 || s.cd > 0) {
      skillPulse('extra' + index);
      return;
    }
    s.totalCd = extraCooldown(def);
    s.cd = s.totalCd;
    s.totalTime = def.duration
      ? def.duration + p.extraDuration + (s.id === 'frost' ? p.frostBite * 2 : 0)
      : 0;
    s.time = s.totalTime;
    s.healed = 0;
    if (s.id === 'drain') p.hp *= 1 - D.balance.drain.healthCost;
    if (s.id === 'renewal') {
      s.healed = heal(p.maxHp * (D.combat.renewal.heal + 0.2 * p.renewalHeal));
      ring(p.x, p.y, 85, C.mint, 0.5);
      store.data.stats.renewals++;
    } else if (s.id === 'frost') {
      for (const e of enemies)
        if (!e.dead) {
          e.frozen = enemyControlDuration(e, s.time);
          applyEnemySlow(e, 'frostField', s.time, p.frostBite ? 0.7 : e.type === 'boss' ? 0.3 : 0.55);
          if (timeStopRemaining > 0 && e.type !== 'boss') {
            applyEnemySlow(e, 'timeStopFrost', 1, 1);
            store.data.stats.absoluteZero = 1;
            saveDirty = true;
          }
        }
      impactWave(p.x, p.y, 1100, C.blue, 18);
      checkAchievements();
    } else if (s.id === 'purge') {
      const n = clearBullets();
      s.cd = Math.max(
        0,
        s.cd -
          Math.min(
            D.combat.purge.maxRefund + 3.5 * p.purgeFlow,
            n * (D.combat.purge.perBullet + D.combat.purge.bonusPerLevel * p.purgeFlow)
          )
      );
      impactWave(p.x, p.y, 1200, C.mint, 20);
      if (p.timeStop) {
        timeStopRemaining = 1.5;
        ring(p.x, p.y, 800, '#ffffff', 0.7);
        sfx('perfect', { power: 0.8 });
      }
      label(p.x, p.y - 60, `净空 ${n}`, C.mint, 22);
    } else ring(p.x, p.y, s.id === 'shield' ? 58 : 95, def.color, 0.4);
    expansion.auxiliary();
    registerCast('extra' + index);
    sfx({ shield: 'shield', frost: 'frost', renewal: 'heal', drain: 'drain', rage: 'rage', purge: 'blast' }[s.id] || 'shield');
    updateHUD();
  }
  function updateDemo(dt) {
    if (p.mirrorBloomPending && run.time >= p.mirrorBloomPending.at) {
      fireMirrorBloom(p.mirrorBloomPending.damage, p.mirrorBloomPending.guaranteedCrit);
      p.mirrorBloomPending = null;
    }
    if (p.dashCharges >= p.dashStockMax) p.dashCd = 0;
    let expiredFury = 0;
    while (expiredFury < p.furyStacks.length && p.furyStacks[expiredFury] <= run.time) expiredFury++;
    if (expiredFury) p.furyStacks.splice(0, expiredFury);
    p.furyTime = p.furyStacks.length ? Math.max(0, p.furyStacks[p.furyStacks.length - 1] - run.time) : 0;
    p.skillEdgeTime = Math.max(0, p.skillEdgeTime - dt);
    if (p.dashTime <= 0 && p.dashCharges < p.dashStockMax && p.dashCd <= 0) {
      p.dashCharges++;
      p.dashCd = p.dashCharges < p.dashStockMax ? dashRecharge() : 0;
      skillPulse('dashStatus');
    }
    const jActive = p.skillTime > 0;
    if (p.jWasActive && !jActive) sfx('ready', { power: 0.45 });
    p.jWasActive = jActive;
    for (let i = 0; i < p.extra.length; i++) {
      const s = p.extra[i],
        oldCd = s.cd,
        oldTime = s.time;
      s.cd = Math.max(0, s.cd - Math.max(0, dt - oldTime));
      s.time = Math.max(0, s.time - dt);
      if (oldCd > 0 && s.cd === 0) {
        skillPulse('extra' + i);
        sfx('ready', { power: 0.55 });
      }
    }
  }
  function demoKill(source) {
    store.data.stats.kills++;
    store.data.stats.bestCombo = Math.max(store.data.stats.bestCombo, run.combo);
    saveDirty = true;
    if (source === 'dash') {
      store.data.stats.dashKills++;
      if (p.dashLeech) heal(p.dashLeech);
    }
    if (p.killCharge && ++p.killMeter >= 3) {
      p.killMeter = 0;
      p.killChargeReady = true;
      label(p.x, p.y - 55, '蓄锋 · 下一次普攻必定暴击', C.gold, 18);
    }
    const drain = activeNow('drain');
    if (drain && source !== 'environment') drain.healed += heal((p.maxHp - p.hp) * D.balance.drain.missingHeal);
    checkAchievements();
  }
  function demoRoomClear() {
    if (p.cleanRoom) {
      p.maxHp += 8;
      heal(p.maxHp * 0.5);
    }
    if (run.perfect) {
      store.data.stats.perfectRooms++;
      if (run.sector === 6 && run.difficulty.id !== 'standard') store.data.stats.flawlessAbyssMid++;
      saveDirty = true;
      checkAchievements();
    }
  }
  function demoFinish(won) {
    if (won) {
      const stats = store.data.stats;
      if (run.sector === 10) {
        stats.tenRoomWins++;
        if (!stats.tenRoomClassesWon.includes(p.classId)) stats.tenRoomClassesWon.push(p.classId);
        if (run.difficulty.id === 'nightmare') {
          if (!stats.nightmareClassesWon.includes(p.classId)) stats.nightmareClassesWon.push(p.classId);
          if (run.hardestRoutes && run.routeChoices === 7) stats.hardestNightmare++;
        }
      }
      saveDirty = true;
      store.data.stats[{ standard: 'winsStandard', hard: 'winsHard', nightmare: 'winsNightmare' }[run.difficulty.id]]++;
      if (run.sector === 10 && run.perfect) store.data.stats.flawlessFinal++;
    }
    checkAchievements();
  }
  function abilityHUD(id, key, icon, name, cd, maxCd, time = 0, maxTime = 0, charges = null) {
    if (skillsSealed()) {
      const el = $(id);
      el.classList.remove('ready', 'active');
      el.classList.add('cooling');
      el.style.setProperty('--charge', '0%');
      el.setAttribute('aria-label', `${key} ${name}，技能封印`);
      setMarkup(
        el,
        `<span class="skill-key">${key}</span><span class="skill-icon">${icon}</span><span class="skill-name">${name}</span><strong class="skill-number">封印</strong><span class="skill-caption">方向键移动</span><span class="skill-secondary">撑过星海轮舞</span><i class="skill-meter"></i>`
      );
      return;
    }
    const el = $(id),
      active = time > 0,
      ready = charges !== null ? charges > 0 : cd <= 0,
      number = active
        ? id === 'dashStatus'
          ? Math.ceil((p.dashTravel ?? p.dashDistance) * (1 - dashProgress(1 - time / p.dashDuration)))
          : time.toFixed(1)
        : ready
          ? charges !== null
            ? String(charges)
            : '就绪'
          : cd.toFixed(1),
      label = active
        ? id === 'dashStatus'
          ? '推进剩余 · 距离'
          : '生效剩余 · 秒'
        : ready
          ? charges !== null
            ? id === 'skillStatus'
              ? '职业技能储备'
              : p.freeDash
                ? '免费冲刺优先'
                : '位移 ' + Math.round(p.dashDistance + (p.companionDistance || 0))
            : '可以释放'
          : '冷却剩余 · 秒';
    el.classList.toggle('ready', ready && !active);
    el.classList.toggle('active', active);
    el.classList.toggle('cooling', !ready && !active);
    el.style.setProperty(
      '--charge',
      `${active ? clamp((time / (maxTime || 1)) * 100, 0, 100) : clamp((1 - cd / (maxCd || 1)) * 100, 0, 100)}%`
    );
    el.setAttribute('aria-label', `${key} ${name}，${label} ${number}`);
    setMarkup(
      el,
      `<span class="skill-key">${key}</span><span class="skill-icon">${icon}</span><span class="skill-name">${name}</span><strong class="skill-number">${number}</strong><span class="skill-caption">${label}</span><span class="skill-secondary">${active ? '结束后冷却 ' + cd.toFixed(1) + 's' : charges !== null ? `${charges} / ${id === 'skillStatus' ? 2 : p.dashStockMax + Number(!!p.freeDash)}${cd > 0 ? ' · +1 需 ' + cd.toFixed(1) + 's' : ''}` : ' '}</span><i class="skill-meter"></i>`
    );
  }
  // Demo 02 combat systems. Simulation timers pause with the game.
  let deathEchoes = [],
    supportBeams = [];
  function setupEvolution() {
    Object.assign(p, {
      companions: [],
      legacyCompanions: [],
      aegis: false,
      aegisPeriod: 0,
      aegisTimer: 0,
      supportPeriod: 0,
      supportDamage: 0.55,
      supportTimer: 15,
      mirrorRegen: p.classId === 'warden' ? 4 : 0,
      mirrorTimer: 4,
      mirrorEnergy: 0,
      mirrorMax: 6,
      mirrorHeal: 0,
      mirrorDash: false,
      mirrorForce: 0,
      dashCatch: 0,
      killBeat: 0
    });
    deathEchoes = [];
    supportBeams = [];
    run.passive = loadout.passive || 'stride';
    if (run.passive === 'stride') {
      p.speed *= 1.16;
      p.rate /= 1.12;
    }
    if (run.passive === 'aegis') {
      p.damage += 4;
      p.crit += 0.08;
    }
    if (run.passive === 'support') {
      p.skillMax *= 0.85;
      p.extraCD *= 0.85;
      p.dashMax *= 0.85;
    }
  }
  function updateEvolution(dt) {
    if (p.mirrorRegen) {
      p.mirrorTimer -= dt;
      if (p.mirrorTimer <= 1e-9) {
        p.mirrorTimer += p.mirrorRegen;
        p.mirrorEnergy = Math.min(p.mirrorMax, p.mirrorEnergy + 1);
      }
    }
    p.killBeat = Math.max(0, p.killBeat - dt);
    p.dashCatch = Math.max(0, p.dashCatch - dt);
    if (p.aegisPeriod && !p.aegis) {
      p.aegisTimer = Math.max(0, p.aegisTimer - dt);
      if (p.aegisTimer <= 0) {
        p.aegis = true;
        ring(p.x, p.y, 42, C.blue, 0.35);
      }
    }
    if (p.supportPeriod) {
      p.supportTimer -= dt;
      if (p.supportTimer <= 0 && fireSupport()) p.supportTimer = p.supportPeriod * (1 - talentValue('protocol'));
    }
    for (const b of supportBeams) {
      b.delay -= dt;
      if (b.delay <= 0) {
        if (!b.fired) {
          b.fired = true;
          for (
            let enemyIndex = 0, enemyLimit = enemies.length, e;
            enemyIndex < enemyLimit && ((e = enemies[enemyIndex]), true);
            enemyIndex++
          )
            if (!e.dead && Math.abs(e.y - b.y) < e.r + D.combat.supportBeam.hitPadding)
              strike(e, p.damage * p.supportDamage, 'support', 85, false, { x: 0, y: b.y });
          sfx('support', { power: 0.65 });
        }
        b.life -= dt;
      }
    }
    compact(supportBeams, alive);
    updateCompanions(dt);
  }
  function catchProjectile(b) {
    if (b.unclearable) return false;
    if (p.classId === 'warden' && (p.skillTime > 0 || p.dashCatch > 0)) {
      if (p.mirrorReflect && p.skillTime > 0) {
        const target = nearest(p.x, p.y),
          speed = Math.max(600, Math.hypot(b.vx || 0, b.vy || 0) * 1.8);
        const a =
          Math.hypot(b.vx || 0, b.vy || 0) > 1
            ? Math.atan2(-b.vy, -b.vx)
            : target
              ? Math.atan2(target.y - p.y, target.x - p.x)
              : p.angle;
        bullets.push({
          x: p.x,
          y: p.y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          speed,
          remaining: speed * 6,
          r: Math.min(7, b.r || 4),
          damage: b.damage || p.damage,
          pierce: 0,
          hit: new Set(),
          life: 6,
          color: C.blue,
          reflected: true
        });
        slashLine(p.x, p.y, p.x + Math.cos(a) * 45, p.y + Math.sin(a) * 45, C.blue, 3);
      }
      const before = p.mirrorEnergy;
      p.mirrorEnergy = Math.min(p.mirrorMax, p.mirrorEnergy + (p.skillTime > 0 ? 2 : 1));
      ring(p.x, p.y, 38, C.blue, 0.18);
      burst(b.x, b.y, C.blue, 5, 100);
      if (before !== p.mirrorEnergy) {
        sfx('block', { power: 0.65 });
        label(p.x, p.y - 38, '镜能 ' + p.mirrorEnergy, C.blue, 16);
      }
      return true;
    }
    return false;
  }
  function shieldBlocks(e, origin = p, silent = false) {
    if (p.classId === 'blade' || e.type !== 'bulwark' || e.age < 0.75) return false;
    const a = Math.atan2(origin.y - e.y, origin.x - e.x),
      delta = Math.atan2(Math.sin(a - e.facing), Math.cos(a - e.facing));
    if (Math.abs(delta) > shieldHalfAngle()) return false;
    if (!silent && (e.blockBeat || 0) <= run.time) {
      e.blockBeat = run.time + 0.12;
      e.shieldFlash = 0.14;
      burst(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r, C.blue, 3, 80);
      sfx('block', { pan: soundPan(e.x), power: 0.4, priority: 0 });
    }
    return true;
  }
  function heavyKillFX(e, source) {
    const strong = source === 'dash' || source === 'counter' || e.type === 'boss',
      a = source === 'dash' ? Math.atan2(p.dy, p.dx) : Math.atan2(e.y - p.y, e.x - p.x);
    deathEchoes.push({ x: e.x, y: e.y, r: e.r, color: e.color, a, life: strong ? 0.65 : 0.46, max: strong ? 0.65 : 0.46, strong });
    if (deathEchoes.length > 35) deathEchoes.shift();
    if (p.killBeat <= 0) {
      p.killBeat = 0.11;
      shake = Math.max(shake, strong ? 8 : 4);
      screenFlash = Math.max(screenFlash, strong ? 0.075 : 0.026);
    }
    if (strong) {
      slashLine(e.x - Math.cos(a) * 100, e.y - Math.sin(a) * 100, e.x + Math.cos(a) * 100, e.y + Math.sin(a) * 100, C.gold, 9);
      ring(e.x, e.y, 130, C.gold, 0.45);
    }
  }
  const skillsSealed = () => enemies.some(e => !e.dead && (e.spellTime > 0 || e.judgmentBlackout > 0));
  let judgmentColor = null;
  function restoreJudgmentColor(e) {
    if (judgmentColor) {
      judgmentColor.boss = e;
      judgmentColor.restoring = true;
      judgmentColor.elapsed = 0;
    }
  }
  function renderJudgmentColor() {
    const layer = $('judgmentCurtain'),
      edge = $('judgmentRing');
    if (!['playing', 'paused'].includes(state)) judgmentColor = null;
    if (!judgmentColor) {
      layer.style.opacity = 0;
      edge.style.opacity = 0;
      return;
    }
    const f = judgmentColor,
      e = f.boss,
      x = ox + e.x * scale,
      y = oy + e.y * scale;
    const reach = Math.hypot(Math.max(x, sw - x), Math.max(y, sh - y)) + 12;
    // 先停顿，再以立方曲线加速；蒙版覆盖整个视口，HUD 也同步褪色。
    const t = f.restoring
      ? clamp((f.elapsed - 0.08) / 0.48, 0, 1)
      : clamp((D.judgment.blackout - e.judgmentBlackout - 0.12) / Math.max(0.01, D.judgment.blackout - 0.12), 0, 1);
    const radius = reach * t * t * t,
      mask = f.restoring ? `transparent ${radius}px, #000 ${radius + 2}px` : `#000 ${radius}px, transparent ${radius + 2}px`;
    layer.style.opacity = 1;
    layer.style.maskImage = `radial-gradient(circle at ${x}px ${y}px, ${mask})`;
    edge.style.opacity = t > 0 && t < 1 ? 1 : 0;
    edge.style.left = `${x}px`;
    edge.style.top = `${y}px`;
    edge.style.width = edge.style.height = `${radius * 2}px`;
  }
  function beginJudgment(e) {
    judgmentColor = { boss: e, restoring: false, elapsed: 0 };
    e.cornerStars = null;
    e.pressurePattern = null;
    e.judgmentBlackout = D.judgment.blackout;
    e.ritual = 0;
    e.exposed = 0;
    e.suction = null;
    e.sweep = null;
    e.charge = 0;
    e.telegraph = 0;
    hostile = [];
    enemyZones = [];
    hazards = [];
    perfectTime = 0;
    slowMo = 0;
    p.dashTime = 0;
    dashBuffer = 0;
    p.invuln = Math.max(p.invuln, D.judgment.blackout);
    sfx('rupture');
  }
  function executeJudgment(e) {
    restoreJudgmentColor(e);
    e.ritual = 0;
    e.ultimateCd = 11;
    e.timer = 1.7;
    p.dashTime = 0;
    dashBuffer = 0;
    ring(p.x, p.y, 260, C.pink, 0.55);
    label(p.x, p.y - 55, '审判处决', C.pink, 27);
    judgmentFlash = 0.18;
    damagePlayer(p.maxHp * D.judgment.healthRatio, '湮灭审判处决', true, true);
  }
  function updateSuction(e, dt) {
    const s = e.suction,
      c = D.suction;
    if (!s) return;
    s.warning -= dt;
    if (s.warning > 0) return;
    s.time -= dt;
    s.tick -= dt;
    if (s.time > 0 && s.tick <= 0) {
      s.tick += c.interval;
      for (let i = 0; i < c.batch && hostile.length < 600; i++) {
        const side = Math.floor(rng() * 4),
          x = side === 0 ? -25 : side === 1 ? W + 25 : rand(0, W),
          y = side === 2 ? -25 : side === 3 ? H + 25 : rand(TOP, BOTTOM);
        hostile.push({
          x,
          y,
          vx: 0,
          vy: 0,
          r: rand(4, 6),
          life: 12,
          color: '#c6a8ff',
          damage: 18 * run.difficulty.damage,
          cause: '引力吞星',
          inbound: e.id,
          speed: c.speed * rand(0.8, 1.4),
          bend: rand(-0.7, 0.7)
        });
      }
    }
    if (s.time <= 0 && !hostile.some(b => b.life > 0 && b.inbound === e.id)) {
      e.suction = null;
      beginJudgment(e);
    }
  }
  function tryJudgmentParry() {
    const boss = enemies.find(
      e => !e.dead && e.type === 'boss' && e.ritual > 0 && e.ritual <= D.judgment.parryWindow + talentValue('timing')
    );
    if (!boss) return;
    restoreJudgmentColor(boss);
    boss.ritual = 0;
    boss.poise = 0;
    boss.timer = 0;
    boss.exposed = 0;
    boss.parryPause = 1;
    boss.tempo = 'pressure';
    boss.tempoTime = D.encounters.finalPressure;
    boss.charge = 0;
    p.invuln = Math.max(p.invuln, 0.7);
    p.dashCharges = Math.min(p.dashStockMax, p.dashCharges + 1);
    if (p.dashCharges >= p.dashStockMax) p.dashCd = 0;
    clearBullets();
    damageEnemy(boss, boss.maxHp * 0.065, 'counter');
    parryFlash = 0.12;
    perfectTime = 0;
    slowMo = 0;
    if (p.classId === 'warden') p.mirrorEnergy = p.mirrorMax;
    ring(boss.x, boss.y, 200, '#ffffff', 0.35);
    slashLine(p.x - 150, p.y + 80, p.x + 150, p.y - 80, '#ffffff', 12);
    slashLine(p.x, p.y, boss.x, boss.y, '#ffffff', 6);
    label(p.x, p.y - 70, '完美盾反', C.gold, 29);
    bladeImpact(true);
    sfx('parry');
    run.parries = (run.parries || 0) + 1;
    store.data.stats.parries++;
    saveDirty = true;
    checkAchievements();
  }
  function startFinalSpell(e) {
    sfx('rupture');
    if (e.spellDone) return;
    e.spellDone = true;
    e.spellTime = D.finalSpell.duration;
    e.spellDamageTaken = 0;
    e.spellElapsed = 0;
    e.spellTick = 0;
    e.spellWave = 0;
    e.dancePath = {
      phase: rand(0, TAU),
      amplitude: rand(...D.finalSpell.pathAmplitude),
      frequency: rand(...D.finalSpell.pathFrequency)
    };
    e.phase = 2;
    e.ritual = 0;
    e.exposed = 0;
    e.sweep = null;
    e.charge = 0;
    e.telegraph = 0;
    e.suction = null;
    e.laserArray = null;
    e.cornerStars = null;
    e.pressurePattern = null;
    e.patternSpecial = null;
    hostile = hostile.filter(b => !b.cornerStar);
    e.parryPause = 0;
    e.judgmentBlackout = 0;
    e.frozen = 0;
    p.dashTime = 0;
    p.dashStart = null;
    dashBuffer = 0;
    p.skillTime = 0;
    p.dashCatch = 0;
    for (const slot of p.extra) slot.time = 0;
    enemyZones = [];
    hazards = [];
    ring(e.x, e.y, 300, C.violet, 1);
    label(e.x, e.y + e.r + 45, '星海轮舞 · 技能封印', C.violet, 27);
    toast(`技能与冲刺封印：沿安全通道移动，撑过 ${D.finalSpell.duration} 秒`);
  }
  function updateFinalSpell(e, dt) {
    const c = D.finalSpell,
      previous = e.spellElapsed;
    e.spellElapsed += dt;
    e.spellTime = Math.max(0, c.duration - e.spellElapsed);
    const firingTime = Math.max(0, Math.min(e.spellElapsed, c.duration) - Math.max(previous, c.warning));
    if (firingTime > 0) {
      e.spellTick -= firingTime;
      while (e.spellTick <= 0) {
        e.spellTick += c.interval;
        e.spellWave++;
        // 分段直线折返形成直角式通道；随机起点和速度保持连续可走。
        const waveTime = c.warning + (e.spellWave - 1) * c.interval,
          path = e.dancePath,
          t = waveTime - c.warning,
          cycle = ((t * path.frequency + path.phase) / TAU) % 1,
          triangle = 1 - 4 * Math.abs(cycle - 0.5),
          center = clamp(W / 2 + triangle * path.amplitude, 15 + c.gap, W - 15 - c.gap);
        const leftEnd = center - c.gap,
          rightStart = center + c.gap,
          leftCount = Math.round((c.count * (leftEnd - 15)) / (W - 30 - 2 * c.gap)),
          rightCount = c.count - leftCount;
        for (let i = 0; i < c.count; i++) {
          const x =
            i < leftCount
              ? 15 + (i * (leftEnd - 15)) / Math.max(1, leftCount - 1)
              : rightStart + ((i - leftCount) * (W - 15 - rightStart)) / Math.max(1, rightCount - 1);
          const before = hostile.length;
          shootEnemy(e, Math.PI / 2, c.speed, 4.2, 16, c.cap);
          if (hostile.length > before) {
            const bullet = hostile.at(-1);
            bullet.x = x;
            bullet.y = TOP - 8 + Math.max(0, e.spellElapsed - waveTime) * c.speed;
            bullet.life = c.bulletLife;
            bullet.riftDance = true;
            bullet.color = e.spellWave % 2 ? '#ffabc8' : '#c6a8ff';
            bullet.cause = '星海轮舞';
          }
        }
      }
    }
    if (e.spellTime <= 0) {
      if (!e.spellDamageTaken) {
        store.data.stats.perfectDance++;
        saveDirty = true;
        checkAchievements();
      }
      e.phase = 3;
      e.tempo = 'pressure';
      e.tempoTime = D.encounters.finalPressure;
      e.timer = 0.35;
      e.ultimateCd = 8;
      e.specialTimer = 5;
      label(e.x, e.y - e.r - 35, '结界解除 · 第三相', C.pink, 25);
      ring(e.x, e.y, 220, C.pink, 0.6);
    }
  }
  function updateColossus(e, dt) {
    if (!e.spellDone && e.hp <= e.maxHp * 0.5) startFinalSpell(e);
    if (e.spellTime > 0) {
      updateFinalSpell(e, dt);
      return;
    }
    if (e.parryPause > 0) {
      e.parryPause = Math.max(0, e.parryPause - dt);
      if (e.parryPause > 0) return;
    }
    if (e.laserArray && updateLaserArray(e, dt)) return;
    if (e.judgmentBlackout > 0) {
      e.judgmentBlackout = Math.max(0, e.judgmentBlackout - dt);
      if (e.judgmentBlackout === 0) {
        e.ritual = D.judgment.warning;
        p.dashCharges = Math.max(1, p.dashCharges);
        p.dashCd = 0;
        toast('审判锁定：等待青色提示，再按' + bindingLabel('dash'));
      }
      return;
    }
    if (e.suction) {
      updateSuction(e, dt);
      return;
    }
    if ((e.exposed || 0) > 0) {
      e.exposed = Math.max(0, e.exposed - dt);
      return;
    }

    if (e.ritual > 0) {
      e.ritual -= dt;
      if (e.ritual <= 0) executeJudgment(e);
      return;
    }
    if (!updateBossTempo(e, dt)) {
      e.sweep = null;
      return;
    }
    if (!e.pressurePattern) beginPressurePattern(e);
    const specialWasActive = !!e.patternSpecial;
    updateFinalMechanics(e, dt);
    if (specialWasActive || e.suction || e.laserArray || e.patternSpecial) {
      e.sweep = null;
      return;
    }
    updateBossSweep(e, dt);
    if (e.pressurePattern === 'wave') {
      e.pressureWaveCd = (e.pressureWaveCd ?? pressureWaveInterval()) - dt;
      if (e.pressureWaveCd <= 0) {
        addEnemyZone(e, 'wave');
        e.pressureWaveCd += pressureWaveInterval();
        ring(e.x, e.y, e.r + 40, C.blue, 0.35);
      }
    } else updateCornerStars(e, dt);
    e.timer -= dt;
    e.x += (W / 2 + Math.sin(run.roomTime * 0.35) * 260 - e.x) * Math.min(1, dt * 0.8);
    const phase = e.spellDone ? 3 : e.hp / e.maxHp < 0.35 ? 3 : e.hp / e.maxHp <= 0.5 ? 2 : 1;
    if (phase !== e.phase) {
      e.phase = phase;
      hostile = [];
      e.timer = 1.7;
      ring(e.x, e.y, 220, C.pink, 0.7);
      toast('裂隙巨像 · 第 ' + phase + ' 相');
    }
    if (e.timer <= 0) {
      sfx('warning', { pan: soundPan(e.x), power: 0.6, priority: 2, gap: 0.3 });
      e.volleyAt = visualTime;
      e.attack++;
      const offset = e.attack * D.barrage.finalTurn,
        n = D.barrage.finalCounts[phase - 1];
      const gaps = [rand(Math.PI * 0.17, Math.PI * 0.4), rand(Math.PI * 0.6, Math.PI * 0.83)],
        volleySpeed = (82 + phase * 12) * rand(0.8, 1.3);
      e.barrageGaps = gaps;
      for (let i = 0; i < n; i++) {
        const a = (i * TAU) / n + offset;
        if (gaps.every(gap => Math.abs(Math.atan2(Math.sin(a - gap), Math.cos(a - gap))) > D.barrage.gap))
          shootEnemy(e, a, volleySpeed, 6, 15);
      }
      if (phase === 3 && e.attack % 3 === 0) hazard(p.x, p.y, 62, 1.45, 23, '巨像坠星');
      e.timer = D.barrage.finalIntervals[phase - 1];
    }
    if (dist(e, p) < e.r + p.r) damagePlayer(26 * run.difficulty.damage, '巨像核心接触');
  }
  function evolutionHUD() {
    const boss = enemies.find(e => !e.dead && e.colossus),
      cue = $('threatCue');
    cue.classList.toggle('hidden', !boss || !(boss.ritual > 0));
    if (boss && boss.ritual > 0) {
      const ready = boss.ritual <= D.judgment.parryWindow + talentValue('timing');
      cue.classList.toggle('parry-now', ready);
      setMarkup(
        cue,
        ready
          ? '<b>' + bindingLabel('dash') + '</b> 现在 · 盾反！'
          : '湮灭审判 · ' + boss.ritual.toFixed(1) + 's <small>等待青色信号 · 已补充一次冲刺</small>'
      );
    }
  }

  let laserRays = [];
  function updateAnomaly(dt) {
    run.tideFlash = Math.max(0, (run.tideFlash || 0) - dt);
    if (!run.anomaly || run.anomaly.id === 'calm' || run.roomCleared) return;
    run.anomalyTimer -= dt;
    if (run.anomaly.id === 'meteor') {
      if (run.starfall) {
        const star = run.starfall;
        star.timer -= dt;
        if (star.timer <= 0) {
          ring(star.x, star.y, star.r, C.pink, 0.5);
          burst(star.x, star.y, C.gold, 36, 320);
          slashLine(star.x - 90, star.y - 160, star.x, star.y, C.gold, 7);
          if (riftShadow && dist(riftShadow.actor, star) < star.r + riftShadow.actor.r) destroyRiftShadow();
          if (dist(p, star) < star.r + p.r) damagePlayer(18 * run.difficulty.damage, '共振落星');
          if (state !== 'playing') return;
          for (
            let enemyIndex = 0, enemyLimit = enemies.length, e;
            enemyIndex < enemyLimit && ((e = enemies[enemyIndex]), true);
            enemyIndex++
          )
            if (!e.dead && distSq(e, star) < (star.r + e.r) ** 2)
              damageEnemy(e, Math.max(60, e.maxHp * 0.2), 'environment', false, star);
          run.starfall = null;
        }
      }
      if (run.anomalyTimer <= 0) {
        run.anomalyTimer = 6;
        run.starfall = {
          x: clamp(p.x + rand(-150, 150), 120, W - 120),
          y: clamp(p.y + rand(-90, 90), TOP + 75, BOTTOM - 75),
          r: 70,
          timer: 1.5
        };
      }
    } else if (run.anomaly.id === 'pulse' && run.anomalyTimer <= 0) {
      run.anomalyTimer = 8;
      run.tideFlash = 0.7;
      const node = { x: W / 2, y: (TOP + BOTTOM) / 2 };
      ring(node.x, node.y, 135, C.mint, 0.7);
      if (dist(p, node) < 135) {
        p.dashCharges = Math.min(p.dashStockMax, p.dashCharges + 1);
        if (p.dashCharges === p.dashStockMax) p.dashCd = 0;
        label(p.x, p.y - 55, '潮汐 · 冲刺充能', C.mint, 21);
        sfx('heal', { power: 0.6 });
      }
    }
  }
  function updateBossSweep(e, dt) {
    if (e.colossus && e.phase >= 3) {
      e.sweep = null;
      return;
    }
    if (e.ritual > 0 || (e.exposed || 0) > 0) {
      e.sweep = null;
      return;
    }
    if (e.sweep) {
      const s = e.sweep;
      s.time -= dt;
      if (s.time <= 0 && !s.fired) {
        s.fired = true;
        s.time = 0.35;
        sfx('warning', { power: 0.75, priority: 2 });
        ring(s.gapX, s.y, 70, C.mint, 0.4);
      }
      if (s.fired && riftShadow) {
        const a = riftShadow.actor;
        if (Math.abs(a.y - s.y) < 26 + a.r && Math.abs(a.x - s.gapX) > 70 - a.r) destroyRiftShadow();
      }
      if (s.fired && Math.abs(p.y - s.y) < 26 + p.r && Math.abs(p.x - s.gapX) > 70 - p.r)
        damagePlayer(24 * run.difficulty.damage, '首领断层横扫');
      if (s.fired && s.time <= 0) e.sweep = null;
    } else {
      e.sweepCd = (e.sweepCd ?? 4) - dt;
      if (e.sweepCd <= 0) {
        e.sweepCd = 7;
        e.sweep = { y: clamp(p.y, TOP + 40, BOTTOM - 40), gapX: clamp(p.x + rand(-150, 150), 130, W - 130), time: 1.5, fired: false };
        label(e.x, e.y - e.r - 40, '断层横扫 · 远离红线', C.gold, 22);
      }
    }
  }
  function perfectThreat() {
    const window = Math.max(0.18, D.balance.mechanics.perfectWindow) + talentValue('timing');
    return (
      hostile.some(b => {
        if (b.life <= 0) return false;
        const dx = p.x - b.x,
          dy = p.y - b.y,
          radius = p.r + b.r + 3;
        // A projectile already touching the envelope is a threat even at zero dot product.
        if (dx * dx + dy * dy <= radius * radius) return true;
        return (
          dx * b.vx + dy * b.vy > 0 &&
          segmentDistance(
            b.x,
            b.y,
            b.x + b.vx * window * frostProjectileSpeed(),
            b.y + b.vy * window * frostProjectileSpeed(),
            p.x,
            p.y
          ) <= radius
        );
      }) ||
      enemies.some(e => {
        if (e.dead || e.age < 0.75) return false;
        if (e.ritual > 0 && e.ritual <= window) return true;
        const sweep = e.sweep;
        if (
          sweep &&
          (sweep.fired || sweep.time <= window) &&
          Math.abs(p.y - sweep.y) < 26 + p.r &&
          Math.abs(p.x - sweep.gapX) > 70 - p.r
        )
          return true;
        if (dist(p, e) < p.r + e.r + 3) return true;
        const charging = e.charge > 0,
          starting = e.chargePending && e.telegraph <= window;
        const reach =
          (charging ? window : Math.max(0, window - e.telegraph)) * (e.type === 'boss' ? 590 : e.type === 'brute' ? 520 : 610);
        return (
          (charging || starting) && segmentDistance(e.x, e.y, e.x + e.chargeX * reach, e.y + e.chargeY * reach, p.x, p.y) < e.r + p.r
        );
      }) ||
      enemyZones.some(z => {
        if (z.life <= 0 || z.delay > window) return false;
        if (z.type === 'beam' || z.type === 'laser') return segmentDistance(z.x, z.y, z.tx, z.ty, p.x, p.y) < p.r + z.width / 2;
        if (z.type === 'well') return dist(p, z) < z.r * 0.62;
        const radius = z.delay > 0 ? 0 : z.r,
          d = dist(p, z);
        return d >= radius - p.r - 8 && d <= radius + p.r + 8 + D.encounters.waveSpeed * (window - Math.max(0, z.delay));
      }) ||
      hazards.some(h => h.delay <= window && (h.delay > 0 || h.life > 0.1) && dist(p, h) < h.r + p.r) ||
      !!(run.starfall && run.starfall.timer <= window && dist(p, run.starfall) < run.starfall.r + p.r)
    );
  }
  function preparePerfectDash() {
    const perfect = perfectThreat() || run.time - (p.lastThreat ?? -Infinity) <= 0.06;
    p.lastThreat = -Infinity;
    p.dashBaseBonus = 0;
    p.dashPerfect = perfect;
    if (p.dodgeStrike) p.nextStrike = Math.max(p.nextStrike, perfect ? 0.6 : 0.4);
    p.dashEndBonus = p.dashBaseBonus;
    p.perfectSlash = !!p.perfectDraw && perfect;
    if (!perfect) return false;
    if (p.perfectRefund) {
      p.dashBaseBonus += 0.12;
      p.dashEndBonus = p.dashBaseBonus;
      for (const slot of p.extra) slot.cd = Math.max(0, slot.cd - p.perfectRefund);
    }
    if (p.regen) heal(p.maxHp * 0.025 * p.regen);
    run.perfectDodgeTimes = (run.perfectDodgeTimes || []).filter(t => run.time - t <= 5);
    run.perfectDodgeTimes.push(run.time);
    run.perfectDodgeTimes = run.perfectDodgeTimes.slice(-3);
    if (run.perfectDodgeTimes.length >= 3) store.data.stats.rapidDodges = 1;
    run.perfectDodges++;
    store.data.stats.perfectDodges++;
    saveDirty = true;
    checkAchievements();
    if (run.passive === 'support') {
      p.skillCd = Math.max(0, p.skillCd - p.skillMax * 0.1);
      for (const slot of p.extra) slot.cd = Math.max(0, slot.cd - (slot.totalCd || extraCooldown(D.byId(D.actives, slot.id))) * 0.1);
    }
    perfectDuration = p.perfectSlash ? 0.68 : 0.55;
    perfectTime = perfectDuration;
    ring(p.x, p.y, 145, C.mint, 0.6);
    ring(p.x, p.y, 75, '#ffffff', 0.25);
    label(
      p.x,
      p.y - 65,
      p.perfectSlash
        ? '刹那 · 完美拔刀'
        : '完美闪避 · 冷却 −' + (D.combat.perfectDashRefund + p.perfectRefund + (p.perfectDashRelic || 0)).toFixed(2) + 's',
      C.mint,
      26
    );
    sfx('perfect');
    if (p.perfectSlash) {
      p.dashBaseBonus += 0.12;
      p.dashEndBonus = p.dashBaseBonus;
    }
    return true;
  }
  function combatTimeScale() {
    if (!store.data.settings.shake) return 1;
    // Instant slow-down, continuous smoothstep recovery over the entire spotlight.
    if (perfectTime > 0) {
      const t = clamp(1 - perfectTime / perfectDuration, 0, 1);
      return 0.2 + 0.8 * t * t * (3 - 2 * t);
    }
    return slowMo > 0 ? 0.55 : 1;
  }
  function updateBossTempo(e, dt) {
    e.tempo ||= 'pressure';
    e.tempoTime ??= e.colossus ? D.encounters.finalPressure : D.balance.boss.pressureSeconds;
    e.tempoTime -= dt;
    if (e.tempoTime <= 0) {
      e.tempo = e.tempo === 'pressure' ? 'recovery' : 'pressure';
      e.tempoTime =
        e.tempo === 'pressure'
          ? e.colossus
            ? D.encounters.finalPressure
            : D.balance.boss.pressureSeconds
          : e.colossus
            ? D.encounters.finalRecovery
            : D.balance.boss.recoverySeconds;
      e.charge = 0;
      e.telegraph = 0;
      e.chargePending = false;
      e.timer = 0.7;
      if (e.colossus) {
        e.pressurePattern = null;
        e.cornerStars = null;
        e.patternSpecial = null;
      }
      if (e.tempo === 'recovery') {
        if (e.colossus) hostile = hostile.filter(b => !b.cornerStar);
        hazards = [];
        enemyZones = [];
        ring(e.x, e.y, e.r + 100, C.mint, 0.6);
        label(e.x, e.y - e.r - 30, '过载 · 输出窗口', C.mint, 25);
      } else label(e.x, e.y - e.r - 30, '压制 · 优先闪避', C.pink, 22);
    }
    return e.tempo === 'pressure';
  }
  function bossTempoText(e) {
    if (e.spellTime > 0) return `星海轮舞 · 无敌 ${e.spellTime.toFixed(1)}s`;
    if ((e.exposed || 0) > 0) return `破势 ${e.exposed.toFixed(1)}s`;
    if (e.ritual > 0) return '审判 · 等待青色盾反';
    return e.tempo === 'recovery'
      ? `过载输出 ${Math.max(0, e.tempoTime || 0).toFixed(1)}s`
      : `弹幕压制 ${Math.max(0, e.tempoTime ?? D.balance.boss.pressureSeconds).toFixed(1)}s`;
  }

  function resize() {
    sw = innerWidth;
    sh = innerHeight;
    const d = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = sw * d;
    canvas.height = sh * d;
    renderer.reset();
    ctx.setTransform(d, 0, 0, d, 0, 0);
    scale = Math.min(sw / W, sh / H);
    ox = (sw - W * scale) / 2;
    oy = (sh - H * scale) / 2;
    TOP = clamp((120 - oy) / scale, 130, 240);
    BOTTOM = clamp((sh - 123 - oy) / scale, TOP + 300, 790);
    oy -= 24 * scale;
  }
  addEventListener('resize', resize);
  resize();

  function toast(msg) {
    $('toast').textContent = msg.replace(/\u7a7a\u683c/g, bindingLabel('dash'));
    $('toast').classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => $('toast').classList.remove('show'), 2300);
  }
  function hideToast() {
    clearTimeout(toast.timer);
    $('toast').classList.remove('show');
  }
  let roomIntro = null,
    bossReveal = null;
  function resetTransition() {
    roomIntro = null;
    bossReveal = null;
    $('overlay').classList.remove('upgrade-enter', 'upgrade-exit');
  }
  function roomNewEnemies() {
    const cfg = roomConfig();
    if (cfg.boss)
      return [{ name: cfg.final ? '终焉巨像' : '裂隙看守', hint: cfg.final ? '密集弹幕 · 审判盾反' : '弹幕压制 · 过载窗口' }];
    const earlier = new Set(D.campaign.slice(0, run.sector - 1).flatMap(room => room.types));
    return [...new Set(cfg.types)]
      .filter(type => !earlier.has(type))
      .map(type => ({ name: enemyNames[type] || type, hint: D.enemyBriefs[type] || '未知信号' }));
  }
  function beginRoomIntro() {
    resetTransition();
    hideToast();
    keys.clear();
    dashBuffer = 0;
    choiceHandler = null;
    state = 'intro';
    roomIntro = { elapsed: 0, exit: 0, leaving: false, paused: false };
    const boss = isBossRoom(run.sector),
      env = run.environment,
      route = run.route,
      anomaly = run.anomaly,
      newEnemies = roomNewEnemies();
    $('overlay').innerHTML =
      `<section class="room-intro ${boss ? 'boss-arrival' : ''}" style="--arrival-accent:${boss ? C.pink : route.color}" aria-label="关卡开幕"><div class="arrival-orbit" aria-hidden="true"></div><div class="arrival-content"><div class="arrival-kicker">${boss ? 'WARNING / 首领信号' : 'NEON RIFT / 裂隙接入'}</div><div class="arrival-heading"><span class="arrival-number">${String(run.sector).padStart(2, '0')}</span><div><small>第 ${run.sector} 关 / 共 ${campaignLength()} 关</small><h1>${escapeHtml(route.name)}</h1><p>${boss ? (roomConfig().final ? '终焉巨像 · 最终决战' : '裂隙看守 · 首领战') : run.sector === 1 ? '远征起点' : '已选择的探索场景'}</p></div></div><div class="arrival-details"><div><small>场景特性</small><b>${escapeHtml(route.tag || '初始裂隙')}</b><p>${escapeHtml(route.text || '在微光中完成整备，踏入第一道裂隙。')}</p></div><div><small>空间环境</small><b>${escapeHtml(env.name)}</b><p>${escapeHtml(env.desc + ' · ' + battlefield.summary())}</p></div>${anomaly.id !== 'calm' ? `<div><small>区域异象</small><b>${escapeHtml(anomaly.name)}</b><p>${escapeHtml(anomaly.desc)}</p></div>` : ''}</div><div class="arrival-track"><i id="arrivalProgress"></i></div><div class="arrival-footer"><span id="arrivalStatus">正在接入 · 准备出发</span><button id="arrivalSkip" class="secondary" disabled>继续 · ${bindingLabel('dash')}</button></div></div></section>`;
    if (newEnemies.length) {
      const panel = document.createElement('div');
      panel.className = 'arrival-enemies';
      panel.innerHTML = `<small>本关新增敌人</small><div>${newEnemies.map(e => `<span><b>${escapeHtml(e.name)}</b><em>${escapeHtml(e.hint)}</em></span>`).join('')}</div>`;
      $('overlay').querySelector('.arrival-track').before(panel);
    }
    $('arrivalSkip').disabled = false;
    $('arrivalSkip').onclick = skipRoomIntro;
    sfx(boss ? 'arrival' : 'upgrade', { power: boss ? 1 : 0.5 });
    warmCombatAudio();
  }
  function skipRoomIntro() {
    if (state !== 'intro' || !roomIntro || roomIntro.paused || roomIntro.elapsed < D.presentation.introSkipAfter) return;
    roomIntro.leaving = true;
    $('overlay').querySelector('.room-intro')?.classList.add('arrival-out');
  }
  function updateRoomIntro(dt) {
    if (!roomIntro || roomIntro.paused || document.hidden || !document.hasFocus()) return;
    const intro = roomIntro;
    if (intro.leaving) intro.exit += dt;
    else {
      intro.elapsed += dt;
      $('arrivalProgress').style.setProperty('--arrival-progress', Math.min(1, intro.elapsed / D.presentation.introSeconds));
      $('arrivalSkip').disabled = intro.elapsed < D.presentation.introSkipAfter;
      if (intro.elapsed >= D.presentation.introSeconds) {
        skipRoomIntro();
        intro.exit = intro.elapsed - D.presentation.introSeconds;
      }
    }
    if (intro.leaving && intro.exit + 1e-9 >= D.presentation.introExitSeconds) {
      resetTransition();
      $('overlay').innerHTML = '';
      run.introPending = false;
      keys.clear();
      dashBuffer = 0;
      if (roomConfig().final) {
        beginFinalReveal();
        return;
      }
      state = 'playing';
      p.invuln = Math.max(p.invuln, 1.4);
      sfx('ready', { power: 0.6 });
      return;
    }
  }
  function beginFinalReveal() {
    run.bossSpawned = true;
    const boss = spawnEnemy('boss', W / 2, TOP + 120);
    boss.age = 1;
    bossReveal = { elapsed: 0, baseRadius: p.r, boss };
    run.finalWingmen = true;
    run.wingmanTimer = 0;
    state = 'boss-reveal';
    showHUD(false);
    $('bossBar').classList.add('hidden');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) finishFinalReveal();
  }
  function finishFinalReveal() {
    if (!bossReveal) return;
    p.r = bossReveal.baseRadius * D.finalWingmen.scale;
    bossReveal = null;
    state = 'playing';
    keys.clear();
    heldKeys.clear();
    dashBuffer = 0;
    p.invuln = Math.max(p.invuln, 1.4);
    showHUD(true);
    updateHUD();
    sfx('ready', { power: 0.6 });
  }
  function updateFinalReveal(dt) {
    if (!bossReveal || document.hidden || !document.hasFocus()) return;
    bossReveal.elapsed = Math.min(D.finalWingmen.revealSeconds, bossReveal.elapsed + dt);
    const t = bossReveal.elapsed / D.finalWingmen.revealSeconds,
      ease = t * t * (3 - 2 * t);
    p.r = bossReveal.baseRadius * (1 - (1 - D.finalWingmen.scale) * ease);
    if (t >= 1) finishFinalReveal();
  }
  function showHUD(visible) {
    if (!visible) $('threatCue').classList.add('hidden');
    for (const id of ['hud', 'bottomHud', 'combatHud', 'passiveHud', 'codexDock']) $(id).classList.toggle('hidden', !visible);
  }
  function saveNow() {
    journal.flush();
    if (achievementsDirty) checkAchievements(true);
    saveDirty = !store.flush();
  }
  function bank(raw) {
    if (!run || raw <= 0) return;
    run.earnRemainder += raw * run.difficulty.currency * D.balance.economy.currencyScale * (1 + talentValue('bounty'));
    const amount = Math.floor(run.earnRemainder + 1e-8);
    run.earnRemainder -= amount;
    if (amount) {
      run.earned += amount;
      store.data.wallet += amount;
      store.data.totalEarned += amount;
      saveDirty = true;
      checkAchievements();
    }
  }
  function settingsHTML() {
    return `<div class="settings-row"><button class="small" id="fxBtn">震动 / 慢镜：${store.data.settings.shake ? '开' : '关'}</button><button class="small" id="rangeBtn">射程辅助：${store.data.settings.range ? '开' : '关'}</button><button class="small" id="menuSound">全局声音：${store.data.settings.sound ? '开' : '关'}</button><button class="small" id="musicBtn">动态配乐：${soundscape.enabled ? '开' : '关'}</button><button class="small" id="graphicsBtn">画面：${{ auto: '自动', low: '精简', high: '完整' }[art.quality]}</button><button class="small" id="bindingsBtn">键位设置</button></div><div class="audio-controls">${Object.entries(
      { master: '总音量', effects: '战斗音效', music: '音乐音量' }
    )
      .map(
        ([key, name]) =>
          `<label for="audio-${key}"><span>${name}</span><input id="audio-${key}" data-audio="${key}" type="range" min="0" max="100" step="1" value="${Math.round(audio.prefs[key] * 100)}"><output for="audio-${key}">${Math.round(audio.prefs[key] * 100)}%</output></label>`
      )
      .join('')}</div>`;
  }
  function bindSettings(redraw) {
    document.querySelectorAll('[data-audio]').forEach(
      el =>
        (el.oninput = () => {
          audio.volume(el.dataset.audio, el.value / 100);
          el.nextElementSibling.value = el.value + '%';
        })
    );
    $('graphicsBtn').onclick = () => {
      art.setQuality({ auto: 'low', low: 'high', high: 'auto' }[art.quality]);
      redraw();
    };
    $('musicBtn').onclick = () => {
      soundscape.toggle();
      audio.setEnabled(store.data.settings.sound);
      audio.unlock();
      redraw();
    };
    $('bindingsBtn').onclick = () => keybindingsScreen(redraw);
    $('fxBtn').onclick = () => {
      store.data.settings.shake = !store.data.settings.shake;
      saveNow();
      redraw();
    };
    $('rangeBtn').onclick = () => {
      store.data.settings.range = !store.data.settings.range;
      saveNow();
      redraw();
    };
    $('menuSound').onclick = () => {
      toggleSound();
      redraw();
    };
  }
  function endDeveloperTest() {
    if (developerLoadout) {
      RiftRange.unmount();
      journal.endSandbox();
      store.endSandbox();
      loadout = developerLoadout;
      developerLoadout = null;
      saveDirty = false;
    }
  }
  function menu() {
    endDeveloperTest();
    ui.home();
  }
  let endless = null;
  function openEndless() {
    endDeveloperTest();
    state = 'endless';
    resetTransition();
    keys.clear();
    heldKeys.clear();
    showHUD(false);
    $('bossBar').classList.add('hidden');
    endless = createRiftEndless({
      overlay: $('overlay'), classId: loadout.classId, seed: menuSeed || freshSeed(),
      seeded, bindingLabel, sfx, toggleSound,
      exit() {
        endless = null;
        lastTime = performance.now();
        menu();
      }
    });
  }
  function openBossChallenge() {
    if (!store.difficultyUnlocked('nightmare')) {
      toast('通关深渊难度后解锁 BOSS 挑战');
      return;
    }
    endDeveloperTest();
    state = 'challenge';
    resetTransition();
    keys.clear();
    heldKeys.clear();
    showHUD(false);
    $('bossBar').classList.add('hidden');
    window.RiftBossChallenge = createBossChallenge({
      overlay: $('overlay'),
      getClears: () => store.data.bossChallengeClears,
      getUnlocks: () => store.data.bossChallengeUnlocks,
      onClear: id => {
        if (!store.data.bossChallengeClears.includes(id)) {
          store.data.bossChallengeClears.push(id);
          checkAchievements();
          saveDirty = !store.checkpoint();
        }
      },
      onExit: () => {
        window.RiftBossChallenge = null;
        menu();
      }
    });
  }
  // 靶场与特效演示共用隔离存档，切换配置时重建战斗。
  let rangePlan = null;
  function snapshotBuild() {
    return {
      weapon: p.weaponId,
      actives: [...run.actives],
      passive: run.passive,
      modules: { ...run.modules },
      talents: Object.fromEntries(Object.entries(store.data.talents).filter(([, n]) => n > 0)),
      level: run.level,
      order: [...run.buildOrder],
      crown: p.crownCompanionCard || null
    };
  }
  function leaveRange() {
    const preview = rangePlan?.preview;
    rangePlan = null;
    endDeveloperTest();
    state = 'menu';
    resetTransition();
    hideToast();
    showHUD(false);
    if (preview) ui.developerTests();
    else ui.home();
  }
  function openRange(index = -1, mode = 'single', keep = false, launch = false) {
    endDeveloperTest();
    const history = store.data.history,
      h = history[index],
      b = h?.build;
    developerLoadout = structuredClone(loadout);
    store.beginSandbox();
    if (!keep) rangePlan = RiftRange.plan(h, index, mode, loadout);
    const plan = rangePlan;
    if (plan.preview) {
      store.data.talents = {};
      plan.order = [...plan.preview.kit];
      if (plan.effect && !plan.preview.enemy) plan.order.push(plan.effect);
    }
    loadout = structuredClone(plan.loadout);
    if (b) store.data.talents = { ...b.talents };
    const cls = loadout.classId;
    for (const key of ['classes:' + cls, 'weapons:' + cls + ':' + loadout.weapons[cls]])
      if (!store.owns(key)) store.data.unlocks.push(key);
    const previousSeed = menuSeed;
    start('RANGE', cls, loadout.difficulty, true, true);
    menuSeed = previousSeed;
    run.developerTest = true;
    run.range = RiftRange.meter();
    if (plan.preview) run.effectTest = plan.effect || 'control';
    if (plan.preview?.enemy) run.nextDemoAttack = 0.4;
    run.level = b?.level || 1;
    run.quota = 1;
    run.spawnTimer = Infinity;
    run.bossSpawned = true;
    run.introPending = false;
    run.environment = D.byId(D.environments, 'normal') || D.environments[0];
    run.anomaly = D.anomalies[0];
    obstacles = [];
    battlefield.reset(baseFieldBounds(), true);
    resetTransition();
    hideToast();
    choiceHandler = null;
    pendingLevels = 0;
    const base = structuredClone(p),
      initialRerolls = run.rerolls;
    function rebuild() {
      p = structuredClone(base);
      run.rerolls = initialRerolls;
      run.upgrades = {};
      run.synergies = [];
      run.relics = [];
      const accepted = [],
        skipped = [];
      for (const id of plan.order) {
        if (id.startsWith('@')) {
          const r = D.byId(D.relics, id.slice(1));
          if (!r || run.relics.includes(r.id) || (r.only && r.only !== cls)) {
            skipped.push(id);
            continue;
          }
          // 王冠召唤的伴星在原局随机选出，重放时按记录定位。
          const choices = ['drone', 'companion_lance', 'companion_mortar', 'companion_gun'].filter(
            k => (run.upgrades[k] || 0) < D.byId(D.upgrades, k).max
          );
          r.apply(p, run, () => Math.max(0, choices.indexOf(b?.crown)) / Math.max(1, choices.length));
          run.relics.push(r.id);
        } else {
          const u = D.byId(D.upgrades, id);
          if (!u || !(u.fallback ? (run.upgrades[id] || 0) < u.max : eligibleUpgrades(u.pool).includes(u))) {
            skipped.push(u?.name || id);
            continue;
          }
          u.apply(p);
          run.upgrades[id] = (run.upgrades[id] || 0) + 1;
          p.weaponVfx = Math.min(5, (p.weaponVfx || 1) + 0.12);
        }
        accepted.push(id);
      }
      plan.order = accepted;
      if (skipped.length) plan.note = '未应用（缺少前置、已移除或不兼容） · ' + [...new Set(skipped)].join('、');
      return { counts: run.upgrades, eligible: [...eligibleUpgrades('basic'), ...eligibleUpgrades('mechanism')], relics: run.relics };
    }
    if (!launch) {
      state = 'range';
      showHUD(false);
      $('bossBar').classList.add('hidden');
      RiftRange.editor(plan, history, {
        rebuild,
        back: leaveRange,
        load: i => openRange(i, plan.mode),
        launch: () => openRange(index, plan.mode, true, true)
      });
      return;
    }
    rebuild();
    syncSynergies();
    hideToast();
    p.hp = p.maxHp;
    p.invuln = 0;
    p.dashCharges = p.dashStockMax;
    p.dashCd = 0;
    const dense = plan.mode !== 'single',
      offset = dense ? 2 : 0;
    p.x = 560;
    const gap = p.weaponId === 'orbit' ? orbitWeaponStats().radius : p.classId === 'blade' ? 65 : Math.min(200, currentRange() * 0.8);
    const dummyType = plan.preview?.enemy ? (plan.effect === 'beam' ? 'weaver' : 'resonator') : 'turret';
    run.seenTypes.add(dummyType);
    if (plan.preview?.enemy) p.shotTimer = Infinity;
    for (let col = 0; col <= (dense ? 4 : 0); col++)
      for (let row = -offset; row <= offset; row++) {
        const target = spawnEnemy(dummyType, p.x + gap + col * 52, p.y + row * 52, false, false);
        Object.assign(target, { dummy: true, hp: 10000, maxHp: 10000, timer: Infinity, age: 1 });
      }
    if (plan.mode === 'moving') RiftRange.spread(enemies);
    $('roomName').textContent = dense ? '靶场 · 密集 × 25' : '靶场 · 单体';
    $('sectorLabel').textContent = '测试';
    $('seedLabel').textContent = '';
    $('overlay').innerHTML = '';
    state = 'playing';
    keys.clear();
    heldKeys.clear();
    if (plan.preview) {
      const restart = () => openRange(-1, plan.mode, true, true);
      const compare = () => {
        const { x, y } = p;
        restart();
        p.x = x;
        p.y = y;
      };
      RiftRange.previewHud(plan, restart, compare, leaveRange);
    } else RiftRange.mount(
      {
        edit: () => openRange(index, plan.mode, true),
        reset: () => openRange(index, plan.mode, true, true),
        exit: leaveRange,
        switchMode: () => {
          plan.mode = dense ? 'single' : 'dense';
          openRange(index, plan.mode, true, true);
        }
      },
      dense
    );
    showHUD(true);
    updateHUD();
    lastTime = performance.now();
  }
  function startFinalBossTest(classId = 'blade', sector = 10, weapon = null) {
    if (!['blade', 'mage', 'warden'].includes(classId)) classId = 'blade';
    if (![6, 10].includes(sector)) sector = 10;
    endDeveloperTest();
    developerLoadout = structuredClone(loadout);
    store.beginSandbox();
    store.data.talents = {};
    if (!store.owns('classes:' + classId)) store.data.unlocks.push('classes:' + classId);
    if (weapon && !store.owns(`weapons:${classId}:${weapon}`)) store.data.unlocks.push(`weapons:${classId}:${weapon}`);
    loadout = structuredClone(D.developerTest.loadout);
    loadout.classId = classId;
    if (weapon) loadout.weapons[classId] = weapon;
    start('FINAL-BOSS-TEST', loadout.classId, loadout.difficulty, true);
    run.developerTest = true;
    run.developerClass = classId;
    run.developerSector = sector;
    run.level = 18;
    run.xpNeed = 1e9;
    run.upgradeQueue = [];
    pendingLevels = 0;
    for (const [id, count] of Object.entries(D.developerTest.upgrades)) {
      const upgrade = D.byId(D.upgrades, id);
      if (
        !upgrade ||
        (upgrade.only && upgrade.only !== classId) ||
        (upgrade.weapon && upgrade.weapon !== p.weaponId) ||
        (upgrade.weapons && !upgrade.weapons.includes(p.weaponId))
      )
        continue;
      for (let i = 0; i < count; i++) upgrade.apply(p);
      run.upgrades[id] = count;
    }
    syncSynergies();
    p.hp = p.maxHp;
    run.sector = sector - 1;
    enterRoom(D.routes.find(r => r.kind === 'elite'));
    toast('首领测试 · ' + D.classes[classId].name + ' · 噩梦');
  }
  function startEffectTest(preview) {
    const config = store.defaultLoadout();
    config.classId = preview.cls;
    config.weapons[preview.cls] = preview.weapon;
    rangePlan = RiftRange.plan(null, -1, preview.mode, config);
    rangePlan.preview = preview;
    rangePlan.effect = preview.id;
    openRange(-1, preview.mode, true, true);
  }
  function advanceBossPattern(e, test, dt) {
    test.tick -= dt;
    while (test.tick <= 0) {
      test.burst++;
      const t = test.time;
      if (test.pattern === 'spiral') {
        test.tick += 0.11;
        for (let i = 0; i < 8; i++) {
          const a = (i * TAU) / 8 + t * (i % 2 ? 1.8 : -1.8);
          shootEnemy(e, a, i % 2 ? 235 : 180, 4.8, 14);
        }
      } else if (test.pattern === 'rings') {
        test.tick += 0.62;
        const turn = test.burst * 0.085;
        for (let layer = 0; layer < 2; layer++)
          for (let i = 0; i < 42; i++) {
            const a = (i * TAU) / 42 + turn + (layer * Math.PI) / 42;
            shootEnemy(e, a, 155 + layer * 75, 5, 15);
          }
      } else {
        test.tick += 0.5;
        for (const side of [-1, 1]) {
          const origin = { ...e, x: side < 0 ? 80 : W - 80, y: clamp(p.y + Math.sin(t * 1.4 + side) * 155, TOP + 35, BOTTOM - 35) },
            aim = Math.atan2(p.y - origin.y, p.x - origin.x);
          for (let i = -2; i <= 2; i++) shootEnemy(origin, aim + i * 0.15, 205 + (i % 2 === 0 ? 30 : 0), 5, 13);
        }
        if (test.burst % 5 === 0) for (let i = 0; i < 20; i++) shootEnemy(e, (i * TAU) / 20 + t * 0.3, 155, 4.5, 11);
      }
    }
  }
  function rememberLoadout() {
    store.data.loadout = { ...loadout };
    checkAchievements();
    saveNow();
  }
  function guide() {
    state = 'guide';
    $('overlay').innerHTML =
      `<div class="modal manual"><div class="eyebrow">FIELD MANUAL / v0.9.5</div><h2>操作手册</h2><div class="manual-grid"><section><h3>战斗操作</h3><p>${bindingLabel('up')} / ${bindingLabel('left')} / ${bindingLabel('down')} / ${bindingLabel('right')} 或方向键移动，角色自动瞄准攻击。<br><b>${bindingLabel('dash')}</b>冲刺闪避；临近危险时冲刺可触发完美闪避。<br><b>${bindingLabel('skill')}</b>释放职业技能；<b>${bindingLabel('extra0')} / ${bindingLabel('extra1')}</b>释放主动技能。<br><b>${choiceKeys()}</b>选择卡片，${bindingLabel('reroll')} 重织，${bindingLabel('build')} 查看构筑，${bindingLabel('pause')} 暂停。</p></section><section><h3>探索提示</h3><p>留意敌人攻击预警，绕开盾卫的正面护盾。<br>升级时选择强化，机制强化可改变战斗方式；关卡中可获得遗物。<br>首领审判提示变青时冲刺可盾反。星髓自动保存。</p></section></div><button class="primary" id="backBtn">返回整备</button></div>`;
    $('backBtn').onclick = menu;
  }

  function start(seed, classId = loadout.classId, difficulty = loadout.difficulty, developerTest = false, range = false) {
    art.reset();
    journal.beginRun(seed, developerTest);
    if (!developerTest) endDeveloperTest();
    if (!developerTest && !store.difficultyUnlocked(difficulty)) difficulty = 'standard';
    judgmentColor = null;
    if (!developerTest && String(seed).trim().toUpperCase() === D.easterEggSeed) {
      store.data.stats.secretFound = 1;
      checkAchievements();
      saveNow();
      ui.easterEgg();
      return;
    }
    // 在读取开局天赋（包括重选次数）前确定本局难度，避免继承上一局的天赋开关。
    run = { difficulty: D.byId(D.difficulties, difficulty) || D.difficulties[0] };
    classId = Object.hasOwn(D.classes, classId) && store.owns('classes:' + classId) ? classId : 'mage';
    const cls = D.classes[classId];
    rng = seeded(String(seed));
    menuSeed = '';
    nextId = 0;
    pendingLevels = 0;
    heldKeys.clear();
    shake = slowMo = screenFlash = judgmentFlash = parryFlash = hitTint = 0;
    keys.clear();
    perfectTime = 0;
    finishMarks = [];
    lastHitSound = lastKillSound = -Infinity;
    hudTimer = 0;
    dashBuffer = 0;
    run = {
      seed: String(seed).slice(0, 24),
      classId,
      difficulty: D.byId(D.difficulties, difficulty) || D.difficulties[0],
      sector: 0,
      kills: 0,
      time: 0,
      level: 1,
      xp: 0,
      xpNeed: 18,
      buildOrder: [],
      upgrades: {},
      relics: [],
      synergies: [],
      earned: 0,
      earnRemainder: 0,
      combo: 0,
      comboTime: 0,
      bestCombo: 0,
      dashKills: 0,
      rerolls: 1 + talentValue('reroll'),
      roomTime: 0,
      settled: false,
      hardestRoutes: true,
      routeChoices: 0,
      perfectDodgeTimes: [],
      revived: false,
      deathCause: '',
      roomCleared: false,
      perfect: true,
      cleared: 0
    };
    const hp = cls.hp + talentValue('vital');
    p = {
      classId,
      x: W / 2,
      y: H / 2,
      r: D.combat.playerRadius,
      hp,
      maxHp: hp,
      speed: cls.speed,
      damage: cls.damage * (1 + talentValue('edge')),
      rate: cls.rate,
      range: cls.range,
      arc: (Math.PI * 100) / 180,
      shotTimer: 0.15,
      count: 1,
      pierce: 0,
      crit: 0.1,
      critDamage: 1.8,
      overloadLens: false,
      autoCollectXP: false,
      soulAssimilation: false,
      allIn: false,
      magnet: 200 + talentValue('pull'),
      dashCd: 0,
      dashTime: 0,
      dashMax: D.combat.dashCooldown[classId] * (1 - talentValue('flow')),
      dashDamage: cls.dashDamage,
      dashWidth: 28,
      dashHits: new Set(),
      dashStart: null,
      dashKills: 0,
      dashRefund: classId === 'blade' ? 0.55 : 0.4,
      invuln: 1.2,
      dx: 1,
      dy: 0,
      angle: 0,
      chain: 0,
      drones: 0,
      droneTimer: 0,
      frost: 0,
      shatter: 0,
      explosion: 0,
      dashBlast: 0,
      regen: 0,
      regenTimer: 0,
      trail: 0,
      heavy: 0,
      parry: 0,
      execute: classId === 'blade' ? 0.18 : 0,
      skillCd: 0,
      skillTime: 0,
      skillMax: cls.skillCD * (1 - talentValue('focus')),
      skillDuration: classId === 'warden' ? 4 : classId === 'mage' ? 3 : 3.5,
      siphon: 0,
      attacks: 0,
      empower: 0,
      guard: 0,
      battery: false,
      mirror: false,
      winter: false,
      lastMoveX: 0,
      lastMoveY: 0,
      recoil: 0
    };

    setupDemo();
    setupArsenal();
    store.data.runs++;
    store.data.loadout = { ...structuredClone(loadout), classId, difficulty: run.difficulty.id };
    store.checkpoint();
    showHUD(true);
    enterRoom({ name: '觉醒之地', kind: 'normal', color: C.mint, difficulty: 1, reward: 1 });
    if (range) return;
    queueUpgrade(1, 'basic', '开局强化');
    for (let i = 0; i < talentValue('inherit'); i++) queueUpgrade(1, 'basic', '传承奖励');
    upgradeScreen();
  }
  function enterRoom(route) {
    journal.beginRoom();
    art.reset();
    if (isBossRoom(run.sector + 1)) route = { ...D.routes.find(r => r.kind === 'elite'), anomaly: D.anomalies[0] };
    resetTransition();
    run.introPending = true;
    supportBeams = [];
    deathEchoes = [];
    $('threatCue').classList.add('hidden');
    run.sector++;
    run.finalWingmen = false;
    run.wingmanTimer = 0;
    run.roomXPDeferred = 0;
    run.roomXPOriginal = 0;
    run.roomXPAwarded = false;
    run.route = route;
    run.anomaly = isBossRoom(run.sector) ? D.anomalies[0] : route.anomaly || D.anomalies[0];
    run.anomalyTimer = 5;
    run.starfall = null;
    run.tideFlash = 0;
    run.roomTime = 0;
    run.compressionTime = 0;
    run.spawned = 0;
    run.spawnTimer = 1.2;
    run.bossSpawned = false;
    run.clearWait = 0;
    run.roomCleared = false;
    run.perfect = true;
    run.relicOffered = false;
    const choices = D.environments,
      weight = choices.reduce((s, e) => s + e.weight, 0);
    let draw = rng() * weight;
    run.tide = null;
    run.environment = isBossRoom(run.sector) ? choices[0] : choices.find(e => (draw -= e.weight) < 0) || choices[0];
    run.quota = Math.round(roomConfig().quota * (route.kind === 'elite' ? 1.14 : route.kind === 'heal' ? 0.88 : 1));
    riftShadow = null;
    riftShadowSnapshot = null;
    timeStopRemaining = 0;
    enemies = [];
    bullets = [];
    hostile = [];
    gems = [];
    particles = [];
    texts = [];
    rings = [];
    beams = [];
    obstacles = [];
    hazards = [];
    trails = [];
    slashes = [];
    ghosts = [];
    scars = [];
    jobEffects = [];
    dashBombs = [];
    p.x = W / 2;
    p.y = (TOP + BOTTOM) / 2;
    p.vx = p.vy = 0;
    enemyZones = [];
    p.invuln = 1.4;
    p.dashCd = 0;
    p.dashCharges = p.dashStockMax;
    for (const slot of p.extra) {
      slot.cd = Math.max(0, slot.cd - 4);
      slot.time = 0;
    }
    p.dashTime = 0;
    p.skillTime = 0;
    p.jWasActive = false;
    chargeSkill(4);
    p.empower = 0;
    p.skillEdgeTime = 0;
    if (run.sector > 1) p.hp = Math.min(p.maxHp, p.hp + (run.difficulty.id === 'standard' ? 20 : 0) + talentValue('recovery'));
    if (route.kind === 'heal') p.hp = Math.min(p.maxHp, p.hp + 24);
    const count = route.kind === 'normal' ? 6 : 4;
    for (let i = 0; i < count; i++) {
      const a = (TAU * i) / count + rand(-0.2, 0.2),
        radius = rand(Math.min(180, (BOTTOM - TOP) * 0.3), Math.min(235, (BOTTOM - TOP) * 0.36));
      obstacles.push({
        x: W / 2 + Math.cos(a) * radius * 1.8,
        y: (TOP + BOTTOM) / 2 + Math.sin(a) * radius,
        r: rand(24, 35),
        angle: rand(0, TAU)
      });
    }
    if (isBossRoom(run.sector)) {
      run.quota = 0;
      obstacles = [];
      p.y = BOTTOM - 90;
    }
    run.seenTypes ||= new Set();
    battlefield.reset(baseFieldBounds(), isBossRoom(run.sector), obstacles);
    for (const c of companionList())
      if (c.scout) {
        c.scout = null;
        c.smartTarget = null;
      }
    tech.reset();
    twin = null;
    debt.length = 0;
    debtBoss = 0;
    p.drawIdle = 0;
    p.drawReady = false;
    p.reserveCount = 0;
    p.reserveClock = 0;
    p.kickX = p.kickY = 0;
    expansion.roomStart();
    p.lastThreat = -Infinity;
    p.mirrorBloomPending = null;
    p.laserChannel = false;
    p.laserChannelTick = 0;
    p.laserEnergyClock = 0;
    perfectTime = 0;
    finishMarks = [];
    laserRays = [];
    state = 'playing';
    choiceHandler = null;
    $('overlay').innerHTML = '';
    $('seedLabel').textContent = run.seed;
    $('roomName').textContent =
      route.name +
      (run.environment.id !== 'normal' ? ' · ' + run.environment.name : '') +
      (run.anomaly.id !== 'calm' ? ' · ' + run.anomaly.name : '');
    $('sectorLabel').textContent = `${String(run.sector).padStart(2, '0')} / ${campaignLength()}`;
    $('roomProgress').innerHTML = Array.from(
      { length: campaignLength() },
      (_, i) => `<i class="${i < run.sector ? 'done' : ''}"></i>`
    ).join('');
    toast(`第 ${run.sector} 裂隙 · ${route.name} · ${run.environment.name}：${run.environment.desc}`);
    saveNow();
    updateHUD();
    if (run.sector > 1) beginRoomIntro();
  }
  function syncSynergies() {
    if (p.companionDrop) p.companionDistance = tech.dashBonus();
    const combos = [
      ['storm', '霜雷共鸣', (p.frost || p.winter) && p.chain],
      ['shadow', '逐影余烬', p.trail && (run.upgrades.dashEdge || 0)],
      ['stars', '群星超频', droneCount() && (run.upgrades.skill || 0)]
    ];
    for (const [id, name, active] of combos)
      if (active && !run.synergies.includes(id)) {
        run.synergies.push(id);
        toast(`联动觉醒 · ${name}`);
        sfx('upgrade', { pitch: 1.5 });
      }
  }
  function applyUpgrade(u) {
    u.apply(p);
    run.buildOrder.push(u.id);
    if (u.id === 'dashStock' && p.dashCd <= 0) p.dashCd = dashRecharge();
    p.weaponVfx = Math.min(5, (p.weaponVfx || 1) + 0.12);
    ring(p.x, p.y, 100, config().color, 0.55);
    run.upgrades[u.id] = (run.upgrades[u.id] || 0) + 1;
    syncSynergies();
    store.data.stats.companionsMax = Math.max(store.data.stats.companionsMax, droneCount());
    store.data.stats.maxMechanisms = Math.max(
      store.data.stats.maxMechanisms,
      D.upgrades.filter(card => card.pool === 'mechanism' && run.upgrades[card.id] > 0).length
    );
    saveDirty = true;
    checkAchievements();
  }
  function upgradeScreen(reroll = false) {
    if (!run.upgradeQueue.length) {
      pendingLevels = 0;
      return;
    }
    resetTransition();
    $('overlay').classList.add('upgrade-enter');
    const readyAt = performance.now() + 400,
      reward = run.upgradeQueue[0];
    state = 'upgrade';
    keys.clear();
    dashBuffer = 0;
    let pool = eligibleUpgrades(reward.pool);
    if (!pool.length) pool = D.upgradeFallbacks.filter(u => u.pool === reward.pool);
    const draw = sampleUpgradeOptions(
      pool,
      upgradeOptions,
      reroll,
      reward.pool === 'basic',
      reward.pool === 'basic' ? eligibleUpgrades('mechanism') : []
    );
    upgradeOptions = draw.options;
    const name = D.poolName(reward.pool),
      mechanism = reward.pool === 'mechanism';
    $('overlay').innerHTML =
      `<div class="modal ${mechanism ? 'mechanism-pool' : ''}"><div class="eyebrow">${reward.reason} / LV ${reward.level} / ${name}</div><h2>${mechanism ? '改写你的战斗方式' : '强化你的基础能力'}</h2><p>${mechanism ? '每逢 3、6、9… 级，选择能改变玩法的机制。' : '伤害、机动、生命与伴星成长。下一个机制等级：' + (Math.floor(reward.level / 3) + 1) * 3 + '。'}</p><div class="cards upgrade-options">${upgradeOptions.map((u, i) => card(u, i, `${u.pool === 'mechanism' && !mechanism ? '机制 · ' : ''}${u.tag} · ${run.upgrades[u.id] || 0} / ${Number.isFinite(u.max) ? u.max - (p.crownCompanionCard === u.id ? 1 : 0) : '∞'}`, mechanism || (i === 2 && draw.mechanismHit) ? 'upgrade-rare' : i === 0 && draw.performanceHit ? 'upgrade-performance' : '')).join('')}</div><div class="modal-actions"><button class="secondary" id="rerollBtn" ${run.rerolls ? '' : 'disabled'}>${bindingLabel('reroll')} · 重织选项 (${run.rerolls})</button></div><div class="modal-hint">${choiceKeys()} 选择 · ${pendingLevels > 1 ? '还有 ' + (pendingLevels - 1) + ' 次奖励待选择' : '重织会重新抽取选项'}</div></div>`;
    choiceHandler = i => {
      const u = upgradeOptions[i];
      if (!u || state !== 'upgrade' || performance.now() < readyAt) return;
      applyUpgrade(u);
      run.upgradeQueue.shift();
      pendingLevels = run.upgradeQueue.length;
      choiceHandler = null;
      state = 'upgrade-exit';
      $('overlay').classList.remove('upgrade-enter');
      $('overlay').classList.add('upgrade-exit');
      sfx('upgrade');
      setTimeout(() => {
        if (state !== 'upgrade-exit') return;
        resetTransition();
        $('overlay').innerHTML = '';
        state = 'playing';
        p.invuln = Math.max(p.invuln, 0.6);
        if (pendingLevels > 0) upgradeScreen();
        else if (run.introPending) beginRoomIntro();
        else if (document.hidden || !document.hasFocus()) pause();
        updateHUD();
      }, 160);
    };
    bindChoices();
    $('rerollBtn').onclick = rerollUpgrades;
  }
  function rerollUpgrades() {
    if (state !== 'upgrade' || run.rerolls <= 0) return;
    run.rerolls--;
    upgradeScreen(true);
  }
  function card(u, i, tag, extraClass = '') {
    return `<button class="card ${extraClass}" data-choice="${i}" style="--accent:${u.color}"><span class="number">${bindingLabel('pick' + (i + 1))}</span><span class="icon">${u.icon}</span><span class="rarity">${tag}</span><h3>${u.name}</h3><p>${u.describe ? u.describe(p) : u.desc || u.text}</p></button>`;
  }
  function bindChoices() {
    const handler = choiceHandler,
      readyAt = performance.now() + 180;
    const guarded = i => {
      if (choiceHandler === guarded && performance.now() >= readyAt) handler?.(i);
    };
    choiceHandler = guarded;
    document.querySelectorAll('[data-choice]').forEach(
      el =>
        (el.onclick = e => {
          if (e.detail <= 1) guarded(+el.dataset.choice);
        })
    );
  }
  function relicScreen() {
    state = 'relic';
    keys.clear();
    run.relicOffered = true;
    const options = sample(
      D.relics.filter(
        r =>
          (!r.only || r.only === p.classId) &&
          !run.relics.includes(r.id) &&
          (r.id !== 'crown' ||
            ['drone', 'companion_lance', 'companion_mortar', 'companion_gun'].some(
              id => (run.upgrades[id] || 0) < D.byId(D.upgrades, id).max
            ))
      ),
      3
    );
    $('overlay').innerHTML =
      `<div class="modal"><div class="eyebrow">ARTIFACT / 裂隙遗物</div><h2>力量，总有它的形状。</h2><p>遗物可以改变战斗循环，也可能带来代价。每件遗物持续整次远征，跨房间保留。</p><div class="cards">${options.map((u, i) => card(u, i, '远征遗物 · 跨房间保留')).join('')}</div><div class="modal-hint">${choiceKeys()} 选择 · 同一件遗物不会重复出现</div></div>`;
    choiceHandler = i => {
      if (state !== 'relic' || !options[i]) return;
      const u = options[i];
      u.apply(p, run, rng);
      run.buildOrder.push('@' + u.id);
      run.relics.push(u.id);
      syncSynergies();
      store.data.stats.companionsMax = Math.max(store.data.stats.companionsMax, droneCount());
      checkAchievements();
      sfx('upgrade', { pitch: 0.75 });
      routeScreen();
    };
    bindChoices();
  }
  function routeScreen() {
    if (isBossRoom(run.sector + 1)) {
      enterRoom(D.routes.find(r => r.kind === 'elite'));
      return;
    }
    state = 'route';
    keys.clear();
    const options = sample(D.routes, 3)
        .sort((a, b) => D.routeRank[a.kind] - D.routeRank[b.kind])
        .map(r => ({ ...r, anomaly: sample(D.anomalies, 1)[0] })),
      boss = isBossRoom(run.sector + 1);
    $('overlay').innerHTML =
      `<div class="modal route-panel"><div class="eyebrow">RIFT CLEARED / ${run.sector} OF ${campaignLength()} · 星髓已入账 +${run.earned}</div><h2>选择下一次冒险 · 从左到右更危险</h2><p>${run.perfect ? '无伤通关 · 星髓加成已按收益系数入账。' : '房间已清空，能量已回收。'} ${boss ? '前方有首领信号，留好主动技能。' : '路线会改变敌人、收益与生存机会。'}</p><div class="cards">${options.map((u, i) => card({ ...u, text: u.text + ' 异象：' + u.anomaly.name + '。' + u.anomaly.desc }, i, '风险 ' + D.routeRank[u.kind] + '/5 · ' + u.tag)).join('')}</div><div class="modal-hint">${choiceKeys()} 选择 · 生命 ${Math.ceil(p.hp)} / ${Math.ceil(p.maxHp)} · ${boss ? '下一房间：首领战' : '继续塑造你的构筑'}</div></div>`;
    choiceHandler = i => {
      if (state === 'route' && options[i]) {
        run.hardestRoutes = run.hardestRoutes && D.routeRank[options[i].kind] === Math.max(...options.map(r => D.routeRank[r.kind]));
        run.routeChoices++;
        enterRoom(options[i]);
      }
    };
    bindChoices();
  }

  let pausePage = 'overview';
  function pause(showBuild = false) {
    if (state === 'intro' && roomIntro) {
      roomIntro.paused = !roomIntro.paused;
      $('arrivalStatus').textContent = roomIntro.paused ? '接入暂停 · ESC 继续' : '正在接入 · 准备出发';
      $('overlay').querySelector('.room-intro')?.classList.toggle('arrival-paused', roomIntro.paused);
      keys.clear();
      return;
    }
    if (state === 'paused') {
      if (pausePage !== 'overview' && !showBuild) {
        renderPauseOverview();
        return;
      }
      if (showBuild && pausePage !== 'upgrades') {
        renderPauseUpgrades();
        return;
      }
      state = 'playing';
      $('overlay').innerHTML = '';
      keys.clear();
      lastTime = performance.now();
      return;
    }
    if (state !== 'playing') return;
    resetTransition();
    hideToast();
    state = 'paused';
    $('threatCue').classList.add('hidden');
    keys.clear();
    dashBuffer = 0;
    saveNow();
    if (showBuild) renderPauseUpgrades();
    else renderPauseOverview();
  }

  function finish(won, quit = false) {
    if (run.range) {
      leaveRange();
      return;
    }
    if (run.developerTest) {
      const classId = run.developerClass || 'blade',
        sector = run.developerSector || 10;
      resetTransition();
      state = 'gameover';
      showHUD(false);
      $('overlay').innerHTML =
        `<div class="modal"><div class="eyebrow">DEVELOPER TEST</div><h2>${won ? '测试通过' : '测试结束'}</h2><p>噩梦 · ${D.classes[classId].name} · 本局时长 ${formatRunTime(run.time)}</p><p>测试进度独立于正式存档。</p><div class="modal-actions"><button class="primary" id="sameBtn">重新测试</button><button class="secondary" id="homeBtn">返回主页面</button></div></div>`;
      $('sameBtn').onclick = () => startFinalBossTest(classId, sector);
      $('homeBtn').onclick = menu;
      return;
    }
    journal.recover();
    if (run.settled) return;
    run.upgradeQueue = [];
    pendingLevels = 0;
    demoFinish(won);
    if (won) {
      store.data.wins++;
      bank(60);
    }
    if (achievementsDirty) checkAchievements(true);
    run.settled = true;
    store.data.best = Math.max(store.data.best, run.kills);
    store.data.history.unshift({
      classId: p.classId,
      won,
      quit,
      build: snapshotBuild(),
      endedAt: Date.now(),
      cause: run.deathCause || '',
      bestCombo: run.bestCombo,
      difficulty: run.difficulty.id,
      kills: run.kills,
      sector: run.sector,
      totalSectors: campaignLength(),
      earned: run.earned,
      time: Math.floor(run.time),
      seed: run.seed
    });
    store.data.history = store.data.history.slice(0, 20);
    saveDirty = !store.checkpoint();
    state = 'over';
    $('threatCue').classList.add('hidden');
    choiceHandler = null;
    keys.clear();
    hideToast();
    $('bossBar').classList.add('hidden');
    function showResult() {
      $('overlay').innerHTML =
        `<div class="modal"><div class="eyebrow">${won ? 'EXTRACTION COMPLETE' : 'SIGNAL LOST'} / ${config().name} / ${escapeHtml(run.seed)}</div><h2>${won ? '你切开了，最后一道夜色。' : quit ? '带着星髓，暂别裂隙。' : '这道光，会再次醒来。'}</h2><p>${won ? `${run.difficulty.name} ${campaignLength()} \u5173\u8fdc\u5f81\u5b8c\u6210\u3002${run.difficulty.id === 'standard' ? '\u6df1\u6e0a\u96be\u5ea6\u5df2\u89e3\u9501\u3002' : run.difficulty.id === 'hard' ? '\u5669\u68a6\u96be\u5ea6\u5df2\u89e3\u9501\u3002' : ''}\u901a\u5173\u5956\u52b1\u5df2\u5165\u8d26\u3002` : quit ? '本局已获得的星髓全部保留。' : '失联原因：' + escapeHtml(run.deathCause || '裂隙侵蚀') + '。已获得的星髓全部保留。'}</p><div class="result-grid"><div><strong>${run.kills}</strong><span>击破敌人</span></div><div><strong>${run.dashKills}</strong><span>拔刀击杀</span></div><div><strong>${run.bestCombo}</strong><span>最高连击</span></div><div><strong>+${run.earned}</strong><span>永久星髓</span></div></div><div class="result-sub">${run.sector} / ${campaignLength()} 房间 · LV ${run.level} · 本局时长 ${formatRunTime(run.time)} · 星髓余额 ${store.data.wallet}</div><div class="modal-actions"><button class="secondary" id="resultUpgradesBtn">查看全部强化</button><button class="primary" id="sameBtn">重试同一种子</button><button class="secondary" id="homeBtn">返回主页面</button></div><div class="modal-hint">${store.available ? '星髓与探索记录已保存。可在设置中导出备份。' : '自动保存失败！请进入设置导出存档。'}</div></div>`;
      $('sameBtn').onclick = () => start(run.seed, run.classId, run.difficulty.id);
      $('homeBtn').onclick = menu;
      $('resultUpgradesBtn').onclick = () =>
        renderUpgradeDetail(historyUpgrades(store.data.history[0]), '本局强化', '返回结算', showResult, store.data.history[0]);
    }
    showResult();
    sfx(won ? 'victory' : 'defeat');
  }
  function bossPoise(e, amount) {
    if (e.type !== 'boss' || e.dead || enemyInvulnerable(e) || e.parryPause > 0 || (e.exposed || 0) > 0) return;
    e.poise = (e.poise || 0) + amount;
    if (e.poise >= 100) {
      sfx('rupture', { power: 0.65 });
      e.poise = 0;
      e.exposed = 2.4;
      if (e.colossus && e.ritual > 0) {
        e.ritual = 0;
        e.ultimateCd = 8;
      }
      e.charge = 0;
      e.telegraph = 0;
      e.chargePending = false;
      e.timer = Math.max(e.timer, 0.9);
      e.kx = e.ky = 0;
      ring(e.x, e.y, 130, C.gold, 0.6);
      shatterFX({ ...e, type: 'poise' }, 'dash');
      label(e.x, e.y - 65, '破势 · 输出窗口', C.gold, 24);
      bladeImpact(true);
      p.invuln = Math.max(p.invuln, 0.25);
    }
  }
  function heal(amount, scaled = true, feedback = true) {
    const actual = Math.max(0, Math.min(p.maxHp - p.hp, amount));
    if (actual > 0) {
      p.hp += actual;
      if (!feedback && scaled && run && !shadowContext) {
        run.lifeStealTotal = (run.lifeStealTotal || 0) + actual;
        if (run.lifeStealTotal > 1000) store.data.stats.bloodFeast = 1;
      }
      if (feedback) label(p.x, p.y - 30, '+' + Math.ceil(actual), C.mint);
      if (
        (p.hp > 240 && !store.data.stats.highHealth) ||
        (store.data.stats.bloodFeast && !store.data.achievements.includes('bloodFeast'))
      )
        checkAchievements();
    }
    return actual;
  }
  function damagePlayer(amount, cause = '接触伤害', execution = false, trueDamage = false) {
    if (run?.range || state !== 'playing' || (!execution && dashProtected())) return false;
    if ((p.lastLightShieldTime || 0) > 0) return false;
    if (!execution && activeNow('shield')) {
      return false;
    }
    if (!execution && p.invuln > 0) return false;
    if (!execution && amount > 0 && p.dodgeChance > 0 && rng() < Math.min(1, p.dodgeChance)) {
      ring(p.x, p.y, 40, C.mint, 0.2);
      label(p.x, p.y - 30, '闪避', C.mint, 16);
      return false;
    }
    // 护膜抵挡所有伤害来源，击破后开始补充计时，触发后保护 0.32 秒；接弹蓄能在此前优先处理。
    if (!execution && p.aegis && amount > 0) {
      p.aegis = false;
      p.aegisTimer = p.aegisPeriod;
      p.invuln = 0.32;
      p.lastThreat = -Infinity;
      ring(p.x, p.y, 70, C.blue, 0.3);
      burst(p.x, p.y, C.blue, 16, 170);
      label(p.x, p.y - 40, '护膜抵挡', C.blue, 16);
      sfx('block');
      return false;
    }
    if (!trueDamage) {
      amount *= (p.overloadLens ? 1.25 : 1) * roomConfig().damage * D.balance.enemies.damage * (1 - talentValue('shell'));
      amount *= Math.max(0.2, p.incomingMultiplier);
      if (p.classId === 'warden' && p.skillTime > 0) amount *= 0.5;
      if (p.classId === 'blade' && p.skillTime > 0) amount *= 1 - Math.min(0.45, 0.35 * p.skillPower);
      amount = Math.round(amount);
    }
    if (amount > 0) {
      expansion.onHurt();
      p.unhurtTime = 0;
      for (const e of enemies) if (e.spellTime > 0) e.spellDamageTaken = (e.spellDamageTaken || 0) + amount;
    }
    p.lastThreat = -Infinity;
    if (p.timeDebt && !execution && amount > 0) debt.push({ amount, left: 4, cause });
    else p.hp = Math.max(0, p.hp - amount);
    p.invuln = 0.64;
    run.perfect = false;
    run.combo = 0;
    run.comboTime = 0;
    run.deathCause = cause;
    hitTint = 0.32;
    shake = 8;
    burst(p.x, p.y, C.pink, 20);
    label(p.x, p.y - 30, `−${amount}`, C.pink, 22);
    sfx('hurt', { priority: 3 });
    checkLethal();
    return true;
  }
  const debt = [];
  let debtBoss = 0;
  function clearDebt() {
    if (debt.length) {
      debt.length = 0;
      debtBoss = 0;
      ring((p.ownerPlayer || p).x, (p.ownerPlayer || p).y, 40, C.mint, 0.2);
    }
  }
  function tickDebt(dt) {
    for (let i = debt.length - 1; i >= 0; i--) {
      const d = debt[i],
        step = Math.min(dt, d.left);
      p.hp = Math.max(0, p.hp - (d.amount * step) / 4);
      d.left -= step;
      if (d.left < 1e-8) debt.splice(i, 1);
      if (p.hp < 1e-8) {
        p.hp = 0;
        run.deathCause = d.cause;
        clearDebt();
        checkLethal();
        break;
      }
    }
    if (!debt.length) debtBoss = 0;
  }
  function checkLethal() {
    if (p.hp <= 0) {
      if (p.lastLightShield) {
        p.lastLightShield = false;
        p.hp = 1;
        p.lastLightShieldTime = 1.5;
        p.invuln = Math.max(p.invuln, 1.5);
        ring(p.x, p.y, 100, C.blue, 0.6);
        toast('绝境力场 · 致命伤害已抵挡');
      } else if (talent('reserve') && !run.revived) {
        run.revived = true;
        p.hp = 1;
        p.invuln = 2;
        ring(p.x, p.y, 150, C.mint, 0.6);
        toast('余命护盾 · 已抵挡致命伤害');
      } else finish(false);
    }
  }
  function damageEnemy(e, amount, source = 'basic', crit = false, origin = p, ignoreShield = false, ignoreWard = false) {
    if (!enemyTargetable(e) || (!ignoreShield && shieldBlocks(e, origin))) return;
    // 刀痕保留原次增伤与暴击，重演时只重新判断当前目标的盾和阶段保护。
    if (source === 'memory') source = 'technique';
    else {
      if (source !== 'poison' && enemyIsFrozen(e)) amount *= 1.2;
      if (source !== 'environment' && source !== 'poison')
        amount *= (p.relicDamageMultiplier ?? 1) * (p.winter && enemySlowAmount(e) > 0 ? 1.1 : 1);
      if (source !== 'poison') {
        amount *= expansion.damageFactor(e, source);
        amount *= (p.shatter && activeNow('frost') ? 1.35 : 1) * (p.clarity && p.unhurtTime >= 8 ? 1.28 : 1);
        if (source !== 'environment')
          amount *=
            (p.overloadLens ? 1.32 : 1) *
            (p.allIn && !crit ? 0.75 : 1) *
            (1 + Math.min(3, p.furyStacks?.length || 0) * 0.1 * p.dashFury);
        if (e.type === 'boss' && source !== 'counter')
          amount *=
            (e.exposed || 0) > 0 ? 1 : e.tempo === 'recovery' ? D.balance.boss.recoveryDamageTaken : D.balance.boss.pressureDamageTaken;
        if ((e.exposed || 0) > 0 && source === 'basic' && p.classId !== 'blade') amount *= 1.25;
      }
      if (shadowContext) amount *= 0.5;
    }
    const power = amount;
    if (e.ward > 0 && !ignoreWard) {
      const absorbed = Math.min(e.ward, amount);
      e.ward -= absorbed;
      amount -= absorbed;
      if (e.ward <= 0) {
        ring(e.x, e.y, e.r + 45, C.mint, 0.35);
        burst(e.x, e.y, C.mint, 14, 160);
      }
    }
    if (e.colossus && !e.spellDone && e.hp - amount <= e.maxHp * 0.5) {
      amount = Math.max(0, e.hp - e.maxHp * 0.5);
      startFinalSpell(e);
    }
    const dealt = Math.min(Math.max(0, e.hp), Math.max(0, amount));
    if (source === 'basic' && !shadowContext && dealt > 0 && amount >= 1500 && !store.data.stats.mightyStrike) {
      store.data.stats.mightyStrike = 1;
      saveDirty = true;
      checkAchievements();
    }
    if (e.dummy && dealt > 0) run.range.hit(dealt);
    e.hp -= amount;
    if (e.dummy && e.hp <= 0) e.hp = e.maxHp;
    e.flash = 0.09;
    if (source !== 'environment' && source !== 'technique' && !shadowContext?.symmetric && dealt > 0) {
      // 同次命中的两种吸血都按回血前的生命值判断。
      const rate = D.bloodCircuitRate(p), drain = activeNow('drain');
      if (drain) drain.healed += heal(dealt * D.balance.drain.damageHeal, true, false);
      if (rate) heal(dealt * rate, true, false);
    }
    if (source !== 'technique' && !shadowContext?.symmetric) expansion.onHit(e, dealt, source);
    if (dealt > 0 && source !== 'environment' && (p.gravityCollapse || (p.meteorMark && crit)))
      tech.onHit(e, source === 'basic' && !shadowContext && crit);
    if (debt.length && e.type === 'boss' && dealt > 0) {
      debtBoss += dealt / e.maxHp;
      if (debtBoss >= 0.1 - 1e-9) clearDebt();
    }
    if (dealt > 0 && crit) sfx('critical', { pan: soundPan(e.x), priority: 2 });
    if (dealt > 0 && source === 'basic' && p.winter && rng() < 0.35) applyEnemySlow(e, 'winter', 3);
    if (dealt > 0) art.emit('hit', e.x, e.y, crit ? C.gold : e.color, Math.atan2(e.y - origin.y, e.x - origin.x));
    if (crit || source === 'dash' || (e.type === 'boss' && Math.random() < 0.12))
      label(
        e.x + (Math.random() - 0.5) * 12,
        e.y - e.r,
        Math.round(amount),
        source === 'dash' ? C.gold : crit ? C.gold : C.mint,
        crit || source === 'dash' ? 18 : 13
      );
    if (e.hp <= 0) kill(e, source);
    else if (source === 'basic' || source === 'dash') hitAccent(e, source);
    return power;
  }
  function knockback(e, origin, force) {
    if (e.type === 'turret') return;
    if (e.type === 'brute') force *= 0.25;
    if (e.type === 'boss') force *= 0.12;
    const d = dist(e, origin) || 1;
    e.kx += ((e.x - origin.x) / d) * force;
    e.ky += ((e.y - origin.y) / d) * force;
    e.stagger = Math.max(e.stagger, e.type === 'boss' ? 0 : 0.055);
  }
  function strike(
    e,
    damage,
    source = 'basic',
    force = 65,
    procs = true,
    origin = p,
    critBonus = 0,
    ignoreShield = false,
    ignoreWard = false,
    forceCrit = false
  ) {
    if (!enemyTargetable(e) || (!ignoreShield && shieldBlocks(e, origin))) return;
    if (source === 'basic' && p.weaponId === 'orbit' && p.focusReady) {
      expansion.beginAttack();
      damage *= 1 + p.attackFocusDamage;
      critBonus += p.attackFocusCrit;
      expansion.endAttack();
    }
    const crit =
      (source === 'basic' || source === 'dash') &&
      ((source === 'basic' && (forceCrit || p.attackGuaranteedCrit)) ||
        rng() <
          Math.min(
            1,
            p.crit +
              (activeNow('rage') ? 0.15 : 0) +
              critBonus +
              expansion.critBonus(e, source) +
              (source === 'basic' && p.closeCombat && dist(p, e) <= 160 ? 0.15 : 0)
          ));
    if (source === 'basic' && p.closeCombat && dist(p, e) <= 160) damage *= 1.25;
    if (p.classId === 'blade' && e.type === 'boss') {
      if (source === 'dash') damage *= D.combat.bladeDashBossBonus;
      else if (source === 'basic' || source === 'skill') damage *= 1.2;
      if ((e.exposed || 0) > 0) damage *= 1.25;
    }

    if (source === 'dash' && p.execute && e.type !== 'boss' && e.hp / e.maxHp <= p.execute) damage = Math.max(damage, e.hp + 1);
    const power = damageEnemy(e, damage * (crit ? p.critDamage : 1), source, crit, origin, ignoreShield, ignoreWard);
    if (source === 'dash' && p.dashFury) {
      if (p.furyStacks.length >= 3) p.furyStacks.shift();
      p.furyStacks.push(run.time + 2);
      p.furyTime = 2;
    }
    knockback(e, origin, force);
    burst(e.x, e.y, source === 'dash' ? C.gold : config().color, 5, 120);
    if (p.classId === 'blade') {
      if (source === 'dash') bossPoise(e, 38);
      else if (source === 'basic' && p.bladeEmpowered) bossPoise(e, 14);
      else if (source === 'skill') bossPoise(e, 20);
    }
    if (p.frost && source === 'basic') applyEnemySlow(e, 'frostHit', 2);
    if (source === 'basic' && p.battery) p.skillCd = Math.max(0, p.skillCd - 0.08);
    if (source === 'basic' && procs && p.chain && run.time >= p.chainReadyAt) {
      let from = e;
      const seen = new Set([e.id]);
      for (let i = 0; i < D.balance.mechanics.chainByHop.length; i++) {
        const t = nearest(from.x, from.y, D.balance.mechanics.chainRange, seen);
        if (!t) break;
        p.chainReadyAt = run.time + D.balance.mechanics.chainCooldown;
        beams.push({ x: from.x, y: from.y, tx: t.x, ty: t.y, life: 0.16 });
        seen.add(t.id);
        damageEnemy(
          t,
          p.damage * D.balance.mechanics.chainByHop[i] * (run.synergies.includes('storm') ? 1.25 : 1),
          'chain',
          false,
          from
        );
        from = t;
      }
    }
    return power;
  }
  function kill(e, source = 'basic') {
    if (!e.dead) clearDebt();
    // 终局经验照常入账，但击破首领后不再进入任何强化选择。
    if (!e.dead && e.type === 'boss' && run.sector === campaignLength()) {
      run.finalBossDefeated = true;
      run.upgradeQueue = [];
      pendingLevels = 0;
    }
    if (e.dead) return;
    e.dead = true;
    art.emit(e.type === 'boss' ? 'boss' : 'kill', e.x, e.y, e.color, p.angle);
    journal.onKill(e, run.sector);
    for (const ally of enemies) if (ally.wardSource === e.id) ally.ward = 0;
    run.kills++;
    run.combo = run.comboTime > 0 ? run.combo + 1 : 1;
    run.comboTime = source === 'dash' ? 5 : 3.6;
    run.bestCombo = Math.max(run.bestCombo, run.combo);
    demoKill(source);
    bank(e.type === 'boss' ? 30 : e.type === 'mini' ? 0 : e.elite ? 3 : 1);
    if (run.combo % 5 === 0) {
      sfx('combo', { pitch: Math.pow(2, Math.min(12, Math.floor(run.combo / 5)) / 12), power: 0.7 });
      bank(2);
      label(p.x, p.y - 55, `${run.combo} 连击`, C.gold, 21);
    }
    p.skillCd = Math.max(0, p.skillCd - 0.12 - p.siphon * 0.3);
    if (p.siphon) for (const slot of p.extra) slot.cd = Math.max(0, slot.cd - p.siphon * 0.3);
    shatterFX(e, source);
    heavyKillFX(e, source);
    careerFinish(e, source);
    if (source !== 'dash') {
      shake = Math.max(shake, 2.7);
    }
    if (source === 'dash') {
      run.dashKills++;
      p.dashKills++;
      p.dashCd = Math.max(0.12, p.dashCd - p.dashRefund);
      bank(1);
      bladeImpact(true);
      slashLine(e.x - 70, e.y + 42, e.x + 70, e.y - 42, C.gold, 6);
      label(e.x, e.y - 35, p.dashKills > 1 ? `${p.dashKills} 连斩` : '拔刀', C.gold, 25);
      if (allowSound('dashKill')) sfx('combo', { pitch: 1 + Math.min(8, p.dashKills) * 0.05, power: 0.8 });
    } else {
      if (source === 'trail' && run.synergies.includes('shadow')) p.dashCd = Math.max(0, p.dashCd - 0.12);
    }
    if (e.type === 'boss') {
      const xp = splitKillXP(e);
      gainXP(xp);
      label(p.x, p.y - 55, `首领能量 +${Math.round(xp * 10) / 10} XP`, C.gold, 23);
    } else {
      const xp = splitKillXP(e);
      if (p.autoCollectXP || (shadowContext?.ownerPlayer || p).soulAssimilation) gainXP(xp);
      else gems.push({ x: e.x, y: e.y, value: xp, life: 0 });
    }
    if (e.type === 'splitter') for (let i = 0; i < 4; i++) spawnEnemy('mini', e.x + rand(-20, 20), e.y + rand(-20, 20), false, false);
    if (e.type === 'boss') {
      hostile = [];
      hazards = [];
      impact(4, true);
      slowMo = 0.5;
      ring(e.x, e.y, 320, C.pink, 1);
      toast('首领信号消失');
      saveNow();
    }
    if (p.explosion) chainExplosion(e);
  }
  // Explicit depth-first stack preserves chained kill order and each explosion's original target boundary.
  function chainExplosion(source) {
    const radius = D.balance.mechanics.explosionRadius;
    impactWave(source.x, source.y, radius, C.gold, 8);
    const task = explosionPool.pop() || {};
    task.source = source;
    task.index = 0;
    task.limit = enemies.length;
    task.radiusSq = radius * radius;
    explosionStack.push(task);
    if (processingExplosions) return;
    processingExplosions = true;
    try {
      while (explosionStack.length) {
        const job = explosionStack.at(-1);
        if (job.index >= job.limit) {
          explosionStack.pop();
          job.source = null;
          explosionPool.push(job);
          continue;
        }
        const other = enemies[job.index++];
        if (!other.dead && distSq(job.source, other) < job.radiusSq)
          damageEnemy(other, p.damage * D.balance.mechanics.explosion, 'explosion', false, job.source);
      }
    } finally {
      processingExplosions = false;
      while (explosionStack.length) {
        const job = explosionStack.pop();
        job.source = null;
        explosionPool.push(job);
      }
    }
  }
  function gainXP(value) {
    run.xp += value;
    while (run.xp >= run.xpNeed) {
      run.xp -= run.xpNeed;
      run.level++;
      const recipient = shadowContext?.ownerPlayer || p;
      if (recipient.soulAssimilation) {
        if (recipient === p) heal(p.maxHp * 0.2);
        else {
          const previous = p;
          p = recipient;
          try {
            heal(p.maxHp * 0.2);
          } finally {
            p = previous;
          }
        }
      }
      run.xpNeed = Math.round(run.xpNeed * 1.12 + 4);
      queueUpgrade(run.level);
    }
  }

  // 影子快照保留冲刺结束时的构筑，其伤害在共同结算入口减半。
  function spawnRiftShadow() {
    const snapshot = riftShadowSnapshot || structuredClone(p),
      actor = {
        ...snapshot,
        ownerPlayer: p,
        x: p.x,
        y: p.y,
        shotTimer: 0.08,
        dashTime: 0,
        orbitHits: new Map(),
        drones: 0,
        companions: [],
        legacyCompanions: []
      };
    riftShadowSnapshot = null;
    riftShadow = { actor, life: 2.5 };
    ring(p.x, p.y, 48, C.violet, 0.35);
  }
  function destroyRiftShadow() {
    if (!riftShadow) return;
    const a = riftShadow.actor;
    ring(a.x, a.y, 28, C.violet, 0.2);
    burst(a.x, a.y, C.violet, 6, 75);
    riftShadow = null;
  }
  function updateRiftShadow(dt) {
    if (!riftShadow) return;
    const item = riftShadow;
    item.life -= dt;
    if (item.life <= 0) {
      riftShadow = null;
      return;
    }
    if (enemies.some(e => !e.dead && e.age >= 0.75 && distSq(e, item.actor) < (e.r + item.actor.r) ** 2)) {
      destroyRiftShadow();
      return;
    }
    shadowAttack(item.actor, dt);
  }
  let twin = null;
  function syncTwin() {
    // 通过原型读取本体的即时属性，攻击计时、弹幕和轮刃命中记录由影子独立维护。
    const a = twin.actor,
      box = arenaBounds();
    a.x = box.left + box.right - p.x;
    a.y = box.top + box.bottom - p.y;
    a.mirrorEnergy = p.mirrorEnergy;
    a.hp = p.hp;
    a.skillTime = p.skillTime;
    a.sniperEmpowered = p.sniperEmpowered;
  }
  function shadowAttack(a, dt) {
    a.dashTime = 0;
    withShadowActor(a, () => {
      if (p.mirrorBloomPending && run.time >= p.mirrorBloomPending.at) {
        fireMirrorBloom(p.mirrorBloomPending.damage, p.mirrorBloomPending.guaranteedCrit);
        p.mirrorBloomPending = null;
      }
      expansion.updatePlayerEffects(dt, false);
      updateOrbitWeapon(dt);
      const target = nearest(p.x, p.y, currentRange() + (p.classId === 'blade' ? 18 : 0), null, true);
      if (target) p.angle = Math.atan2(target.y - p.y, target.x - p.x);
      p.renderAngle = p.angle;
      p.shotTimer -= dt;
      const channeling = updateLaserChannel(dt, target);
      if (!channeling && target && p.weaponId !== 'orbit' && p.shotTimer <= 0 && !(p.classId === 'warden' && p.skillTime > 0)) {
        p.shotTimer = p.rate / attackSpeed();
        attack();
      }
    });
  }
  function avatarScale() {
    let ratio = 1;
    if (bossReveal) {
      const t = clamp(bossReveal.elapsed / D.finalWingmen.revealSeconds, 0, 1),
        ease = t * t * (3 - 2 * t);
      ratio = (1 - (1 - D.finalWingmen.visualScale) * ease) / (1 - (1 - D.finalWingmen.scale) * ease);
    } else if (run?.finalWingmen) ratio = D.finalWingmen.visualScale / D.finalWingmen.scale;
    return (p.r / D.combat.playerRadius) * ratio;
  }
  function dash(request = true) {
    if (state !== 'playing' || skillsSealed()) return;
    const judgment = enemies.find(e => !e.dead && e.ritual > 0);
    if (request && judgment && judgment.ritual > D.judgment.parryWindow + talentValue('timing')) {
      executeJudgment(judgment);
      return;
    }
    if (request) dashBuffer = 0.16;
    if ((!p.freeDash && p.dashCharges <= 0) || p.dashTime > 0) return;
    dashBuffer = 0;
    let dx = +(keys.has('KeyD') || keys.has('ArrowRight')) - +(keys.has('KeyA') || keys.has('ArrowLeft')),
      dy = +(keys.has('KeyS') || keys.has('ArrowDown')) - +(keys.has('KeyW') || keys.has('ArrowUp'));
    if (!dx && !dy) {
      dx = Math.cos(p.angle);
      dy = Math.sin(p.angle);
    }
    const d = Math.hypot(dx, dy);
    riftShadowSnapshot = p.riftShadow ? structuredClone(p) : null;
    if (p.dashBomb) dashBombs.push({ x: p.x, y: p.y, delay: 1, max: 1 });
    p.dx = dx / d;
    p.dy = dy / d;
    p.dashTravel = p.dashDistance + tech.dash();
    p.dashTime = p.dashDuration = p.dashTravel / p.dashSpeed;
    expansion.dashStart();
    const free = !!p.freeDash;
    if (free) p.freeDash = false;
    else p.dashCharges--;
    if (p.classId === 'warden' && p.mirrorDash) p.mirrorEnergy = Math.min(p.mirrorMax, p.mirrorEnergy + 1);
    p.dashCatch = p.classId === 'warden' ? 0.12 : 0;
    const perfect = preparePerfectDash();
    if (perfect && p.perfectRecast && !free) p.freeDash = true;
    tryJudgmentParry();
    if (p.dashCharges < p.dashStockMax && p.dashCd <= 0) p.dashCd = dashRecharge();
    if (perfect && p.dashCharges < p.dashStockMax)
      p.dashCd = Math.max(0, p.dashCd - D.combat.perfectDashRefund - p.perfectRefund - (p.perfectDashRelic || 0));
    p.dashHits = new Set();
    p.dashGuardHit = false;
    p.dashGuardKill = false;
    p.dashKills = 0;
    p.dashStart = { x: p.x, y: p.y };
    p.empower = 0;
    if (p.weaponId === 'sniper') p.sniperEmpowered = true;
    ring(p.x, p.y, 42, config().color, 0.2);
    art.emit('dash', p.x, p.y, config().color, Math.atan2(p.dy, p.dx));
    sfx('dash', { pitch: p.classId === 'blade' ? 1.15 : p.classId === 'warden' ? 1.3 : 1 });
  }
  function dashSegment(x1, y1, x2, y2) {
    if (p.classId === 'blade')
      for (
        let enemyIndex = 0, enemyLimit = enemies.length, e;
        enemyIndex < enemyLimit && ((e = enemies[enemyIndex]), true);
        enemyIndex++
      )
        if (!e.dead && e.age >= 0.75 && !p.dashHits.has(e.id) && segmentDistance(x1, y1, x2, y2, e.x, e.y) < e.r + p.dashWidth) {
          if (shieldBlocks(e, { x: x1, y: y1 }, true) && shieldBlocks(e, p, true)) continue;
          p.dashHits.add(e.id);
          const before = e.hp,
            beforeWard = e.ward || 0;
          const power = strike(e, dashPower() * (p.perfectSlash ? D.balance.mechanics.perfectDamage : 1), 'dash', 190, false);
          if (p.bladeArchive && (e.hp < before || e.ward < beforeWard))
            tech.rememberDash(p.dashStart, p.dx, p.dy, p.dashTravel, p.dashWidth, e, power);
          if (p.hitGuard && (e.hp < before || (e.ward || 0) < beforeWard)) {
            p.dashGuardHit = true;
            if (e.dead) p.dashGuardKill = true;
            p.invuln = Math.max(p.invuln, e.dead ? 0.18 : 0.1);
          }
          bladeImpact(e.dead);
          if (e.type === 'boss') p.dashCd = Math.max(0.3, p.dashCd - 0.35);
        }
    ghosts.push({ x: x1, y: y1, angle: Math.atan2(p.dy, p.dx), color: config().color, life: 0.32 });
  }
  function dashProgress(t) {
    t = clamp(t, 0, 1);
    return 0.3 * t + 0.7 * t * t * (3 - 2 * t);
  }
  function dashProtected() {
    if (p.dashTime <= 0) return false;
    if (p.classId === 'warden' || p.dashPerfect || p.dashPhaseGuard) return true;
    const elapsed = p.dashDuration - p.dashTime;
    return (
      dashProgress(elapsed / p.dashDuration) < 0.75 ||
      (p.dashProtectionBonus > 0 && elapsed < p.dashDuration * 0.6925934945015051 + p.dashProtectionBonus)
    );
  }
  function advanceDash(dt) {
    const x = p.x,
      y = p.y,
      before = 1 - p.dashTime / p.dashDuration;
    p.dashTime = Math.max(0, p.dashTime - dt);
    const after = 1 - p.dashTime / p.dashDuration,
      travel = (p.dashTravel ?? p.dashDistance) * (dashProgress(after) - dashProgress(before));
    p.x = clamp(p.x + p.dx * travel, 45, W - 45);
    p.y = clamp(p.y + p.dy * travel, TOP + p.r + 4, BOTTOM - p.r - 4);
    dashSegment(x, y, p.x, p.y);
    if (p.dashTime <= 0) endDash();
  }
  function updateDashBombs(dt) {
    for (const bomb of dashBombs) {
      bomb.delay -= dt;
      if (bomb.delay > 0) continue;
      impactWave(bomb.x, bomb.y, 200, C.gold, 30);
      ring(bomb.x, bomb.y, 90, '#fff1c4', 0.32);
      arcFX(bomb.x, bomb.y, 0, 200, TAU, C.gold, true);
      sfx('blast', { pan: soundPan(bomb.x), power: 0.9 });
      for (let i = 0, limit = enemies.length; i < limit; i++) {
        const e = enemies[i];
        if (!enemyTargetable(e)) continue;
        const d = dist(bomb, e);
        if (d <= 200 + e.r) strike(e, p.damage * (d <= 90 ? 2.4 : 1.2), 'blast', 240, false, bomb);
      }
    }
    compact(dashBombs, pendingBomb);
  }
  function endDash() {
    if (!p.dashStart) return;
    slashLine(p.dashStart.x, p.dashStart.y, p.x, p.y, config().color, p.classId === 'blade' ? 8 : 3);
    p.invuln = Math.max(
      p.invuln,
      (p.dashPerfect ? p.dashGrace : 0) + p.dashEndBonus + (p.dashPhaseGuard ? (p.dashPerfect ? 0.16 : 0.08) : 0)
    );
    p.shotTimer = Math.min(p.shotTimer, 0.025);
    if (p.trail) {
      const life = 2 + 2 * (p.trail - 1);
      trails.push({ x: p.dashStart.x, y: p.dashStart.y, tx: p.x, ty: p.y, life, maxLife: life, level: p.trail, tick: 0 });
    }
    if (p.dashBlast) {
      const radius = 220;
      impactWave(p.x, p.y, radius, C.mint, 18);
      for (
        let enemyIndex = 0, enemyLimit = enemies.length, e;
        enemyIndex < enemyLimit && ((e = enemies[enemyIndex]), true);
        enemyIndex++
      )
        if (distSq(e, p) < radius * radius) strike(e, p.damage * 0.5, 'blast', 140, false);
    }
    expansion.dashEnd();
    if (p.fluidMotion) p.fluidTime = 1;
    p.dashStart = null;
    resolveObstacles(p);
    if (p.mirror) {
      clearBullets(75);
      ring(p.x, p.y, 75, C.blue, 0.3);
    }
    if (p.riftShadow) spawnRiftShadow();
  }
  function chargeSkill(dt) {
    p.skillCd = Math.max(0, p.skillCd - dt);
    if (p.doubleCast && p.skillStock < 2 && p.skillCd <= 0) {
      p.skillStock++;
      if (p.skillStock < 2) p.skillCd = p.skillMax;
    }
  }
  function activeSkill() {
    if (state !== 'playing' || skillsSealed()) return;
    if (p.skillTime > 0 || (p.doubleCast ? p.skillStock <= 0 : p.skillCd > 0)) {
      skillPulse('skillStatus');
      return;
    }
    p.skillTime = p.skillDuration;
    if (p.doubleCast) p.skillStock--;
    if (!p.doubleCast || p.skillCd <= 0) p.skillCd = p.skillMax;
    p.droneTimer = 0;
    ring(p.x, p.y, p.classId === 'blade' ? 170 : 95, config().color, 0.45);
    sfx(p.classId === 'blade' ? 'rage' : p.classId === 'warden' ? 'shield' : 'drain');
    jobEffects.push({ x: p.x, y: p.y, kind: p.classId, life: 0.65, max: 0.65 });
    if (jobEffects.length > 8) jobEffects.shift();
    burst(p.x, p.y, config().color, 32, 260);
    const clearRadius = 170;
    if (p.classId === 'mage') {
      ring(p.x, p.y, clearRadius, config().color, 0.32);
      clearBullets(clearRadius);
    } else if (p.classId === 'warden') {
      p.shotTimer = p.skillDuration;
      label(p.x, p.y - 50, '折镜 · 接弹窗口', C.blue, 19);
    }
    if (p.classId === 'blade') {
      p.invuln = Math.max(p.invuln, 0.48);
      for (
        let enemyIndex = 0, enemyLimit = enemies.length, e;
        enemyIndex < enemyLimit && ((e = enemies[enemyIndex]), true);
        enemyIndex++
      )
        if (distSq(e, p) < (180 + e.r) ** 2 && visible(p, e)) strike(e, p.damage * 1.7 * p.skillPower, 'skill', 220, false);
      impact(2);
    }
    registerCast('skillStatus');
    p.shotTimer = Math.min(p.shotTimer, 0.03);
    updateHUD();
  }
  const enemyNames = {
    seeker: '追猎者',
    shooter: '棱镜炮手',
    charger: '突袭者',
    splitter: '分裂体',
    mini: '裂隙幼体',
    sniper: '狙击棱镜',
    bomber: '陨星祭司',
    turret: '锚定炮台',
    brute: '重装撞兽',
    bulwark: '背光盾卫',
    weaver: '织界者',
    resonator: '谐振体',
    warder: '护幕织者',
    boss: '裂隙首领'
  };
  const enemyBaseStats = {
    seeker: [35, 127, 12, C.pink],
    shooter: [50, 78, 16, C.violet],
    charger: [64, 102, 20, C.gold],
    splitter: [80, 110, 18, C.blue],
    mini: [20, 180, 9, C.blue],
    sniper: [48, 68, 18, C.pink],
    bomber: [72, 66, 22, '#ff9e70'],
    turret: [100, 0, 20, C.violet],
    brute: [195, 65, 35, '#ffad72'],
    bulwark: [128, 57, 22, C.blue],
    warder: [110, 52, 22, C.mint],
    weaver: [80, 45, 24, C.violet],
    resonator: [160, 50, 22, C.blue]
  };
  function spawnEnemy(type, x, y, elite = false, avoidPlayer = true) {
    if (!type || !canSpawnEnemy(type)) return null;
    const stats =
      type === 'boss'
        ? [roomConfig().bossHP || 4800, roomConfig().final ? 0 : 72, roomConfig().final ? 96 : 46, C.pink]
        : enemyBaseStats[type];
    if (x == null) {
      const point = battlefield.spawnPoint(arenaBounds(), type, stats[2] * (elite ? 1.15 : 1), p, enemies, obstacles, avoidPlayer);
      if (!point) return null;
      ({ x, y } = point);
    }
    const hp =
      stats[0] *
      (type === 'boss' ? 1 : roomConfig().hp) *
      run.route.difficulty *
      run.difficulty.hp *
      D.balance.enemies.health *
      (elite ? 1.6 : 1);
    const e = {
      id: nextId++,
      type,
      x,
      y,
      r: stats[2] * (elite ? 1.15 : 1),
      hp,
      maxHp: hp,
      speed: stats[1] * roomConfig().speed * (run.route.kind === 'fast' ? 1.15 : 1) * run.difficulty.speed * (elite ? 1.12 : 1),
      color: elite ? C.gold : stats[3],
      elite,
      timer: rand(1.2, 2),
      age: 0,
      flash: 0,
      slow: 0,
      stagger: 0,
      kx: 0,
      ky: 0,
      summon: 8,
      charge: 0,
      chargeX: 0,
      chargeY: 0,
      telegraph: 0,
      lockAngle: 0,
      locked: false,
      dead: false,
      attack: 0,
      facing: Math.atan2(p.y - y, p.x - x),
      shieldFlash: 0,
      colossus: type === 'boss' && !!roomConfig().final,
      ultimateCd: 8,
      ritual: 0,
      phase: 1
    };
    enemies.push(e);
    expansion.enemySpawn(e);
    ring(x, y, e.r * 2, e.color, 0.8);
    if (!run.seenTypes.has(type)) {
      run.seenTypes.add(type);
      const hint = {
        warder: '护幕织者：周期保护附近三名同伴，击破织者解除护幕',
        weaver: '织界者：侧移避开蓄力射线',
        resonator: '谐振体：震波靠近时空格穿越',
        turret: '锚定炮台：固定射击，注意扇形弹幕',
        brute: '重装撞兽：金线锁定后侧向闪避',
        bulwark: '背光盾卫：正面免伤，冲刺绕到金色背缝'
      }[type];
      if (hint) toast(hint);
    }
    return e;
  }
  function shootEnemy(e, a, speed = 270, radius = 5, damage = 14, cap = e.colossus || e.spellTime > 0 ? D.finalSpell.cap : 600) {
    if (hostile.length >= cap) return;
    hostile.push({
      x: e.x,
      y: e.y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      r: radius,
      life: 7,
      color: e.colossus ? '#ff8aa9' : '#ff907e',
      damage: damage * run.difficulty.damage * (e.elite ? 1.15 : 1),
      cause: enemyNames[e.type] + '弹幕'
    });
  }
  function hazard(x, y, r, delay = 1, damage = 24, cause = '陨星轰击') {
    hazards.push({
      x: clamp(x, 50, W - 50),
      y: clamp(y, TOP + 20, BOTTOM - 20),
      r,
      delay,
      max: delay,
      life: 0.3,
      damage: damage * run.difficulty.damage,
      cause,
      hit: false
    });
  }
  function resolveObstacles(entity) {
    for (const o of obstacles) {
      const dx = entity.x - o.x,
        dy = entity.y - o.y,
        d = Math.hypot(dx, dy),
        min = entity.r + o.r;
      if (d < min) {
        entity.x = o.x + (d ? dx / d : 1) * min;
        entity.y = o.y + (d ? dy / d : 0) * min;
      }
    }
  }
  function bossBarrageGap(e) {
    e.barrageGap =
      e.barrageGap === undefined
        ? rand(Math.PI * 0.15, Math.PI * 0.85)
        : clamp(e.barrageGap + rand(-D.barrage.gapTurn, D.barrage.gapTurn), Math.PI * 0.15, Math.PI * 0.85);
    return e.barrageGap;
  }
  function bossAttack(e, angle) {
    e.volleyAt = visualTime;
    e.attack++;
    const enraged = e.hp < e.maxHp * 0.5,
      mode = e.attack % 4;
    if (mode === 0) {
      const n = D.barrage.firstRing,
        phase = e.attack * D.barrage.firstTurn,
        gap = bossBarrageGap(e);
      for (let i = 0; i < n; i++)
        if (Math.abs(Math.atan2(Math.sin((i * TAU) / n + phase - gap), Math.cos((i * TAU) / n + phase - gap))) > TAU / n)
          shootEnemy(e, (i * TAU) / n + phase, enraged ? 265 : 220, 6, 18);
      ring(e.x, e.y, 110, C.pink, 0.45);
    } else if (mode === 1) {
      for (let i = -2; i <= 2; i++) shootEnemy(e, angle + i * 0.19, 315, 6, 19);
      if (run.sector === 6) for (let i = -1; i <= 1; i++) shootEnemy(e, angle + Math.PI + i * 0.2, 245, 5, 16);
    } else if (mode === 2) {
      hazard(p.x, p.y, 80, 1.05, 27, '首领星陨');
      for (let i = 0; i < (roomConfig().final ? 4 : 2); i++) {
        const a = (i * TAU) / 4 + e.attack;
        hazard(p.x + Math.cos(a) * 150, p.y + Math.sin(a) * 140, 68, 1.2, 25, '首领星陨');
      }
    } else {
      e.telegraph = 0.8;
      e.chargeX = Math.cos(angle);
      e.chargeY = Math.sin(angle);
      e.lockAngle = angle;
      e.chargePending = true;
    }
    for (let i = 0; i < D.barrage.petals; i++)
      shootEnemy(e, (i * TAU) / D.barrage.petals + e.attack * D.barrage.petalTurn, 115, 5, 13);
    e.timer = enraged ? 1.15 : 1.55;
  }
  function startKeeperTeleport(e) {
    const a = rand(0, TAU),
      distance = rand(145, 205),
      x = clamp(p.x + Math.cos(a) * distance, 45 + e.r, W - 45 - e.r),
      y = clamp(p.y + Math.sin(a) * distance, TOP + e.r + 8, BOTTOM - e.r - 8);
    e.keeperTeleport = { x, y, time: 0.95 };
    e.charge = 0;
    e.telegraph = 0;
    e.chargePending = false;
    e.kx = e.ky = 0;
    ring(e.x, e.y, e.r + 18, C.violet, 0.35);
    sfx('warning', { power: 0.6, priority: 2 });
  }
  function updateKeeperTeleport(e, dt) {
    const t = e.keeperTeleport;
    t.time -= dt;
    if (t.time > 0) return;
    e.x = t.x;
    e.y = t.y;
    e.keeperTeleport = null;
    e.timer = 0.7;
    e.keeperSpecialCd = 7;
    ring(e.x, e.y, e.r + 25, C.pink, 0.4);
    burst(e.x, e.y, C.violet, 12, 120);
  }
  function updateEnemies(dt) {
    for (
      let enemyIndex = 0, enemyLimit = enemies.length, e;
      enemyIndex < enemyLimit && ((e = enemies[enemyIndex]), true);
      enemyIndex++
    ) {
      if (e.dead) continue;
      if ((e.stun || 0) > 0) {
        e.stun = Math.max(0, e.stun - dt);
        e.age += dt;
        continue;
      }
      if (e.ward > 0) {
        e.wardTime -= dt;
        if (e.wardTime <= 0 || !enemies.some(s => s.id === e.wardSource && !s.dead)) e.ward = 0;
      }
      e.age += dt;
      e.flash = Math.max(0, e.flash - dt);
      e.slow = Math.max(0, e.slow - dt);
      e.frozen = Math.max(0, (e.frozen || 0) - dt);
      e.stagger = Math.max(0, e.stagger - dt);
      e.shieldFlash = Math.max(0, (e.shieldFlash || 0) - dt);
      if (e.age < 0.8) continue;
      if (e.dummy || enemyIsFrozen(e)) continue;
      if (e.type === 'weaver' || e.type === 'resonator' || e.type === 'warder') {
        updateCaster(e, dt);
        continue;
      }
      if (e.colossus) {
        updateColossus(e, dt);
        if (state !== 'playing') return;
        continue;
      }
      if (e.type === 'boss' && e.keeperTeleport) {
        updateKeeperTeleport(e, dt);
        continue;
      }
      if ((e.exposed || 0) > 0) {
        e.exposed = Math.max(0, e.exposed - dt);
        continue;
      }
      const aim = tech.aim(e),
        dx = aim.x - e.x,
        dy = aim.y - e.y,
        d = Math.hypot(dx, dy) || 1,
        angle = Math.atan2(dy, dx);
      let speed = e.speed * (1 - enemySlowAmount(e));
      e.timer -= dt;
      if (e.telegraph > 0) {
        e.telegraph -= dt;
        speed = 0;
        if (e.telegraph <= 0 && e.chargePending) {
          e.chargePending = false;
          e.charge = e.type === 'boss' ? 0.57 : e.type === 'brute' ? 0.65 : 0.48;
        }
      }
      if (e.charge > 0) {
        e.charge -= dt;
        const oldX = e.x,
          oldY = e.y,
          chargeSpeed = (e.type === 'boss' ? 590 : e.type === 'brute' ? 520 : 610) * (1 - enemySlowAmount(e));
        e.x += e.chargeX * chargeSpeed * dt;
        e.y += e.chargeY * chargeSpeed * dt;
        speed = 0;
        if (riftShadow && segmentDistance(oldX, oldY, e.x, e.y, riftShadow.actor.x, riftShadow.actor.y) < e.r + riftShadow.actor.r)
          destroyRiftShadow();
        if (segmentDistance(oldX, oldY, e.x, e.y, p.x, p.y) < e.r + p.r)
          damagePlayer((e.type === 'boss' || e.type === 'brute' ? 30 : 24) * run.difficulty.damage, '突进碾压');
      }
      if (e.type === 'bulwark') {
        const turn = Math.atan2(Math.sin(angle - e.facing), Math.cos(angle - e.facing));
        e.facing += clamp(turn, -0.65 * dt, 0.65 * dt);
        if (e.timer <= 0) {
          shootEnemy(e, e.facing, 180, 5, 15);
          e.timer = 2.8;
        }
      } else if (e.type === 'turret') {
        speed = 0;
        e.kx = e.ky = 0;
        if (e.timer <= 0) {
          for (let i = -2; i <= 2; i++) shootEnemy(e, angle + i * 0.21, 190, 5, 15);
          e.timer = 2.25;
        }
      } else if (e.type === 'shooter') {
        speed *= d < 180 ? -0.35 : d < 330 ? 0 : 1;
        if (e.timer <= 0) {
          const lead = Math.atan2(aim.y + (aim.lastMoveY || 0) * 0.24 - e.y, aim.x + (aim.lastMoveX || 0) * 0.24 - e.x);
          for (let i = -1; i <= 1; i++) shootEnemy(e, lead + i * 0.16, 260 + run.sector * 9, 5, 14);
          e.timer = 1.9 - run.sector * 0.055;
        }
      } else if (e.type === 'sniper') {
        speed *= d < 220 ? -0.3 : d < 510 ? 0 : 1;
        if (e.timer < 0.85 && !e.locked) {
          e.lockAngle = angle;
          e.locked = true;
        }
        if (e.locked) speed = 0;
        if (e.timer <= 0) {
          shootEnemy(e, e.lockAngle, 570, 5, 24);
          e.timer = 2.8;
          e.locked = false;
        }
      } else if (e.type === 'bomber') {
        speed *= d < 250 ? -0.2 : d < 400 ? 0 : 1;
        if (e.timer <= 0) {
          hazard(aim.x + (aim.lastMoveX || 0) * 0.28, aim.y + (aim.lastMoveY || 0) * 0.28, 68, 0.95, 24);
          e.timer = 2.55;
        }
      } else if (e.type === 'charger' || e.type === 'brute') {
        if (e.timer <= 0 && e.charge <= 0 && e.telegraph <= 0) {
          e.telegraph = e.type === 'brute' ? 0.95 : 0.65;
          e.chargePending = true;
          e.chargeX = dx / d;
          e.chargeY = dy / d;
          e.lockAngle = angle;
          e.timer = 2.65;
          speed = 0;
        }
      } else if (e.type === 'boss') {
        if (!updateBossTempo(e, dt)) {
          e.sweep = null;
          e.keeperPattern = null;
          continue;
        }
        if (e.keeperPattern) {
          e.keeperPattern.time += dt;
          advanceBossPattern(e, e.keeperPattern, dt);
          if (e.keeperPattern.time >= 4) {
            e.keeperPattern = null;
            e.keeperSpecialCd = 7;
            e.timer = 0.7;
          }
          continue;
        }
        e.keeperSpecialCd = (e.keeperSpecialCd ?? 6) - dt;
        if (e.keeperSpecialCd <= 0 && e.charge <= 0 && e.telegraph <= 0) {
          if (rng() < 0.5) startKeeperTeleport(e);
          else {
            e.keeperPattern = { pattern: 'crossfire', time: 0, tick: 0, burst: 0 };
            e.sweep = null;
          }
          continue;
        }
        updateBossSweep(e, dt);
        speed *= d < 190 ? -0.15 : 1;
        e.summon -= dt;
        if (e.timer <= 0 && e.telegraph <= 0 && e.charge <= 0) bossAttack(e, angle);
      }
      if (e.stagger > 0) speed = 0;
      // Tangential steering around cover prevents melee enemies getting stuck behind it.
      let vx = (dx / d) * speed,
        vy = (dy / d) * speed;
      if (e.speed > 0 && e.charge <= 0 && e.telegraph <= 0)
        for (const o of obstacles) {
          const aheadX = e.x + (dx / d) * 45 - o.x,
            aheadY = e.y + (dy / d) * 45 - o.y;
          if (aheadX * aheadX + aheadY * aheadY < (o.r + e.r + 9) ** 2) {
            const side = (e.id % 2) * 2 - 1;
            vx += (-dy / d) * e.speed * side;
            vy += (dx / d) * e.speed * side;
            break;
          }
        }
      if (e.type !== 'turret')
        for (const other of enemies) {
          if (other === e || other.dead) continue;
          const min = e.r + other.r + 4,
            dx = e.x - other.x,
            dy = e.y - other.y;
          if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
          const gap = Math.sqrt(dx * dx + dy * dy);
          if (gap > 0 && gap < min) {
            vx += ((e.x - other.x) / gap) * (min - gap) * 3;
            vy += ((e.y - other.y) / gap) * (min - gap) * 3;
          }
        }
      moveEnemy(e, vx, vy, dt);
      if (e.type !== 'boss') resolveObstacles(e);
      e.x = clamp(e.x, 35 + e.r, W - 35 - e.r);
      e.y = clamp(e.y, TOP + e.r + 4, BOTTOM - e.r - 4);
      if (dist(e, p) < e.r + p.r)
        damagePlayer((e.type === 'boss' ? 28 : e.type === 'mini' ? 12 : 17) * run.difficulty.damage, enemyNames[e.type] + '接触');
      if (state !== 'playing') return;
    }
  }
  function updateTimeStop(dt) {
    timeStopRemaining = Math.max(0, timeStopRemaining - dt);
    chargeSkill(dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    for (const slot of p.extra) slot.cd = Math.max(0, slot.cd - dt);
    if (p.dashTime <= 0 && p.dashCharges < p.dashStockMax && p.dashCd <= 0) {
      p.dashCharges++;
      p.dashCd = p.dashCharges < p.dashStockMax ? dashRecharge() : 0;
      skillPulse('dashStatus');
    }
    syncMovementKeys();
    let mx = +(keys.has('KeyD') || keys.has('ArrowRight')) - +(keys.has('KeyA') || keys.has('ArrowLeft')),
      my = +(keys.has('KeyS') || keys.has('ArrowDown')) - +(keys.has('KeyW') || keys.has('ArrowUp'));
    const length = Math.hypot(mx, my) || 1;
    updateMovement(mx / length, my / length, dt);
    if (p.gravitySlingshot && p.dashTime <= 0) {
      p.x += p.kickX * dt;
      p.y += p.kickY * dt;
      p.kickX *= Math.exp(-12 * dt);
      p.kickY *= Math.exp(-12 * dt);
    }
    if (p.dashTime > 0) advanceDash(dt);
    else {
      p.x = clamp(p.x + p.lastMoveX * dt, 45, W - 45);
      p.y = clamp(p.y + p.lastMoveY * dt, TOP + p.r + 4, BOTTOM - p.r - 4);
      resolveObstacles(p);
    }
    constrainBattlefield();
    const target = nearest(p.x, p.y, currentRange() + (p.classId === 'blade' ? 18 : 0), null, true);
    if (target) p.angle = Math.atan2(target.y - p.y, target.x - p.x);
    p.renderAngle = p.angle;
    for (const [id, until] of p.orbitHits) p.orbitHits.set(id, until - dt);
    if (p.innerTrack) for (const [id, until] of p.innerTrack.orbitHits) p.innerTrack.orbitHits.set(id, until - dt);
    if (p.outerTrack) for (const [id, until] of p.outerTrack.orbitHits) p.outerTrack.orbitHits.set(id, until - dt);
    updateOrbitWeapon(dt);
    p.shotTimer -= dt;
    const channeling = updateLaserChannel(dt, target);
    if (
      !channeling &&
      p.shotTimer <= 0 &&
      p.weaponId !== 'orbit' &&
      p.dashTime <= 0 &&
      !(p.classId === 'warden' && p.skillTime > 0) &&
      target
    ) {
      p.shotTimer = p.rate / attackSpeed();
      attack();
    }
    if (p.mirrorBloomPending) {
      p.mirrorBloomPending.stopDelay = (p.mirrorBloomPending.stopDelay ?? 0.18) - dt;
      if (p.mirrorBloomPending.stopDelay <= 0) {
        fireMirrorBloom(p.mirrorBloomPending.damage, p.mirrorBloomPending.guaranteedCrit);
        p.mirrorBloomPending = null;
      }
    }
    updateProjectiles(dt, true);
    if (hudTimer <= 0) {
      hudTimer = 0.05;
      updateHUD();
    } else hudTimer -= dt;
  }
  function update(dt) {
    if (state !== 'playing') return;
    if (run.range) {
      run.range.tick(dt);
      if (rangePlan?.mode === 'moving') RiftRange.move(enemies, run.time);
      if (run.time >= run.nextDemoAttack && enemies[0]) {
        addEnemyZone(enemies[0], run.effectTest);
        run.nextDemoAttack = run.time + 3.8;
      }
    }
    if (timeStopRemaining > 0) {
      updateTimeStop(dt);
      return;
    }
    syncMovementKeys();
    run.time += dt;
    run.roomTime += dt;
    if (debt.length) {
      tickDebt(dt);
      if (state !== 'playing') return;
    }
    tech.update(dt);
    if (state !== 'playing') return;
    p.unhurtTime = (p.unhurtTime || 0) + dt;
    for (const key of ['fluidTime', 'orbitChargeTime', 'lastLightShieldTime'])
      p[key] = Math.max(0, (p[key] || 0) - dt);
    battlefield.update(dt);
    run.comboTime = Math.max(0, run.comboTime - dt);
    if (!run.comboTime) run.combo = 0;
    chargeSkill(Math.max(0, dt - p.skillTime));
    p.dashCd = Math.max(0, p.dashCd - Math.max(0, dt - p.dashTime));
    for (const k of ['invuln', 'skillTime']) p[k] = Math.max(0, p[k] - dt);
    p.recoil = Math.max(0, p.recoil - dt * 9);
    updateOrbitWeapon(dt);
    updateDemo(dt);
    updateEvolution(dt);
    updateAnomaly(dt);
    if (state !== 'playing') return;
    if (dashBuffer > 0) {
      dashBuffer = Math.max(0, dashBuffer - dt);
      if (p.freeDash || p.dashCharges > 0) dash(false);
    }
    let mx = +(keys.has('KeyD') || keys.has('ArrowRight')) - +(keys.has('KeyA') || keys.has('ArrowLeft')),
      my = +(keys.has('KeyS') || keys.has('ArrowDown')) - +(keys.has('KeyW') || keys.has('ArrowUp'));
    const length = Math.hypot(mx, my) || 1;
    expansion.update(dt, !!(mx || my));
    if (state !== 'playing') return;
    updateMovement(mx / length, my / length, dt);
    if (p.gravitySlingshot && p.dashTime <= 0) {
      p.x += p.kickX * dt;
      p.y += p.kickY * dt;
      p.kickX *= Math.exp(-12 * dt);
      p.kickY *= Math.exp(-12 * dt);
    }
    if (p.dashTime > 0) advanceDash(dt);
    else {
      p.x += p.lastMoveX * dt;
      p.y += p.lastMoveY * dt;
      resolveObstacles(p);
    }
    p.x = clamp(p.x, 45, W - 45);
    p.y = clamp(p.y, TOP + p.r + 4, BOTTOM - p.r - 4);
    if (p.sheathedDraw) {
      p.drawIdle += dt;
      p.drawReady = p.drawIdle >= 1.5;
    }
    const target = nearest(p.x, p.y, currentRange() + (p.drawReady ? 120 : p.classId === 'blade' ? 18 : 0), null, true);
    tech.reserve(target, dt);
    p.angle = target ? Math.atan2(target.y - p.y, target.x - p.x) : p.angle;
    p.renderAngle += Math.atan2(Math.sin(p.angle - p.renderAngle), Math.cos(p.angle - p.renderAngle)) * (1 - Math.exp(-24 * dt));
    p.shotTimer -= dt;
    const channeling = updateLaserChannel(dt, target);
    if (
      !channeling &&
      p.shotTimer <= 0 &&
      p.weaponId !== 'orbit' &&
      p.dashTime <= 0 &&
      !(p.classId === 'warden' && p.skillTime > 0) &&
      target
    ) {
      p.shotTimer = p.rate / attackSpeed();
      attack();
    }
    updateRiftShadow(dt);
    if (twin) {
      if (twin.end <= run.time) twin = null;
      else {
        syncTwin();
        shadowAttack(twin.actor, dt);
      }
    }
    updateFinalWingmen(dt);
    if (p.regen) {
      if (target && p.dashTime <= 0 && !(p.classId === 'warden' && p.skillTime > 0)) {
        p.regenTimer += dt;
        if (p.regenTimer >= 6) {
          p.regenTimer -= 6;
          heal(p.regen * 3);
        }
      } else p.regenTimer = 0;
    }
    run.spawnTimer -= dt;
    if (run.spawned < run.quota && run.spawnTimer <= 0) {
      const cfg = roomConfig(),
        count = Math.min(run.quota - run.spawned, cfg.batch);
      for (let i = 0; i < count; i++) {
        const type = selectEnemyType(cfg.types);
        if (!type) break;
        if (spawnEnemy(type, undefined, undefined, rollElite())) run.spawned++;
      }
      run.spawnTimer = waveInterval();
    }
    if (isBossRoom(run.sector) && run.spawned >= run.quota && !run.bossSpawned) {
      run.bossSpawned = true;
      spawnEnemy('boss', W / 2, TOP + (roomConfig().final ? 120 : 65));
      toast(roomConfig().final ? '终焉巨像 · 青色信号时空格盾反' : '裂隙看守 · 首领降临');
    }
    updateDashBombs(dt);
    constrainBattlefield();
    updateEnemies(dt);
    if (state !== 'playing') return;
    constrainBattlefield();
    updateEnemyZones(dt);
    if (state !== 'playing') return;
    if (p.dashTime <= 0 && perfectThreat()) p.lastThreat = run.time;
    updateProjectiles(dt);
    if (state !== 'playing') return;
    for (const h of hazards) {
      h.delay -= dt;
      if (h.delay <= 0) {
        h.life -= dt;
        if (!h.hit) {
          h.hit = true;
          ring(h.x, h.y, h.r, C.pink, 0.3);
          burst(h.x, h.y, C.pink, 20, 170);
        }
        if (riftShadow && h.life > 0.1 && dist(riftShadow.actor, h) < h.r + riftShadow.actor.r) destroyRiftShadow();
        if (dist(p, h) < h.r + p.r && h.life > 0.1) damagePlayer(h.damage, h.cause);
        if (state !== 'playing') return;
      }
    }
    compact(hazards, alive);
    for (const t of trails) {
      t.life -= dt;
      t.tick -= dt;
      if (t.tick <= 0) {
        t.tick = 0.2;
        for (
          let enemyIndex = 0, enemyLimit = enemies.length, e;
          enemyIndex < enemyLimit && ((e = enemies[enemyIndex]), true);
          enemyIndex++
        )
          if (!e.dead && segmentDistance(t.x, t.y, t.tx, t.ty, e.x, e.y) < e.r + 21)
            damageEnemy(e, p.damage * (0.4 + 0.3 * (p.trail - 1)) * 0.2, 'trail');
      }
    }
    compact(trails, alive);
    {
      let write = 0;
      for (const e of enemies) if (!e.dead) enemies[write++] = e;
      enemies.length = write;
    }
    for (const g of gems) {
      g.life += dt;
      const d = dist(g, p);
      if (d < p.magnet) {
        const step = Math.min(d, (260 + (1 - d / p.magnet) * 540) * dt);
        g.x += ((p.x - g.x) / (d || 1)) * step;
        g.y += ((p.y - g.y) / (d || 1)) * step;
      }
      if (p.autoCollectXP || distSq(g, p) < 400) {
        gainXP(g.value);
        g.taken = true;
        burst(g.x, g.y, C.mint, 3, 40);
        if (allowSound('pickup', 24)) sfx('pickup', { priority: 0, pitch: 1 + (run.level % 5) * 0.025 });
      }
    }
    compact(gems, unclaimed);
    journal.update(dt, p);
    if (pendingLevels > 0) {
      upgradeScreen();
      return;
    }
    if (run.spawned >= run.quota && enemies.length === 0) {
      run.clearWait += dt;
      if (run.clearWait > 0.9) {
        if (!run.roomCleared) {
          run.roomCleared = true;
          journal.recover();
          run.cleared++;
          demoRoomClear();
          collectRoomXP();
          awardRoomXP();
          hostile = [];
          hazards = [];
          bank(12 + (run.perfect ? 8 : 0) + (run.route.kind === 'rich' ? 10 : 0));
          if (
            run.route.kind === 'elite' &&
            run.sector < campaignLength() &&
            !(run.developerTest && run.developerSector === run.sector)
          )
            queueUpgrade(run.level, 'basic', '精英奖励');
          saveNow();
        }
        if (pendingLevels > 0) {
          upgradeScreen();
          return;
        }
        if (run.sector === campaignLength() || (run.developerTest && run.developerSector === run.sector)) finish(true);
        else if ([3, 6, 8].includes(run.sector) && !run.relicOffered) relicScreen();
        else routeScreen();
      }
    }
    hudTimer -= dt;
    if (hudTimer <= 0) {
      hudTimer = 0.05;
      updateHUD();
    }
  }
  function updateHUD() {
    $('pauseBtn').textContent = '\u6682\u505c ' + bindingLabel('pause');
    const controls = document.querySelector?.('.combat-controls');
    if (controls)
      controls.textContent =
        [bindingLabel('up'), bindingLabel('left'), bindingLabel('down'), bindingLabel('right')].join(' / ') +
        ' \u79fb\u52a8 \u00b7 ' +
        bindingLabel('build') +
        ' \u6784\u7b51';
    evolutionHUD();
    $('healthFill').style.width = `${(p.hp / p.maxHp) * 100}%`;
    const pending = debt.length ? debt.reduce((sum, d) => sum + (d.amount * d.left) / 4, 0) : 0;
    $('healthText').textContent = `${Math.ceil(p.hp)} / ${Math.ceil(p.maxHp)}` + (pending > 0 ? '  −' + Math.ceil(pending) : '');
    $('healthFill').style.backgroundImage =
      pending > 0 ? 'linear-gradient(to left,#ff995c ' + Math.min(100, (pending / Math.max(1, p.hp)) * 100) + '%,transparent 0)' : '';
    $('xpFill').style.width = `${(run.xp / run.xpNeed) * 100}%`;
    $('xpText').textContent =
      `LV ${run.level} \u00b7 XP ${Math.round(run.xp * 10) / 10} / ${run.xpNeed} \u00b7 ${D.poolName(D.poolForLevel(run.level + 1))}`;
    $('kills').textContent = String(run.kills).padStart(3, '0');
    abilityHUD(
      'dashStatus',
      bindingLabel('dash'),
      p.classId === 'blade' ? '⟋' : '↗',
      p.classId === 'blade' ? '拔刀冲刺' : '相位闪避',
      p.dashCd,
      dashRecharge(),
      p.dashTime,
      p.dashDuration,
      p.dashCharges + Number(!!p.freeDash)
    );
    abilityHUD(
      'skillStatus',
      bindingLabel('skill'),
      config().icon,
      config().skill,
      p.skillCd,
      p.skillMax,
      p.skillTime,
      p.skillDuration,
      p.doubleCast ? p.skillStock : null
    );
    p.extra.forEach((slot, i) => {
      const def = D.byId(D.actives, slot.id);
      abilityHUD('extra' + i, bindingLabel('extra' + i), def.icon, def.name, slot.cd, extraCooldown(def), slot.time, slot.totalTime);
      if (slot.id === 'drain' && slot.time > 0)
        $('extra' + i).querySelector('.skill-secondary').textContent =
          `已治疗 ${Math.round(slot.healed)} · 下次 ${slot.cd.toFixed(1)}s`;
    });
    const rank = run.combo >= 18 ? 'S' : run.combo >= 10 ? 'A' : run.combo >= 5 ? 'B' : 'C';
    $('comboHud').innerHTML =
      run.combo > 1
        ? `<strong>${rank}</strong><span>${run.combo} 连击<i style="width:${clamp((run.comboTime / 5) * 100, 0, 100)}%"></i></span>`
        : '';
    const boss = enemies.find(e => e.type === 'boss' && !e.dead);
    $('bossBar').classList.toggle('hidden', !boss);
    if (boss) {
      const hpRatio = clamp(boss.hp / boss.maxHp, 0, 1),
        barRatio = boss.colossus
          ? boss.spellTime > 0
            ? Math.min(1, (boss.spellElapsed || 0) / 1.2)
            : boss.spellDone
              ? hpRatio * 2
              : Math.max(0, hpRatio * 2 - 1)
          : hpRatio;
      $('bossFill').style.width = `${clamp(barRatio, 0, 1) * 100}%`;
      $('bossName').textContent =
        (roomConfig().final ? '裂 隙 巨 像' : '裂 隙 看 守') +
        ' · ' +
        bossTempoText(boss) +
        (!boss.colossus && boss.hp < boss.maxHp * 0.5 ? ' / 暴走' : '') +
        (p.classId === 'blade'
          ? (boss.exposed || 0) > 0
            ? ' · 破势 ' + boss.exposed.toFixed(1) + 's'
            : ' · 破势 ' + Math.floor(boss.poise || 0) + '%'
          : '');
    }
    if (run.range) RiftRange.readout(run.range);
    $('objective').textContent = boss
      ? boss.tempo === 'recovery'
        ? '过载窗口 · 集中输出'
        : `弹幕压制 · 护甲减伤 ${Math.round((1 - D.balance.boss.pressureDamageTaken) * 100)}%`
      : run.spawned < run.quota
        ? `信号涌入 ${Math.round((run.spawned / run.quota) * 100)}% · 敌影 ${enemies.length}`
        : `清除剩余信号 · ${enemies.length}`;
    $('soundBtn').textContent = `声音：${store.data.settings.sound ? '开' : '关'}`;
  }
  let frameFailures = 0,
    lastFrameFailure = -Infinity;
  const crashReports = [];
  function exportCrashReport() {
    let reports = crashReports;
    try {
      if (!reports.length) reports = JSON.parse(localStorage.getItem('neon-rift-diagnostic') || '[]');
    } catch (_) {}
    const blob = new Blob([JSON.stringify(reports, null, 2)], { type: 'application/json' }),
      url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = 'neon-rift-diagnostic.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function recoverFrame(error, phase) {
    const now = performance.now();
    frameFailures = now - lastFrameFailure < 3000 ? frameFailures + 1 : 1;
    lastFrameFailure = now;
    const report = {
      at: new Date().toISOString(),
      phase,
      message: String(error?.message || error),
      stack: String(error?.stack || ''),
      state,
      seed: run?.seed,
      sector: run?.sector,
      classId: p?.classId,
      skillTime: p?.skillTime,
      skillCd: p?.skillCd,
      mirrorEnergy: p?.mirrorEnergy,
      modules: run?.modules,
      upgrades: run?.upgrades,
      counts: { enemies: enemies.length, bullets: bullets.length, hostile: hostile.length, particles: particles.length }
    };
    crashReports.push(report);
    if (crashReports.length > 8) crashReports.shift();
    console.error('[Neon Rift frame recovery]', report);
    try {
      localStorage.setItem('neon-rift-diagnostic', JSON.stringify(crashReports));
    } catch (_) {}
    // Reset drawing state too: an exception can leave unmatched canvas save()/clip()/transform().
    particles = [];
    rings = [];
    beams = [];
    texts = [];
    slashes = [];
    ghosts = [];
    scars = [];
    deathEchoes = [];
    shake = slowMo = screenFlash = judgmentFlash = parryFlash = hitTint = 0;
    perfectTime = 0;
    finishMarks = [];
    laserRays = [];
    enemyZones = [];
    resize();
    if (phase === 'render' && frameFailures === 1) return;
    state = 'fault';
    keys.clear();
    dashBuffer = 0;
    choiceHandler = null;
    resetTransition();
    $('threatCue').classList.add('hidden');
    saveNow();
    $('overlay').innerHTML =
      `<div class="modal"><div class="eyebrow">RECOVERABLE INTERRUPT</div><h2>战斗已安全暂停</h2><p>遇到运行异常，局外进度已保留。诊断记录包含出错位置，可用于定位原因。</p><p>${escapeHtml(report.message)}</p><div class="modal-actions"><button class="primary" id="recoverBtn">继续本局</button><button class="secondary" id="reportBtn">导出诊断记录</button><button class="secondary" id="recoverHome">返回整备</button></div></div>`;
    $('recoverBtn').onclick = () => {
      state = 'playing';
      keys.clear();
      lastTime = performance.now();
      $('overlay').innerHTML = '';
    };
    $('reportBtn').onclick = exportCrashReport;
    $('recoverHome').onclick = menu;
  }
  function advanceFrame(time) {
    const dt = Math.min((time - lastTime) / 1000 || 0, 0.08);
    lastTime = time;
    visualTime += dt;
    saveTimer += dt;
    journal.effects(dt);
    soundscape.update(dt, null, {
      sound: store.data.settings.sound,
      state,
      boss: !!run && isBossRoom(run.sector),
      sector: run?.sector || 1,
      dance: !!enemies.find(e => !e.dead && e.spellTime > 0),
      route: run?.route?.kind,
      health: p ? p.hp / p.maxHp : 1
    });
    if (saveDirty && saveTimer > 0.7) {
      saveTimer = 0;
      saveNow();
    }
    if (state === 'intro') {
      updateRoomIntro(dt);
      return;
    }
    if (state === 'boss-reveal') {
      updateFinalReveal(dt);
      return;
    }
    if (state === 'playing') {
      advanceCompressionClock(dt);
      perfectTime = Math.max(0, perfectTime - dt);
      slowMo = Math.max(0, slowMo - dt);
      // Advance on EVERY display frame, including slow motion. Subdivide only for collision stability.
      const simDt = Math.min(dt, 1 / 40) * combatTimeScale();
      const steps = Math.min(3, Math.max(1, Math.ceil(simDt / (1 / 120)))),
        step = simDt / steps;
      batchingAchievements = true;
      try {
        for (let i = 0; i < steps && state === 'playing'; i++) update(step);
      } finally {
        batchingAchievements = false;
        if (achievementsDirty) checkAchievements(true);
      }
      // 反馈按真实时间消退，慢镜头期间也不会堆积成静止的特效墙。
      updateEffects(dt);
    } else {
      if (state === 'upgrade' || state === 'upgrade-exit') updateEffects(dt * 0.5);
    }
  }
  let lastRenderTime = -Infinity,
    lastRenderState = '';
  function frame(time) {
    // Always register the successor before update/render so one exception cannot kill the loop.
    requestAnimationFrame(frame);
    if (endless) { endless.frame(time); return; }
    const frameStart = performance.now();
    art.setCost(frameCost);
    try {
      advanceFrame(time);
    } catch (error) {
      recoverFrame(error, 'update');
      return;
    }
    // UI still responds through the DOM. Freeze paused/read-only scenes and cap other menus.
    const smoothHome = state === 'menu' && ui?.page === 'home';
    if (
      state === lastRenderState &&
      (['codex', 'paused'].includes(state) ||
        (!['playing', 'boss-reveal'].includes(state) && !smoothHome && time - lastRenderTime < 1000 / 30))
    )
      return;
    try {
      render();
    } catch (error) {
      recoverFrame(error, 'render');
    }
    lastRenderTime = time;
    lastRenderState = state;
    if (state === 'playing' && run.effectTest) RiftRange.sampleFrame(time);
    frameCost = frameCost * 0.9 + (performance.now() - frameStart) * 0.1;
  }
  // 切换关卡、靶场或影子攻击时会替换对象。通过访问器获取当前引用。
  const live = {
    get tech() {
      return tech;
    },
    get twin() {
      return twin;
    },
    get enemies() {
      return enemies;
    },
    get obstacles() {
      return obstacles;
    },
    get p() {
      return p;
    },
    set p(value) {
      p = value;
    },
    get run() {
      return run;
    },
    get bullets() {
      return bullets;
    },
    get hostile() {
      return hostile;
    },
    get particles() {
      return particles;
    },
    get rings() {
      return rings;
    },
    get beams() {
      return beams;
    },
    get texts() {
      return texts;
    },
    get slashes() {
      return slashes;
    },
    get ghosts() {
      return ghosts;
    },
    get scars() {
      return scars;
    },
    get jobEffects() {
      return jobEffects;
    },
    get shake() {
      return shake;
    },
    set shake(value) {
      shake = value;
    },
    get screenFlash() {
      return screenFlash;
    },
    set screenFlash(value) {
      screenFlash = value;
    },
    get judgmentFlash() {
      return judgmentFlash;
    },
    set judgmentFlash(value) {
      judgmentFlash = value;
    },
    get parryFlash() {
      return parryFlash;
    },
    set parryFlash(value) {
      parryFlash = value;
    },
    get hitTint() {
      return hitTint;
    },
    set hitTint(value) {
      hitTint = value;
    },
    get frameCost() {
      return frameCost;
    },
    get finishMarks() {
      return finishMarks;
    },
    get lastHitSound() {
      return lastHitSound;
    },
    set lastHitSound(value) {
      lastHitSound = value;
    },
    get lastKillSound() {
      return lastKillSound;
    },
    set lastKillSound(value) {
      lastKillSound = value;
    },
    get deathEchoes() {
      return deathEchoes;
    },
    get judgmentColor() {
      return judgmentColor;
    },
    set judgmentColor(value) {
      judgmentColor = value;
    },
    get laserRays() {
      return laserRays;
    },
    set laserRays(value) {
      laserRays = value;
    },
    get weaponVisualPower() {
      return weaponVisualPower;
    },
    get gems() {
      return gems;
    },
    set gems(value) {
      gems = value;
    },
    get shadowContext() {
      return shadowContext;
    },
    set shadowContext(value) {
      shadowContext = value;
    },
    get rng() {
      return rng;
    },
    get pendingLevels() {
      return pendingLevels;
    },
    set pendingLevels(value) {
      pendingLevels = value;
    },
    get TOP() {
      return TOP;
    },
    get BOTTOM() {
      return BOTTOM;
    },
    get supportBeams() {
      return supportBeams;
    },
    get playerShot() {
      return playerShot;
    },
    get expansion() {
      return expansion;
    },
    get loadout() {
      return loadout;
    },
    set loadout(value) {
      loadout = value;
    },
    get state() {
      return state;
    },
    set state(value) {
      state = value;
    },
    get riftShadow() {
      return riftShadow;
    },
    get sw() {
      return sw;
    },
    get sh() {
      return sh;
    },
    get scale() {
      return scale;
    },
    get ox() {
      return ox;
    },
    get oy() {
      return oy;
    },
    get hazards() {
      return hazards;
    },
    get trails() {
      return trails;
    },
    get dashBombs() {
      return dashBombs;
    },
    get timeStopRemaining() {
      return timeStopRemaining;
    },
    get visualTime() {
      return visualTime;
    },
    get perfectTime() {
      return perfectTime;
    },
    get perfectDuration() {
      return perfectDuration;
    },
    get enemyZones() {
      return enemyZones;
    },
    get bossReveal() {
      return bossReveal;
    },
    get bindingCapture() {
      return bindingCapture;
    },
    set bindingCapture(value) {
      bindingCapture = value;
    },
    get ui() {
      return ui;
    },
    get pausePage() {
      return pausePage;
    },
    set pausePage(value) {
      pausePage = value;
    }
  };
  const { segmentDistance, circleEntry, visible, enemyInvulnerable, enemyTargetable, nearest } = createRiftTargeting(live, { clamp });
  const { hitAccent, careerFinish, impact, bladeImpact, impactWave, burst, shatterFX, ring, label, arcFX, slashLine, updateEffects } =
    createRiftFeedback(live, { C, TAU, art, sfx, soundPan, allowSound, bindingLabel, config });
  const {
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
  } = createRiftProgression(live, { D, C, talentValue, droneCount, label, gainXP });
  const {
    companionList,
    companionFrenzyActive,
    companionPosition,
    updateCompanions,
    fireSupport,
    wingmanPosition,
    updateFinalWingmen
  } = createRiftCompanions(live, { D, C, TAU, clamp, distSq, sfx, soundPan, droneCount, nearest, ring, label, arcFX, heal, strike });
  const {
    weaponVisualPower,
    sniperExplosion,
    updateLaserChannel,
    fireMirrorBloom,
    orbitWeaponStats,
    updateOrbitWeapon,
    setupArsenal,
    playerShot,
    attack
  } = createRiftWeapons(live, {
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
  });
  const { updateProjectiles } = createRiftProjectiles(live, {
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
  });
  const { line, render } = createRiftBattleView(live, {
    D,
    store,
    C,
    canvas,
    renderer,
    ctx,
    W,
    TAU,
    renderCache,
    art,
    journal,
    clamp,
    withShadowActor,
    enemyIsFrozen,
    battlefield,
    baseFieldBounds,
    compressionProgress,
    arenaBounds,
    config,
    talentValue,
    currentRange,
    isBossRoom,
    dashRecharge,
    activeNow,
    renderEnvironment,
    companionList,
    companionPosition,
    wingmanPosition,
    renderJudgmentColor,
    orbitWeaponStats,
    perfectThreat,
    avatarScale,
    dashProtected
  });
  const {
    keybindingsScreen,
    formatRunTime,
    historyUpgrades,
    renderUpgradeDetail,
    records,
    talentScreen,
    exportSave,
    renderPauseOverview,
    renderPauseUpgrades
  } = createRiftRunMenus(live, {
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
  });
  const tech = createRiftTechniques(live, {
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
    bounds: arenaBounds,
    clamp,
    visible
  });
  const expansion = createRiftExpansion({
    player: () => p,
    run: () => run,
    enemies: () => enemies,
    companions: companionList,
    position: companionPosition,
    damage: (...args) => damageEnemy(...args),
    slow: applyEnemySlow,
    isSlowed: e => enemySlowAmount(e) > 0,
    isFrozen: enemyIsFrozen,
    shadowOwner: () => shadowContext,
    damageOwned: (owner, ...args) => withShadowActor(owner, () => damageEnemy(...args)),
    heal,
    sound: sfx,
    clear: clearBullets,
    ring,
    label,
    burst,
    circleEntry,
    shootEnemy,
    hazard,
    bounds: () => ({ top: TOP, bottom: BOTTOM })
  });
  addEventListener('keydown', e => {
    if (endless) {
      if (!e.ctrlKey && !e.altKey && !e.metaKey && endless.key(actionCode(e.code), true, e.repeat)) e.preventDefault();
      return;
    }
    if (bindingCapture) {
      e.preventDefault();
      e.stopPropagation?.();
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      const capture = bindingCapture;
      if (e.code === 'Escape') {
        bindingCapture = null;
        capture.draw();
        return;
      }
      const inputCode = normalizeKey(e.code);
      const conflict = Object.keys(store.defaultBindings).find(a => a !== capture.action && binding(a) === inputCode);
      if (!store.validKey(inputCode) || conflict) {
        $('bindingHint').textContent = conflict
          ? '\u8be5\u952e\u5df2\u7528\u4e8e\uff1a' + store.bindingNames[conflict]
          : '请选择数字、字母\u3001\u7a7a\u683c\u3001Tab\u3001Shift\u3001Enter \u6216\u9000\u683c';
        return;
      }
      store.data.bindings[capture.action] = inputCode;
      bindingCapture = null;
      heldKeys.clear();
      keys.clear();
      saveNow();
      capture.draw();
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (
      e.target instanceof HTMLInputElement ||
      e.target?.tagName === 'TEXTAREA' ||
      e.target?.tagName === 'SELECT' ||
      e.target?.isContentEditable
    )
      return;
    if (document.getElementById('backBindings')?.isConnected) {
      if (e.code === 'Escape') {
        e.preventDefault();
        $('backBindings').click();
      }
      return;
    }
    const code = actionCode(e.code);
    heldKeys.add(e.code);
    if (code) keys.add(code);
    if (['playing', 'paused', 'intro', 'boss-reveal'].includes(state) && code) e.preventDefault();
    if (choiceHandler && /^Digit[123]$/.test(code)) {
      e.preventDefault();
      if (!e.repeat) choiceHandler(+code.slice(-1) - 1);
      return;
    }
    if (e.repeat) return;
    if (state === 'intro') {
      if (code === 'Space') {
        e.preventDefault();
        skipRoomIntro();
      } else if (code === 'Escape') pause();
      else if (code === 'KeyM') toggleSound();
      return;
    }
    if (state === 'boss-reveal') {
      if (code === 'Space') finishFinalReveal();
      else if (code === 'Escape') {
        finishFinalReveal();
        pause();
      } else if (code === 'KeyM') toggleSound();
      return;
    }
    if (state === 'range') {
      if (code === 'Escape') leaveRange();
      return;
    }
    if (code === 'Escape') {
      if (state === 'playing' || state === 'paused') pause();
      else if (['menu', 'guide', 'records', 'talents'].includes(state)) menu();
    }
    if (code === 'Tab') pause(true);
    if (code === 'Space') dash();
    if (code === 'KeyJ') activeSkill();
    if (code === 'KeyK') auxiliarySkill(0);
    if (code === 'KeyL') auxiliarySkill(1);
    if (code === 'KeyR') rerollUpgrades();
    if (code === 'KeyM') toggleSound();
  });
  addEventListener('keyup', e => {
    if (endless) { endless.key(actionCode(e.code), false); return; }
    heldKeys.delete(e.code);
    const code = actionCode(e.code);
    if (code) keys.delete(code);
    syncMovementKeys();
  });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('blur', () => {
    endless?.pause();
    heldKeys.clear();
    keys.clear();
    if (state === 'playing') pause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      endless?.pause();
      heldKeys.clear();
      keys.clear();
      if (state === 'playing') pause();
      else saveNow();
    }
  });
  addEventListener('pagehide', saveNow);
  function toggleSound() {
    store.data.settings.sound = !store.data.settings.sound;
    audio.setEnabled(store.data.settings.sound);
    saveNow();
    $('soundBtn').textContent = `声音：${store.data.settings.sound ? '开' : '关'}`;
    if (store.data.settings.sound) {
      sfx('ready');
      warmCombatAudio();
    }
  }
  function openCodex() {
    if (journal.active || state === 'intro' || state === 'fault') return;
    const previous = state;
    state = 'codex';
    heldKeys.clear();
    keys.clear();
    dashBuffer = 0;
    journal.open(() => {
      state = previous;
      heldKeys.clear();
      keys.clear();
      lastTime = performance.now();
      if (state === 'playing' && (document.hidden || !document.hasFocus())) pause();
    });
  }
  $('codexBtn').onclick = openCodex;
  $('soundBtn').onclick = toggleSound;
  $('pauseBtn').onclick = () => pause();
  $('skillStatus').onclick = activeSkill;
  $('dashStatus').onpointerdown = e => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dash();
  };
  $('dashStatus').onclick = e => {
    if (e.detail === 0 && !heldKeys.has(binding('dash'))) dash();
  };
  $('extra0').onclick = () => auxiliarySkill(0);
  $('extra1').onclick = () => auxiliarySkill(1);
  ui = RiftUI({
    chooseHomeTheme: () => art.chooseMenuTheme(),
    loadout: () => loadout,
    remember: rememberLoadout,
    escape: escapeHtml,
    prepare: () => {
      state = 'menu';
      resetTransition();
      choiceHandler = null;
      keys.clear();
      hideToast();
      showHUD(false);
      $('bossBar').classList.add('hidden');
      menuSeed ||= freshSeed();
    },
    start: () => start(menuSeed.trim() || freshSeed()),
    seed: () => menuSeed,
    setSeed: value => (menuSeed = value),
    randomSeed: () => (menuSeed = freshSeed()),
    talents: talentScreen,
    guide,
    records,
    openRange,
    startFinalBossTest,
    startEffectTest,
    openBossChallenge,
    openEndless,
    settingsHTML,
    bindSettings,
    exportSave,
    openCodex,
    toast
  });
  document.addEventListener('rift-archive-collected', () => sfx('upgrade', { pitch: 0.75, power: 0.45, gap: 0.2 }));
  document.addEventListener('click', e => {
    if (e.target.closest('button') && !e.target.closest('#bottomHud')) sfx('ui', { priority: 0 });
  });
  menu();if(store.message)toast(store.message);
  requestAnimationFrame(frame);
})();
