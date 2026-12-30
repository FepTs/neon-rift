// 战斗绘制。保持原有图层、坐标变换与渲染顺序。
window.createRiftBattleView = function (live, services) {
  'use strict';
  const {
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
  } = services;
  let cornerStarSprite = null;
  function renderCornerStar(b) {
    if (!cornerStarSprite) {
      const surface = document.createElement('canvas');
      surface.width = surface.height = 48;
      const g = surface.getContext('2d');
      g.translate(24, 24);
      g.fillStyle = '#fff2cb';
      g.strokeStyle = '#ed9c58';
      g.lineWidth = 1.3;
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const theta = (i * TAU) / 8,
          r = i % 2 ? 3.5 : 14,
          x = Math.cos(theta) * r,
          y = Math.sin(theta) * r;
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(0, 0, 3, 0, TAU);
      g.fill();
      cornerStarSprite = surface;
    }
    ctx.save();
    ctx.translate(b.x, b.y);
    const a = Math.atan2(b.vy, b.vx);
    ctx.strokeStyle = '#ffd49a55';
    ctx.lineWidth = 2;
    line(0, 0, -Math.cos(a) * 19, -Math.sin(a) * 19);
    ctx.rotate(live.visualTime * 1.15 + a * 0.25);
    ctx.drawImage(cornerStarSprite, -24, -24);
    ctx.restore();
  }
  function renderCornerPorts(e) {
    const volley = e.cornerStars;
    if (!volley) return;
    const c = D.cornerStars,
      bottom = battlefield.bounds(baseFieldBounds()).bottom,
      rx = W - c.margin * 2,
      ry = Math.max(250, bottom - live.TOP - 32),
      order = volley.order || [0, 1, 2];
    ctx.save();
    ctx.shadowBlur = 0;
    for (let corner = 0; corner < 4; corner++) {
      const side = corner % 2,
        vertical = corner < 2 ? 1 : -1,
        x = side ? W - c.margin : c.margin,
        y = vertical > 0 ? live.TOP + 16 : bottom - 16,
        sign = side ? -1 : 1;
      ctx.strokeStyle = '#ffd49a';
      ctx.lineWidth = 2;
      circle(x, y, 15 + Math.sin(live.visualTime * 9) * 2);
      ctx.stroke();
      polygon(x, y, 8, 4, live.visualTime * 0.5);
      ctx.stroke();
      if (volley.warning > 0) {
        ctx.globalAlpha = 0.18;
        ctx.setLineDash([5, 10]);
        for (let lane = 0; lane < 3; lane++) {
          ctx.beginPath();
          for (let i = 0; i <= 16; i++) {
            const t = (i * Math.PI) / 32,
              px = x + sign * rx * c.arcWidth[lane] * Math.sin(t),
              py = y + vertical * ry * c.arcHeight[order[(lane + corner) % 3]] * (1 - Math.cos(t));
            if (i) ctx.lineTo(px, py);
            else ctx.moveTo(px, py);
          }
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }
  function renderEnemyRay(z, warning) {
    const grid = z.type === 'laser';
    const dx = z.tx - z.x, dy = (grid && !warning ? z.front : z.ty) - z.y;
    const length = Math.hypot(dx, dy), half = z.width / 2;
    if (!length) return;
    const charge = warning ? clamp(1 - z.delay / z.max, 0, 1) : 1;
    const color = grid ? C.blue : C.pink;
    const t = live.visualTime;
    ctx.save();
    ctx.translate(z.x, z.y);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.setLineDash([]);
    ctx.lineCap = 'butt';
    // 外轨始终标出实际伤害宽度。倒计时只改变内部指示，不移动危险边界。
    ctx.fillStyle = color;
    ctx.globalAlpha = warning ? 0.06 + charge * 0.12 : 0.43;
    ctx.fillRect(0, -half, length, z.width);
    ctx.globalAlpha = warning ? 0.42 + charge * 0.53 : 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = warning ? 1.2 : 2.2;
    for (const side of [-half,half]) line(0,side,length,side);
    if (warning) {
      ctx.setLineDash([7,8]);
      ctx.lineDashOffset = -t * 45;
      ctx.strokeStyle = charge > 0.82 ? '#fff5c9' : color;
      ctx.lineWidth = 1 + charge;
      line(0,0,length,0);
      ctx.setLineDash([]);
      if (art.detail > 0.5) {
        ctx.beginPath();
        for (let x = (t * 115) % 96; x < length - 10; x += 96) {
          ctx.moveTo(x,-half * 0.62);
          ctx.lineTo(x+9,0);
          ctx.lineTo(x,half * 0.62);
        }
        ctx.stroke();
      }
    } else {
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = z.width * 0.58;
      ctx.strokeStyle = grid ? '#87eaff' : '#ff8fb8';
      line(0,0,length,0);
      ctx.strokeStyle = '#fffaff';
      ctx.lineWidth = Math.max(2, z.width * (0.19 + 0.06 * Math.sin(t * 66)));
      line(0,0,length,0);
      if (art.detail > 0.5) {
        ctx.lineWidth = 1.5;
        ctx.setLineDash([30,12,6,40]);
        ctx.lineDashOffset = -t * 520;
        line(0,half * 0.68,length,half * 0.68);
        line(0,-half * 0.68,length,-half * 0.68);
        ctx.setLineDash([]);
      }
    }
    if (!grid) {
      ctx.rotate(t * 3);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffc4df';
      polygon(0,0,43-13*charge,6,0);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0,0,27,0,TAU*charge);
      ctx.stroke();
    }
    ctx.restore();
  }
  function renderEnemyZones() {
    ctx.save();
    ctx.lineCap = 'round';
    for (const z of live.enemyZones) {
      const warning = z.delay > 0;
      ctx.globalAlpha = warning ? 0.65 : 0.9;
      ctx.strokeStyle = z.type === 'well' ? C.violet : z.type === 'wave' ? C.blue : C.pink;
      ctx.lineWidth = warning ? 2 : z.type === 'beam' ? z.width : 7;
      ctx.setLineDash(warning ? [8, 8] : []);
      if (z.type === 'laser' || z.type === 'beam') {
        renderEnemyRay(z, warning);
      } else if (z.type === 'wave') {
        const radius = warning ? 35 + (1 - z.delay / z.max) * 25 : z.r;
        if (warning) {
          ctx.save();
          ctx.setLineDash([]);
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(z.x, z.y, 30, -Math.PI / 2, TAU * (1 - z.delay / z.max) - Math.PI / 2);
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.lineWidth = 16;
          ctx.strokeStyle = '#6ccfff52';
          circle(z.x, z.y, radius);
          ctx.stroke();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#d9faff';
          if (art.detail > 0.5) {
            ctx.save();
            ctx.strokeStyle = C.blue;
            ctx.setLineDash([12, 9]);
            ctx.lineDashOffset = -live.visualTime * 60;
            circle(z.x, z.y, radius + 7);
            ctx.stroke();
            ctx.restore();
          }
        }
        circle(z.x, z.y, radius);
        ctx.stroke();
      } else {
        circle(z.x, z.y, z.r);
        ctx.stroke();
        ctx.fillStyle = warning ? '#ba8aff15' : '#ba8aff38';
        ctx.fill();
        polygon(z.x, z.y, z.r * 0.55, 6, live.visualTime);
        ctx.stroke();
      }
      if (warning && z.type !== 'laser') {
        ctx.setLineDash([]);
        ctx.font = 'bold 17px Segoe UI';
        ctx.fillStyle = ctx.strokeStyle;
        ctx.textAlign = 'center';
        ctx.fillText((z.type === 'beam' ? '射线' : z.type === 'wave' ? '震波' : '塌陷') + ' ' + z.delay.toFixed(1), z.x, z.y - 45);
      }
    }
    ctx.restore();
  }

  function renderFinalWingmen() {
    if (!live.run.finalWingmen) return;
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#b4fff4';
    ctx.fillStyle = '#85dcd955';
    ctx.lineWidth = 1.2;
    for (const side of [-1, 1]) {
      const v = wingmanPosition(side);
      ctx.save();
      ctx.translate(v.x, v.y);
      ctx.rotate(live.p.renderAngle ?? live.p.angle);
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-5, -5);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#eaffff';
      circle(1, 0, 1.5);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  function renderEvolutionGround() {
    ctx.save();
    for (const b of live.supportBeams) {
      ctx.strokeStyle = b.delay > 0 ? '#b599ff55' : '#c4f9ff';
      ctx.lineWidth = b.delay > 0 ? 1 : D.combat.supportBeam.width * Math.max(0, b.life / 0.3);
      ctx.setLineDash(b.delay > 0 ? [10, 12] : []);
      line(35, b.y, W - 35, b.y);
      if (b.delay > 0) {
        ctx.fillStyle = '#b599ff0b';
        ctx.fillRect(35, b.y - D.combat.supportBeam.hitPadding, W - 70, D.combat.supportBeam.hitPadding * 2);
      }
    }
    ctx.setLineDash([]);
    for (const d of live.deathEchoes) {
      const f = 1 - d.life / d.max;
      ctx.globalAlpha = (1 - f) * 0.65;
      for (const sign of [-1, 1]) {
        const x = d.x + Math.cos(d.a + Math.PI / 2) * sign * f * 42,
          y = d.y + Math.sin(d.a + Math.PI / 2) * sign * f * 42;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(d.a + sign * f);
        ctx.strokeStyle = d.color;
        ctx.fillStyle = f < 0.14 ? '#eaffff' : d.color + '16';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-d.r, 0);
        ctx.lineTo(d.r, 0);
        ctx.lineTo(0, sign * d.r);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }
  function renderEvolutionPlayer() {
    ctx.save();
    if (live.p.aegis) {
      ctx.strokeStyle = C.blue;
      ctx.lineWidth = 2;
      ctx.setLineDash([13, 5]);
      circle(live.p.x, live.p.y, 34);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (live.p.classId === 'warden')
      for (let i = 0; i < live.p.mirrorMax; i++) {
        const a = -Math.PI / 2 + (i * TAU) / live.p.mirrorMax;
        ctx.fillStyle = i < live.p.mirrorEnergy ? C.blue : '#26404a';
        polygon(live.p.x + Math.cos(a) * 40, live.p.y + Math.sin(a) * 40, 3.5, 4, a);
        ctx.fill();
      }
    const list = companionList(),
      drawnOrbits = new Set();
    list.forEach((c, i) => {
      const d = D.companions[c.kind],
        v = companionPosition(c, i, list.length, list);
      if (!drawnOrbits.has(v.r)) {
        drawnOrbits.add(v.r);
        ctx.strokeStyle = d.color + '15';
        circle(live.p.x, live.p.y, v.r);
        ctx.stroke();
      }
      ctx.strokeStyle = d.color;
      ctx.fillStyle = d.color + '60';
      if (c.kind === 'lucky') {
        ctx.beginPath();
        for (let j = 0; j < 12; j++) {
          const a = v.a + (j * Math.PI) / 6,
            r = j % 2 ? 4 : 9,
            x = v.x + Math.cos(a) * r,
            y = v.y + Math.sin(a) * r;
          if (!j) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
      } else
        polygon(
          v.x,
          v.y,
          c.kind === 'orbit' ? 24 : c.kind === 'guard' ? 13 : c.kind === 'mortar' ? 8 : 6,
          c.kind === 'orbit' ? 3 : c.kind === 'guard' ? 6 : 4,
          v.a
        );
      ctx.fill();
      ctx.stroke();
      if (c.kind === 'medic') {
        ctx.lineWidth = 2;
        line(v.x - 6, v.y, v.x + 6, v.y);
        line(v.x, v.y - 6, v.x, v.y + 6);
      }
      if (c.kind === 'gun') {
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.rotate(c.aimAngle ?? v.a);
        ctx.lineWidth = 2;
        line(0, -3, 15, -3);
        line(0, 3, 15, 3);
        ctx.restore();
      }
      if (c.kind === 'guard' && (c.blockReadyAt || 0) > live.run.time) {
        ctx.strokeStyle = '#7595ae';
        circle(v.x, v.y, 17);
        ctx.stroke();
      }
    });
    ctx.restore();
  }
  // 刀光的尖端沿实际扇区移动，整圈震荡波独立绘制，避免重复叠加多层白环。
  function renderSlash(s) {
    const fade = s.life / s.max,
      t = 1 - fade,
      full = s.arc >= TAU - 0.001;
    const start = s.angle - s.arc / 2,
      end = s.angle + s.arc / 2;
    const width = (s.heavy ? 10 : 5) + Math.min(5, s.power - 1),
      r = s.r * (1 - 0.2 * fade * fade);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = fade * 0.83;
    ctx.fillStyle = s.color + '38';
    ctx.beginPath();
    ctx.arc(0, 0, r, start, end);
    ctx.arc(0, 0, Math.max(1, r - width * 1.6), end, start, true);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = full ? 2 : 3;
    ctx.strokeStyle = s.color;
    glow(s.color, 12);
    ctx.beginPath();
    ctx.arc(0, 0, r, start, end);
    ctx.stroke();
    ctx.shadowBlur = 0;
    const count = full ? 4 : 1;
    for (let j = 0; j < count; j++) {
      const tip = full ? (j * TAU) / 4 + t * 0.85 : start + s.arc * (1 - fade ** 3);
      const tail = full ? tip - 0.72 : Math.max(start, tip - s.arc * 0.68);
      ctx.beginPath();
      ctx.arc(0, 0, r, tail, tip);
      for (let k = 0; k <= 12; k++) {
        const a = tip - ((tip - tail) * k) / 12,
          inner = Math.max(1, r - width * fade * (1 - k / 12));
        ctx.lineTo(Math.cos(a) * inner, Math.sin(a) * inner);
      }
      ctx.closePath();
      ctx.fillStyle = s.heavy ? '#fff9e8' : s.color;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#fffcea';
      ctx.beginPath();
      ctx.arc(0, 0, r, tail, tip);
      ctx.stroke();
    }
    ctx.restore();
  }
  function renderChain(b) {
    const dx = b.tx - b.x,
      dy = b.ty - b.y,
      d = Math.hypot(dx, dy) || 1;
    const fade = clamp(b.life / 0.16, 0, 1),
      bend = Math.min(12, d * 0.13) * fade;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    for (let i = 1; i < 6; i++) {
      const offset = (i % 2 ? 1 : -1) * bend * (0.6 + 0.4 * Math.sin(i * 4 + fade * 6));
      ctx.lineTo(b.x + (dx * i) / 6 - (dy / d) * offset, b.y + (dy * i) / 6 + (dx / d) * offset);
    }
    ctx.lineTo(b.tx, b.ty);
    ctx.strokeStyle = C.violet;
    ctx.lineWidth = 3;
    glow(C.violet, 10);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#f3edff';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
  }
  function renderWeaponEffects() {
    ctx.save();
    for (const ray of live.laserRays) {
      const fade = ray.life / ray.max;
      ctx.globalAlpha = fade * (ray.halo ? 0.12 : 0.2);
      ctx.strokeStyle = ray.color;
      ctx.lineWidth = ray.width + ray.power * 8;
      line(ray.x, ray.y, ray.tx, ray.ty);
      if (ray.refracted) {
        ctx.setLineDash([7, 5]);
        ctx.globalAlpha = fade * 0.7;
        ctx.lineWidth = ray.width + 2;
        ctx.strokeStyle = '#b8f6ff';
        line(ray.x, ray.y, ray.tx, ray.ty);
        ctx.setLineDash([]);
      }
      ctx.globalAlpha = fade * (ray.halo ? 0.65 : 1);
      ctx.lineWidth = ray.width;
      glow(ray.color, ray.halo ? 12 : 16);
      line(ray.x, ray.y, ray.tx, ray.ty);
      ctx.strokeStyle = '#f3ffff';
      ctx.globalAlpha = fade * (ray.halo ? 0.45 : 1);
      ctx.lineWidth = Math.max(1, ray.width * 0.35);
      line(ray.x, ray.y, ray.tx, ray.ty);
      if (ray.halo) {
        const dx = ray.tx - ray.x,
          dy = ray.ty - ray.y,
          len = Math.hypot(dx, dy) || 1,
          nx = -dy / len,
          ny = dx / len;
        ctx.globalAlpha = fade * 0.45;
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#b5f5ff';
        ctx.lineWidth = 1.5;
        for (const sign of [-1, 1]) {
          ctx.beginPath();
          for (let j = 0; j <= 24; j++) {
            const t = j / 24,
              offset = Math.sin(t * Math.PI * 5 - live.visualTime * 5) * ray.width * 0.75 * sign,
              x = ray.x + dx * t + nx * offset,
              y = ray.y + dy * t + ny * offset;
            j ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          }
          ctx.stroke();
        }
      }
      ctx.shadowBlur = 0;
      if (!ray.refracted && art.detail > 0.5) {
        const f = 1 - fade,
          dx = ray.tx - ray.x,
          dy = ray.ty - ray.y;
        ctx.strokeStyle = '#f2ffff';
        ctx.lineWidth = 2;
        line(ray.x + dx * f, ray.y + dy * f, ray.x + dx * Math.min(1, f + 0.12), ray.y + dy * Math.min(1, f + 0.12));
      }
      polygon(ray.tx, ray.ty, 8 + ray.power * 3, 4, live.visualTime * 3);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    if (live.p.weaponId === 'orbit') {
      const stats = orbitWeaponStats(),
        { hitRadius, scale } = stats;
      const twin = live.p.twinOrbits;
      ctx.strokeStyle = C.gold + '18';
      ctx.lineWidth = 1;
      circle(live.p.x, live.p.y, stats.radius);
      ctx.stroke();
      if (twin) {
        ctx.strokeStyle = C.mint + '33';
        circle(live.p.x, live.p.y, stats.radius * 0.7);
        ctx.stroke();
        ctx.strokeStyle = C.blue + '33';
        circle(live.p.x, live.p.y, stats.radius * 1.3);
        ctx.stroke();
      }
      for (let i = 0; i < live.p.orbitBlades; i++) {
        if (!live.shadowContext && live.tech.detached(i)) continue;
        const lane = twin ? i : 0,
          track = lane === 1 ? live.p.innerTrack : lane === 2 ? live.p.outerTrack : live.p,
          radius = stats.radius * (lane === 1 ? 0.7 : lane === 2 ? 1.3 : 1),
          charge = lane ? orbitWeaponStats(track || {}).charge : stats.charge;
        const a = twin ? (track?.orbitAngle ?? i * TAU / 3) : live.p.orbitAngle + i * TAU / live.p.orbitBlades,
          x = live.p.x + Math.cos(a) * radius,
          y = live.p.y + Math.sin(a) * radius;
        // 波纹外沿对应真实碰撞圆；透明内圈保留敌弹可读性，刀体大小单独封顶。
        ctx.shadowBlur = 0;
        ctx.strokeStyle = C.gold;
        ctx.globalAlpha = 0.3;
        ctx.lineWidth = 1.2;
        circle(x, y, hitRadius);
        ctx.stroke();
        ctx.globalAlpha = 0.025;
        ctx.fillStyle = C.gold;
        ctx.fill();
        const pulse = (live.visualTime * 2 + i * 0.5) % 1;
        ctx.globalAlpha = (1 - pulse) * 0.22;
        ctx.lineWidth = 1.5;
        circle(x, y, hitRadius * (0.35 + 0.65 * pulse));
        ctx.stroke();
        ctx.globalAlpha = 0.35 + 0.3 * charge;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, hitRadius, a - 0.75, a + 0.75);
        ctx.stroke();
        ctx.globalAlpha = 0.2;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(live.p.x, live.p.y, radius, a + (lane ? 0.55 : -0.55), a, !!lane);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.save();
        ctx.translate(live.p.x + Math.cos(a) * radius, live.p.y + Math.sin(a) * radius);
        ctx.rotate(a + (lane ? -1 : 1) * Math.PI / 2);
        ctx.scale(scale, scale);
        ctx.fillStyle = lane === 1 ? C.mint : lane === 2 ? C.blue : '#fff4ce';
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.quadraticCurveTo(-2, -10, -12, -7);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-12, 7);
        ctx.quadraticCurveTo(-2, 10, 18, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function renderAnomaly() {
    if (!live.run.anomaly || live.run.anomaly.id === 'calm') return;
    ctx.save();
    if (live.run.anomaly.id === 'meteor' && live.run.starfall) {
      const s = live.run.starfall;
      ctx.fillStyle = '#ff66891b';
      ctx.strokeStyle = C.pink;
      ctx.lineWidth = 2;
      circle(s.x, s.y, s.r);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([6, 6]);
      circle(s.x, s.y, s.r * (s.timer / 1.5));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = C.pink;
      ctx.textAlign = 'center';
      ctx.font = 'bold 18px Segoe UI';
      ctx.fillText('落星 ' + Math.max(0, s.timer).toFixed(1), s.x, s.y - s.r - 12);
    }
    if (live.run.anomaly.id === 'pulse') {
      const x = W / 2,
        y = (live.TOP + live.BOTTOM) / 2;
      ctx.strokeStyle = C.mint + '66';
      ctx.fillStyle = '#7affd20a';
      circle(x, y, 135);
      ctx.fill();
      ctx.setLineDash([6, 9]);
      ctx.stroke();
      ctx.setLineDash([]);
      polygon(x, y, 25, 6, live.visualTime * 0.5);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = '17px Segoe UI';
      ctx.fillStyle = C.mint;
      ctx.fillText('冲刺潮汐 · ' + Math.ceil(Math.max(0, live.run.anomalyTimer)) + 's', x, y + 52);
    }
    ctx.restore();
  }
  function renderBossSweep(e) {
    if (e.suction) {
      ctx.save();
      ctx.strokeStyle = C.violet;
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const t = (live.visualTime * 0.8 + i / 4) % 1;
        ctx.globalAlpha = t * 0.7;
        circle(e.x, e.y, e.r + 180 * (1 - t));
        ctx.stroke();
      }
      ctx.restore();
    }
    const s = e.sweep;
    if (!s) return;
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.fillStyle = s.fired ? '#ffbbcebb' : '#ff63852a';
    ctx.fillRect(30, s.y - 26, s.gapX - 100, 52);
    ctx.fillRect(s.gapX + 70, s.y - 26, W - s.gapX - 100, 52);
    ctx.strokeStyle = s.fired ? '#fff2eb' : C.pink;
    ctx.lineWidth = s.fired ? 6 : 2;
    ctx.setLineDash(s.fired ? [] : [12, 9]);
    line(30, s.y, s.gapX - 70, s.y);
    line(s.gapX + 70, s.y, W - 30, s.y);
    ctx.setLineDash([]);
    ctx.strokeStyle = C.mint;
    ctx.lineWidth = 2;
    ctx.strokeRect(s.gapX - 70, s.y - 40, 140, 80);
    ctx.fillStyle = C.mint;
    ctx.font = 'bold 17px Segoe UI';
    ctx.textAlign = 'center';
    ctx.fillText('安全缺口', s.gapX, s.y - 48);
    ctx.restore();
  }

  function renderFinishMarks() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const m of live.finishMarks) {
      const t = 1 - m.life / m.max,
        ease = 1 - Math.pow(1 - t, 3),
        radius = m.r * (0.3 + ease);
      ctx.globalAlpha = (1 - t) * 0.7;
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 2;
      glow(m.color, 12);
      if (m.kind === 'mage') {
        circle(m.x, m.y, radius);
        ctx.stroke();
        polygon(m.x, m.y, radius * 0.7, 6, m.angle + t * 1.5);
        ctx.stroke();
        for (let i = 0; i < 6; i++) {
          const a = (i * TAU) / 6 + m.angle;
          ctx.fillStyle = '#dafff4';
          polygon(m.x + Math.cos(a) * radius, m.y + Math.sin(a) * radius, 4 * (1 - t) + 1, 4, a + t);
          ctx.fill();
        }
      } else if (m.kind === 'blade') {
        const dx = Math.cos(m.angle + 0.6) * radius,
          dy = Math.sin(m.angle + 0.6) * radius;
        ctx.lineWidth = 7 * (1 - t) + 1;
        line(m.x - dx, m.y - dy, m.x + dx, m.y + dy);
        ctx.strokeStyle = '#fff4d2';
        ctx.lineWidth = 1;
        line(m.x - dx * 1.2, m.y - dy * 1.2 - 5, m.x + dx * 1.2, m.y + dy * 1.2 - 5);
        ctx.strokeStyle = m.color;
        ctx.beginPath();
        ctx.arc(m.x, m.y, radius, m.angle + 0.2, m.angle + Math.PI * 1.5);
        ctx.stroke();
      } else {
        for (let i = 0; i < 8; i++) {
          const a = (i * TAU) / 8 + m.angle,
            x = m.x + Math.cos(a) * radius,
            y = m.y + Math.sin(a) * radius;
          polygon(x, y, (1 - t) * 10 + 2, 3, a + t * 2);
          ctx.fillStyle = m.color + '45';
          ctx.fill();
          ctx.stroke();
        }
        polygon(m.x, m.y, radius * 0.6, 4, m.angle - t);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  function renderPerfectHalo() {
    if (live.perfectTime <= 0 || !store.data.settings.shake) return;
    ctx.save();
    const fade = Math.min(1, live.perfectTime / 0.18);
    ctx.globalAlpha = fade * 0.75;
    ctx.strokeStyle = C.mint;
    ctx.lineWidth = 2;
    glow(C.mint, 16);
    const radius = 65 + (1 - live.perfectTime / 0.68) * 130;
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      line(
        live.p.x + Math.cos(a) * radius,
        live.p.y + Math.sin(a) * radius,
        live.p.x + Math.cos(a) * (radius + 18),
        live.p.y + Math.sin(a) * (radius + 18)
      );
    }
    ctx.setLineDash([20, 12]);
    circle(live.p.x, live.p.y, 55);
    ctx.stroke();
    ctx.restore();
  }

  function renderRiftShadow() {
    if (!live.riftShadow) return;
    const a = live.riftShadow.actor;
    withShadowActor(a, () => {
      ctx.save();
      ctx.globalAlpha = 0.36 * Math.min(1, live.riftShadow.life / 0.25);
      ctx.translate(live.p.x, live.p.y);
      ctx.rotate(live.p.renderAngle ?? live.p.angle);
      const scale = avatarScale();
      ctx.scale(scale, scale);
      drawAvatar(config().color, false);
      ctx.restore();
    });
  }

  function polygon(x, y, r, n, angle = 0) {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = angle + (i * TAU) / n,
        px = x + Math.cos(a) * r,
        py = y + Math.sin(a) * r;
      if (!i) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  function circle(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.01, r), 0, TAU);
  }
  function line(x, y, tx, ty) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
  }
  function glow(color, blur = 15) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
  }
  function background() {
    const menu = !live.p || ['menu', 'guide', 'records', 'talents', 'fault', 'codex'].includes(live.state);
    art.sky(
      ctx,
      live.state === 'codex' || matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : live.visualTime,
      live.run?.sector || 1,
      !!live.run && isBossRoom(live.run.sector),
      menu && live.state !== 'codex',
      live.sw,
      live.sh
    );
  }
  function renderScorchTrail(t) {
    const dx = t.tx - t.x,
      dy = t.ty - t.y,
      length = Math.hypot(dx, dy);
    if (length < 1) return;
    const firstLevel = t.level === 1,
      age = (t.maxLife || 2) - t.life,
      fade = clamp(Math.min(age / 0.14, t.life / 0.5), 0, 1) * (firstLevel ? 0.48 : 1),
      phase = live.visualTime * 4;
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.lineCap = 'round';
    ctx.globalAlpha = fade * 0.16;
    ctx.strokeStyle = '#ff4d6f';
    ctx.lineWidth = firstLevel ? 22 : 38;
    glow('#ff5273', firstLevel ? 10 : 18);
    line(0, 0, length, 0);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = fade * 0.6;
    ctx.strokeStyle = '#8a234d';
    ctx.lineWidth = firstLevel ? 11 : 18;
    line(0, 0, length, 0);
    ctx.globalAlpha = fade * 0.72;
    ctx.strokeStyle = '#ff765e';
    ctx.lineWidth = firstLevel ? 3 : 5;
    line(0, 0, length, 0);
    ctx.globalAlpha = fade * 0.94;
    ctx.strokeStyle = '#ffdc9c';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([18, 11, 5, 8]);
    ctx.lineDashOffset = -phase * 3;
    line(0, 0, length, 0);
    ctx.setLineDash([]);
    const count = Math.min(firstLevel ? 9 : 18, Math.ceil(length / (firstLevel ? 36 : 18)));
    ctx.beginPath();
    ctx.strokeStyle = '#ffac79';
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = fade * 0.7;
    for (let i = 0; i < count; i++) {
      const x = (length * (i + 0.5)) / count,
        side = i % 2 ? 1 : -1,
        offset = 4 + ((i * 13) % 7);
      ctx.moveTo(x - 6, side * 3);
      ctx.lineTo(x + 2, side * offset);
      ctx.lineTo(x + 8, side * (offset + 2));
    }
    ctx.stroke();
    ctx.fillStyle = '#ffe2a2';
    ctx.globalAlpha = fade * 0.75;
    for (let i = 0; i < Math.min(firstLevel ? 5 : 14, count); i++) {
      const f = (i * 0.618 + phase * 0.035) % 1,
        x = length * f,
        y = Math.sin(i * 7.3 + phase * 0.8) * (6 + (i % 3) * 3),
        r = i % 3 === 0 ? 2.2 : 1.4;
      ctx.fillRect(x - r / 2, y - r / 2, r, r);
    }
    ctx.restore();
  }
  function renderJobEffects() {
    for (const fx of live.jobEffects) {
      const t = 1 - fx.life / fx.max,
        fade = 1 - t,
        ease = 1 - (1 - t) ** 3;
      ctx.save();
      ctx.translate(fx.x, fx.y);
      ctx.lineCap = 'round';
      ctx.globalAlpha = fade * 0.75;
      if (fx.kind === 'mage') {
        const r = 170 * ease;
        glow(C.mint, 18);
        ctx.strokeStyle = C.mint;
        ctx.lineWidth = 7 * fade + 1;
        circle(0, 0, r);
        ctx.stroke();
        ctx.globalAlpha = fade * 0.55;
        ctx.lineWidth = 2;
        circle(0, 0, r * 0.72);
        ctx.stroke();
        ctx.strokeStyle = '#e9ffff';
        ctx.lineWidth = 2;
        for (let i = 0; i < 12; i++) {
          const a = (i * TAU) / 12 + t * 0.3,
            inner = r * 0.68,
            outer = r + 12 * fade;
          line(Math.cos(a) * inner, Math.sin(a) * inner, Math.cos(a) * outer, Math.sin(a) * outer);
        }
      } else if (fx.kind === 'blade') {
        glow(C.gold, 22);
        ctx.strokeStyle = C.gold;
        ctx.lineWidth = 11 * fade + 2;
        for (let i = 0; i < 2; i++) {
          const a = i * Math.PI + t * TAU * 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, 100 + 80 * ease, a, a + 1.55);
          ctx.stroke();
        }
        ctx.strokeStyle = '#fff5d4';
        ctx.lineWidth = 3;
        for (let i = 0; i < 2; i++) {
          const a = i * Math.PI + t * TAU * 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, 105 + 78 * ease, a + 0.08, a + 1.43);
          ctx.stroke();
        }
        ctx.globalAlpha = fade * 0.4;
        ctx.strokeStyle = '#ffc56f';
        ctx.lineWidth = 2;
        circle(0, 0, 180 * ease);
        ctx.stroke();
      } else {
        const r = 25 + 40 * ease;
        glow(C.blue, 20);
        ctx.strokeStyle = C.blue;
        ctx.lineWidth = 5 * fade + 1;
        polygon(0, 0, r, 6, t * 0.45);
        ctx.stroke();
        ctx.strokeStyle = '#e9ffff';
        ctx.lineWidth = 2;
        polygon(0, 0, r * 0.72, 6, -t * 0.5);
        ctx.stroke();
        ctx.globalAlpha = fade * 0.8;
        for (let i = 0; i < 6; i++) {
          const a = (i * TAU) / 6 + t * 0.45;
          polygon(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25, 6 * fade + 2, 4, a);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }
  function render() {
    renderJudgmentColor();
    renderer.begin();
    background();
    ctx.save();
    ctx.translate(live.ox, live.oy);
    ctx.scale(live.scale, live.scale);
    if (live.state === 'boss-reveal' && live.bossReveal) {
      const t = clamp(live.bossReveal.elapsed / D.finalWingmen.revealSeconds, 0, 1),
        ease = t * t * (3 - 2 * t),
        z = 1 + 4.5 * (1 - ease),
        midY = (live.TOP + live.BOTTOM) / 2,
        focusX = W / 2 + live.bossReveal.boss.r * 0.65 * (1 - ease),
        focusY = midY + (live.bossReveal.boss.y + live.bossReveal.boss.r * 0.6 - midY) * (1 - ease);
      ctx.translate(W / 2, midY);
      ctx.scale(z, z);
      ctx.translate(-focusX, -focusY);
    }
    if (!live.p || ['menu', 'guide', 'records', 'talents', 'fault', 'codex', 'challenge', 'range'].includes(live.state)) {
      ctx.restore();
      return;
    }
    art.floor(ctx, { top: live.TOP, bottom: live.BOTTOM }, live.visualTime, live.run.sector, isBossRoom(live.run.sector));
    if (store.data.settings.shake && live.shake > 0.1 && live.state === 'playing')
      ctx.translate((Math.random() - 0.5) * live.shake, (Math.random() - 0.5) * live.shake);
    const accent = live.run.route.color;
    ctx.strokeStyle = accent + '35';
    ctx.lineWidth = 1;
    ctx.strokeRect(30, live.TOP, W - 60, live.BOTTOM - live.TOP);
    for (const [x, y, dx, dy] of [
      [30, live.TOP, 1, 1],
      [W - 30, live.TOP, -1, 1],
      [30, live.BOTTOM, 1, -1],
      [W - 30, live.BOTTOM, -1, -1]
    ]) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y + dy * 24);
      ctx.lineTo(x, y);
      ctx.lineTo(x + dx * 24, y);
      ctx.stroke();
    }
    if (store.data.settings.range) {
      ctx.strokeStyle = config().color + '17';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 9]);
      circle(live.p.x, live.p.y, currentRange());
      ctx.stroke();
      ctx.setLineDash([]);
      if (live.p.classId === 'blade') {
        ctx.strokeStyle = C.gold + '30';
        ctx.beginPath();
        ctx.arc(live.p.x, live.p.y, currentRange(), live.p.angle - live.p.arc / 2, live.p.angle + live.p.arc / 2);
        ctx.stroke();
      }
    }
    for (const o of live.obstacles) art.obstacle(ctx, o, live.visualTime, accent);
    for (const t of live.trails) renderScorchTrail(t);
    for (const h of live.hazards) {
      const f = clamp(1 - h.delay / h.max, 0, 1);
      ctx.fillStyle = h.delay > 0 ? '#ff557418' : '#ff668966';
      circle(h.x, h.y, h.r);
      ctx.fill();
      ctx.strokeStyle = h.delay > 0 ? '#ff7590aa' : '#ffd0df';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ff668930';
      circle(h.x, h.y, h.r * f);
      ctx.fill();
      ctx.strokeStyle = C.pink;
      line(h.x - 10, h.y, h.x + 10, h.y);
      line(h.x, h.y - 10, h.x, h.y + 10);
    }
    journal.drawDrops(ctx, live.visualTime);
    live.expansion.draw(ctx);
    for (const g of live.gems)
      renderCache.gem(ctx, g.x, g.y + Math.sin(live.visualTime * 4 + g.x) * 2, g.value > 20 ? 8 : 4, live.visualTime, C.mint);
    battlefield.draw(ctx, baseFieldBounds(), live.visualTime);
    if (compressionProgress() > 0) {
      const base = baseFieldBounds(),
        b = arenaBounds();
      ctx.save();
      ctx.fillStyle = '#dc668c1c';
      ctx.fillRect(base.left, base.top, b.left - base.left, base.bottom - base.top);
      ctx.fillRect(b.right, base.top, base.right - b.right, base.bottom - base.top);
      ctx.fillRect(b.left, base.top, b.right - b.left, b.top - base.top);
      ctx.fillRect(b.left, b.bottom, b.right - b.left, base.bottom - b.bottom);
      ctx.strokeStyle = '#ff9dab';
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect(b.left, b.top, b.right - b.left, b.bottom - b.top);
      ctx.restore();
    }
    renderEnvironment();
    renderEnemyZones();
    renderAnomaly();
    renderWeaponEffects();
    renderFinishMarks();
    renderEvolutionGround();
    for (const b of live.dashBombs) {
      const charge = 1 - clamp(b.delay / b.max, 0, 1);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.strokeStyle = C.gold;
      ctx.fillStyle = '#ffd28028';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.3 + charge * 0.5;
      circle(0, 0, 90);
      ctx.stroke();
      ctx.setLineDash([8, 10]);
      circle(0, 0, 200);
      ctx.stroke();
      ctx.setLineDash([]);
      glow(C.gold, 16);
      polygon(0, 0, 10 + charge * 8, 4, live.visualTime * 5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    for (const e of live.enemies) renderEnemy(e);
    renderJobEffects();
    for (const g of live.ghosts) {
      ctx.save();
      ctx.globalAlpha = (g.life / 0.32) * 0.48;
      ctx.translate(g.x, g.y);
      ctx.rotate(g.angle);
      drawAvatar(g.color, false);
      ctx.restore();
    }
    for (const s of live.scars) {
      ctx.save();
      ctx.globalAlpha = s.life / s.max;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      renderCache.line(ctx, s.x, s.y, s.tx, s.ty, s.color, s.width, 20);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      line(s.x, s.y, s.tx, s.ty);
      ctx.restore();
    }
    for (const s of live.slashes) renderSlash(s);
    for (const b of live.beams) renderChain(b);
    for (const b of live.bullets) {
      if (b.hold || b.curve || b.rail) {
        ctx.save();
        live.tech.drawShot(ctx, b);
        ctx.restore();
      }
      art.projectile(ctx, b, live.visualTime);
    }
    ctx.shadowBlur = 0;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const a of live.particles) {
      ctx.globalAlpha = clamp(a.life / (a.kind ? 0.4 : 0.35), 0, 1);
      ctx.fillStyle = a.color;
      ctx.strokeStyle = a.color;
      if (a.kind === 'spark') {
        ctx.lineWidth = a.r;
        line(a.x, a.y, a.x - a.vx * 0.045, a.y - a.vy * 0.045);
      } else if (a.kind === 'shard') {
        polygon(a.x, a.y, a.r, 3, a.angle);
        ctx.fill();
      } else ctx.fillRect(a.x - a.r / 2, a.y - a.r / 2, a.r, a.r);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    renderFrostField();
    // Hostile bullets render above attack effects for readability in dense builds.
    art.fx(ctx, !store.data.settings.shake || matchMedia('(prefers-reduced-motion: reduce)').matches);
    renderHostileBullets();
    for (const r of live.rings) {
      ctx.globalAlpha = r.life / r.max;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2;
      circle(r.x, r.y, r.r * (1 - r.life / r.max) + 5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    renderEvolutionPlayer();
    renderFinalWingmen();
    renderRiftShadow();
    live.tech.draw(
      ctx,
      (o, alpha) => {
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.rotate(o.a ?? o.angle);
        ctx.globalAlpha = alpha;
        const scale = avatarScale();
        ctx.scale(scale, scale);
        drawAvatar(C.violet, false);
        ctx.restore();
      },
      live.twin?.actor,
      art.detail > 0.5
    );
    if (live.timeStopRemaining > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(live.p.x, live.p.y, 1200, 0, TAU);
      ctx.clip();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.filter = 'grayscale(1)';
      ctx.drawImage(canvas, 0, 0);
      ctx.restore();
      const elapsed = 1.5 - live.timeStopRemaining;
      if (elapsed < 0.35) {
        ctx.save();
        ctx.strokeStyle = '#e5f8ff';
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.65 * (1 - elapsed / 0.35);
        circle(live.p.x, live.p.y, (700 * elapsed) / 0.35);
        ctx.stroke();
        ctx.restore();
      }
    }
    renderPerfectHalo();
    renderPlayer();
    drawPlayerGauge();
    ctx.textAlign = 'center';
    let lastFontSize = -Infinity;
    for (const t of live.texts) {
      ctx.globalAlpha = Math.min(1, t.life * 2);
      ctx.fillStyle = t.color;
      if (lastFontSize !== t.size) {
        lastFontSize = t.size;
        ctx.font = `bold ${Math.max(16, t.size)}px Segoe UI`;
      }
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    if (live.perfectTime > 0 && store.data.settings.shake) {
      const elapsed = live.perfectDuration - live.perfectTime,
        fade = Math.min(1, elapsed / 0.09, live.perfectTime / 0.2);
      const shade = ctx.createRadialGradient(
        live.ox + live.p.x * live.scale,
        live.oy + live.p.y * live.scale,
        45 * live.scale,
        live.ox + live.p.x * live.scale,
        live.oy + live.p.y * live.scale,
        650 * live.scale
      );
      shade.addColorStop(0, `rgba(5,9,28,${fade * 0.09})`);
      shade.addColorStop(1, `rgba(5,9,28,${fade * 0.5})`);
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, live.sw, live.sh);
    }
    if (live.hitTint > 0) {
      ctx.fillStyle = `rgba(255,60,110,${live.hitTint * 0.15})`;
      ctx.fillRect(0, 0, live.sw, live.sh);
    }
    if (live.screenFlash > 0 && store.data.settings.shake) {
      ctx.fillStyle = `rgba(255,235,200,${live.screenFlash * 0.6})`;
      ctx.fillRect(0, 0, live.sw, live.sh);
    }
    if (live.judgmentFlash > 0) {
      const fade = Math.sin(Math.PI * clamp(live.judgmentFlash / 0.18, 0, 1));
      ctx.fillStyle = `rgba(3,4,12,${fade * (store.data.settings.shake ? 0.8 : 0.35)})`;
      ctx.fillRect(0, 0, live.sw, live.sh);
      ctx.strokeStyle = `rgba(255,226,238,${fade * 0.85})`;
      ctx.lineWidth = 2;
      line(0, live.sh * 0.47, live.sw, live.sh * 0.53);
    }
    renderer.composite(live.timeStopRemaining > 0);
    if (live.parryFlash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${(live.parryFlash / 0.12) * 0.75})`;
      ctx.fillRect(0, 0, live.sw, live.sh);
    }
    if (live.p.hp / live.p.maxHp < 0.3 && live.state === 'playing') {
      const g = ctx.createRadialGradient(live.sw / 2, live.sh / 2, live.sh * 0.25, live.sw / 2, live.sh / 2, live.sw * 0.65);
      g.addColorStop(0, '#ff337700');
      g.addColorStop(1, '#ff33772a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, live.sw, live.sh);
    }
  }
  const hostileGroups = new Map(),
    activeHostileGroups = [];
  function renderHostileBullets() {
    ctx.shadowBlur = 0;
    for (const b of live.hostile) if (b.life > 0 && b.cornerStar) renderCornerStar(b);
    if (live.hostile.length > 180) {
      const groups = activeHostileGroups;
      for (const group of groups) group.length = 0;
      groups.length = 0;
      for (const b of live.hostile) {
        if (b.life <= 0 || b.cornerStar) continue;
        let group = hostileGroups.get(b.color);
        if (!group) {
          group = [];
          group.color = b.color;
          hostileGroups.set(b.color, group);
        }
        if (!group.length) groups.push(group);
        group.push(b);
      }
      renderer.bulletGroups(groups, live.hostile.length < 1000);
      for (const group of groups) group.length = 0;
      groups.length = 0;
      return;
    }
    for (const b of live.hostile) {
      if (b.life <= 0 || b.cornerStar) continue;
      glow(b.color, 8);
      ctx.fillStyle = b.color;
      circle(b.x, b.y, b.r);
      ctx.fill();
      ctx.strokeStyle = '#170e24';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffeaf7';
      circle(b.x, b.y, b.r * 0.45);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }
  function renderBossAura(e) {
    ctx.save();
    ctx.shadowBlur = 0;
    const color = e.spellTime > 0 ? C.violet : e.tempo === 'recovery' ? C.mint : e.colossus && e.phase === 3 ? C.gold : C.pink;
    const pulse = Math.max(0, 1 - (live.visualTime - (e.volleyAt ?? -100)) / 0.45),
      layers = e.colossus ? 3 : 2;
    for (let i = 0; i < layers; i++) {
      const r = e.r + 20 + i * 12,
        turn = live.visualTime * (i % 2 ? -0.28 : 0.2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = 0.2 + pulse * 0.25;
      for (let j = 0; j < 4; j++) {
        ctx.beginPath();
        ctx.arc(e.x, e.y, r, turn + (j * TAU) / 4, turn + (j * TAU) / 4 + 0.85);
        ctx.stroke();
      }
    }
    for (let i = 0; i < (e.colossus ? 8 : 6); i++) {
      const a = live.visualTime * 0.35 + (i * TAU) / (e.colossus ? 8 : 6),
        r = e.r + 25 + pulse * 18;
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = color;
      polygon(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, 3 + pulse * 2, 4, a);
      ctx.fill();
    }
    if (pulse > 0) {
      ctx.globalAlpha = pulse * 0.5;
      ctx.lineWidth = 2;
      ctx.strokeStyle = color;
      circle(e.x, e.y, e.r + 12 + (1 - pulse) * 65);
      ctx.stroke();
    }
    ctx.restore();
  }
  function renderColossusField(e) {
    const color =
      e.ritual > 0
        ? e.ritual <= D.judgment.parryWindow + talentValue('timing')
          ? C.mint
          : C.gold
        : e.spellTime > 0
          ? C.violet
          : e.tempo === 'recovery'
            ? C.mint
            : C.pink;
    const pulse = 0.5 + 0.5 * Math.sin(live.visualTime * 2.4),
      radius = e.r + 54;
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.translate(e.x, e.y);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.3;
    ctx.globalAlpha = 0.13 + pulse * 0.07;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.65, radius * 0.72, 0, 0, TAU);
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.moveTo(e.r * 0.65, -e.r * 0.7);
      ctx.lineTo(e.r * 1.32, -e.r * 1.02);
      ctx.lineTo(e.r * 1.6, -e.r * 0.72);
      ctx.lineTo(e.r * 1.35, -e.r * 0.18);
      ctx.stroke();
      ctx.globalAlpha = 0.38;
      for (let i = 0; i < 3; i++) {
        const y = (-0.65 + i * 0.2) * e.r;
        ctx.fillRect(e.r * 1.18, y, 5 + 8 * pulse, 2);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 0.32;
    for (let i = 0; i < 6; i++) {
      const a = live.visualTime * 0.18 + (i * TAU) / 6,
        x = Math.cos(a) * radius * 1.35,
        y = Math.sin(a) * radius * 0.6;
      ctx.beginPath();
      ctx.moveTo(x, y - 4);
      ctx.lineTo(x + 3, y);
      ctx.lineTo(x, y + 4);
      ctx.lineTo(x - 3, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 0.18 + pulse * 0.14;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, e.r * 0.48, -Math.PI / 2 + live.visualTime * 0.35, -Math.PI / 2 + live.visualTime * 0.35 + 1.2);
    ctx.stroke();
    ctx.restore();
  }
  function renderFrozenShell(e) {
    const r = e.r + 8,
      phase = (e.id % 7) * 0.7,
      twinkle = 0.7 + 0.3 * Math.sin(live.visualTime * 4 + phase);
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#9fe5ff42';
    ctx.strokeStyle = '#d5f8ff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i * TAU) / 8,
        d = r * (i % 2 ? 0.88 : 1.08),
        x = Math.cos(a) * d,
        y = Math.sin(a) * d;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#eaffffb8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, -r * 0.6);
    ctx.lineTo(-r * 0.12, -r * 0.1);
    ctx.lineTo(-r * 0.38, r * 0.46);
    ctx.moveTo(r * 0.14, -r * 0.75);
    ctx.lineTo(r * 0.38, -r * 0.16);
    ctx.lineTo(r * 0.05, r * 0.22);
    ctx.lineTo(r * 0.52, r * 0.6);
    ctx.stroke();
    ctx.fillStyle = '#eaffff';
    ctx.globalAlpha = twinkle;
    for (let i = 0; i < 4; i++) {
      const a = phase + (i * TAU) / 4,
        x = Math.cos(a) * (r + 8),
        y = Math.sin(a) * (r + 8);
      ctx.beginPath();
      ctx.moveTo(x, y - 4);
      ctx.lineTo(x + 2, y);
      ctx.lineTo(x, y + 4);
      ctx.lineTo(x - 2, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  function renderFrostField() {
    const frost = activeNow('frost');
    if (!frost) return;
    const fade = clamp(frost.time / 0.35, 0, 1);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.fillStyle = 'rgba(94,180,255,.09)';
    ctx.fillRect(30, live.TOP, W - 60, live.BOTTOM - live.TOP);
    ctx.strokeStyle = 'rgba(181,232,255,.24)';
    ctx.lineWidth = 2;
    ctx.strokeRect(33, live.TOP + 3, W - 66, live.BOTTOM - live.TOP - 6);
    ctx.fillStyle = '#c6efff';
    ctx.globalAlpha = fade * 0.18;
    for (const [x, y, sx, sy] of [
      [34, live.TOP + 4, 1, 1],
      [W - 34, live.TOP + 4, -1, 1],
      [34, live.BOTTOM - 4, 1, -1],
      [W - 34, live.BOTTOM - 4, -1, -1]
    ]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sx, sy);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(120, 0);
      ctx.lineTo(78, 9);
      ctx.lineTo(96, 20);
      ctx.lineTo(49, 16);
      ctx.lineTo(38, 43);
      ctx.lineTo(26, 26);
      ctx.lineTo(0, 82);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#e8faff';
    ctx.globalAlpha = fade * 0.65;
    for (let i = 0; i < 30; i++) {
      const x = 45 + ((i * 211.7 + live.visualTime * (7 + (i % 3) * 3)) % (W - 90)),
        y = live.TOP + ((i * 97.3 + live.visualTime * (10 + (i % 4) * 4)) % (live.BOTTOM - live.TOP)),
        r = i % 4 === 0 ? 2.8 : 1.4;
      ctx.fillRect(x, y, r, r);
      if (i % 5 === 0) {
        ctx.fillRect(x - 3, y + 1, 7, 1);
        ctx.fillRect(x + 1, y - 3, 1, 7);
      }
    }
    ctx.restore();
  }
  function renderEnemy(e) {
    if (e.keeperTeleport) {
      const t = e.keeperTeleport;
      ctx.save();
      ctx.strokeStyle = C.pink;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 7]);
      circle(t.x, t.y, e.r + 14);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = C.pink;
      circle(t.x, t.y, e.r * (1 - clamp(t.time / 0.95, 0, 1)));
      ctx.fill();
      ctx.restore();
      return;
    }
    if ((e.stun || 0) > 0) {
      ctx.save();
      ctx.strokeStyle = C.violet;
      ctx.lineWidth = 2;
      circle(e.x, e.y, e.r + 8);
      ctx.stroke();
      ctx.fillStyle = C.violet;
      for (let i = 0; i < 3; i++) {
        const a = live.visualTime * 3 + (i * TAU) / 3;
        circle(e.x + Math.cos(a) * 18, e.y - e.r - 12 + Math.sin(a) * 5, 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (e.dead) return;
    ctx.save();
    if (e.age < 0.8) {
      ctx.globalAlpha = 0.25 + e.age * 0.7;
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = e.color;
      circle(e.x, e.y, e.r + 24 * (1 - e.age / 0.8));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (e.telegraph > 0 || (e.type === 'sniper' && e.locked)) {
      const length = e.type === 'sniper' ? 1100 : e.type === 'boss' ? 360 : 320;
      ctx.save();
      ctx.strokeStyle = e.type === 'sniper' ? C.pink + 'b0' : C.gold + '99';
      ctx.lineWidth = e.type === 'sniper' ? 1 : 3;
      if (e.type === 'sniper') {
        const charge = clamp(1 - e.timer / 0.85, 0, 1);
        ctx.translate(e.x, e.y);
        ctx.rotate(e.lockAngle);
        ctx.strokeStyle = charge > 0.8 ? '#ffded1' : C.pink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, e.r + 9, -charge * Math.PI, charge * Math.PI);
        ctx.stroke();
        const gap = 7 + 13 * (1 - charge);
        for (const side of [-gap, gap]) line(24, side, 54, 0);
        ctx.setLineDash([10, 8]);
        ctx.lineDashOffset = -live.visualTime * 45;
        ctx.lineWidth = 1 + charge;
        line(54, 0, length, 0);
      } else {
        ctx.setLineDash([10, 8]);
        line(e.x, e.y, e.x + Math.cos(e.lockAngle) * length, e.y + Math.sin(e.lockAngle) * length);
      }
      ctx.setLineDash([]);
      ctx.restore();
    }
    if (e.ward > 0) {
      ctx.strokeStyle = C.mint;
      ctx.fillStyle = '#80ffdc16';
      ctx.lineWidth = 2;
      circle(e.x, e.y, e.r + 12);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 16, -Math.PI / 2, -Math.PI / 2 + (TAU * e.ward) / e.wardMax);
      ctx.stroke();
    }
    if (e.type === 'warder') {
      ctx.strokeStyle = C.mint;
      polygon(e.x, e.y, e.r + 8, 6, -live.visualTime * 0.6);
      ctx.stroke();
      if (e.timer < 1) {
        ctx.globalAlpha = 0.2;
        circle(e.x, e.y, D.warder.range * (1 - e.timer));
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    if (e.elite) {
      ctx.strokeStyle = C.gold + '66';
      ctx.lineWidth = 1;
      polygon(e.x, e.y, e.r + 9, 6, -live.visualTime);
      ctx.stroke();
    }
    const a = Math.atan2(live.p.y - e.y, live.p.x - e.x);
    glow(e.color, e.spellTime > 0 ? 30 : e.type === 'boss' ? 23 : 10);
    ctx.fillStyle = e.flash > 0 ? '#fff' : e.color + '25';
    ctx.strokeStyle = e.slow > 0 ? C.blue : e.color;
    ctx.lineWidth = e.type === 'boss' ? 3 : 2;
    art.enemy(ctx, e, a, live.visualTime, live.state === 'boss-reveal');
    if (e.type === 'boss') {
      renderBossAura(e);
      renderBossSweep(e);
      if (e.colossus) {
        renderColossusField(e);
        renderCornerPorts(e);
      }
      if (e.spellTime > 0) {
        ctx.strokeStyle = C.violet;
        ctx.lineWidth = 4;
        circle(e.x, e.y, e.r + 35);
        ctx.stroke();
        polygon(e.x, e.y, e.r + 48, 8, live.visualTime * 0.7);
        ctx.stroke();
      }
      if (e.colossus) {
        ctx.strokeStyle =
          e.ritual > 0 ? (e.ritual <= D.judgment.parryWindow + talentValue('timing') ? C.mint : C.gold) : C.pink + '66';
        ctx.lineWidth = 2;
        polygon(e.x, e.y, e.r + 26, 8, live.visualTime * 0.15);
        ctx.stroke();
        if (e.ritual > 0) {
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r + 38, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - e.ritual / D.judgment.warning));
          ctx.stroke();
        }
      }
      if (e.timer < 0.5 && e.telegraph <= 0) {
        ctx.strokeStyle = C.pink + '88';
        ctx.lineWidth = 2;
        circle(e.x, e.y, e.r + 18 + Math.max(0, e.timer) * 20);
        ctx.stroke();
      }
    }
    if (enemyIsFrozen(e)) renderFrozenShell(e);
    ctx.shadowBlur = 0;
    if (e.hp < e.maxHp && e.type !== 'boss') {
      ctx.fillStyle = '#273342';
      ctx.fillRect(e.x - 17, e.y - e.r - 10, 34, 3);
      ctx.fillStyle = e.color;
      ctx.fillRect(e.x - 17, e.y - e.r - 10, 34 * Math.max(0, e.hp / e.maxHp), 3);
      if (live.p.execute && e.hp / e.maxHp <= live.p.execute) {
        ctx.strokeStyle = C.gold;
        ctx.lineWidth = 2;
        line(e.x - 7, e.y - e.r - 18, e.x, e.y - e.r - 13);
        line(e.x, e.y - e.r - 13, e.x + 7, e.y - e.r - 18);
      }
    }
    ctx.restore();
  }
  function drawAvatar(color, detail = true) {
    art.avatar(ctx, live.p.classId, color, live.visualTime, detail, Math.min(1, Math.hypot(live.p.vx, live.p.vy) / live.p.speed));
  }
  function renderPlayer() {
    ctx.save();
    ctx.translate(live.p.x, live.p.y);
    const color = config().color;
    if (activeNow('shield') || live.p.lastLightShieldTime > 0) {
      ctx.fillStyle = '#6ccfff14';
      ctx.strokeStyle = C.blue;
      ctx.lineWidth = 3;
      glow(C.blue, 20);
      circle(0, 0, 43);
      ctx.fill();
      ctx.stroke();
      polygon(0, 0, 47, 6, live.visualTime * 0.6);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    if (activeNow('rage') || activeNow('drain')) {
      ctx.strokeStyle = C.pink + 'aa';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 35, live.visualTime * 3, live.visualTime * 3 + Math.PI * 1.45);
      ctx.stroke();
    }
    if (perfectThreat()) {
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 3;
      circle(0, 0, 47);
      ctx.stroke();
    }
    if (
      live.p.nextStrike > 0 ||
      live.p.killChargeReady ||
      live.p.laserChargeTicks > 0 ||
      live.p.laserStrikeTicks > 0 ||
      live.p.laserFocusTicks > 0 ||
      live.p.sniperEmpowered
    ) {
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 2;
      polygon(0, 0, 23, 4, live.visualTime * 1.5);
      ctx.stroke();
    }
    if (live.p.skillTime > 0) {
      ctx.strokeStyle = color + '99';
      ctx.lineWidth = 2;
      polygon(
        0,
        0,
        (live.p.classId === 'warden' ? live.p.r + D.balance.warden.catchExtraRadius : 39) + Math.sin(live.visualTime * 8) * 2,
        live.p.classId === 'blade' ? 3 : 6,
        live.visualTime * 2
      );
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const a = live.visualTime * 3 + (i * TAU) / 3;
        ctx.fillStyle = color;
        circle(Math.cos(a) * 40, Math.sin(a) * 40, 2);
        ctx.fill();
      }
    }

    // Shared companions render in world coordinates before the player.
    ctx.rotate(live.p.renderAngle ?? live.p.angle);
    ctx.translate(-live.p.recoil * 3, 0);
    const avatarSize = avatarScale();
    ctx.scale(avatarSize, avatarSize);
    if (live.tech.hidden) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      drawAvatar(color);
      ctx.restore();
    } else drawAvatar(color);
    if (live.p.weaponId === 'sniper') {
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 5;
      line(0, 7, 43, 7);
      ctx.lineWidth = 2;
      line(8, 1, 36, 1);
      ctx.strokeRect(10, -5, 12, 6);
      ctx.fillStyle = '#fff5ce';
      ctx.fillRect(37, 3, 10, 8);
    } else if (live.p.weaponId === 'laser') {
      ctx.strokeStyle = C.blue;
      ctx.lineWidth = 3;
      line(0, 12, 34, 12);
      polygon(35, 12, 9, 4, live.visualTime);
      ctx.stroke();
      ctx.fillStyle = '#f0ffff';
      circle(35, 12, 3);
      ctx.fill();
    }
    if (live.p.weaponId === 'special') {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      if (live.p.classId === 'mage') {
        polygon(28, 0, 11, 4, live.visualTime * 3);
        ctx.stroke();
      } else if (live.p.classId === 'blade') {
        line(0, -16, 40, -25);
        line(40, -25, 32, -7);
      } else {
        line(8, 0, 42, 0);
        polygon(40, 0, 6, 4);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  // 判定圈使用世界坐标，不随瞄准、后坐力或外观缩放发生偏移。
  function drawPlayerGauge() {
    const safe = live.p.invuln > 0 || dashProtected(),
      r = live.p.r;
    ctx.save();
    ctx.translate(live.p.x, live.p.y);
    ctx.shadowBlur = 0;
    art.energyCore(ctx, r, live.visualTime, safe);

    const slots = live.p.dashStockMax + Number(!!live.p.freeDash),
      w = 32,
      gap = 3,
      part = (w - gap * (slots - 1)) / slots;
    const offset = Math.max(32, avatarScale() * 39 + 3);
    const orbit = live.p.weaponId === 'orbit',
      below = live.p.y + offset + (orbit ? 7 : 0) < live.BOTTOM - 5;
    const y = below ? offset : -offset - 3;
    if (orbit) {
      const wy = y + (below ? 7 : -7);
      ctx.fillStyle = '#050e1c';
      ctx.fillRect(-17, wy - 1, 34, 5);
      ctx.fillStyle = '#514334';
      ctx.fillRect(-16, wy, 32, 3);
      ctx.fillStyle = C.gold;
      if (live.p.twinOrbits) {
        ctx.fillRect(-5, wy, 10 * orbitWeaponStats().charge, 3);
        ctx.fillStyle = C.mint;
        ctx.fillRect(-16, wy, 10 * orbitWeaponStats(live.p.innerTrack || {}).charge, 3);
        ctx.fillStyle = C.blue;
        ctx.fillRect(6, wy, 10 * orbitWeaponStats(live.p.outerTrack || {}).charge, 3);
      } else ctx.fillRect(-16, wy, 32 * orbitWeaponStats().charge, 3);
    }
    const progress = 1 - clamp(live.p.dashCd / dashRecharge(), 0, 1);
    for (let i = 0; i < slots; i++) {
      const x = -w / 2 + i * (part + gap),
        ready = i < live.p.dashCharges;
      ctx.fillStyle = '#050e1c';
      ctx.fillRect(x - 1, y - 1, part + 2, 5);
      ctx.fillStyle = '#415466';
      ctx.fillRect(x, y, part, 3);
      const free = live.p.freeDash && i === slots - 1;
      ctx.fillStyle = free ? C.violet : ready ? '#73f8df' : '#ffd286';
      ctx.fillRect(x, y, part * (ready || free ? 1 : i === live.p.dashCharges ? progress : 0), 3);
    }
    ctx.restore();
  }
  return { line, render };
};
