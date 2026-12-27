# 睡衣登山 · V1.7

城市横版一圈 480 米。从东站出发，经东侧下行弯、地下管廊和西塔回到同一座起点门。横版撞退减速，纵深仍为一条命。双跳上高架，按住空格或触屏钩索摆荡。

开跑后自动播放演讲与管弦乐混音，暂停和复活视频期间暂停，继续跑时接着播放。发布时请将 summit.mp3、order.mp3、address.mp3、inaugural.mp3 和 reward.mp4 与 index.html 放在同一目录。

仅保留无尽模式。每 800 米完成一次白天、黄昏、黑夜、黎明的循环。基础速度从 8 米/秒开始，随距离连续增加，1000 米达到 18 米/秒。闪电和钩索仍能短暂改变实际速度。

在无尽山道挑战自己的最远距离。支持电脑键盘和手机触控，金币、皮肤与排行榜保存在当前浏览器。

**[在线试玩](https://huiwushan.github.io/shuiyi-dengshan/)**　·　[反馈问题或提出想法](https://github.com/huiwushan/shuiyi-dengshan/issues/new/choose)　·　[参与开发](CONTRIBUTING.md)　·　[查看待合并的修改](https://github.com/huiwushan/shuiyi-dengshan/pulls)

## 怎么玩

| 动作 | 电脑 | 手机 |
| --- | --- | --- |
| 跳跃、滑行 | W、S | 上滑、下滑 |
| 纵深换道、横版调速 | A、D | 左滑、右滑 |
| 横版二段跳、快速下落 | 空中再按 W 或按 S | 空中再上滑或下滑 |
| 横版钩爪 | 按住空格摆荡，松开飞出 | 按住钩索摆荡，松开飞出 |

每 240 米在山道和城市横版间自动切换。横版头顶的亮色墙沿全程可抓。低点松开保留向前的速度，上升时松开能飞得更高。空中可再次发钩。任意视角按 S 或向下滑立即快落接滑铲，跳跃可打断滑铲。

每局一条命，第一次碰撞后可以看完视频原地复活一次。普通路线只用跳跃和滑行也能通过。

## 第一次参与

1. 查看[已有任务](https://github.com/huiwushan/shuiyi-dengshan/issues)，也可以从下方方向选一项，先开一个 Issue 描述打算怎么改。
2. 点击 **Fork** 创建自己的副本，下载或克隆到电脑，浏览器打开 `src/index.html` 就能试玩。开发时无需服务器。
3. 修改源码，按[协作说明](CONTRIBUTING.md)测试和打包，再提交 Pull Request 供维护者审核。

| 想改的内容 | 从这里开始 |
| --- | --- |
| 障碍判定、道具、无尽模式、复活 | [game.js](src/game.js) |
| 视角切换、二段跳、钩爪 | [moves.js](src/moves.js) |
| 山景、道路、障碍、云层转场 | [art.js](src/art.js) |
| 人物动作和着装 | [runner.js](src/runner.js) |
| 菜单、移动端按钮 | [index.html](src/index.html) 和 [style.css](src/style.css) |

## 可以从这些方向入手

- **手机测试**　记录机型、屏幕方向和出问题的米数，特别留意 200 米和 420 米附近的视角切换。
- **关卡设计**　设计一段可以只用跳、滑通过的山道，同时为熟练玩家安排空中金币路线。
- **美术与交互**　检查雪峰和松岭背景下的障碍轮廓，在小屏上验证动作提示是否清晰。

根目录的 `index.html` 是发布产物。请在 `src/` 中修改源码。游戏中的图片、语音、视频未单独授予其他用途的使用许可。

## 录音来源
原影视混音与下列历史原声随机轮播。档案页列有来源与使用条件。转场中的头盔跑者为原创形象。
- [艾森豪威尔，1944](https://commons.wikimedia.org/wiki/File:Gen._Dwight_D._Eisenhower_s_D-Day_order_of_the_day.mp3)
- [罗斯福，1941](https://commons.wikimedia.org/wiki/File:Roosevelt_Pearl_Harbor.ogg)（去掉演讲结束后的会场实况）
- [肯尼迪，1961](https://commons.wikimedia.org/wiki/File:JFK_inaugural_address.ogg)
