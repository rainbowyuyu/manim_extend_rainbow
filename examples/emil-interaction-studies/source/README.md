# Emil Kowalski 交互小样

双击 `index.html` 即可离线观看三支演示。选择「亲手试」进入同一画面的交互模式。演示时也可以直接抓住地图，接手续行的动作。三支无声 MP4 均按 1280 × 720、60 fps 从同一画布导出。

| 案例 | 值得试的瞬间 | 复用方向 |
| --- | --- | --- |
| 山脊走读 · 7.5 秒 | 在地图上快速横拖，松手，再把尚在滑行的地图抓住往回拖。地图紧跟手指，松开速度决定滑行落点。 | 科普视频中的测线、时间轴和剖面。让读数、标点和剖面取自同一个采样位置。 |
| 阿波罗底片 · 8 秒 | 点一张照片，再趁它飞向档案袋时点「撤回上一张」。注意它从半路返回时的速度，以及邻片腾出位置的时机。 | 素材筛选、样本归组和图例收拢。给观众一个看得见的去处，用前后遮挡交代归属。 |
| 潮汐套印 · 7 秒 | 按住半秒就松开，再按一次直到印满 1.20 秒。一次退墨，一次套印；看胭脂色如何给青版补出太阳和倒影。 | 有代价的确认操作、实验触发和分步揭示。分别表现按下、确认、结果，也给提前松手留出反馈。 |

键盘也能操作。点「亲手试」后，地图用左右键换站，底片用 1、2、3 归档，Z 撤回。套印用空格长按，Esc 取消，R 重新印制。演示进度条支持拖动。启用系统的减少动态效果后，演示默认暂停，照片直接归位，印刷保留实际的按住时长。

## 修改与导出

`motion.js` 中的 `tracks` 定义三条演示时间线，时间单位为秒；拖放惯性、照片位移和按住确认也在这个文件里。`art.js` 负责画面和遮挡，`print.js` 生成两块独立的印版，`player.js` 将同一运动模型接到指针、键盘和逐帧导出。地图是合成地形，`assets/relief.webp` 和 `assets/transect.js` 已随包提供；只在需要修改地形时才运行 `make-terrain.py`，该脚本使用 NumPy、SciPy 和 Pillow。

在本目录运行以下命令。导出使用本机安装的 Chrome、Python 的 Playwright 包和 PATH 中的 FFmpeg。渲染器临时提供本机回环地址，把 PNG 帧直接写入编码器。默认三支成片和对应的代表帧写入同级 `out/`。

```powershell
python -X utf8 render.py
python -X utf8 render.py --scene archive --out ../out
```

使用其他已安装的 Chromium 时，可以传入 `--chrome` 和可执行文件完整路径。网页预览也支持 `index.html#ridge`、`index.html#archive`、`index.html#press`。需要固定时间的画面时，在页面载入后调用：

```javascript
await StudyPlayer.ready;
StudyPlayer.seek("archive", 1.20);
```

## 来源

三个场景、交互实现、合成地形和套色版画为本项目原创。设计练习取自 Emil Kowalski 对直接操控、可打断动画、同场动作编排与长按确认的讲解。核心技能为 `gestures`、`choreograph` 和 `animate`。上游 MIT 文本随包保存在 `assets/LICENSE-emil.txt`。[技能仓库与固定版本](https://github.com/emilkowalski/skills/tree/64eb3deb9a5fbfa041faf783e0bc3fd635872e9c)

阿波罗照片来自 NASA Image and Video Library，片内保留任务与拍摄年份。本地使用对应馆藏的 medium JPEG。[地出，AS08-14-2383](https://images-assets.nasa.gov/image/as08-14-2383/as08-14-2383~medium.jpg) · [月面漫步，AS11-40-5903](https://images-assets.nasa.gov/image/as11-40-5903/as11-40-5903~medium.jpg) · [蓝色弹珠，AS17-148-22727](https://images-assets.nasa.gov/image/as17-148-22727/as17-148-22727~medium.jpg) · [NASA 媒体使用说明](https://www.nasa.gov/nasa-brand-center/images-and-media/)

播放、暂停、撤回等图标来自 Lucide。完整许可及 Feather 派生图标说明见 `assets/LICENSE-lucide.txt`。[Lucide](https://github.com/lucide-icons/lucide)
