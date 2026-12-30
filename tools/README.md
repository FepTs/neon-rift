# 开发与发行检查

游戏可直接打开 index.html，调试源码无需打包。下列命令在项目根目录运行。检查工具使用 Node.js 24，浏览器回归使用 Playwright Core 和 Edge。可通过环境变量 RIFT_PLAYWRIGHT 指定 playwright-core/index.mjs 的绝对路径，通过 RIFT_BROWSER 指定浏览器可执行文件。

## 代码入口

| 文件 | 维护范围 |
| --- | --- |
| src/game.js | 输入、主循环、场景切换、敌人、关卡与战斗结算 |
| src/targeting.js、src/projectiles.js | 目标筛选、连续碰撞、网格和投射物 |
| src/weapons.js、src/companions.js | 武器、伴星及僚机 |
| src/progression.js | 随机种子、经验、强化候选与抽取 |
| src/feedback.js、src/battle-view.js | 特效生命周期和预算、战斗绘制 |
| src/run-menus.js、src/storage.js | 战绩和暂停菜单、存档校验与迁移 |

模块由 index.html 按顺序载入，在 game.js 内组装。services 提供稳定的配置和函数，live 访问可能在场景切换或影子攻击中替换的对象。按 ID 读取配置使用 RiftData.byId。注册表可追加条目，已注册的 ID 保持不变。涉及随机抽取的代码继续按原数组顺序遍历。

## 回归

```powershell
node tools/release-check.mjs
node tools/save-verify.mjs
node tools/range-verify.mjs
node tools/relic-pause-093-verify.mjs
node tools/performance-093.mjs
```

如有改动前的项目副本，以下命令可比较存档迁移结果和固定输入下的战斗数据、画布像素。两个目录都需包含可运行的游戏。省略对照目录时，parity-verify 仅验证当前版本两次运行的一致性。

```powershell
node tools/release-check.mjs --before ../before
node tools/parity-verify.mjs ../before
```

## 轻量发行

仅生成发行目录时使用 Terser。可把它装在临时目录，游戏和日常源码检查均无需此依赖。输出目录必须是新目录。检查脚本只复制页面引用的资源、启动文件和指定文档，避免包含开发工具、历史发行包和个人数据。

```powershell
$deps = Join-Path $env:TEMP 'rift-build-deps'
npm.cmd install --prefix $deps --ignore-scripts --no-audit --no-fund terser@5.44.1
$env:NODE_PATH = Join-Path $deps 'node_modules'
node tools/release-check.mjs --stage ../rift-stage
node tools/parity-verify.mjs . ../rift-stage
```

脚本按页面顺序合并 JavaScript，关闭表达式优化和变量改名。确认测试通过后再压缩发行目录内容。工具不会发布版本或覆盖已有发行包。
