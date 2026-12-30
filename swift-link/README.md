# 阳阳快跑 · 追风信使 · 连跃版

[直接试玩](https://huiwushan.github.io/shuiyi-dengshan/swift-link/) · [并排慢放](https://huiwushan.github.io/shuiyi-dengshan/swift-link/compare.html#swing) · [14.8 秒实机录像](https://huiwushan.github.io/shuiyi-dengshan/swift-link/docs/swoop-60fps.mp4) · [返回主版](https://huiwushan.github.io/shuiyi-dengshan/)

本目录保留 V3.2 的 960 米赛道和碰撞判定。进入游戏后会从云港环线练习开始。按 **V** 可在同一局里切换轻跃版和连跃版，按 **P** 暂停。试玩记录使用独立的 `harbor.swift.link.` 前缀。其他赛道可从[选关页](https://huiwushan.github.io/shuiyi-dengshan/swift-link/#tracks)进入。

## 试跑第一段

| 操作 | 键盘 | 触屏 |
| --- | --- | --- |
| 跳跃、二段跳 | W 或 ↑ | 点跳跃 |
| 滑行、空中快落 | S 或 ↓ | 点滑行或快落 |
| 钩索 | 按住 X 或空格，松开飞出 | 按住钩索后松手 |
| 调整速度 | A 减速，D 加速 | 按方向键 |
| 西塔蹬墙 | 依次按 D + W、A + W、D + W | 按向对面墙的方向并点跳跃 |

默认速度下，约 16 米跳过货箱，38 米滑过低闸，51 米再跳。接近 70 米时按住钩索，摆到 89 米左右松开，越过断口后约 93 米按滑行。试着让收在身下的那只脚滑出去，下一次在 95 米左右落地时马上接跳，再在 111 米附近滑过低闸。速度和起跳步点会影响时机。

[对照页](compare.html#swing)左边是轻跃版，右边是连跃版。切到火柴人视图，拖动进度条或按方向键，可以逐帧看起跳、腾空、滑行、摆荡和落地。录像第 3.6 秒开始看快落滑行，第 6 秒看触地反弹，第 9 秒开始是一段原速连招。

## 源码与构建

游戏和对照页可以直接从 [src/index.html](src/index.html) 和 [src/compare.html](src/compare.html) 打开。改动 [gait.js](src/gait.js) 可调整步态、摆荡和动作衔接，[body.js](src/body.js) 控制躯干、四肢、头发与领巾的绘制，[light.js](src/light.js) 保留轻跃版动作供对照。

使用 Node.js 18 或更高版本。在本目录执行以下命令即可打包，无需安装构建依赖。

```sh
node build.cjs
node build.cjs --check
```

网页版复用仓库中的场景图和音频文件，保留 V3.2 封面。离线携带时可在完整仓库里执行以下命令，将生成的 `offline/index.html` 和 `offline/compare.html` 放在同一目录打开。

```sh
node build.cjs --offline
node build.cjs --offline --check
```

## 验证

浏览器测试需要桌面 Chrome 和 Playwright。以下命令在本目录运行，离线测试需要先完成上面的离线打包。

```sh
npm install --no-save --package-lock=false playwright
node tests/portable.cjs
node tests/stride.cjs
node tests/motion.cjs
node tests/swoop.cjs
node tests/browser.cjs
```

- `stride` 检查支撑脚、起跳、滑行和快速连按。两条路线的运动数据按小数点后六位与轻跃版基准核对。
- `swoop` 覆盖四种视口与三档速度下的 480 组松钩快落、滑行和落地接跳，检查扬尘、拖尾与人物绘制边界。
- `motion` 和 `browser` 检查动作对照、键盘和触屏操作、三条赛道与五名跑者。触屏为浏览器模拟。
- 运行 `node tests/preview.cjs --swoop` 或 `node tests/preview.cjs --bound` 可导出录像中的两段实机对照。测试驾驶脚本只在测试和录制时加载。

西塔入口沿用本版现有转身动作。带着较高的二段跳进塔时，角色可能会突然落到墙边的支撑位置。

人物造型和动作由本项目的绘制代码生成。录像取自本目录的游戏页面，未使用外部游戏素材。
