# 阳阳快跑 · V3.1

[在线试玩](https://huiwushan.github.io/shuiyi-dengshan/?v=310) · [选择跑者与赛道](https://huiwushan.github.io/shuiyi-dengshan/?v=310#tracks)

首页开始追逐，或进入娱乐模式选择五人接力与单圈竞速。三条横版环线均为 960 米，个人最佳和幽灵按赛道保存在本机。无尽追逐与接力按松岭、云港、潮汐轮换。云港沿用队友创作的城市天际线、港桥、吊机与高架轮廓，已适配主版的跑动、换人、印章和技能系统。旧云港网址会跳回选角，原独立玩法的本地记录不会转换为新赛道成绩。

## 操作

- 横版自动跑，A 减速，D 加速，转弯自动换向。手机按减速或加速。山道用 A、D 或左右滑换道。
- W 跳跃，横版空中再按 W 二段跳，S 快落滑铲。手机可上下滑或使用按钮。西塔会自动蹬墙，主动按跳跃能更快出塔。
- 长按 X、空格或钩索最多三连荡，松开再按继续。亮起时精准松钩可延长飞行并缩短下次等待。精准松钩、踏上高架、手动蹬墙各得一枚印章，集齐后本圈出现星芒尾迹。
- 横版竞速和五人接力中按 1–5 或点头像换人，Q 顺序换人。炎王按 E 聚拢、空中延伸、滑铲展开，满焰按 R 释放炎圈圈。
- 主线保留开场与抓捕交接，空格跳过动画。山道一条命，横版没有致命障碍。
- 离线试玩请将 index.html、yang21.mp3、summit21.mp3 和 zhuxian.mp3 放在同一目录。

[反馈问题或提出想法](https://github.com/huiwushan/shuiyi-dengshan/issues/new/choose)　·　[参与开发](CONTRIBUTING.md)　·　[查看待合并的修改](https://github.com/huiwushan/shuiyi-dengshan/pulls)

## 第一次参与

1. 查看[已有任务](https://github.com/huiwushan/shuiyi-dengshan/issues)，也可以从下方方向选一项，先开一个 Issue 描述打算怎么改。
2. 点击 **Fork** 创建自己的副本，下载或克隆到电脑，浏览器打开 `src/index.html` 就能试玩。开发时无需服务器。
3. 修改源码，按[协作说明](CONTRIBUTING.md)测试和打包，再提交 Pull Request 供维护者审核。

| 想改的内容 | 从这里开始 |
| --- | --- |
| 障碍判定、道具、无尽模式 | [game.js](src/game.js) |
| 视角切换、二段跳、钩爪 | [moves.js](src/moves.js) |
| 山景、道路、障碍、云层转场 | [art.js](src/art.js) |
| 云港背景与高架 | [port.js](src/port.js) |
| 人物动作和着装 | [runner.js](src/runner.js) |
| 菜单、移动端按钮 | [index.html](src/index.html) 和 [style.css](src/style.css) |

## 可以从这些方向入手

- **手机测试**　记录机型、屏幕方向和出问题的米数，特别留意 240 米和 1260 米附近的视角切换。
- **关卡设计**　设计一段可以只用跳、滑通过的山道，同时为熟练玩家安排空中金币路线。
- **美术与交互**　检查雪峰和松岭背景下的障碍轮廓，在小屏上验证动作提示是否清晰。

根目录的 `index.html` 是发布产物。请在 `src/` 中修改源码。游戏中的图片、语音、视频未单独授予其他用途的使用许可。

