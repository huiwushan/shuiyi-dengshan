# 参与《睡衣登山》

只想试玩或提建议，可以直接[填写反馈](https://github.com/huiwushan/shuiyi-dengshan/issues/new/choose)。问题和截图会公开，请遮住账号、聊天记录、手机号等私人信息。

## 提交修改

1. 从 [Issues](https://github.com/huiwushan/shuiyi-dengshan/issues) 选择一项，留言说明准备做什么。新想法请先说明玩家会得到什么变化。
2. 在自己的 Fork 中从最新的 `main` 创建分支，例如 `fix/side-cue`。每次只处理一个问题。
3. 浏览器打开 `src/index.html`，改完刷新即可。保留仓库目录结构，复活视频从上一级的 `reward.mp4` 加载。
4. 使用 Node.js 18 或更高版本，在仓库根目录执行以下命令。无需安装 npm 依赖。

```sh
node build.cjs
node build.cjs --check
```

第一条生成根目录的 `index.html`，第二条只检查发布文件是否与源码一致。视频独立加载。提交时包含源码和更新后的发布文件。两人同时改动时先合并源码，再重新打包，避免手工编辑网页里的图片编码。

5. 打开 Pull Request，目标选 `huiwushan/shuiyi-dengshan` 的 `main`。说明改动和测试结果。合并到主分支后，GitHub Pages 会更新线上游戏。

## 试玩检查

- 电脑用 WASD，手机用滑动和触控按钮。横版验证二段跳、下落、钩爪及普通路线。
- 登顶模式跑过两次转场，留意人物是否跳位、障碍是否被遮挡。无尽模式检查超过 600 米后能否继续。
- 涉及复活时，验证提前退出直接结算、完整观看只复活一次。涉及存档时，确认刷新后金币和皮肤仍在。
- 新素材请注明来源和使用范围。不要提交登录凭据、个人目录、聊天记录或未经许可的素材。
