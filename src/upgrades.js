/* 强化唯一编辑入口。max=叠加上限；pool=basic 基础 / mechanism 机制；apply(p) 为实际效果。
 * p.damage*=1.2 表示每级乘 1.2；p.rate*=.9 表示间隔缩短 10%；p.xxx++ 为增加一层机制。
 * 引用 B.basics 的项目到 balance.js 调参，其余直接修改 apply 并同步 desc。新增卡片加在数组末尾。 */
(()=>{
 const D=RiftData,B=RiftBalance,C=D.colors;
 D.upgrades=[
  // 过载核心：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "damage",
    basicPerformance: true,
    name: "过载核心",
    icon: "ϟ",
    tag: "核心",
    max: 3,
    color: "#80ffdc",
    desc: "普攻伤害 +22%。",
    apply: p=>p.damage*=1+B.basics.damage,
    pool: "basic"
  },
  // 迅捷回路：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "rate",
    basicPerformance: true,
    name: "迅捷回路",
    icon: "»",
    tag: "核心",
    max: 3,
    color: "#80ffdc",
    desc: "普攻速度 +24%。",
    apply: p=>p.rate/=1+B.basics.attackSpeed,
    pool: "basic"
  },
  // 分光棱镜：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "multi",
    weapons: ["standard", "special"],
    name: "分光棱镜",
    icon: "⋔",
    tag: "星术",
    only: "mage",
    max: 2,
    color: "#b599ff",
    desc: "每级额外发射一枚星弹；1 级每枚造成 75% 伤害，2 级每枚造成 65% 伤害。",
    apply: p=>p.count++,
    pool: "mechanism"
  },
  // 长夜刀锋：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "reach",
    name: "长夜刀锋",
    icon: "⟋",
    tag: "剑术",
    only: "blade",
    max: 2,
    color: "#ffd280",
    desc: "刀距 +40；太刀与重刃斩击角度 +10°，轮刃碰撞范围同步扩大。",
    apply: p=>{p.range+=40;if(p.weaponId!=='orbit')p.arc+=Math.PI/18;},
    describe:p=>p.weaponId==='orbit'?'环绕半径随刀距 +40 增长，刀具碰撞范围同步扩大。':'刀距 +40，斩击角度 +10°。',
    pool: "basic"
  },
  // 相位穿透：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "pierce",
    weapons: ["standard", "sniper"],
    name: "相位穿透",
    icon: "⇢",
    tag: "星术",
    only: "mage",
    max: 1,
    color: "#6ccfff",
    desc: "星弹击退效果增强，额外穿透 1 个敌人，并无视护幕织者提供的护盾。",
    apply: p=>{p.pierce++;p.phasePierce=true;},
    pool: "mechanism"
  },
  // 断岳重斩：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "heavy",
    weapons: ["standard", "special"],
    name: "断岳重斩",
    icon: "⋀",
    tag: "剑术",
    only: "blade",
    max: 2,
    color: "#ffd280",
    desc: "强化重斩额外 +45% 基础伤害，击退效果更强。",
    apply: p=>p.heavy++,
    pool: "mechanism"
  },
  // 连锁闪电：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "chain",
    name: "连锁闪电",
    icon: "↯",
    tag: "雷鸣",
    max: 1,
    color: "#b599ff",
    desc: "普攻命中触发闪电链，每跳追踪 180 范围内的敌人，最多连锁 4 个目标，依次造成 80% / 60% / 40% / 20% 普攻伤害；冷却 1.5 秒。",
    apply: p=>p.chain++,
    pool: "mechanism"
  },
  // 伴星协议：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "drone",
    name: "巡游伴星",
    icon: "◈",
    tag: "伴星",
    max: 3,
    color: "#ffd280",
    desc: "获得 1 颗巡游伴星：射程 350，每 0.4 秒发射一枚子弹，造成 45% 普攻伤害。",
    apply: p=>p.drones++,
    pool: "basic"
  },
  // 霜纹刻印：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "frost",
    name: "霜纹刻印",
    icon: "❄",
    tag: "寒霜",
    max: 1,
    color: "#6ccfff",
    desc: "普攻命中使敌人减速 30%，持续 2 秒。",
    apply: p=>p.frost=1,
    pool: "basic"
  },
  // 碎冰回响：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "shatter",
    name: "碎冰回响",
    icon: "❖",
    tag: "寒霜",
    max: 1,
    color: "#6ccfff",
    desc: "【凛冬领域】生效期间，造成的伤害 +35%；不增加独立结算的毒伤。",
    apply: p=>p.shatter++,
    pool: "basic",
    requiresActive: "frost"
  },
  // 余烬爆裂：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "explosion",
    name: "余烬爆裂",
    icon: "✹",
    tag: "余烬",
    max: 1,
    color: "#ff6ca5",
    desc: "击杀时向 150 范围释放 50% 普攻伤害的震荡；震荡击杀可再次触发。",
    apply: p=>p.explosion++,
    pool: "basic"
  },
  // 闪跃引擎：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "dash",
    name: "闪跃引擎",
    icon: "⟡",
    tag: "逐影",
    max: 2,
    color: "#80ffdc",
    desc: "冲刺充能时间缩短 25%，移动速度 +5%。",
    apply: p=>{p.dashMax*=1-B.basics.dashCooldown;p.speed*=1.05;},
    pool: "basic"
  },
  // 拔刀铭文：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "dashEdge",
    name: "拔刀铭文",
    icon: "╱",
    tag: "逐影",
    only: "blade",
    max: 3,
    color: "#ffd280",
    desc: "拔刀突进伤害 +30%，命中判定宽度 +8。",
    apply: p=>{p.dashDamage*=1.3;p.dashWidth+=8;},
    pool: "basic"
  },
  // 灼痕之路：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "trail",
    name: "灼痕之路",
    icon: "≈",
    tag: "余烬",
    max: 2,
    color: "#ff6ca5",
    desc: "冲刺留下持续 2 秒的灼痕，每秒造成 40% 普攻伤害；后续升级持续 +2 秒，每级 +30% 伤害。",
    apply: p=>p.trail++,
    pool: "basic"
  },
  // 跃迁震荡：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "dashBlast",
    name: "跃迁震荡",
    icon: "◎",
    tag: "逐影",
    max: 1,
    color: "#ff6ca5",
    desc: "冲刺结束时释放 220 范围的冲击波，造成 50% 普攻伤害并击退周围敌人。",
    apply: p=>p.dashBlast++,
    pool: "basic"
  },
  // 永昼回路：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "skill",
    name: "永昼回路",
    icon: "✧",
    tag: "超频",
    max: 2,
    color: "#b599ff",
    desc: "职业技能冷却 −20%，持续时间 +0.5 秒。",
    apply: p=>{p.skillMax*=.8;p.skillDuration+=.5;},
    pool: "basic"
  },
  // 猎杀充能：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "siphon",
    name: "猎杀充能",
    icon: "ϟ",
    tag: "超频",
    max: 1,
    color: "#b599ff",
    desc: "每次击杀敌人，职业技能与主动技能冷却缩短 0.3 秒。",
    apply: p=>p.siphon++,
    pool: "basic"
  },
  // 镜刃格挡：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "guard",
    weapon: "special",
    name: "镜刃格挡",
    icon: "◇",
    tag: "剑术",
    only: "blade",
    max: 1,
    color: "#6ccfff",
    desc: "震星重刃强化重斩清除斩击范围内的敌弹。",
    apply: p=>p.parry=1,
    pool: "basic"
  },
  // 晶体护心：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "health",
    name: "晶体护心",
    icon: "♡",
    tag: "生存",
    max: 3,
    color: "#80ffdc",
    desc: "最大生命 +35，获得 12% 伤害减免；减伤与其他来源叠乘。",
    apply: p=>{p.maxHp+=B.basics.health;p.incomingMultiplier*=1-B.basics.healthReduction;},
    pool: "basic"
  },
  // 致命校准：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "crit",
    basicPerformance: true,
    name: "致命校准",
    icon: "⌖",
    tag: "暴击",
    max: 3,
    color: "#ffd280",
    desc: "暴击率 +9%。",
    apply: p=>p.crit+=B.basics.crit,
    pool: "basic"
  },
  // 自愈回路：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "regen",
    name: "自愈回路",
    icon: "✚",
    tag: "生存",
    max: 2,
    color: "#80ffdc",
    desc: "持续普攻 6 秒恢复 3 生命，完美闪避立即回复生命上限的 2.5%，可叠加。",
    apply: p=>p.regen++,
    pool: "basic"
  },
  // 极限充能：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "execution",
    name: "极限充能",
    icon: "✂",
    tag: "逐影",
    max: 1,
    color: "#ffd280",
    desc: "完美闪避时，主动技能和冲刺冷却返还 0.8 秒，收招时额外无敌 +0.12 秒。",
    apply: p=>p.perfectRefund+=.8,
    pool: "mechanism"
  },
  // 饮血刀鞘：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "dashLeech",
    name: "饮血刀鞘",
    icon: "♡",
    tag: "剑术",
    only: "blade",
    max: 1,
    color: "#ff6ca5",
    desc: "拔刀突进击破敌人时回复 4 生命。",
    apply: p=>p.dashLeech+=4,
    pool: "basic"
  },
  // 扩容芯片：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "dashStock",
    name: "扩容芯片",
    icon: "Ⅱ",
    tag: "逐影",
    max: 2,
    color: "#ffd280",
    desc: "冲刺储存上限 +1。",
    apply: p=>{p.dashStockMax++;},
    pool: "mechanism"
  },
  // 连杀蓄锋：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "killCharge",
    name: "连杀蓄锋",
    icon: "✦",
    tag: "蓄力",
    max: 1,
    color: "#ffd280",
    desc: "每击破 3 个敌人，下一次普攻伤害 +50% 且必定暴击。",
    apply: p=>p.killCharge++,
    pool: "basic"
  },
  // 解放余音：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "skillEdge",
    name: "解放余音",
    icon: "✧",
    tag: "蓄力",
    max: 1,
    color: "#b599ff",
    desc: "释放职业技能或主动技能后，接下来 2 秒内普攻伤害 +35%，攻速 +15%。",
    apply: p=>p.skillEdge++,
    pool: "mechanism"
  },
  // 战术循环：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "extraCD",
    name: "战术循环",
    icon: "⟳",
    tag: "战术",
    max: 2,
    color: "#80ffdc",
    desc: "职业技能与主动技能冷却缩短 12%，基础普攻伤害 +5%。",
    apply: p=>{p.extraCD*=.88;p.skillMax*=.88;p.damage*=1.05;},
    pool: "basic"
  },
  // 余波延展：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "extraTime",
    name: "余波延展",
    icon: "≈",
    tag: "战术",
    max: 1,
    color: "#6ccfff",
    desc: "主动技能持续时间 +1 秒，包括复苏疾行的移速衰减时间。",
    apply: p=>{p.extraDuration+=1;},
    pool: "basic"
  },
  // 复苏增幅：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "renewalHeal",
    name: "复苏增幅",
    icon: "✚",
    tag: "战术",
    requiresActive: "renewal",
    max: 1,
    color: "#80ffdc",
    desc: "【复苏疾行】冷却缩短 20% 且额外恢复 20% 生命上限。",
    apply: p=>{p.renewalHeal=1;p.renewalCooldown*=.8;},
    pool: "mechanism"
  },
  // 寒潮刻痕：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "frostBite",
    name: "寒潮刻痕",
    icon: "❄",
    tag: "寒霜",
    requiresActive: "frost",
    max: 1,
    color: "#6ccfff",
    desc: "【凛冬领域】持续时间增加 2 秒，敌人与敌弹减速强度提高至 70%。",
    apply: p=>p.frostBite++,
    pool: "basic"
  },
  // 狂热刀锋：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "rageEdge",
    name: "狂热刀锋",
    icon: "ϟ",
    tag: "暴击",
    max: 2,
    color: "#ff6ca5",
    desc: "暴击率 +12% / 级，暴击伤害 +20% / 级。",
    apply: p=>{p.crit+=.12;p.critDamage+=.2;},
    pool: "mechanism"
  },
  // 净空回路：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "purgeFlow",
    name: "净空回路",
    icon: "◎",
    tag: "战术",
    requiresActive: "purge",
    max: 1,
    color: "#80ffdc",
    desc: "【净空指令】每清除一枚敌弹额外返还 0.1 秒冷却，返还上限 +3.5 秒。",
    apply: p=>p.purgeFlow++,
    pool: "basic"
  },
  // 绝境锋芒：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "lastStand",
    name: "绝境锋芒",
    icon: "✹",
    tag: "冒险",
    max: 1,
    color: "#ff6ca5",
    desc: "生命上限降低 20%，普攻伤害 +30%；生命低于 40% 时普攻伤害额外 +15%。",
    apply: p=>{p.maxHp*=.8;p.hp=Math.min(p.hp,p.maxHp);p.damage*=1.30;p.lastStand++;},
    pool: "mechanism"
  },
  // 归航补给：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "cleanRoom",
    name: "归航补给",
    icon: "✚",
    tag: "生存",
    max: 1,
    color: "#80ffdc",
    desc: "每通过一关增加 8 点生命上限，且恢复 50% 生命上限。",
    apply: p=>p.cleanRoom++,
    pool: "mechanism"
  },
  // 星轨增幅：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "dronePower",
    name: "星轨增幅",
    icon: "✦",
    tag: "伴星",
    max: 3,
    color: "#ffd280",
    desc: "每级所有伴星伤害 +30%，射击伴星射速与环刃伴星命中频率 +20%。",
    apply: p=>{p.dronePower*=1+B.basics.droneDamage;p.droneRate/=1.2;},
    requiresCompanion: true,
    pool: "basic"
  },
  // 连斩余势：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "dashFury",
    name: "连斩余势",
    icon: "↯",
    tag: "剑术",
    only: "blade",
    max: 1,
    color: "#ffd280",
    desc: "拔刀突进每命中一个敌人，获得 2 秒普攻速度 +30%、伤害 +10%，最多可叠加 3 层，各层独立计时。",
    apply: p=>p.dashFury++,
    pool: "mechanism"
  },
  // 长钉伴星：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "companion_lance",
    name: "长钉伴星",
    icon: "✧",
    tag: "伴星分支",
    color: "#80ffdc",
    max: 2,
    desc: "获得 1 颗长钉伴星：射程 500，每 1.2 秒发射一枚长钉，造成 120% 普攻伤害，最多贯穿 3 个目标。",
    apply: p=>p.companions.push({kind:"lance",timer:0,hits:{}}),
    pool: "basic"
  },
  // 震荡伴星：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "companion_mortar",
    name: "震荡伴星",
    icon: "✹",
    tag: "伴星分支",
    color: "#bda6ff",
    max: 2,
    desc: "获得 1 颗震荡伴星：射程 250，每 1.5 秒发射震荡弹，弹体造成 50% 普攻伤害；命中后在半径 85 内造成 100% 普攻伤害并击退敌人。",
    apply: p=>p.companions.push({kind:"mortar",timer:0,hits:{}}),
    pool: "basic"
  },
  // 环刃伴星：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "companion_orbit",
    name: "环刃伴星",
    icon: "⟋",
    tag: "伴星分支",
    color: "#80ffdc",
    max: 2,
    desc: "获得 2 枚环刃伴星：环绕半径 180，接触敌人造成 80% 普攻伤害；同一目标的受击间隔为 0.4 秒。",
    apply: p=>{for(let i=0;i<2;i++)p.companions.push({kind:"orbit",timer:0,hits:{}});},
    pool: "basic"
  },
  // 疾行律动：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "passiveStride",
    basicPerformance: true,
    name: "疾行律动",
    icon: "»",
    tag: "被动",
    max: 2,
    color: "#80ffdc",
    desc: "移动速度 +10% / 级，普攻速度 +10% / 级。",
    apply: p=>{p.speed*=1.1;p.rate/=1.1;},
    pool: "basic"
  },
  // 再生护膜：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "passiveAegis",
    name: "再生护膜",
    icon: "⬡",
    tag: "被动",
    max: 1,
    color: "#6ccfff",
    desc: "获得一层抵挡单次伤害的护膜，抵挡后获得 0.32 秒无敌；护膜被击破后开始计时，14 秒后补充。",
    apply: p=>{p.aegisPeriod=14;p.aegisTimer=0;p.aegis=true;},
    pool: "mechanism"
  },
  // 轨道呼援：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "passiveSupport",
    name: "轨道呼援",
    icon: "≡",
    tag: "被动",
    max: 1,
    color: "#b599ff",
    desc: "每 9 秒发射 3 道穿透激光，每道造成 120% 普攻伤害。",
    apply: p=>{const interval=D.combat.supportBeam.interval;p.supportPeriod=interval;p.supportDamage=1.2;p.supportTimer=Math.min(p.supportTimer||interval,interval);},
    pool: "basic"
  },
  // 六棱扩容：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "mirrorCapacity",
    name: "六棱扩容",
    icon: "⬡",
    tag: "折镜",
    only: "warden",
    max: 1,
    color: "#6ccfff",
    desc: "镜能自动恢复间隔缩短 1 秒，储存上限 +4；【折镜架势】持续时间延长 0.3 秒。",
    apply: p=>{p.mirrorMax+=4;p.skillDuration+=.3;p.mirrorRegen=Math.max(1,p.mirrorRegen-1);p.mirrorTimer=Math.min(p.mirrorTimer,p.mirrorRegen);},
    pool: "mechanism"
  },
  // 镜面回生：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "mirrorHeal",
    name: "镜面回生",
    icon: "✚",
    tag: "折镜",
    only: "warden",
    max: 1,
    color: "#80ffdc",
    desc: "折镜卫每次消耗 1 镜能，立即恢复 1 生命。",
    apply: p=>p.mirrorHeal++,
    pool: "mechanism"
  },
  // 碎镜锋芒：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "mirrorForce",
    name: "碎镜锋芒",
    icon: "✦",
    tag: "折镜",
    only: "warden",
    max: 2,
    color: "#ffd280",
    desc: "消耗镜势的特殊普攻伤害 +30%。",
    apply: p=>p.mirrorForce++,
    pool: "basic"
  },
  // 长程跃迁：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "dashLength",
    pool: "basic",
    name: "改良跃迁",
    icon: "⇢",
    tag: "机动",
    max: 1,
    color: "#80ffdc",
    desc: "冲刺距离 +100，冲刺无敌延长 0.08 秒；冲刺结束时该无敌立即结束。",
    apply: p=>{p.dashDistance+=B.basics.dashDistance;p.dashDuration=p.dashDistance/p.dashSpeed;p.dashProtectionBonus+=.08;}
  },
  // 长焦回路：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "shotRange",
    basicPerformance: true,
    pool: "basic",
    name: "长焦回路",
    icon: "⌖",
    tag: "武器",
    ranged: true,
    max: 3,
    color: "#6ccfff",
    desc: "普攻射程 +65。",
    apply: p=>p.range+=B.basics.range
  },
  // 穿阵无隙：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "hitGuard",
    pool: "basic",
    name: "穿阵无隙",
    icon: "⬡",
    tag: "剑术机制",
    only: "blade",
    max: 1,
    color: "#6ccfff",
    desc: "拔刀突进命中敌人后获得 0.1 秒无敌；若造成击杀则延长至 0.18 秒。",
    apply: p=>p.hitGuard=1
  },
  // 刹那拔刀：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "perfectDraw",
    pool: "mechanism",
    name: "刹那拔刀",
    icon: "✦",
    tag: "剑术机制",
    only: "blade",
    max: 1,
    color: "#ffd280",
    desc: "完美闪避拔刀伤害提升 60%，收招时额外无敌 +0.12 秒，并增强慢动作特写。",
    apply: p=>p.perfectDraw=1
  },
  // 生命补给：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "basic_reserve",
    pool: "basic",
    fallback: true,
    name: "生命补给",
    icon: "✚",
    tag: "保底",
    max: Infinity,
    color: "#80ffdc",
    desc: "回复 30 生命，并增加 5 最大生命。",
    apply: p=>{p.maxHp+=5;p.hp=Math.min(p.maxHp,p.hp+30);}
  },
  // 余能增幅：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "basic_edge",
    pool: "basic",
    fallback: true,
    name: "余能增幅",
    icon: "ϟ",
    tag: "保底",
    max: Infinity,
    color: "#ffd280",
    desc: "普攻伤害 +10%。",
    apply: p=>p.damage*=1.1
  },
  // 余能调律：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "basic_tempo",
    pool: "basic",
    fallback: true,
    name: "余能调律",
    icon: "»",
    tag: "保底",
    max: Infinity,
    color: "#6ccfff",
    desc: "普攻速度 +10%。",
    apply: p=>p.rate/=1.1
  },
  // 生命补给：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "mechanism_reserve",
    pool: "mechanism",
    fallback: true,
    name: "生命补给",
    icon: "✚",
    tag: "保底",
    max: Infinity,
    color: "#80ffdc",
    desc: "回复 30 生命，并增加 5 最大生命。",
    apply: p=>{p.maxHp+=5;p.hp=Math.min(p.maxHp,p.hp+30);}
  },
  // 余能增幅：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "mechanism_edge",
    pool: "mechanism",
    fallback: true,
    name: "余能增幅",
    icon: "ϟ",
    tag: "保底",
    max: Infinity,
    color: "#ffd280",
    desc: "普攻伤害 +10%。",
    apply: p=>p.damage*=1.1
  },
  // 余能调律：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "mechanism_tempo",
    pool: "mechanism",
    fallback: true,
    name: "余能调律",
    icon: "»",
    tag: "保底",
    max: Infinity,
    color: "#6ccfff",
    desc: "普攻速度 +10%。",
    apply: p=>p.rate/=1.1
  },
  // 超新星弹头：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "sniperBlast",
    pool: "mechanism",
    only: "mage",
    weapon: "sniper",
    name: "超新星弹头",
    icon: "✹",
    tag: "狙击机制",
    max: 1,
    color: "#ffd280",
    desc: "陨星狙击枪命中时引发半径 85 的爆炸，造成弹头伤害的 45%。",
    apply: p=>p.sniperBlast++
  },
  // 月相分裂：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "orbitBlade",
    excludes: ["twinOrbits"],
    pool: "mechanism",
    only: "blade",
    weapon: "orbit",
    name: "月相分裂",
    icon: "☽",
    tag: "轮刃机制",
    max: 2,
    color: "#ffd280",
    desc: "残月轮刃环绕刀具数量 +2，攻速 +8%；每枚刀具对同一目标的受击判定间隔独立。与月相异轨互斥。",
    apply: p=>{p.orbitBlades+=2;p.rate/=1.08;p.independentOrbit=true;}
  },
  // 震域扩张：修改 max、apply 调整成长；desc 是卡片说明。
  {
    id: "quakeReach",
    name: "震域扩张",
    pool: "basic",
    only: "blade",
    weapon: "special",
    max: 2,
    icon: "◎",
    tag: "重刃",
    color: C.gold,
    desc: "震星重刃强化震地重砸的范围半径 +30% / 级。",
    apply: p=>p.quakeScale+=.3
  },
];
 D.upgrades.push({id:'nearHoming',name:'星引弹道',icon:'⌁',tag:'弹道',color:C.mint,only:'mage',pool:'basic',max:1,
   desc: "星弹接近敌人 180 范围内时轻微追踪。",apply:p=>p.nearHoming=true});
 // 武器专属机制：降低蓄势门槛，已累计的普通攻击次数保留。
 D.upgrades.push(
   {id:'katanaTempo',name:'疾刃蓄锋',icon:'⟋',tag:'太刀',color:C.gold,only:'blade',weapon:'standard',pool:'mechanism',max:1,
    desc: "断光太刀蓄势门槛 −1：普攻 2 次后，下一击即可释放消弹重斩。",apply:p=>p.bladeRequired=Math.max(1,p.bladeRequired-1)},
   {id:'quakeTempo',name:'震星蓄势',icon:'◎',tag:'重刃',color:C.gold,only:'blade',weapon:'special',pool:'mechanism',max:1,
    desc: "震星重刃蓄势门槛 −1：普攻 2 次后，下一击即可释放全向震地重砸。",apply:p=>p.bladeRequired=Math.max(1,p.bladeRequired-1)}
 );
 D.upgrades.push({id:'dodgeStrike',name:'闪隙追击',icon:'↯',tag:'闪避联动',color:C.gold,pool:'basic',max:1,
   desc: "冲刺后下一次普攻伤害 +40%；若为完美闪避则提升至 +60%。",apply:p=>p.dodgeStrike=true});
 D.upgrades.push(
   {id:'overloadLens',name:'超载透镜',icon:'◇',tag:'风险增幅',color:C.pink,pool:'mechanism',max:1,
    desc: "除中毒和环境外，造成的伤害 +32%，受到的常规伤害 +25%。",apply:p=>p.overloadLens=true},
   {id:'soulAssimilation',name:'灵能同化',icon:'✧',tag:'成长',color:C.mint,pool:'mechanism',max:1,
    desc: "击杀经验按 1.2 倍直接吸收；本局后续每次升级回复 20% 最大生命。",apply:p=>p.soulAssimilation=true},
   {id:'allIn',name:'孤注一掷',icon:'⚄',tag:'暴击',color:C.gold,pool:'mechanism',max:1,
    desc: "暴击率 +12%，暴击伤害 +45%；未暴击伤害 −25%。",apply:p=>{p.crit+=.12;p.critDamage+=.45;p.allIn=true;}}
 );
 D.upgrades.push({id:'mirrorDash',name:'瞬步蓄镜',icon:'↯',tag:'折镜',color:C.blue,only:'warden',pool:'mechanism',max:1,
   desc: "镜能储存上限 +2；每次释放冲刺额外积蓄 1 镜能。",apply:p=>{p.mirrorMax+=2;p.mirrorDash=true;}});
 // v0.9 专属与联动卡。未注明叠加的新机制均为 1 级，运行参数见 game.js 对应字段。
 D.upgrades.push(
  {id:'wheelReap',name:'时空回斩',icon:'↶',tag:'星轮',only:'mage',weapon:'special',pool:'mechanism',max:1,color:C.violet,desc:'星轮返程速度 +50%，返程命中暴击率 +20%。',apply:p=>p.wheelReap=true},
  {id:'barrageTempo',name:'超频散射',icon:'⋔',tag:'星弹',only:'mage',weapons:['standard','special'],pool:'mechanism',max:1,color:C.mint,desc:'每普攻 5 次，下一次射击追加 5 枚追踪星弹，每枚造成 35% 普攻伤害。',apply:p=>p.barrageTempo=true},
  {id:'orbitEdge',name:'锐化刀刃',icon:'☽',tag:'轮刃',only:'blade',weapon:'orbit',pool:'basic',max:1,color:C.gold,desc:'轮刃伤害 +15%；每枚刀具对首领和精英的受击判定间隔缩短 25%。',apply:p=>p.orbitEdge=true},
  {id:'quakeEcho',name:'地脉余震',icon:'◎',tag:'重刃',only:'blade',weapon:'special',pool:'basic',max:1,color:C.gold,desc:'震地伤害 +20%；命中使非首领敌人晕眩 0.1 秒，并减速 30%，持续 2 秒。',apply:p=>p.quakeEcho=true},
  {id:'mirrorBloom',name:'千面镜阵',icon:'✺',tag:'折镜',only:'warden',excludeWeapons:['laser'],pool:'mechanism',max:1,color:C.blue,desc:"镜能达到 6 层时，下一次普攻消耗 3 层，清除周围 220 范围弹幕，连续发射两轮全向镜刃，每轮 14 枚；镜刃靠近敌人时追踪，每枚造成 40% 普攻伤害。",apply:p=>p.mirrorBloom=true},
  {id:'laserPrism',name:'折射晶棱',icon:'⌁',tag:'激光',only:'warden',weapon:'laser',pool:'basic',max:1,color:C.blue,desc:'激光命中首个敌人后，折射至其周围 200 范围内最多 2 个其他目标，造成该束激光 40% 伤害。',apply:p=>p.laserPrism=true},
  {id:'laserHalo',name:'棱光星环',icon:'✺',tag:'激光',only:'warden',weapon:'laser',pool:'basic',max:1,color:C.mint,desc:'棱光法杖强化光束宽度 +150%、长度 +100%；索敌距离不变。',apply:p=>p.laserHalo=true},
  {id:'fluidMotion',name:'流体推进',icon:'»',tag:'机动',pool:'basic',max:1,color:C.mint,desc:'冲刺结束后 1 秒内，移动速度 +25%，攻击距离 +45，普攻速度 +15%。',apply:p=>p.fluidMotion=true},
  {id:'criticalDiscipline',name:'精准射术',icon:'⌖',tag:'狙击',only:'mage',weapon:'sniper',pool:'basic',max:1,color:C.gold,desc:'狙击弹命中距离自身超过 480 的敌人时，伤害额外 +35%。',apply:p=>p.criticalDiscipline=true},
  {id:'closeCombat',name:'近身交锋',icon:'⟋',tag:'近战联动',pool:'basic',max:1,color:C.gold,desc:"普攻对距离自身 160 以内的敌人伤害 +25%，暴击率 +15%。",apply:p=>p.closeCombat=true},
  {id:'phaseHeart',name:'相位晶心',icon:'♥',tag:'生存',pool:'basic',max:1,color:C.mint,desc:'恢复当前生命上限的 50%，最大生命 +20；获得 15% 闪避率。',apply:p=>{p.hp=Math.min(p.maxHp,p.hp+p.maxHp*.5);p.maxHp+=20;p.dodgeChance=(p.dodgeChance||0)+.15;}},
  {id:'clarity',name:'澄明之心',icon:'◇',tag:'无伤',pool:'basic',max:1,color:C.violet,desc:'连续 8 秒未受伤后，非中毒伤害 +28%；受伤后重新蓄积。',apply:p=>{p.clarity=true;p.unhurtTime=0;}}
 );
 D.upgradeFallbacks=D.upgrades.filter(u=>u.fallback);
})();
