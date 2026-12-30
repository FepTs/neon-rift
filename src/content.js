/* 当前内容定义：每个 ID 只定义一次。数值单位见中文注释。 */
window.RiftData=(()=>{
  const B=RiftBalance,D={},C={
  mint: "#80ffdc",
  pink: "#ff6ca5",
  gold: "#ffd280",
  violet: "#b599ff",
  blue: "#6ccfff"
};

  // 按表建立只读查询索引。注册扩展卡后按新长度重建，抽取仍使用原数组顺序。
  const indexes=new WeakMap();
  D.byId=(table,id)=>{
    let index=indexes.get(table);
    if(!index||index.length!==table.length){
      const entries=new Map();
      for(const item of table)if(!entries.has(item.id))entries.set(item.id,item);
      index={length:table.length,entries};
      indexes.set(table,index);
    }
    return index.entries.get(id);
  };
  D.colors=C;D.balance=B;
  D.easterEggSeed='FEPT-STAR-080'; // 彩蛋种子：修改此处即可同步更换提示字符和入口口令，使用大写英文/数字。

  // 职业基础：hp 生命，damage 普攻伤害，rate 攻击间隔（秒，越小越快），range 射程，speed 移速，skillCD 职业冷却。
  D.classes={
  mage: {
    name: "星术师",
    title: "ASTRAL WEAVER",
    icon: "✧",
    color: "#80ffdc",
    hp: 110,
    damage: 18,
    rate: 0.36,
    range: 450,
    speed: 248,
    dashDamage: 0,
    skillCD: 14,
    skill: "星核超频",
    passive: "闪避",
    text: "发射星弹远程作战，开启超频提升连射能力。",
    details: "生命 110 · 伤害 18 · 攻击间隔 0.36 秒 · 射程 450",
    active: "清除周围敌弹；随后 3 秒内普攻速度 +40%，星弹穿透 +1。",
    dash: "冲刺前 3/4 距离无敌；完美闪避时全程无敌并返还 0.5 秒冲刺冷却。"
  },
  blade: {
    name: "断光刃",
    title: "RIFT RONIN",
    icon: "⟋",
    color: "#ffd280",
    hp: 135,
    damage: 32,
    rate: 0.44,
    range: 155,
    speed: 265,
    dashDamage: 92,
    skillCD: 12,
    skill: "残月解放",
    passive: "拔刀",
    text: "近身挥斩，冲刺释放拔刀斩，命中首领积累破势。",
    details: "生命 135 · 伤害 32 · 攻击间隔 0.44 秒 · 刀距 155",
    active: "释放周身重斩；随后 3.5 秒内普攻速度 +40%，刀距 +25%，减伤 35%。",
    dash: "拔刀基础伤害 92，对首领额外伤害倍率 ×1.2；冲刺前 3/4 距离无敌。完美闪避时全程无敌并返还 0.5 秒冲刺冷却。"
  },
  warden: {
    name: "折镜卫",
    title: "MIRROR VANGUARD",
    icon: "⬡",
    color: "#6ccfff",
    hp: 150,
    damage: 22,
    rate: 0.54,
    range: 300,
    speed: 258,
    dashDamage: 0,
    skillCD: 5.5,
    skill: "折镜架势",
    passive: "瞬闪接弹",
    text: "每 4 秒恢复 1 镜能；镜能可触发武器专属攻击效果。",
    details: "生命 150 · 伤害 22 · 攻击间隔 0.54 秒 · 射程 300 · 镜能上限 6",
    active: "接弹架势持续 0.7 秒，期间减伤 50%；每接住 1 枚敌弹积蓄 2 镜能。",
    dash: "基础冲刺距离为 170，冲刺期间全程无敌；起步前 0.12 秒接弹可积蓄 1 镜能。完美闪避返还 0.5 秒冲刺冷却。"
  }
};

  // difficulties 内容表；ID 用于存档，保持稳定。
  D.difficulties=[
  {
    id: "standard",
    name: "裂隙",
    hp: 0.85,
    damage: 0.8,
    speed: 0.9,
    currency: 1,
    desc: "标准挑战 · 进关回复20点血量"
  },
  {
    id: "hard",
    name: "深渊",
    hp: 1.1,
    damage: 1.0,
    speed: 1.05,
    currency: 1.2,
    desc: "敌人更强 · 出怪更快 · 星髓收益+20%"
  },
  {
    id: "nightmare",
    name: "噩梦",
    hp: 1.45,
    damage: 1.3,
    speed: 1.15,
    currency: 1.5,
    desc: "极限挑战 · 天赋禁用 · 星髓收益+50%"
  }
];

  // 局外天赋：cost 基础星髓价格，max 最高等级，parent 前置 ID。效果在 game.js 的 talent 调用处。
  D.talents=[
  {
    id: "vital",
    branch: 0,
    name: "晶体骨骼",
    icon: "♡",
    max: 3,
    cost: 25,
    desc: "每级最大生命 +5。"
  },
  {
    id: "recovery",
    branch: 0,
    parent: "vital",
    name: "归航修复",
    icon: "✚",
    max: 3,
    cost: 30,
    desc: "每级进入新房间时恢复 3 点生命。"
  },
  {
    id: "reserve",
    branch: 0,
    parent: "recovery",
    name: "余命护盾",
    icon: "⬡",
    max: 1,
    cost: 100,
    desc: "每局第一次致命伤害保留 1 生命，无敌 2 秒。"
  },
  {
    id: "edge",
    branch: 1,
    name: "武器校准",
    icon: "⌖",
    max: 3,
    cost: 25,
    desc: "每级普攻伤害 +2%。"
  },
  {
    id: "flow",
    branch: 1,
    parent: "edge",
    name: "跃迁记忆",
    icon: "↯",
    max: 3,
    cost: 45,
    desc: "每级冲刺冷却缩短 2%。"
  },
  {
    id: "focus",
    branch: 1,
    parent: "flow",
    name: "精神回路",
    icon: "✧",
    max: 2,
    cost: 85,
    desc: "每级职业技能冷却缩短 3%。"
  },
  {
    id: "pull",
    branch: 2,
    name: "星屑感应",
    icon: "◌",
    max: 3,
    cost: 25,
    desc: "每级拾取范围 +15。"
  },
  {
    id: "inherit",
    branch: 2,
    parent: "pull",
    name: "回声传承",
    icon: "◈",
    max: 1,
    cost: 110,
    desc: "每局开场获得一次随机三选一强化。"
  },
  {
    id: "shell",
    branch: 0,
    parent: "reserve",
    name: "晶壳铭文",
    icon: "⬡",
    max: 3,
    cost: 50,
    desc: "每级受到伤害降低 2%。"
  },
  {
    id: "graceMemory",
    branch: 0,
    parent: "shell",
    name: "收招记忆",
    icon: "↗",
    max: 3,
    cost: 80,
    desc: "每级完美闪避后额外无敌时间 +0.03 秒。"
  },
  {
    id: "optics",
    branch: 1,
    parent: "focus",
    name: "远光刻度",
    icon: "⌖",
    max: 2,
    cost: 60,
    desc: "每级普攻距离 +8，近战亦生效。"
  },
  {
    id: "precision",
    branch: 1,
    parent: "optics",
    name: "精密研磨",
    icon: "✦",
    max: 3,
    cost: 80,
    desc: "每级暴击率 +1%。"
  },
  {
    id: "bounty",
    branch: 2,
    parent: "inherit",
    name: "星髓精炼",
    icon: "✧",
    max: 3,
    cost: 80,
    desc: "每级星髓结算 +3%。"
  },
  {
    id: "insight",
    branch: 2,
    parent: "bounty",
    name: "经验共鸣",
    icon: "◌",
    max: 3,
    cost: 65,
    desc: "结束时，房间内未拾取的经验自动提取比例 +5%。"
  },
  {
    id: "reroll",
    branch: 2,
    parent: "insight",
    name: "命运重织",
    icon: "⟳",
    max: 1,
    cost: 55,
    desc: "每局额外获得 1 次升级重选。"
  },
  {
    id: "orbital",
    branch: 3,
    name: "群星学识",
    icon: "◈",
    max: 3,
    cost: 40,
    desc: "每级伴星伤害 +3.5%。",
    costStep: 0,
  },
  {
    id: "tactics",
    branch: 3,
    parent: "orbital",
    name: "战术训练",
    icon: "ϟ",
    max: 3,
    cost: 35,
    desc: "每级主动技能冷却缩短 3%。"
  },
  {
    id: "protocol",
    branch: 3,
    parent: "tactics",
    name: "协议编译",
    icon: "≡",
    max: 2,
    cost: 65,
    desc: "每级轨道支援间隔缩短 5%。",
  },
  {
    id: "timing",
    branch: 3,
    parent: "protocol",
    name: "刹那洞察",
    icon: "◇",
    max: 2,
    cost: 95,
    desc: "每级巨像盾反、刹那拔刀、折镜架势的判定窗口 +0.025 秒。"
  }
];

  // routes 内容表；ID 用于存档，保持稳定。
  D.routes=[
  {
    name: "赤潮熔炉",
    kind: "elite",
    icon: "◇",
    color: "#ff6ca5",
    difficulty: 1.2,
    reward: 1.3,
    tag: "精英 / 额外进化",
    text: "精英出现概率 ×1.2，出怪间隔 −0.1 秒，经验 +30%；通关额外获得一次强化。"
  },
  {
    name: "静谧花园",
    kind: "heal",
    icon: "✧",
    color: "#80ffdc",
    difficulty: 0.9,
    reward: 1,
    tag: "休整 / 生命补给",
    text: "进入房间回复 24 生命，敌人数量与生命降低。"
  },
  {
    name: "星屑矿场",
    kind: "rich",
    icon: "❖",
    color: "#ffd280",
    difficulty: 1.1,
    reward: 1.15,
    tag: "成长 / 富集",
    text: "敌人生命提高，经验 +15%；通关额外获得星髓。"
  },
  {
    name: "时间断层",
    kind: "fast",
    icon: "↯",
    color: "#b599ff",
    difficulty: 1.15,
    reward: 1.20,
    tag: "疾速 / 机动",
    text: "敌人移速 +15%，冲刺冷却 −20%，经验 +20%。"
  },
  {
    name: "漂流遗迹",
    kind: "normal",
    icon: "⌘",
    color: "#6ccfff",
    difficulty: 1,
    reward: 1.05,
    tag: "掩体 / 标准",
    text: "更多掩体阻挡双方弹幕，经验 +5%。"
  }
];

  // relics 内容表；ID 用于存档，保持稳定。
  D.relics=[
  {
    id: "hourglass",
    name: "逆时沙漏",
    icon: "⌛",
    color: "#b599ff",
    desc: "所有主动技能冷却减少 1.2 秒；完美闪避时额外返还 0.35 秒冲刺冷却。",
    apply: p=>{p.extraCooldownFlat=(p.extraCooldownFlat||0)+1.2;p.perfectDashRelic=(p.perfectDashRelic||0)+.35;for(const slot of p.extra){slot.cd=Math.max(0,slot.cd-1.2);if(slot.totalCd)slot.totalCd=Math.max(0,slot.totalCd-1.2);}}
  },
  {
    id: "bloodmoon",
    healthMultiplier: .82,
    name: "赤月之誓",
    icon: "◐",
    color: "#ff6ca5",
    desc: "普攻伤害 +20%，生命上限 −18%；获得时当前生命同比减少。",
    apply: p=>{const factor=D.byId(D.relics, 'bloodmoon').healthMultiplier;p.damage*=1.2;p.maxHp=Math.round(p.maxHp*factor);p.hp=Math.min(p.maxHp,Math.max(1,p.hp*factor));}
  },
  {
    id: "battery",
    name: "永动星核",
    icon: "✦",
    color: "#80ffdc",
    desc: "普攻命中返还 0.08 秒职业技能冷却；普攻伤害 −5%。",
    apply: p=>{p.battery=true;p.damage*=.95;}
  },
  {
    id: "mirror",
    name: "破镜残片",
    icon: "◇",
    color: "#6ccfff",
    desc: "冲刺结束时清除终点小范围内可清除的敌弹。",
    apply: p=>{p.mirror=true;}
  },
  {
    id: "crown",
    name: "群星王冠",
    icon: "♛",
    color: "#ffd280",
    desc: "获得 1 颗随机远程攻击伴星，使伴星强化出现概率提高 20 个百分点。",
    apply: (p,run,random)=>{const kinds=[['drone','normal'],['companion_lance','lance'],['companion_mortar','mortar'],['companion_gun','gun']].filter(([id])=>(run.upgrades[id]||0)<RiftData.byId(RiftData.upgrades, id).max);if(!kinds.length)return;const [id,kind]=kinds[Math.floor(random()*kinds.length)];p.crownCompanionCard=id;p.crownCompanionChance=.2;if(kind==='normal')p.drones++;else p.companions.push({kind,timer:0,hits:{}});}
  },
  {
    id: "winter",
    name: "凛冬之心",
    icon: "❄",
    color: "#6ccfff",
    desc: "普攻造成伤害时有 35% 概率使敌人减速 3 秒；对减速敌人伤害 +10%（中毒、环境伤害除外）。",
    apply: p=>{p.winter=true;}
  },
  {
    id: "oasis", name: "绿洲果实", icon: "✿", color: "#80ffb4",
    desc: "立即回复相当于最大生命 100% 的生命，并重置所有技能冷却。",
    apply: p=>{p.hp=p.maxHp;p.skillCd=0;if(p.doubleCast)p.skillStock=2;for(const slot of p.extra)slot.cd=0;p.dashCd=0;p.dashCharges=p.dashStockMax;}
  },
  {
    id: "phantom", name: "幻影星核", icon: "✧", color: "#b599ff",
    desc: "获得 25% 闪避率。",
    apply: p=>{p.dodgeChance=(p.dodgeChance||0)+.25;}
  },
  {
    id: "overclock", name: "超频模块", icon: "ϟ", color: "#ffb680",
    desc: "攻击速度 +30%；造成的伤害 −12%。",
    apply: p=>{p.rate/=1.3;p.relicDamageMultiplier=(p.relicDamageMultiplier??1)*.88;}
  },
  {
    id: "refreshModule", name: "刷新模块", icon: "⟳", color: "#a4e8ff",
    desc: "立即获得 2 次重织机会。",
    apply: (p,run)=>{run.rerolls+=2;}
  }
];

  // K/L 技能：cd 冷却秒数，duration 持续秒数。描述 desc 请与行为同步。
  D.actives=[
  {
    id: "rage",
    name: "狂暴脉冲",
    icon: "ϟ",
    color: "#ff6ca5",
    cd: 18,
    duration: 3.5,
    tag: "爆发",
    desc: "3.5 秒内普攻速度 +30%，暴击率 +15%。"
  },
  {
    id: "shield",
    name: "无相护盾",
    icon: "⬡",
    color: "#6ccfff",
    cd: 20,
    duration: 1.5,
    tag: "防御",
    desc: "展开力场护盾，获得 1.5 秒无敌。"
  },
  {
    id: "drain",
    name: "血契汲取",
    icon: "♡",
    color: "#ff6ca5",
    cd: 24,
    duration: 3.5,
    tag: "续航",
    desc: "消耗当前生命的 10%；3.5 秒内按实际伤害的 3% 回复生命，每次击杀额外回复已损生命的 6%。"
  },
  {
    id: "renewal",
    name: "复苏疾行",
    icon: "↗",
    color: "#b599ff",
    cd: 22,
    duration: 3,
    tag: "灵活",
    desc: "立即恢复 30% 最大生命；获得 40% 移速加成，3 秒内线性衰减至零。"
  },
  {
    id: "frost",
    name: "凛冬领域",
    icon: "❄",
    color: "#b599ff",
    cd: 20,
    duration: 3.5,
    tag: "控制",
    desc: "全场敌人与敌弹减速 55%，首领减速 30%，持续 3.5 秒。"
  },
  {
    id: "purge",
    name: "净空指令",
    icon: "◎",
    color: "#6ccfff",
    cd: 21,
    duration: 0,
    tag: "解围",
    desc: "清除全场敌弹；每枚返还 0.125 秒冷却，最多返还 6 秒。"
  }
];

  // modules 内容表；ID 用于存档，保持稳定。
  D.modules={
  core: [
    {
      id: "standard",
      name: "标准核心",
      icon: "◎",
      desc: "保持职业技能的原始冷却、持续时间和增益强度。",
      apply: p=>{}
    },
    {
      id: "compressed",
      name: "压缩超频",
      icon: "✦",
      desc: "职业技能冷却缩短 20%，技能增益强度 +12%，持续时间 −36%。爆发更集中，空窗期更短。",
      apply: p=>{p.skillMax*=.8;p.skillDuration*=.64;p.skillPower*=1.12;}
    },
    {
      id: "sustain",
      name: "恒流核心",
      icon: "≈",
      desc: "职业技能持续时间 +30%，冷却时间 +25%。",
      apply: p=>{p.skillDuration*=1.3;p.skillMax*=1.25;}
    },
    {
      id: "burst",
      name: "蓄能核心",
      icon: "✹",
      desc: "职业技能增益强度 +25%，冷却时间 +20%。",
      apply: p=>{p.skillPower*=1.25;p.skillMax*=1.2;}
    }
  ],
  mobility: [
    {
      id: "standard",
      name: "标准跃迁",
      icon: "↗",
      desc: "基础冲刺距离 250；折镜卫为 170。",
      apply: p=>{}
    },
    {
      id: "long",
      name: "长程轨道",
      icon: "⇢",
      desc: "冲刺距离 +20%，充能时间不变。",
      apply: p=>{p.dashDistance*=1.2;}
    },
    {
      id: "fast",
      name: "瞬发推进",
      icon: "↯",
      desc: "冲刺速度 +20%，充能时间 −10%。",
      apply: p=>{p.dashSpeed*=1.2;p.dashMax*=.9;}
    },
    {
      id: "guarded",
      name: "防护尾流",
      icon: "⬡",
      desc: "完美闪避收招时额外无敌 +0.12 秒。",
      apply: p=>{p.dashGrace+=.12;}
    }
  ]
};

  // moduleNames 内容表；ID 用于存档，保持稳定。
  D.moduleNames={
  core: "职业核心",
  mobility: "机动组件"
};

  // applyModules 内容表；ID 用于存档，保持稳定。
  D.applyModules=(p,modules)=>{for(const slot of ['core','mobility'])(D.modules[slot].find(m=>m.id===modules?.[slot])||D.modules[slot][0]).apply(p);};

  // achievements 内容表；ID 用于存档，保持稳定。
  D.achievements=[
  {
    "id": "first",
    "name": "第一束光",
    "tier": 0,
    "title": "初醒之光",
    "hidden": false,
    "desc": "累计击破 5 个敌人。",
    "stat": "kills",
    "goal": 5,
    "icon": "✧"
  },
  {
    "id": "hunter",
    "name": "百战回声",
    "tier": 0,
    "title": "裂隙猎手",
    "hidden": false,
    "desc": "累计击破 100 个敌人。",
    "stat": "kills",
    "goal": 100,
    "icon": "⌖"
  },
  {
    "id": "caster",
    "name": "战术大师",
    "tier": 0,
    "title": "战术编织者",
    "hidden": false,
    "desc": "累计释放职业技能或主动技能 50 次。",
    "stat": "casts",
    "goal": 50,
    "icon": "✦"
  },
  {
    "id": "renewal",
    "name": "生息不止",
    "tier": 0,
    "title": "逐光行者",
    "hidden": false,
    "desc": "累计使用复苏疾行 20 次。",
    "stat": "renewals",
    "goal": 20,
    "icon": "»"
  },
  {
    "id": "slayer",
    "name": "斩尽夜色",
    "tier": 1,
    "title": "断夜之刃",
    "hidden": false,
    "desc": "累计拔刀造成击杀 50 次。",
    "stat": "dashKills",
    "goal": 50,
    "icon": "⟋"
  },
  {
    "id": "combo",
    "name": "势不可挡",
    "tier": 1,
    "title": "连星",
    "hidden": false,
    "desc": "单局达到 20 连击。",
    "stat": "bestCombo",
    "goal": 20,
    "icon": "ϟ"
  },
  {
    "id": "clear",
    "name": "弹幕终结",
    "tier": 1,
    "title": "净空者",
    "hidden": false,
    "desc": "技能累计清除 350 枚敌方子弹。",
    "stat": "purged",
    "goal": 350,
    "icon": "◎"
  },
  {
    "id": "riftClear",
    "name": "裂隙归航",
    "tier": 1,
    "title": "破隙者",
    "hidden": false,
    "desc": "在裂隙难度击败第六关首领。",
    "stat": "winsStandard",
    "goal": 1,
    "icon": "✧"
  },
  {
    "id": "perfect",
    "name": "无尘之境",
    "tier": 2,
    "title": "无尘",
    "hidden": false,
    "desc": "累计无伤通过 5 个房间。",
    "stat": "perfectRooms",
    "goal": 5,
    "icon": "◇"
  },
  {
    "id": "thousand",
    "name": "千星陨落",
    "tier": 2,
    "title": "千星之刃",
    "hidden": false,
    "desc": "累计击破 800 个敌人。",
    "stat": "kills",
    "goal": 800,
    "icon": "✹"
  },
  {
    "id": "combo50",
    "name": "星河奔流",
    "tier": 2,
    "title": "星河",
    "hidden": false,
    "desc": "达成 50 连击。",
    "stat": "bestCombo",
    "goal": 50,
    "icon": "ϟ"
  },
  {
    "id": "graze50",
    "name": "毫厘之间",
    "tier": 2,
    "title": "掠光者",
    "hidden": false,
    "desc": "累计触发 50 次完美闪避。",
    "stat": "perfectDodges",
    "goal": 50,
    "icon": "◇"
  },
  {
    "id": "clear2000",
    "name": "澄净星空",
    "tier": 2,
    "title": "澄空",
    "hidden": false,
    "desc": "累计清除 2000 枚敌弹。",
    "stat": "purged",
    "goal": 2000,
    "icon": "✧"
  },
  {
    "id": "kills5000",
    "name": "万籁星尘",
    "tier": 3,
    "title": "星尘裁决",
    "hidden": false,
    "desc": "累计击破 4000 个敌人。",
    "stat": "kills",
    "goal": 4000,
    "icon": "✹"
  },
  {
    "id": "perfect100",
    "name": "踏隙而行",
    "tier": 3,
    "title": "时隙旅者",
    "hidden": false,
    "desc": "累计完成 150 次完美闪避。",
    "stat": "perfectDodges",
    "goal": 150,
    "icon": "✧"
  },
  {
    "id": "parry10",
    "name": "逆转审判",
    "tier": 3,
    "title": "逆命",
    "hidden": false,
    "desc": "累计完成 15 次首领审判盾反。",
    "stat": "parries",
    "goal": 15,
    "icon": "⬡"
  },
  {
    "id": "versatile",
    "name": "三相之光",
    "tier": 3,
    "title": "三相行者",
    "hidden": false,
    "desc": "用三个职业分别通过第十关。",
    "stat": "tenRoomClassesWon",
    "goal": 3,
    "icon": "◈"
  },
  {
    "id": "combo100",
    "name": "百光一瞬",
    "tier": 3,
    "title": "流光无尽",
    "hidden": true,
    "desc": "达成 100 连击。",
    "stat": "bestCombo",
    "goal": 100,
    "icon": "ϟ"
  },
  {
    "id": "perfectDance",
    "name": "星海独舞",
    "tier": 3,
    "title": "群星为幕",
    "hidden": true,
    "desc": "无伤通过星海轮舞。",
    "stat": "perfectDance",
    "goal": 1,
    "icon": "☽"
  },
  {
    "id": "hiddenSignal",
    "name": "第十一道裂隙",
    "tier": 3,
    "title": "星外来信",
    "hidden": true,
    "desc": "通过隐藏种子抵达星光背后的页面。",
    "stat": "secretFound",
    "goal": 1,
    "icon": "✧"
  },
  {
    "id": "nightmareClear",
    "name": "长夜终结",
    "tier": 4,
    "title": "长夜尽头",
    "hidden": false,
    "desc": "使用断光刃、星术师、折镜卫分别在噩梦难度通关。",
    "stat": "nightmareClassesWon",
    "goal": 3,
    "icon": "✺"
  },
  {
    "id": "untouchedBoss",
    "name": "镜海无痕",
    "tier": 4,
    "title": "无瑕星海",
    "hidden": true,
    "desc": "无伤通过第十关。",
    "stat": "flawlessFinal",
    "goal": 1,
    "icon": "⬡"
  },
  {
    "id": "crystalBlast",
    "name": "晶核过载",
    "title": "引爆者",
    "tier": 0,
    "hidden": false,
    "desc": "累计引爆 10 根裂隙高能晶桩。",
    "stat": "crystalsTriggered",
    "goal": 10,
    "icon": "◈"
  },
  {
    "id": "shardCollector",
    "name": "淘光者",
    "title": "淘金者",
    "tier": 0,
    "hidden": false,
    "desc": "累计收集 500 点星髓。",
    "stat": "totalEarned",
    "goal": 500,
    "icon": "✧"
  },
  {
    "id": "swarmSquad",
    "name": "群星编队",
    "title": "星群领航",
    "tier": 1,
    "hidden": false,
    "desc": "单局中同时拥有 4 颗伴星。",
    "stat": "companionsMax",
    "goal": 4,
    "icon": "✣"
  },
  {
    "id": "arsenalMaster",
    "name": "神兵毕集",
    "title": "兵器大师",
    "tier": 2,
    "hidden": false,
    "desc": "解锁三大职业的全部 9 把签名武器。",
    "stat": "weaponsUnlocked",
    "goal": 9,
    "icon": "⚔"
  },
  {
    "id": "mechanismMaster",
    "name": "械化狂潮",
    "title": "构筑智械",
    "tier": 2,
    "hidden": false,
    "desc": "单局内同时拥有至少 6 种不同的【机制池】强化。",
    "stat": "maxMechanisms",
    "goal": 6,
    "icon": "⚙"
  },
  {
    "id": "flawlessAbyssMid",
    "name": "深渊无瑕",
    "title": "深渊掠影",
    "tier": 2,
    "hidden": true,
    "desc": "在深渊或更高难度下，无伤击败第六关首领。",
    "stat": "flawlessAbyssMid",
    "goal": 1,
    "icon": "✦"
  },
  {
    "id": "grazeChain",
    "name": "瞬息千机",
    "title": "踏浪逐光",
    "tier": 3,
    "hidden": false,
    "desc": "5 秒内连续成功触发 3 次完美闪避。",
    "stat": "rapidDodges",
    "goal": 1,
    "icon": "↯"
  },
  {
    "id": "eroDamageRun",
    "name": "逆境朝圣",
    "title": "万劫归途",
    "tier": 4,
    "hidden": true,
    "desc": "在噩梦难度每次选择当次最高风险场景，并通关十关远征。",
    "stat": "hardestNightmare",
    "goal": 1,
    "icon": "✺"
  }
];

  // 成就条件以成就目录中的获取条件为准；沿用既有 ID 以兼容存档。
  for(const [id,goal,desc,tier] of [
    ['swarmSquad',6,'单局中同时拥有 6 颗伴星。',1],
    ['thousand',1000,'累计击破 1000 个敌人。',2],
    ['graze50',100,'累计触发 100 次完美闪避。',2],
    ['kills5000',4500,'累计击破 4500 个敌人。',3],
    ['perfect100',200,'累计完成 200 次完美闪避。',3],
    ['parry10',10,'累计完成 10 次首领审判盾反。',2],
    ['perfectDance',1,'无伤通过星海轮舞。',2],
    ['eroDamageRun',1,'在噩梦难度每次选择当次最高风险场景，并通关十关远征。',3]
  ])Object.assign(D.achievements.find(a=>a.id===id),{goal,desc,tier});
  D.achievements.push(
    {id:'bloodFeast',name:'血潮不息',tier:2,title:'饮血之星',hidden:true,desc:'单局内吸血总量超过 1000 点。',stat:'bloodFeast',goal:1,icon:'♥'},
    {id:'companionTen',name:'群星漫天',tier:2,title:'星群之主',hidden:true,desc:'单局中同时拥有 12 颗伴星。',stat:'companionsMax',goal:12,icon:'✣'},
    {id:'bossChallengeAll',name:'群星试炼',tier:4,title:'弹幕征服者',hidden:false,desc:'通关全部 BOSS 挑战。',stat:'bossChallengeCount',goal:5,icon:'✺'},
    {id:'absoluteZero',name:'绝对零度',tier:2,title:'永恒霜界',hidden:true,desc:'时停期间使用凛冬领域触发隐藏冰冻效果。',stat:'absoluteZero',goal:1,icon:'❄'},
    {id:'mightyStrike',name:'力大砖飞',tier:3,title:'破星之力',hidden:true,desc:'一记普攻造成至少 1500 点伤害。',stat:'mightyStrike',goal:1,icon:'✹'},
    {id:'highHealth',name:'生命洪流',tier:2,title:'不灭生机',hidden:true,desc:'生命值超过 240。',stat:'highHealth',goal:1,icon:'♥'}
  );

  // passives 内容表；ID 用于存档，保持稳定。
  // 保留 ID 以继承已购买的协议；局内护膜与支援强化仍可获得。
  D.passives=[
    {id:'stride',name:'轻步回路',icon:'»',color:C.mint,desc:'移动速度 +16%，普攻速度 +12%。'},
    {id:'aegis',name:'锋芒协议',icon:'✦',color:C.mint,desc:'初始攻击力 +4，暴击率 +8%。'},
    {id:'support',name:'流转协议',icon:'≡',color:C.mint,desc:'职业技能、主动技能与冲刺冷却缩短 15%；触发完美闪避时额外返还职业技能和各主动技能总冷却的 10%。'}
  ];

  // 伴星：power 为普攻伤害倍率，rate 为间隔秒数，range 射程，speed 弹速，radius 环绕半径。
  D.companions={
  normal: {
    name: "巡游伴星",
    icon: "◇",
    color: "#ffd280",
    range: 350,
    speed: 610,
    rate: 0.44,
    power: .45,
    pierce: 0,
    radius: 84
  },
  lance: {
    name: "长钉伴星",
    icon: "✧",
    color: "#80ffdc",
    range: 500,
    speed: 1100,
    rate: 1.32,
    power: 1.2,
    pierce: 2,
    radius: 84
  },
  mortar: {
    name: "震荡伴星",
    icon: "✹",
    color: "#bda6ff",
    range: 250,
    speed: 410,
    rate: 1.65,
    power: 0.5,
    pierce: 0,
    radius: 64
  },
  orbit: {
    name: "环刃伴星",
    icon: "⟋",
    color: "#80ffdc",
    range: 0,
    speed: 0,
    rate: .4,
    power: 0.8,
    pierce: 0,
    radius: 180
  }
};

  // poolForLevel 内容表；ID 用于存档，保持稳定。
  D.poolForLevel=level=>level%3===0?'mechanism':'basic';

  // poolName 内容表；ID 用于存档，保持稳定。
  D.poolName=pool=>pool==='mechanism'?'机制池':'强化池';

  // 武器：cost 为永久解锁价格；具体倍率见 balance.js 中 D.combat.weapons。
  D.arsenal={
  mage: [
    {
      id: "standard",
      name: "星流法杖",
      icon: "ϟ",
      desc: "连发星弹，基础射程 450；每通过一关，本局星弹伤害加成 +2%。"
    },
    {
      id: "special",
      name: "回旋星轮",
      icon: "◎",
      cost: 80,
      desc: "穿透星轮飞出后折返，往返均可命中；射程 350，单发伤害 80%，攻击间隔 ×1.2，返程速度 +20%。"
    },
    {
      id: "sniper",
      name: "陨星狙击枪",
      icon: "⌖",
      cost: 120,
      desc: "射程 630，强力击退；单发伤害 ×2.9，攻击间隔 ×3.2。冲刺后立即射出一发 ×4.0 伤害的子弹。"
    }
  ],
  blade: [
    {
      id: "standard",
      name: "断光太刀",
      icon: "〆",
      desc: "攻击间隔 ×0.9。100° 扇形斩击；普攻 3 次后，下一击伤害 +50%、斩击角度 +20°，刀气向外延伸 20 像素，并斩落范围内敌弹。"
    },
    {
      id: "special",
      name: "震星重刃",
      icon: "⌘",
      cost: 80,
      desc: "攻击间隔 ×1.4；前 3 击伤害 88%，第 4 击全向重砸，伤害 170%，范围 ×1.2。"
    },
    {
      id: "orbit",
      name: "残月轮刃",
      icon: "☽",
      cost: 120,
      desc: "2 枚刀具环绕，随转速造成 50%～100% 普攻伤害；命中降速，脱离接触后恢复。攻速增益按 1.7 倍提升转速，并提高底速与抗减速。"
    }
  ],
  warden: [
    {
      id: "standard",
      name: "折镜刃匣",
      icon: "◇",
      desc: "发射镜刃；消耗 1 镜能，散射 3 枚各造成 80% 伤害的穿透镜刃。"
    },
    {
      id: "special",
      name: "聚光镜矛",
      icon: "⟐",
      cost: 80,
      desc: "穿透镜矛，攻击间隔 ×1.2；消耗 1 镜能，造成普通攻击 200% 的伤害，穿透增强。"
    },
    {
      id: "laser",
      name: "棱光法杖",
      icon: "╪",
      cost: 120,
      desc: "发射贯穿激光，射程 420；镜能达到 4 层时释放加宽的持续光束，每秒消耗 2 镜能，每 0.12 秒造成 40% 普攻伤害，可暴击且不受攻速加成影响。"
    }
  ]
};

  // routeRank 内容表；ID 用于存档，保持稳定。
  D.routeRank={
  heal: 1,
  normal: 2,
  rich: 3,
  fast: 4,
  elite: 5
};

  // anomalies 内容表；ID 用于存档，保持稳定。
  D.anomalies=[
  {
    id: "calm",
    name: "静稳星域",
    desc: "空间稳定，保持标准移动节奏。",
    color: "#6ccfff"
  },
  {
    id: "meteor",
    name: "流星雨",
    desc: "间歇出现流星坠击预警，冲击波同样对敌人造成伤害。",
    color: "#ff6ca5"
  },
  {
    id: "pulse",
    name: "潮汐共鸣",
    desc: "场地中央每 8 秒产生脉冲共鸣，靠近中心可立即获得一次冲刺充能。",
    color: "#80ffdc"
  }
];

  // 解锁价格每次从当前配置生成。
  D.unlocks=[];
  for(const [group,items]of Object.entries(B.unlocks)){
    if(group==='modules')for(const [slot,mods]of Object.entries(items))for(const [id,cost]of Object.entries(mods))D.unlocks.push({key:'modules:'+slot+':'+id,cost});
    else for(const [id,cost]of Object.entries(items))D.unlocks.push({key:group+':'+id,cost});
  }
  for(const [cls,items]of Object.entries(D.arsenal))for(const w of items)D.unlocks.push({key:'weapons:'+cls+':'+w.id,cost:w.cost||0});
  D.freeUnlocks=D.unlocks.filter(x=>x.cost===0).map(x=>x.key);

  // 天赋说明随集中参数同步生成。
  const tv=B.talentEffects,percent=id=>Math.round(tv[id]*1000)/10;
  const talentDescriptions={
    vital:`每级最大生命 +${tv.vital}。`,
    recovery:`每级进入新房间恢复 ${tv.recovery} 点生命。`,
    edge:`每级普攻伤害 +${percent('edge')}%。`,
    flow:`每级冲刺冷却缩短 ${percent('flow')}%。`,
    focus:`每级职业技能冷却缩短 ${percent('focus')}%。`,
    pull:`每级拾取范围 +${tv.pull}。`,
    shell:`每级受到伤害降低 ${percent('shell')}%。`,
    graceMemory:`每级完美闪避后额外无敌时间 +${tv.graceMemory} 秒。`,
    optics:`每级攻击距离 +${tv.optics}。`,
    precision:`每级暴击率 +${percent('precision')}%。`,
    orbital:`每级伴星伤害 +${percent('orbital')}%。`,
    insight:`通关或清场时，未拾取的经验自动回收比例 +${percent('insight')}%。`,
    bounty:`每级星髓结算收益 +${percent('bounty')}%。`,
    tactics:`每级主动技能冷却缩短 ${percent('tactics')}%。`,
    protocol:`每级轨道支援炮击间隔缩短 ${percent('protocol')}%。`,
    timing:`每级盾反、完美闪避与折镜架势判定窗口 +${tv.timing} 秒。`,
    reroll:`每局额外获得 ${tv.reroll} 次强化重选。`,
    inherit:`每局开局额外获得 ${tv.inherit} 次强化选择。`,
    reserve:`每局首次受到致命伤害时保留 1 生命并获得 2 秒无敌。`
  };
  for(const t of D.talents)if(talentDescriptions[t.id])t.desc=talentDescriptions[t.id];
  applyRiftRules(D);
  D.difficulties.forEach(d=>d.rooms=d.id==='standard'?6:10);
  D.achievementRewards=[10,20,35,55,90];
  D.achievementTiers=[{name:'初光',color:C.mint},{name:'精进',color:C.blue},{name:'卓越',color:C.violet},{name:'传奇',color:C.gold},{name:'不朽',color:'#fff0cf'}];

  D.developerTest={
    loadout:{classId:'blade',difficulty:'nightmare',actives:['drain','shield'],passive:'support',weapons:{mage:'standard',blade:'standard',warden:'standard'},modules:{core:'compressed',mobility:'standard'}},
    upgrades:{rate:3,passiveStride:2,dashStock:1,heavy:1,reach:2,fluidMotion:1,dodgeStrike:1,execution:1,clarity:1,dash:1,perfectDraw:1,dashLength:1,crit:1,damage:2,allIn:1}
  };
  return D;
})();
