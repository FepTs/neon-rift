// 战斗反馈、粒子预算与生命周期
window.createRiftFeedback = function (live, services) {
  'use strict';
  const { C, TAU, art, sfx, soundPan, allowSound, bindingLabel, config } = services;
  const particlePool = [];
  const budget = { frameMs: 12, crowded: 650, particles: 600, pooled: 1200, rings: 48, labels: 40, slashes: 30, scars: 50, marks: 28 };
  function addParticle(x, y, vx, vy, life, r, color, kind = '', angle = 0, spin = 0) {
    const a = particlePool.pop() || {};
    a.x = x;
    a.y = y;
    a.vx = vx;
    a.vy = vy;
    a.life = life;
    a.max = 1;
    a.r = r;
    a.color = color;
    a.kind = kind;
    a.angle = angle;
    a.spin = spin;
    live.particles.push(a);
  }
  function ageEffects(list, dt) {
    let write = 0;
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      item.life -= dt;
      if (item.life > 0) list[write++] = item;
    }
    list.length = write;
  }
  const fxScale = () =>
    live.frameCost > budget.frameMs || live.particles.length + live.bullets.length + live.hostile.length > budget.crowded ? 0.5 : 1;
  const particleLimit = () => Math.round(budget.particles * fxScale());
  function hitAccent(e, source) {
    if (live.run.time - live.lastHitSound < 0.055) return;
    live.lastHitSound = live.run.time;
    const blade = live.p.classId === 'blade',
      mirror = live.p.classId === 'warden',
      color = blade ? C.gold : mirror ? C.blue : C.mint;
    sfx(blade ? 'hitBlade' : mirror ? 'hitMirror' : 'hitMage', { pan: soundPan(e.x), power: source === 'dash' ? 1.2 : 0.9 });
    if (blade) {
      slashLine(e.x - 16, e.y + 12, e.x + 16, e.y - 12, color, 3);
    } else {
      ring(e.x, e.y, mirror ? 28 : 23, color, 0.14);
    }
  }
  function careerFinish(e, source) {
    const strong = source === 'dash' || e.type === 'boss',
      color = config().color;
    live.shake = Math.max(live.shake, strong ? 12 : 6.5);
    ring(e.x, e.y, strong ? 170 : 90, color, 0.42);
    burst(e.x, e.y, '#fff6d9', strong ? 18 : 8, 420);
    for (let i = 0; i < Math.ceil(3 * fxScale()); i++) {
      const a = (i * TAU) / 3 + Math.random() * 0.3;
      slashLine(e.x + Math.cos(a) * 18, e.y + Math.sin(a) * 18, e.x + Math.cos(a) * 80, e.y + Math.sin(a) * 80, color, 2.5);
    }
    live.finishMarks.push({
      x: e.x,
      y: e.y,
      angle: Math.atan2(e.y - live.p.y, e.x - live.p.x),
      kind: live.p.classId,
      color,
      r: Math.max(28, e.r) * (strong ? 2.6 : 1.8),
      life: strong ? 0.8 : 0.58,
      max: strong ? 0.8 : 0.58
    });
    if (live.finishMarks.length > budget.marks) live.finishMarks.shift();
    // Saturation is bounded; preserve bullet readability in dense chain kills.
    if (live.run.time - live.lastKillSound < 0.08) return;
    live.lastKillSound = live.run.time;
    if (live.p.classId === 'blade') {
      sfx('killBlade', { pan: soundPan(e.x), power: strong ? 1.3 : 1 });
      slashLine(e.x - 65, e.y + 36, e.x + 65, e.y - 36, C.gold, strong ? 12 : 7);
    } else if (live.p.classId === 'mage') {
      sfx('killMage', { pan: soundPan(e.x), power: strong ? 1.3 : 1 });
    } else {
      sfx('killMirror', { pan: soundPan(e.x), power: strong ? 1.3 : 1 });
    }
  }
  function impact(strength = 1, major = false) {
    live.shake = Math.max(live.shake, strength * 3);
    if (major) {
      live.screenFlash = 0.08;
    }
    if (major) sfx('blast', { power: 0.6 });
  }
  function bladeImpact(killed = false) {
    live.shake = Math.max(live.shake, killed ? 9 : 6);
    if (killed) {
      live.screenFlash = 0.065;
    }
  }
  function impactWave(x, y, radius, color, count = 16) {
    ring(x, y, radius, color, 0.5);
    ring(x, y, radius * 0.55, '#ffffff', 0.3);
    burst(x, y, color, count, 190);
  }
  function burst(x, y, color, n = 12, force = 150) {
    for (let i = 0; i < Math.ceil(n * fxScale()) && live.particles.length < particleLimit(); i++) {
      const a = Math.random() * TAU,
        speed = Math.random() * force;
      addParticle(x, y, Math.cos(a) * speed, Math.sin(a) * speed, 0.2 + Math.random() * 0.45, 1 + Math.random() * 3, color);
    }
  }
  function shatterFX(e, source) {
    const strong = source === 'dash' || e.type === 'boss',
      color = source === 'dash' ? C.gold : e.color,
      count = e.type === 'boss' ? 72 : strong ? 40 : 28;
    // Keep fresh death fragments visible even when a chain reaction fills the FX budget.
    const limit = particleLimit(),
      budget = Math.ceil(count * fxScale());
    if (live.particles.length + budget > limit) {
      const remove = live.particles.length + budget - limit;
      for (let i = 0; i < remove; i++) particlePool.push(live.particles[i]);
      live.particles.copyWithin(0, remove);
      live.particles.length -= remove;
    }
    const direction = source === 'dash' ? Math.atan2(live.p.dy, live.p.dx) : Math.atan2(e.y - live.p.y, e.x - live.p.x);
    for (let i = 0; i < budget; i++) {
      const a = i < budget * 0.55 ? direction + (Math.random() - 0.5) * 2.1 : Math.random() * TAU,
        speed = (strong ? 160 : 95) + Math.random() * (strong ? 440 : 310);
      addParticle(
        e.x,
        e.y,
        Math.cos(a) * speed,
        Math.sin(a) * speed,
        0.45 + Math.random() * 0.5,
        i % 3 === 0 ? 3 + Math.random() * 5 : 1.5 + Math.random() * 2.5,
        i % 5 === 0 ? '#fff6df' : color,
        i % 3 === 0 ? 'shard' : 'spark',
        a,
        (Math.random() - 0.5) * 12
      );
    }
    ring(e.x, e.y, strong ? 95 : 59, color, strong ? 0.48 : 0.34);
    ring(e.x, e.y, strong ? 48 : 30, '#fff5db', 0.18);
    slashLine(e.x - 18, e.y, e.x + 18, e.y, '#fff7e5', strong ? 10 : 7);
    if (allowSound('shatter')) {
    }
  }
  function ring(x, y, r, color, life = 0.4) {
    if (live.rings.length < Math.round(budget.rings * fxScale())) live.rings.push({ x, y, r, color, life, max: life });
  }
  function label(x, y, text, color = C.mint, size = 15) {
    if (typeof text === 'string' && text.includes('\u7a7a\u683c')) text = text.replace(/\u7a7a\u683c/g, bindingLabel('dash'));
    if (live.texts.length < budget.labels) live.texts.push({ x, y, text, color, size, life: 0.75 });
  }
  function arcFX(x, y, angle, r, arc, color, heavy = false) {
    live.slashes.push({ x, y, angle, r, arc, color, heavy, power: live.weaponVisualPower(), life: 0.24, max: 0.24 });
    if (live.slashes.length > budget.slashes) live.slashes.shift();
  }
  function slashLine(x, y, tx, ty, color, width = 3) {
    live.scars.push({ x, y, tx, ty, color, width, life: 0.4, max: 0.4 });
    if (live.scars.length > budget.scars) live.scars.shift();
  }
  function updateEffects(dt) {
    art.update(dt);
    if (live.judgmentColor?.restoring) {
      live.judgmentColor.elapsed += dt;
      if (live.judgmentColor.elapsed >= 0.56) live.judgmentColor = null;
    }
    ageEffects(live.laserRays, dt);
    ageEffects(live.jobEffects, dt);
    ageEffects(live.finishMarks, dt);
    ageEffects(live.deathEchoes, dt);
    const particles = live.particles;
    let alive = 0;
    const shardDrag = Math.exp(-2.5 * dt),
      dustDrag = Math.exp(-3 * dt);
    for (const a of particles) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      const drag = a.kind ? shardDrag : dustDrag;
      a.vx *= drag;
      a.vy *= drag;
      if (a.kind) a.angle += a.spin * dt;
      a.life -= dt;
      if (a.life > 0) particles[alive++] = a;
      else if (particlePool.length < budget.pooled) particlePool.push(a);
    }
    particles.length = alive;
    ageEffects(live.rings, dt);
    ageEffects(live.beams, dt);
    ageEffects(live.slashes, dt);
    ageEffects(live.ghosts, dt);
    ageEffects(live.scars, dt);
    ageEffects(live.texts, dt);
    for (const a of live.texts) a.y -= dt * 30;
    live.shake *= Math.exp(-14 * dt);
    live.parryFlash = Math.max(0, live.parryFlash - dt);
    live.judgmentFlash = Math.max(0, live.judgmentFlash - dt);
    live.screenFlash = Math.max(0, live.screenFlash - dt);
    live.hitTint = Math.max(0, live.hitTint - dt);
  }
  return { hitAccent, careerFinish, impact, bladeImpact, impactWave, burst, shatterFX, ring, label, arcFX, slashLine, updateEffects };
};
