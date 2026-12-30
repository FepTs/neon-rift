# 成就目录

共 36 项成就，包含 11 项隐藏成就。游戏中按等级排序，宽屏并排四列展示。

可修改此清单提出调整方案；实际定义在 `src/content.js` 的 `D.achievements`，触发逻辑在 `src/game.js`，持久化与进度读取在 `src/storage.js`。文档不会直接改变游戏数值。

每项成就首次解锁时自动获得永久星髓，初光 10、精进 20、卓越 35、传奇 55、不朽 90。36 项合计 1,360 星髓。已解锁的旧档成就自动补发，重复导入同一存档不会累加。称号仅提供展示效果。隐藏成就解锁前隐藏名称、条件、进度与称号；本清单包含完整条件和彩蛋信息。

| ID | 名称 | 等级 / 颜色 | 称号 | 隐藏 | 获取条件 | 统计字段 | 目标值 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| first | 第一束光 | 初光 / 绿 | 初醒之光 | 否 | 累计击破 5 个敌人。 | kills | 5 |
| hunter | 百战回声 | 初光 / 绿 | 裂隙猎手 | 否 | 累计击破 100 个敌人。 | kills | 100 |
| caster | 战术大师 | 初光 / 绿 | 战术编织者 | 否 | 累计释放职业技能或主动技能 50 次。 | casts | 50 |
| renewal | 生息不止 | 初光 / 绿 | 逐光行者 | 否 | 累计使用复苏疾行 20 次。 | renewals | 20 |
| crystalBlast | 晶核过载 | 初光 / 绿 | 引爆者 | 否 | 累计引爆 10 根裂隙高能晶桩。 | crystalsTriggered | 10 |
| shardCollector | 淘光者 | 初光 / 绿 | 淘金者 | 否 | 累计收集 500 点星髓。 | totalEarned | 500 |
| slayer | 斩尽夜色 | 精进 / 蓝 | 断夜之刃 | 否 | 累计拔刀造成击杀 50 次。 | dashKills | 50 |
| combo | 势不可挡 | 精进 / 蓝 | 连星 | 否 | 单局达到 20 连击。 | bestCombo | 20 |
| clear | 弹幕终结 | 精进 / 蓝 | 净空者 | 否 | 技能累计清除 350 枚敌方子弹。 | purged | 350 |
| riftClear | 裂隙归航 | 精进 / 蓝 | 破隙者 | 否 | 在裂隙难度击败第六关首领。 | winsStandard | 1 |
| swarmSquad | 群星编队 | 精进 / 蓝 | 星群领航 | 否 | 单局中同时拥有 6 颗伴星。 | companionsMax | 6 |
| perfect | 无尘之境 | 卓越 / 紫 | 无尘 | 否 | 累计无伤通过 5 个房间。 | perfectRooms | 5 |
| thousand | 千星陨落 | 卓越 / 紫 | 千星之刃 | 否 | 累计击破 1000 个敌人。 | kills | 1000 |
| combo50 | 星河奔流 | 卓越 / 紫 | 星河 | 否 | 达成 50 连击。 | bestCombo | 50 |
| graze50 | 毫厘之间 | 卓越 / 紫 | 掠光者 | 否 | 累计触发 100 次完美闪避。 | perfectDodges | 100 |
| clear2000 | 澄净星空 | 卓越 / 紫 | 澄空 | 否 | 累计清除 2000 枚敌弹。 | purged | 2000 |
| parry10 | 逆转审判 | 卓越 / 紫 | 逆命 | 否 | 累计完成 10 次首领审判盾反。 | parries | 10 |
| arsenalMaster | 神兵毕集 | 卓越 / 紫 | 兵器大师 | 否 | 解锁三大职业的全部 9 把签名武器。 | weaponsUnlocked | 9 |
| mechanismMaster | 械化狂潮 | 卓越 / 紫 | 构筑智械 | 否 | 单局内同时拥有至少 6 种不同的【机制池】强化。 | maxMechanisms | 6 |
| perfectDance | 星海独舞 | 卓越 / 紫 | 群星为幕 | 是 | 无伤通过星海轮舞。 | perfectDance | 1 |
| flawlessAbyssMid | 深渊无瑕 | 卓越 / 紫 | 深渊掠影 | 是 | 在深渊或更高难度下，无伤击败第六关首领。 | flawlessAbyssMid | 1 |
| bloodFeast | 血潮不息 | 卓越 / 紫 | 饮血之星 | 是 | 单局内吸血总量超过 1000 点。 | bloodFeast | 1 |
| absoluteZero | 绝对零度 | 卓越 / 紫 | 永恒霜界 | 是 | 时停期间使用凛冬领域触发隐藏冰冻效果。 | absoluteZero | 1 |
| highHealth | 生命洪流 | 卓越 / 紫 | 不灭生机 | 是 | 生命值超过 240。 | highHealth | 1 |
| companionTen | 群星漫天 | 卓越 / 紫 | 星群之主 | 是 | 单局中同时拥有 12 颗伴星。 | companionsMax | 12 |
| kills5000 | 万籁星尘 | 传奇 / 金 | 星尘裁决 | 否 | 累计击破 4500 个敌人。 | kills | 4500 |
| perfect100 | 踏隙而行 | 传奇 / 金 | 时隙旅者 | 否 | 累计完成 200 次完美闪避。 | perfectDodges | 200 |
| versatile | 三相之光 | 传奇 / 金 | 三相行者 | 否 | 用三个职业分别通过第十关。 | tenRoomClassesWon | 3 |
| grazeChain | 瞬息千机 | 传奇 / 金 | 踏浪逐光 | 否 | 5 秒内连续成功触发 3 次完美闪避。 | rapidDodges | 1 |
| combo100 | 百光一瞬 | 传奇 / 金 | 流光无尽 | 是 | 达成 100 连击。 | bestCombo | 100 |
| hiddenSignal | 第十一道裂隙 | 传奇 / 金 | 星外来信 | 是 | 通过隐藏种子抵达星光背后的页面。 | secretFound | 1 |
| eroDamageRun | 逆境朝圣 | 传奇 / 金 | 万劫归途 | 是 | 在噩梦难度每次选择当次最高风险场景，并通关十关远征。 | hardestNightmare | 1 |
| mightyStrike | 力大砖飞 | 传奇 / 金 | 破星之力 | 是 | 一记普攻造成至少 1500 点伤害。 | mightyStrike | 1 |
| nightmareClear | 长夜终结 | 不朽 / 彩 | 长夜尽头 | 否 | 使用断光刃、星术师、折镜卫分别在噩梦难度通关。 | nightmareClassesWon | 3 |
| bossChallengeAll | 群星试炼 | 不朽 / 彩 | 弹幕征服者 | 否 | 通关全部 BOSS 挑战。 | bossChallengeCount | 5 |
| untouchedBoss | 镜海无痕 | 不朽 / 彩 | 无瑕星海 | 是 | 无伤通过第十关。 | flawlessFinal | 1 |
