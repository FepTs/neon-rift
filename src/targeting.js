// 连续碰撞、视线与目标筛选
window.createRiftTargeting = function (live, services) {
  'use strict';
  const { clamp } = services;
  // Continuous segment collision keeps fast dashes/projectiles from tunnelling.
  function segmentT(x1, y1, x2, y2, x, y) {
    const dx = x2 - x1,
      dy = y2 - y1,
      dd = dx * dx + dy * dy;
    return dd ? clamp(((x - x1) * dx + (y - y1) * dy) / dd, 0, 1) : 0;
  }
  function segmentDistance(x1, y1, x2, y2, x, y) {
    const t = segmentT(x1, y1, x2, y2, x, y);
    return Math.hypot(x - (x1 + (x2 - x1) * t), y - (y1 + (y2 - y1) * t));
  }
  function circleEntry(x1, y1, x2, y2, x, y, r) {
    const dx = x2 - x1,
      dy = y2 - y1,
      fx = x1 - x,
      fy = y1 - y,
      a = dx * dx + dy * dy,
      c = fx * fx + fy * fy - r * r;
    if (c <= 0) return 0;
    if (!a) return Infinity;
    const b = 2 * (fx * dx + fy * dy),
      disc = b * b - 4 * a * c;
    if (disc < 0) return Infinity;
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    return t >= 0 && t <= 1 ? t : Infinity;
  }
  function visible(a, b) {
    return !live.obstacles.some(o => segmentDistance(a.x, a.y, b.x, b.y, o.x, o.y) < o.r);
  }
  const enemyInvulnerable = e => !!e.keeperTeleport || e.spellTime > 0 || (e.colossus && (e.judgmentBlackout > 0 || e.ritual > 0));
  const enemyTargetable = e => !e.dead && e.age >= 0.75 && !enemyInvulnerable(e);
  function nearest(x, y, max = Infinity, exclude = null, los = false) {
    let target = null,
      best = max;
    for (const e of live.enemies) {
      if (!enemyTargetable(e) || exclude?.has(e.id)) continue;
      const d = Math.max(0, Math.hypot(e.x - x, e.y - y) - e.r);
      if (d < best && (!los || visible({ x, y }, e))) {
        target = e;
        best = d;
      }
    }
    return target;
  }
  return { segmentDistance, circleEntry, visible, enemyInvulnerable, enemyTargetable, nearest };
};
