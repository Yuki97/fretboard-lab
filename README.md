# Fretboard Lab · 电吉他练习室

在指板上找音，跟着六线谱慢练，接上电吉他听自己的演奏。打开浏览器就能用，无需账号、构建工具或后端服务。

**A browser-based guitar practice room with an interactive fretboard, Guitar Pro playback and live amp effects.** Chinese interface · Local-first · Web Audio

**[在线练习](https://yuki97.github.io/fretboard-lab/)** · [指板练习](https://yuki97.github.io/fretboard-lab/#practice) · [音色实验室](https://yuki97.github.io/fretboard-lab/#amp) · [曲目练习](https://yuki97.github.io/fretboard-lab/#songs)

[本地运行](#本地运行) · [真琴输入指南](docs/guitar-input.md) · [数据与隐私](#数据与隐私)

![A 小调五声音阶，第 1 型从第 6 弦 5 品开始](docs/images/practice.png)

## 先弹三个音

打开「指板练习」，选 **A 小调五声**，打开「连接下一型」。在最粗的第 6 弦上依次点第 **5、8、10** 品，听 A、C、D。第 8 品的 C 同时属于两个指型。再换到第 5 弦，找找两种颜色交接的地方。

没带琴时可以直接点指板试听。手边有琴的话，打开「找音挑战」，试着换一根弦弹出同一个音。

## 本地运行

安装 Git 和 Python 3 后，在终端运行以下命令。

```sh
git clone https://github.com/Yuki97/fretboard-lab.git
cd fretboard-lab
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

打开 [练习室](http://127.0.0.1:8000/) 或直接进入 [指板练习](http://127.0.0.1:8000/#practice)。请通过本地服务器访问，直接双击 HTML 文件可能无法加载模块。部署到自己的服务器时，把 `dist/` 作为静态站点根目录，使用 HTTPS 并确保 `.mjs` 以 JavaScript 类型返回。

## 今天想练什么？

| 想解决的问题 | 从这里开始 |
| --- | --- |
| 左右手跟不上 | 零基础跟练、基本功训练、节奏训练，放慢速度或开启「等我弹」 |
| 换个把位就迷路 | 指板练习、音程地图和 CAGED，观察和弦、五声音阶、七声音阶怎样重合 |
| 背会了音阶却弹不成句 | 乐句训练、摇滚 Riff 和伴奏练习，试着给同一句换个结尾 |
| 想练自己的曲子 | 拖入 Guitar Pro 3–8 的六弦吉他谱，选轨、减速、循环小节，同步看指板 |
| 想知道音色为什么变了 | 音色实验室里循环试听同一组拨弦，每次只改一个参数 |

<details>
<summary>看图 · CAGED 的五种指型怎样连接</summary>

![C 大调相邻指型的共同音](docs/images/caged.png)

</details>

### 把吉他接进浏览器

![音色实验室的音箱、箱体和三块效果踏板](docs/images/amp.png)

先用「经典摇滚」循环试听，在「直出」和「4×12 闭背」之间来回切换。再勾选「模拟底噪」，点噪声门的金属脚钉，听两次拨弦之间发生了什么。

接真琴时，选择声卡的乐器输入，戴好有线耳机，调低音量并关闭声卡直通监听，再开启网页监听。浏览器需要音频输入权限。详见[真琴输入指南](docs/guitar-input.md)。

- **识别范围**　当前识别单音。相同音高可能来自不同弦，程序无法仅凭音高确定你按的位置。
- **效果处理**　箱体采用滤波模拟。监听延迟与设备和浏览器有关。无法加载 AudioWorklet 时，噪声门会单独停用。
- **曲谱格式**　可直接打开 `.gp3`、`.gp4`、`.gp5`、`.gpx` 和 `.gp`。旧版曲谱由 alphaTab 在浏览器内转换，曲库保存原文件。教学谱、标准谱和 alphaTab 可跟随播放定位到装饰音。

### 练习反复段和装饰音

- **全曲**按反复记号和编号结尾（房子）播放。谱面保留原小节号，时间按实际经过的段落累计。遇到回跳时，指板上方会提示接下来弹哪一小节。暂停或刷新后可以接着上次的遍次练。
- **单小节 / 选段**只按选中的小节顺序练习。想单练第二个结尾，可以直接点它的小节号，再选「单小节」。
- **装饰音**在教学谱中用小号数字和「倚」标出。先降到 25% 听一遍。拍前倚音先弹，主音落在正拍。拍上倚音从正拍开始，占用主音开头的一小段时间。

目前不自动执行 D.C.、D.S. 等跳转指令。含反复段的原谱伴奏无法可靠对齐时，会关闭伴奏，保留吉他示范。

## 数据与隐私

练习室在浏览器里分析琴声和解析曲谱，不录制或上传输入音频，也不上传导入的乐谱。无需授予麦克风权限就能点按指板、试听音色和读谱。

| 数据 | 保存位置与清理方法 |
| --- | --- |
| 吉他输入 | 授权后实时处理。关闭「吉他输入」停止采集，浏览器的网站设置可以撤销权限 |
| GP 谱、文件名和小节进度 | 保存在当前浏览器。在「曲目练习 → 本地曲库」点「移除」可删除浏览器里的副本和进度，磁盘上的原文件保留 |
| 输入设备标识、通道、调弦、音色和跟练进度 | 保存在浏览器的站点数据中。清除前请备份原谱，清除后本地曲库也会一起移除 |

公开站点由 [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection) 托管，GitHub 会记录访问者 IP。浏览器按[同源规则](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy#cross-origin_data_storage_access)隔离数据，同一域名下仅路径不同的 Pages 项目可能共享存储。处理私人曲谱时，建议[在本地运行](#本地运行)，使用独立的浏览器配置。

## 开发与测试

`dist/` 直接存放可编辑的 HTML、CSS 和 ES 模块。入口是 [index.html](dist/index.html) 和 [app.mjs](dist/app.mjs)。可以从 [音阶与音高](dist/music.mjs)、[曲谱解析](dist/gp.mjs)、[单音检测](dist/pitch.mjs) 或 [音箱处理](dist/amp.mjs) 开始阅读。

使用 Node.js 24 运行测试，无需安装 npm 依赖。

```sh
node --test tests/*.mjs
```

提交问题时请附浏览器版本、操作步骤和预期结果。公开截图前请遮住设备名、曲名、账号和文件路径。请勿附上私人录音或无权分享的谱件。

## 发布到 GitHub Pages

`main` 分支上的 [GitHub Actions 工作流](.github/workflows/test.yml) 负责测试。线上版本由 GitHub Pages 从 `gh-pages` 分支的根目录发布，合并到 `main` 后需要单独更新发布分支。

发布前请运行上面的测试。将通过测试的 `dist/` **目录内容**同步到 `gh-pages` 根目录，确保 `index.html` 位于顶层。保留空文件 `.nojekyll`，把仓库的 `LICENSE` 复制为 `LICENSE.txt`，并保留 `vendor/` 下的第三方许可。推送发布分支后，在 [Actions](https://github.com/Yuki97/fretboard-lab/actions?query=branch%3Agh-pages) 查看部署结果。

## 许可

本项目原创部分采用 [MIT + NO CLAUDE（MITNC-1.0）](LICENSE)，按[上游 1.0 文本](https://github.com/the-shop/mitnc/tree/main/versions/MITNC-1.0)公开源码。该许可排除 Anthropic 等指定主体，使用和再分发前请阅读完整条款。

第三方组件保留各自的许可证。alphaTab 1.9.0 使用 [MPL 2.0](dist/vendor/alphatab/LICENSE.txt)，Bravura 字体使用 [SIL OFL 1.1](dist/vendor/alphatab/Bravura-OFL.txt)。来源和作者见[第三方声明](dist/vendor/alphatab/NOTICE.txt)。
