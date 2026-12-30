/* v0.9.2: additional build choices and bounded, simulation-time effects. */
(() => {
  const D = RiftData,
    C = D.colors;
  D.bloodCircuitRate = p => (p.bloodCircuit && p.hp / p.maxHp < 0.6 ? 0.01 : 0);
  const rules = { fastAirPeriod: 8 };
  const card = (id, name, icon, tag, pool, desc, apply, extra = {}) => ({
    id,
    name,
    icon,
    tag,
    pool,
    desc,
    apply,
    max: 1,
    color: pool === 'mechanism' ? C.violet : C.mint,
    ...extra
  });
  const body = { excludes: ['giantFrame', 'microFrame', 'nimbleFrame'] };
  const addCompanion =
    (kind, count = 1) =>
    p => {
      for (let i = 0; i < count; i++) p.companions.push({ kind, timer: kind === 'medic' ? D.companions.medic.rate : 0, hits: {} });
    };
  D.upgrades.push(
    card(
      'giantFrame',
      '巨构战体',
      '▣',
      '体型 / 力量',
      'basic',
      '模型与碰撞半径 +25%，基础普攻伤害 +25%。与其他体型改造互斥。',
      p => {
        p.r *= 1.25;
        p.damage *= 1.25;
      },
      body
    ),
    card('microFrame', '微缩拟身', '▫', '体型 / 闪避', 'basic', '模型与碰撞半径 −40%。与其他体型改造互斥。', p => (p.r *= 0.6), body),
    card(
      'nimbleFrame',
      '轻型骨架',
      '»',
      '体型 / 机动',
      'basic',
      '模型与碰撞半径 −25%，移动速度 +10%。与其他体型改造互斥。',
      p => {
        p.r *= 0.75;
        p.speed *= 1.1;
      },
      body
    ),
    card(
      'vulnerability',
      '裂伤刻印',
      '⌁',
      '易伤',
      'mechanism',
      '命中造成生命伤害后叠加 3 秒易伤，每层使后续非中毒伤害 +12%，最多 3 层。环境、折射和陨石等独立特效、双生影子不叠层。',
      p => (p.vulnerability = true)
    ),
    card('airSupport', '空降震荡', '↧', '支援 / 控场', 'basic', '每 12 秒呼叫一次支援，晕眩全场非首领敌人 1 秒。', p => {
      p.airSupport = true;
      p.airClock = 12;
    }),
    card(
      'pulseMedic',
      '战术回流',
      '♥',
      '战术 / 续航',
      'basic',
      '每次成功释放主动技能，回复生命上限的 10%。',
      p => (p.pulseMedic = true)
    ),
    card('hardShell', '重装护壳', '⬡', '生存', 'basic', '获得 25% 伤害减免，与其他减伤叠乘。', p => (p.incomingMultiplier *= 0.75)),
    card(
      'luckyCompanion',
      '幸运伴星',
      '✧',
      '伴星 / 幸运',
      'basic',
      '获得 2 颗幸运伴星：每颗使伴星强化出现概率提高 15 个百分点、普通强化右侧机制卡出现概率提高 8 个百分点。',
      addCompanion('lucky', 2)
    ),
    card(
      'dashBomb',
      '跃迁震弹',
      '◉',
      '冲刺 / 爆炸',
      'mechanism',
      '冲刺起点留下震荡炸弹，1 秒后对半径 200 内敌人造成 120% 普攻伤害并击退；中心 90 范围伤害翻倍。',
      p => (p.dashBomb = true)
    ),
    card(
      'dashPhaseGuard',
      '相位护航',
      '◈',
      '冲刺 / 防御',
      'mechanism',
      '冲刺全程无敌，收招时额外无敌 0.08 秒；完美闪避时改为额外无敌 0.16 秒。',
      p => (p.dashPhaseGuard = true)
    ),
    card(
      'guardianOrbit',
      '智能伴星',
      '◈',
      '伴星 / 追踪',
      'mechanism',
      '若远程伴星的攻击范围内没有敌人，伴星可脱离跟随并追踪攻击。',
      p => (p.guardianOrbit = true),
      { minCompanions: 1 }
    ),
    card(
      'mirrorReflect',
      '镜返回响',
      '⟐',
      '折镜 / 反击',
      'basic',
      '【折镜架势】接住可清除的敌弹时，将其高速反弹；反弹弹体继承敌弹伤害。',
      p => (p.mirrorReflect = true),
      { only: 'warden' }
    ),
    card(
      'companion_gun',
      '急射伴星',
      '⋮',
      '伴星 / 连射',
      'basic',
      '获得 1 颗急射伴星：射程 300，每 0.16 秒射出一枚造成 20% 普攻伤害的子弹；射击 8 秒后换弹 3 秒。',
      addCompanion('gun'),
      { max: 2 }
    ),

    card(
      'stabilizer',
      '矢量稳态',
      '↗',
      '机动 / 环境',
      'basic',
      '移动速度 +12%；推进系统不再受失重漂移、引力潮汐与高阻星尘影响。',
      p => {
        p.stabilizer = true;
        p.speed *= 1.12;
      }
    ),
    card(
      'stillFocus',
      '静止准星',
      '⌖',
      '蓄势',
      'basic',
      '静止 1.2 秒后，下一次普攻暴击率 +15%、伤害 +20%，不可叠加；攻击后重新蓄势。',
      p => (p.stillFocus = true)
    ),
    card(
      'poison',
      '蚀毒星尘',
      '☣',
      '中毒',
      'basic',
      '普攻造成生命伤害附加 1 秒中毒；每 0.5 秒对非首领造成其当前已损生命 10% 的伤害，对首领造成 2.5% 的伤害。',
      p => (p.poison = true)
    ),
    card(
      'companionFrenzy',
      '群星狂潮',
      '✺',
      '主动 / 伴星',
      'mechanism',
      '职业技能或主动技能生效期间，攻击伴星的攻击与环绕速度 +50%，伴星伤害 +20%。',
      p => (p.companionFrenzy = true),
      { requiresAttackCompanion: true, minCompanions: 1 }
    ),
    card(
      'timeStop',
      '静止领域',
      '◉',
      '净空 / 时停',
      'mechanism',
      '释放【净空指令】时，令全场静止 1.5 秒；自身可移动、攻击和释放技能，限时效果暂停计时，技能与冲刺冷却继续流动。',
      p => (p.timeStop = true),
      { requiresActive: 'purge' }
    ),
    card(
      'bloodCircuit',
      '虹吸回路',
      '♡',
      '低血 / 续航',
      'mechanism',
      '命中前生命低于 60% 时，按实际伤害吸血 1%。环境、折射和陨石等独立特效、双生影子不触发。',
      p => (p.bloodCircuit = true)
    ),
    card(
      'dashSunder',
      '裂隙剥离',
      '⟋',
      '冲刺 / 易伤',
      'basic',
      '冲刺收招时，250 范围敌人受到 3 秒易伤，后续受到的非中毒伤害 +10%。',
      p => (p.dashSunder = true)
    ),

    card(
      'bulletRepel',
      '排斥脉环',
      '◎',
      '主动 / 防御',
      'basic',
      '成功释放主动技能时清除周围 300 范围内的可清除敌弹。',
      p => (p.bulletRepel = true)
    ),
    card('kineticHealing', '跃迁修复', '✚', '冲刺 / 续航', 'basic', '每次冲刺回复最大生命的 2%。', p => (p.kineticHealing = true)),
    card(
      'reactiveBurst',
      '反应式干扰',
      '↯',
      '受伤 / 解围',
      'basic',
      '实际受伤时清除周围 280 范围敌弹，并使周围敌人减速 50%，持续 2 秒。',
      p => (p.reactiveBurst = true)
    ),
    card(
      'lowBerserk',
      '背水引擎',
      'ϟ',
      '低血 / 爆发',
      'basic',
      '生命低于 40% 时，非中毒伤害 +25%、移动速度 +15%。',
      p => (p.lowBerserk = true)
    ),
    card('weakPoint', '迟滞瞄准', '⌖', '暴击 / 控制', 'basic', '普攻对减速或冰冻目标的暴击率 +15%。', p => (p.weakPoint = true)),
    card(
      'cruiseRamp',
      '巡航加速',
      '»',
      '移动 / 机动',
      'basic',
      '持续移动 2 秒后移动速度 +12%，攻击距离 +35，攻击速度 +25%；停止或冲刺时重新蓄积。',
      p => (p.cruiseRamp = true)
    ),

    card(
      'companion_medic',
      '医疗伴星',
      '✚',
      '伴星 / 续航',
      'mechanism',
      '获得 2 颗医疗伴星：每颗每 5 秒回复最大生命的 3%，两颗独立生效。',
      addCompanion('medic', 2),
      { max: 1 }
    ),
    card(
      'companion_guard',
      '盾翼伴星',
      '⬡',
      '伴星 / 防御',
      'basic',
      '获得 3 颗盾翼伴星：每颗可拦截接触的可清除敌弹，拦截后冷却 0.4 秒；不攻击。',
      addCompanion('guard', 3)
    ),
    card(
      'companionCoordination',
      '协同锁定',
      '⌖',
      '伴星 / 协同',
      'basic',
      '每拥有 1 颗伴星，射击伴星射程与环刃伴星接触判定半径 +8%，攻击速度 +6%。',
      p => (p.companionCoordination = true)
    ),
    card(
      'riftShadow',
      '跃迁之影',
      '◉',
      '冲刺 / 影子',
      'mechanism',
      '冲刺终点留下最多持续 2.5 秒的影子，受到攻击时消失；影子继承冲刺瞬间的角色强化，造成的伤害降低 50%，场上最多存在一个。',
      p => (p.riftShadow = true)
    ),
    card(
      'lastLightShield',
      '绝境力场',
      '⬡',
      '生存 / 保命',
      'basic',
      '受到致命伤害时保留 1 点生命并获得 1.5 秒无敌力场；每局仅触发一次。',
      p => (p.lastLightShield = true)
    ),
    card(
      'gunCoolant',
      '水冷弹匣',
      '⋮',
      '急射伴星',
      'basic',
      '急射伴星射速 +30%；射击持续时间延长至 10 秒，换弹时间缩短至 1 秒。',
      p => (p.gunCoolant = true),
      { requiresCompanionType: 'gun' }
    ),

    card(
      'aerialPrecision',
      '星轨校准',
      '⌖',
      '伴星 / 成长',
      'basic',
      '每级射击伴星射程 +50、环刃伴星转速 +20%，所有伴星伤害 +18%。',
      p => {
        p.droneRange += 50;
        p.orbitCompanionSpeed = (p.orbitCompanionSpeed || 1) * 1.2;
        p.dronePower *= 1.18;
      },
      { minCompanions: 1, max: 2 }
    ),
    card(
      'airBeacon',
      '信标密阵',
      '↧',
      '支援 / 控场',
      'basic',
      '空降震荡触发间隔从 12 秒缩短至 8 秒，晕眩结束后附加 30% 减速，持续 2 秒。',
      p => {
        p.airBeacon = true;
        p.airClock = Math.min(p.airClock, rules.fastAirPeriod);
      },
      { requires: 'airSupport' }
    )
  );
  D.companions.gun = {
    name: '急射伴星',
    icon: '⋮',
    color: C.gold,
    range: 300,
    speed: 900,
    rate: 0.16,
    power: 0.2,
    pierce: 0,
    radius: 64
  };
  D.companions.lucky = {
    name: '幸运伴星',
    icon: '✶',
    color: '#b6a1ff',
    range: 0,
    speed: 0,
    rate: 0,
    power: 0,
    pierce: 0,
    radius: 132
  };
  D.companions.medic = {
    name: '医疗伴星',
    icon: '✚',
    color: C.mint,
    range: 0,
    speed: 0,
    rate: 5,
    heal: 0.03,
    power: 0,
    pierce: 0,
    radius: 132
  };
  D.companions.guard = { name: '盾翼伴星', icon: '⬡', color: C.blue, range: 0, speed: 0, rate: 0, power: 0, pierce: 0, radius: 96 };
  D.routes.push(
    {
      name: '失联信标阵',
      kind: 'relay',
      trait: 'relay',
      icon: '⌁',
      color: C.mint,
      difficulty: 1.05,
      reward: 1.12,
      tag: '信标 / 机动敌群',
      text: '经验 +12%。信标每 6 秒补充附近技能充能；部分追猎载体会预警后侧向跃迁。'
    },
    {
      name: '镜壳回廊',
      kind: 'prism',
      trait: 'prism',
      icon: '◇',
      color: C.blue,
      difficulty: 1.1,
      reward: 1.2,
      tag: '镜壳 / 反击',
      text: '经验 +20%。部分敌人首次受伤后蓄积反击弹幕，亮起的镜壳会提前预警。'
    },
    {
      name: '离子雨航道',
      kind: 'ion',
      trait: 'ion',
      icon: 'ϟ',
      color: C.violet,
      difficulty: 1.15,
      reward: 1.25,
      tag: '离子 / 空间压力',
      text: '经验 +25%。周期性落雷提前显示落点；部分敌人会蓄力释放双向离子弹。'
    }
  );
  Object.assign(D.routeRank, { relay: 2, prism: 3, ion: 4 });

  window.createRiftExpansion = api => {
    const escorts = [],
      TAU = Math.PI * 2;
    const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
    const p = () => api.player(),
      run = () => api.run();
    function setup() {
      Object.assign(p(), {
        focusClock: 0,
        focusReady: false,
        attackFocusCrit: 0,
        attackFocusDamage: 0,
        cruiseClock: 0,
        airClock: 12,
        regenClock: 0,
        mendCount: 0
      });
      escorts.length = 0;
    }
    function poison(e) {
      const t = run().time;
      if (!(e.poisonUntil >= t)) e.poisonNext = t + 0.5;
      e.poisonUntil = t + 1;
      e.poisonOwner = api.shadowOwner();
    }
    function damageFactor(e, source) {
      const q = p();
      let k = (e.vulnerableUntil > run().time ? 1.1 : 1) * (e.markUntil > run().time ? 1 + 0.12 * (e.markStacks || 0) : 1);
      if (q.lowBerserk && q.hp / q.maxHp < 0.4) k *= 1.25;
      if (q.companionFrenzy && (q.skillTime > 0 || q.extra.some(s => s.time > 0)) && source === 'drone') k *= 1.2;
      return k;
    }
    function critBonus(e, source) {
      return source === 'basic' ? p().attackFocusCrit + (p().weakPoint && api.isSlowed(e) ? 0.15 : 0) : 0;
    }
    function onHit(e, dealt, source) {
      if (dealt <= 0) return;
      const q = p(),
        t = run().time;
      if (q.vulnerability && source !== 'environment') {
        e.markStacks = e.markUntil > t ? Math.min(3, (e.markStacks || 0) + 1) : 1;
        e.markUntil = t + 3;
      }
      if (q.poison && source === 'basic' && !e.dead) poison(e);
      if (e.variant === 'prism' && !e.traitUsed && e.hp > 0) {
        e.traitUsed = true;
        e.traitWarning = 0.75;
        api.ring(e.x, e.y, e.r + 22, '#b6e8ff', 0.75);
      }
    }
    function auxiliary() {
      const q = p();
      if (q.pulseMedic) api.heal(q.maxHp * 0.1);
      if (q.bulletRepel) api.clear(300);
    }
    function dashStart() {
      const q = p();
      if (q.kineticHealing) api.heal(q.maxHp * 0.02);
    }
    function dashEnd() {
      const q = p();
      if (!q.dashSunder) return;
      api.ring(q.x, q.y, 250, '#d9b4ff', 0.4);
      for (const e of api.enemies())
        if (!e.dead && (e.x - q.x) ** 2 + (e.y - q.y) ** 2 <= 250 ** 2) e.vulnerableUntil = run().time + 3;
    }
    function beginAttack() {
      const q = p();
      q.attackFocusCrit = q.focusReady ? 0.15 : 0;
      q.attackFocusDamage = q.focusReady ? 0.2 : 0;
      if (q.focusReady) {
        q.focusReady = false;
        q.focusClock = 0;
      }
    }
    function endAttack() {
      p().attackFocusCrit = 0;
      p().attackFocusDamage = 0;
    }
    function moveFactor() {
      const q = p();
      return (q.lowBerserk && q.hp / q.maxHp < 0.4 ? 1.15 : 1) * (q.cruiseRamp && q.cruiseClock >= 2 ? 1.12 : 1);
    }
    function onHurt() {
      const q = p();
      if (q.reactiveBurst) {
        api.clear(280);
        api.ring(q.x, q.y, 280, '#9eddff', 0.4);
        for (const e of api.enemies())
          if (!e.dead && (e.x - q.x) ** 2 + (e.y - q.y) ** 2 <= 280 ** 2) api.slow(e, 'reactiveBurst', 2, 0.5);
      }
    }
    function updatePlayerEffects(dt, moving) {
      const q = p(),
        r = run(),
        t = r.time;
      const still = !moving && q.dashTime <= 0 && Math.hypot(q.vx, q.vy) < 5;
      if (q.stillFocus) {
        const goal = 1.2;
        if (still) {
          q.focusClock = Math.min(goal, q.focusClock + dt);
          if (q.focusClock >= goal && !q.focusReady) {
            q.focusReady = true;
            api.sound?.('ready', { power: 0.5 });
            api.ring(q.x, q.y, 35, '#ffd280', 0.3);
          }
        } else q.focusClock = 0;
      }
      if (q.cruiseRamp) q.cruiseClock = moving && q.dashTime <= 0 ? Math.min(2, q.cruiseClock + dt) : 0;
      if (q.airSupport) {
        q.airClock -= dt;
        if (q.airClock <= 0) {
          q.airClock += q.airBeacon ? rules.fastAirPeriod : 12;
          api.ring(q.x, q.y, 1000, '#c8adff', 0.55);
          api.sound?.('support');
          api.label(q.x, q.y - 70, '空降震荡', '#c8adff', 18);
          for (const e of api.enemies())
            if (!e.dead && e.type !== 'boss') {
              e.stun = Math.max(e.stun || 0, 1);
              if (q.airBeacon) e.airSlowAt = t + e.stun;
            }
        }
      }
    }
    function update(dt, moving) {
      updatePlayerEffects(dt, moving);
      const q = p(),
        r = run(),
        t = r.time;
      const all = api.enemies(),
        limit = all.length;
      for (let i = 0; i < limit; i++) {
        const e = all[i];
        if (e.dead) continue;
        if (e.airSlowAt != null && t >= e.airSlowAt && !(e.stun > 0)) {
          delete e.airSlowAt;
          api.slow(e, 'airBeacon', 2, 0.3);
        }
        if (e.poisonUntil != null) {
          let count = 0;
          while (e.poisonNext <= t + 1e-9 && e.poisonNext <= e.poisonUntil + 1e-9 && !e.dead && count++ < 2) {
            e.poisonNext += 0.5;
            api.damageOwned(
              e.poisonOwner,
              e,
              Math.max(0, (e.colossus && e.spellDone ? e.maxHp * 0.5 : e.maxHp) - e.hp) * (e.type === 'boss' ? 0.025 : 0.1),
              'poison',
              false,
              undefined,
              true
            );
          }
          if (t > e.poisonUntil) {
            delete e.poisonUntil;
            delete e.poisonNext;
            delete e.poisonOwner;
          }
        }
        if (e.variant && e.age > 0.8 && !(e.stun > 0) && !api.isFrozen(e)) {
          e.traitClock -= dt;
          if (e.variant !== 'prism' && e.traitClock <= 0 && e.traitWarning == null) {
            e.traitWarning = 0.7;
            api.ring(e.x, e.y, e.r + 24, e.color, 0.7);
          }
          if (e.traitWarning != null) {
            e.traitWarning -= dt;
            if (e.traitWarning <= 0) {
              delete e.traitWarning;
              e.traitClock = 5;
              const a = Math.atan2(q.y - e.y, q.x - e.x);
              if (e.variant === 'relay') {
                e.x = clamp(e.x - Math.sin(a) * 65, 60, 1380);
                e.y = clamp(e.y + Math.cos(a) * 65, api.bounds().top + 30, api.bounds().bottom - 30);
              } else {
                for (const angle of e.variant === 'prism' ? [a - 0.22, a, a + 0.22] : [a, a + Math.PI])
                  api.shootEnemy(e, angle, 220, 4, 12);
              }
            }
          }
        }
      }
      roomUpdate(dt);
    }
    function roomStart() {
      escorts.length = 0;
      p().focusClock = 0;
      p().focusReady = false;
      p().cruiseClock = 0;
      run().expansionClock = 0;
    }
    function enemySpawn(e) {
      if (e.type !== 'boss' && e.type !== 'turret' && e.id % 4 === 0 && run().route.trait) {
        e.variant = run().route.trait;
        e.traitClock = 4;
      }
    }
    function roomUpdate(dt) {
      const r = run(),
        q = p();
      if (!r.route.trait || r.roomCleared) return;
      r.expansionClock += dt;
      if (r.route.trait === 'relay' && r.expansionClock >= 6) {
        r.expansionClock -= 6;
        const x = 720,
          y = (api.bounds().top + api.bounds().bottom) / 2;
        api.ring(x, y, 160, '#80ffdc', 0.65);
        if ((q.x - x) ** 2 + (q.y - y) ** 2 <= 160 ** 2) {
          q.dashCd = Math.max(0, q.dashCd - 0.6);
          for (const s of q.extra) s.cd = Math.max(0, s.cd - 1);
          api.label(x, y - 30, '信标补充', '#80ffdc', 18);
        }
      }
      if (r.route.trait === 'ion' && r.expansionClock >= 7) {
        r.expansionClock -= 7;
        api.hazard(q.x - 100, q.y + 50, 45, 1.1, 12, '航道离子落雷');
        api.hazard(q.x + 100, q.y - 50, 45, 1.1, 12, '航道离子落雷');
      }
    }
    function prepareEscorts() {
      escorts.length = 0;
      const q = p();
      if (!q.companions.some(c => c.kind === 'guard')) return false;
      const list = api.companions();
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (c.kind === 'guard' && run().time >= (c.blockReadyAt || 0)) {
          const v = api.position(c, i, list.length, list);
          escorts.push({ c, x: v.x, y: v.y, r: 14 });
        }
      }
      return escorts.length > 0;
    }
    function intercept(b, x1, y1, x2, y2, wallT, playerT) {
      if (b.unclearable) return false;
      let first = null,
        firstT = Math.min(wallT, playerT);
      for (const v of escorts) {
        if (run().time < (v.c.blockReadyAt || 0)) continue;
        const radius = v.r + b.r;
        if (
          Math.max(x1, x2) + radius < v.x ||
          Math.min(x1, x2) - radius > v.x ||
          Math.max(y1, y2) + radius < v.y ||
          Math.min(y1, y2) - radius > v.y
        )
          continue;
        const t = api.circleEntry(x1, y1, x2, y2, v.x, v.y, radius);
        if (t < firstT) {
          firstT = t;
          first = v;
        }
      }
      if (!first) return false;
      first.c.blockReadyAt = run().time + 0.4;
      api.ring(first.x, first.y, 24, '#9ee4ff', 0.2);
      api.burst(first.x, first.y, '#9ee4ff', 3, 40);
      api.sound?.('block', { power: 0.5, priority: 0 });
      return true;
    }
    function draw(c) {
      const q = p(),
        r = run();
      c.save();
      c.shadowBlur = 0;
      if (r.route.trait === 'prism') {
        const b = api.bounds();
        c.strokeStyle = '#8bdcff20';
        c.lineWidth = 1;
        for (let i = 0; i < 6; i++) {
          const x = 90 + i * 250;
          c.beginPath();
          c.moveTo(x, b.top + 12);
          c.lineTo(x + 65, b.top + 65);
          c.moveTo(x, b.bottom - 12);
          c.lineTo(x - 65, b.bottom - 65);
          c.stroke();
        }
      }
      if (r.route.trait === 'ion') {
        const b = api.bounds();
        c.strokeStyle = '#c5a3ff2a';
        c.lineWidth = 1;
        for (let i = 0; i < 8; i++) {
          const x = 80 + i * 180;
          c.beginPath();
          c.moveTo(x, b.top + 8);
          c.lineTo(x + 10, b.top + 20 + Math.sin(r.time + i) * 8);
          c.lineTo(x - 6, b.top + 45);
          c.stroke();
        }
      }
      if (r.route.trait === 'relay') {
        const y = (api.bounds().top + api.bounds().bottom) / 2;
        c.strokeStyle = '#80ffdc55';
        c.lineWidth = 1;
        c.beginPath();
        c.arc(720, y, 160, 0, TAU);
        c.stroke();
        c.strokeRect(706, y - 14, 28, 28);
      }
      if (q.focusReady) {
        c.strokeStyle = '#ffd280';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(q.x, q.y, q.r + 19, -Math.PI / 4, Math.PI * 1.25);
        c.stroke();
      }
      for (const e of api.enemies())
        if (!e.dead) {
          let x = e.x - 6,
            y = e.y - e.r - 14;
          if (e.vulnerableUntil > r.time || e.markUntil > r.time) {
            c.fillStyle = '#db9eff';
            c.fillRect(x, y, 5, 5);
            x += 9;
          }
          if (e.poisonUntil >= r.time) {
            c.fillStyle = '#b2e883';
            c.fillRect(x, y, 5, 5);
          }
          if (e.variant) {
            c.strokeStyle = e.variant === 'prism' ? '#c1eeff' : e.variant === 'ion' ? '#c6a8ff' : '#8eeed3';
            c.lineWidth = 1.2;
            c.beginPath();
            c.arc(e.x, e.y, e.r + 7, 0, TAU);
            c.stroke();
          }
        }
      c.restore();
    }
    return {
      setup,
      update,
      updatePlayerEffects,
      damageFactor,
      critBonus,
      onHit,
      auxiliary,
      dashStart,
      dashEnd,
      beginAttack,
      endAttack,
      moveFactor,
      onHurt,
      roomStart,
      enemySpawn,
      prepareEscorts,
      intercept,
      draw
    };
  };
})();
