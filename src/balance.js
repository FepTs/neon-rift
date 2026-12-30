/* 首选调参文件。修改后刷新网页并新开一局；百分比以小数表示。 */
window.RiftBalance={
  // 格挡：guardSeconds 秒；catchExtraRadius 接弹额外半径。
  warden:{guardSeconds:.7,catchExtraRadius:28}, // 总接弹半径 = 角色半径 + 28 + 敌弹半径
  // 经济：currencyScale 持久星髓收益系数；uncollectedXP 清场漏捡经验比例。
  economy:{currencyScale:.25,uncollectedXP:.5,killXPShare:.6}, // 击杀立即发放 60% 经验，其余在清关时全额发放。
  // 敌人：全局生命/伤害倍率，再叠加 本文件下方各关倍率与难度。
  enemies:{health:1.0,damage:1.0},
  // 常规首领：压制/输出秒数；后两项是对应阶段承伤倍率。
  boss:{pressureSeconds:10,recoverySeconds:3.5,pressureDamageTaken:.4,recoveryDamageTaken:1.3,statusDurationMultiplier:.5},
  // 基础强化：百分比用小数；health/heal 为点数；grace 为秒；range/dashDistance 为距离。droneInterval 越小越快。
  basics:{damage:.22,attackSpeed:.24,health:35,healthReduction:.12,heal:60,crit:.09,dashCooldown:.25,dashDistance:100,grace:.12,range:65,droneDamage:.30,droneInterval:.75},
  // 机制：分光棱镜各等级单发倍率、连锁与爆炸倍率；完美闪避及收招时间。
  mechanics:{splitDamage:[1,.75,.65],chainByHop:[.8,.6,.4,.2],chainRange:180,chainCooldown:1.5,explosion:.50,explosionRadius:150,perfectWindow:.14,perfectDamage:1.6,hitGrace:.1},
  // 永久天赋每级效果；百分比为小数。天赋名称、价格、上限和前置在 content.js 的 D.talents。
  talentEffects:{vital:5,recovery:3,edge:.02,flow:.02,focus:.03,pull:15,reroll:1,inherit:1,shell:.02,graceMemory:.03,optics:8,precision:.01,orbital:.035,insight:.05,bounty:.03,tactics:.02,protocol:.05,timing:.025,reserve:1},
  talentCostGrowth:.6, // 每级加价 = 基础价格 × 此数（四舍五入）
  drain:{damageHeal:.03,healthCost:.1,missingHeal:.06}, // 血契：伤害吸血、当前生命消耗、击杀回复已损生命比例
  frostBulletSpeed:.45, // 凛冬期间敌弹速度倍率
  // 永久解锁价格（星髓）；0 表示初始拥有。武器价格在 content.js 的 arsenal.cost。
  unlocks:{
    classes:{mage:0,blade:200,warden:200},
    actives:{rage:0,shield:0,drain:50,renewal:60,frost:70,purge:80},
    passives:{stride:0,aegis:40,support:65},
    modules:{core:{standard:0,compressed:50,sustain:50,burst:50},mobility:{standard:0,long:50,fast:50,guarded:50}}
  }
};

/* 职业平衡与关卡参数。时间单位：秒；距离：逻辑像素；倍率 1=100%。 */
window.applyRiftRules = D => {
  D.presentation={introSeconds:1.65,introExitSeconds:.15,introSkipAfter:0}; // 开幕共 1.8 秒（展示+退场），空格可立即跳过
  D.enemyBriefs={seeker:'近身追击',shooter:'扇形弹幕',charger:'蓄力冲撞',turret:'固定炮台',bomber:'落星轰炸',brute:'霸体撞兽',weaver:'穿透射线',splitter:'击破分裂',bulwark:'正面护盾',resonator:'全场震波',warder:'护盾支援',sniper:'远程狙击'};
  D.combat={
    playerRadius:11, // 角色基础碰撞半径；体型强化在此基础上调整。
    spawnTiming:{difficulty:{standard:.5,hard:0,nightmare:-.2},furnace:-.1,minInterval:.25}, // 每波间隔加减秒数：难度与熔炉叠加
    perfectDashRefund:.5, // 完美闪避返还当前空格充能秒数
    bladeDashBossBonus:1.2, // 拔刀对首领倍率：基础伤害额外乘以 1.2。
    shieldAngle:130, // 盾卫总防护角度（度），绘制与碰撞共用
    enemyCaps:{resonator:3}, // 全场同时存活上限：谐振体最多 3 个，死亡后释放名额
    eliteSpawn:{relativeRate:.6,furnaceBonus:.2}, // 精英:普通 = 0.6:1；熔炉精英概率乘以 1.2。
    movement:{acceleration:16,braking:28,turning:25}, // 越大越灵敏；加速约 0.14 秒达到 90%，松手刹车更快
    dashCooldown:{mage:2.65,blade:2.65,warden:2.65}, // 空格基础充能；在原值上 +0.5 秒，再乘天赋/契约
    dashDistance:250, // 基础冲刺距离；冲刺持续时间由距离和职业速度共同决定。
    dashSpeed:{mage:1100,blade:1430,warden:1100}, // 机动组件在职业基础速度上叠乘。
    companion:{rotation:1.35,meleeRotation:3,hitRadius:26,damageMultiplier:1,fireRate:1.1}, // 伴星基础伤害已包含原系数；fireRate 为射击伴星计时速度。
    supportBeam:{interval:9,width:14,hitPadding:14}, // 轨道呼援间隔、显示宽度与额外命中半径。
    spawnWeights:{projectile:.75,other:1}, // 炮手、炮台、狙击怪权重 0.75，其余 1；精英判定独立
    homing:{radius:180,turnRate:1.4}, // 近敌吸附距离、每秒最大转向弧度
    renewal:{heal:.30,speed:.40},
    purge:{perBullet:.125,maxRefund:6,bonusPerLevel:.1}, // 每清一弹返还秒数、基础返还上限、强化每级额外返还
    quakeRadius:1.2, // 重刃强化普攻半径 = 当前刀距 × 此倍率 × p.quakeScale
    weapons:{
      sniper:{damage:2.9,empoweredDamage:4.0,interval:3.2,range:630,speed:1900,knockback:360,blastRadius:85,blastDamage:.45},
      katana:{empoweredDamage:1.5,extraArc:20,extraRange:20,interval:.9}, // 太刀强化普攻：伤害倍率、额外角度（度）、刀气外延（像素）。
      heavy:{interval:1.4,normalDamage:.88,thirdDamage:1.7},
      wheel:{damage:.8,interval:1.2,range:350,returnSpeed:1.2},
      // 轮刃：攻速增益按 speedGain 倍转为转速；刀距扩大波纹碰撞范围，小刀体保持紧凑。
      // damage/minDamage：满速/底速伤害；minSpeed：基础底速比例。攻速提高底速和抗减速；恢复比例固定。
      // contactLoss：每次接触损失的转速比例；contactWindow：同批接触合并秒数；recovery：每秒恢复比例。
      orbit:{damage:1,minDamage:.5,hitInterval:.32,rotation:4.2,speedGain:1.7,radius:.78,hitRadius:34,bladeScale:.8,minSpeed:.25,floorGain:.2,contactLoss:.15,contactWindow:.12,recovery:.30,recoveryDelay:.16},
      laser:{damage:.8,mirrorBonus:1.2,mirrorWidth:10,interval:1.45,range:420,channelDamage:.40,channelTick:.12,energyInterval:.5} // 普攻伤害倍率；镜能加成；光束加宽；攻击间隔倍率；射程
    }
  };
  // 顺序是第 1～10 关。hp/damage/speed 为本关倍率，quota 为普通敌人总数，batch 每波数量，interval 刷新秒数。
  // 首领关 quota=0；bossHP 是未乘全局敌人/难度/路线倍率的生命。
  D.campaign=[
    {hp:1.0,damage:.75,speed:.85,quota:15,batch:2,interval:3.0,types:['seeker','shooter']},
    {hp:1.0,damage:.80,speed:.90,quota:19,batch:3,interval:3.7,types:['seeker','shooter','charger']},
    {hp:1.15,damage:.85,speed:.95,quota:23,batch:3,interval:3.2,types:['seeker','shooter','turret','bomber']},
    {hp:1.3,damage:.90,speed:1,quota:28,batch:4,interval:3.4,types:['seeker','charger','brute','weaver']},
    {hp:1.5,damage:1.0,speed:1,quota:36,batch:4,interval:3.0,intervalByDifficulty:{hard:3.2,nightmare:3.0},types:['shooter','splitter','bulwark','resonator']},
    {hp:1,damage:1.10,speed:1.15,quota:0,batch:0,interval:3,boss:true,bossHP:5000,types:[]},
    {hp:1.7,damage:1.15,speed:1,quota:40,batch:5,interval:4.5,types:['charger','bulwark','sniper','weaver','resonator']},
    {hp:1.85,damage:1.20,speed:1.05,quota:45,batch:5,interval:3.8,types:['brute','bomber','splitter','weaver','resonator']},
    {hp:2.0,damage:1.20,speed:1.1,quota:55,batch:6,interval:4.8,types:['brute','bulwark','sniper','weaver','resonator']},
    {hp:1,damage:1.40,speed:1,quota:0,batch:0,interval:3,boss:true,final:true,bossHP:20000,types:[]}
  ];
  D.encounters={
    beamDamage:20,beamWarning:1.2,beamWidth:30, // 织界者：锁定直线，预警后射线扫过
    waveDamage:20,waveWarning:1,waveSpeed:180,
    waveRadius:280, // 震波最大扩散半径（逻辑像素）；到达后消失。谐振体与终局首领共用
    wellDamage:16,wellWarning:1.3,wellDuration:3.5,wellRadius:220, // 终局首领：地面引力区，牵引+接触伤害
    finalPressure:20,finalRecovery:3,finalSpecialInterval:6,patternChance:.35,patternDuration:5 // 终局压制/输出窗口/特殊攻击间隔
  };
  D.finalWingmen={scale:.5,visualScale:.4,shotInterval:.7,damage:.3,speed:780,offset:27,revealSeconds:2.8};
  // 每个普通关卡的随机池包含炮台，所有波次按权重抽取。
  for(const room of D.campaign)if(!room.boss&&!room.types.includes('turret'))room.types.push('turret');
  // 护幕织者：范围、目标上限、刷新秒数、护盾生命比例/上限、持续秒数。
  D.warder={range:300,targets:3,interval:8,hpRatio:.3,hpCap:65,duration:6};
  for(const i of [4,6,7,8])D.campaign[i].types.push('warder');
  // 环境只改变运动，奖励保持原样。首领场固定为稳定空间。
  D.environments=[
    {id:'normal',name:'标准重力',desc:'标准移动与制动。',weight:13},
    {id:'drift',name:'失重航域',desc:'松开移动后惯性滑行，反向输入刹车。',weight:2,braking:1.8,acceleration:6},
    {id:'tide',name:'引力潮汐',desc:'洋流每 5 秒随机换向，推动玩家与敌人。',weight:2,wind:38,period:5},
    {id:'dense',name:'高阻星尘',desc:'玩家与敌人移速 −15%。',weight:3,speed:.85}
  ];
  // 半血符卡：总时长、起手预警、停火余留、环间隔、每环弹数、弹速与安全走廊半角。
  D.finalSpell={duration:25,warning:0.5,interval:.2,count:56,speed:108,gap:55,bulletLife:7,cap:2600,pathAmplitude:[300,410],pathFrequency:[.42,.52]}; // 随机折线路线；保留连续安全通道。
  D.laserArray={shots:6,spacing:180,width:55,warning:.66,active:.18,gap:.01,damage:23}; // 两套相差半格的全高激光阵，每轮独立抽取；6轮结束直接续招。
  D.pressureWaveInterval={hard:5,nightmare:3.5}; // 仅普攻压制段的追加震波；特殊招式和输出窗口暂停计时。
  D.finalLaserChance={hard:.6,nightmare:1}; // 原激光候选在深渊仅保留60%，噩梦维持原调度。
  D.cornerStars={shots:48,gap:.2,warning:1.0,speed:850,radius:6.5,damage:18,margin:40,cap:620,arcWidth:[.48,.7,.92],arcHeight:[.58,.78,.98]}; // 四角三条弧线齐射，每轮四批；不可消弹、反射或伴星拦截。
  D.judgment={warning:1.7,blackout:.42,parryWindow:.35,healthRatio:.7}; // 黑洞及吸入弹全部结束后，先全屏暗幕，再开始完整蓄力窗口。
  D.suction={warning:.9,duration:3.6,interval:.12,batch:8,speed:155}; // 吸取：蓄力、持续、发射间隔、每批弹数、基础弹速
  D.battlefield={pylonChance:.45,pylonHits:3,pylonRadius:260,stun:1.5,edgeChance:.8,turretEdgeChance:.65,stableChance:.7,delay:12,warning:3,moveSeconds:12,insetX:100,insetY:45}; // 每个普通房独立抽取：stableChance 为稳定概率，其余均分为坍缩/回扩。
  D.barrage={finalCounts:[64,80,96],finalIntervals:[1.3,1.1,.95],gap:.16,firstRing:24,petals:18,finalTurn:.035,firstTurn:.025,petalTurn:.08,gapTurn:.12}; // 终局每圈下半屏两个独立随机缺口；gap 为每个缺口半角。
  D.actives.find(a=>a.id==='purge').desc=`清除全场普通敌弹，无法清除十字星弹；每枚返还 ${D.combat.purge.perBullet} 秒冷却，最多返还 ${D.combat.purge.maxRefund} 秒。`;
};
