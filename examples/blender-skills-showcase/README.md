# Blender 技能样片

三个工程分别演示机械拆解、参数化建筑和布料碰撞。观看 [11.5 秒合辑](showreel.mp4)，或打开任一 `.blend`，在时间轴按空格播放。样片为 1280 × 720、24 fps、无声，单幅海报为 1440 × 810。

| 工程 | 去哪里改 | 画面里会发生什么 |
| --- | --- | --- |
| 镜头沿轴拆解 · 4 秒 · [样片](01-axial-lens/preview.mp4) · [工程](01-axial-lens/optic.blend) · [海报](01-axial-lens/poster.png) | 选 `CONTROL / axial separation`，在物体自定义属性中调 `Separation`，需要保存动画改动时给属性插入关键帧。 | 从合拢的镜筒分出卡口、镜片、九叶光阑和刻度环。第 58–72 帧最适合看清八组装配的先后次序。 |
| 潮汐木廊 · 4 秒 · [样片](02-tidal-gallery/preview.mp4) · [工程](02-tidal-gallery/pavilion.blend) · [海报](02-tidal-gallery/poster.png) | 选 `CONTROL / tidal gallery`，在几何节点修改器里调 `Ribs`（肋架数）、`Span (m)`（跨度）、`Crown rise`（中段拱顶起伏）。 | 摄影机从海上斜向接近入口，再穿进连续的木拱。跨度会带动铺板、桥桩和长凳一起变化。 |
| 丝巾落在双球上 · 3.5 秒 · [样片](03-silk-drop/preview.mp4) · [工程](03-silk-drop/drape.blend) · [海报](03-silk-drop/poster.png) | 拖到时间轴的 `Jade / contact shell`、`Copper / contact shell` 两个标记；要重算材料，改 [drape.py](source/drape.py) 的 `bake_scarf`，再重建副本。 | 丝巾先碰到高处的玉石球，再搭到矮处的铜球上。相机从正面绕到侧后方，露出堆起的布褶。84 帧解算已内嵌，打开即可来回拖动。 |

## 在自己的镜头里复用

| 你想实现的画面 | 在 Codex 里可以这样开工 |
| --- | --- |
| 把装配关系讲清楚 | 用 `blender-director` 和 `hard-surface`，参考 `blender-axial-lens-v01`，让相机绕到能同时看见正面和层间距的位置，把我的组件按真实装配顺序拉开。 |
| 让一组参数改变整个场景 | 用 `geometry-nodes` 和 `camera-cinematography`，参考 `blender-tidal-gallery-v01`，让桥面跟着跨度变化，再做一次从外景进入拱廊的推镜。 |
| 用形变表现接触顺序 | 用 `cloth-sim`，参考 `blender-silk-contact-v01`，调整承托物高度，重新解算并在时间轴标出两次接触。 |

上表的三个 ID 在本地虹鱼动效库中分别属于「装配拆解」「运镜」「科学可视化」。从库中导出任一条目后，`source/` 里有该镜头的 `.blend`、建模源码和渲染入口。

## 复渲与检查

在本目录打开 PowerShell。使用 Blender 5.1.2 和可从 PATH 调用的 FFmpeg。渲染脚本优先选择可用的 Cycles GPU，也支持 CPU。一次低分辨率试渲即可检查机位。

```powershell
& 'D:/blender/blender.exe' -b --factory-startup --python-exit-code 1 -P ./source/make.py -- optic proof --frame 65 --out ./optic-check.png
./render.ps1 -Case pavilion -Blender 'D:/blender/blender.exe'
& 'D:/blender/blender.exe' -b --factory-startup --python-exit-code 1 -P ./source/verify.py
```

`-Case` 可取 `optic`、`pavilion`、`drape`。`render.ps1` 默认渲染已有工程，更新该案例的 `poster.png` 与 `preview.mp4`。`-FramesDir` 可把中间帧写到另一块盘。改生成脚本后，在工程副本中执行 `./render.ps1 -Case drape -Rebuild`，会按源码重新生成并覆盖副本中的 `drape.blend`。保留 `source/` 和各案例目录的相对位置。

在新 Blender 进程重新打开三个交付工程后，八组镜筒的首末定位点间距从 2.18 变为 8.14 场景单位。木廊从 35 榀调到 23 榀，求值后的几何从 17,482 面降到 11,698 面；调节跨度与拱高也分别改变了实际边界。丝巾有 3,551 个求解顶点，第 23、32 帧先后进入两球的接触容差，随机顺序读取能重现同一形态。镜头是原创装配示意，丝巾使用 Blender 材料参数，两者的用途均为视觉演示。

## 技能来源

本机 Codex 已识别上游固定版本的 94 项技能。安装保留共享参考文档与 MIT 许可；`blender-director` 元数据删除了一条重复的 `role`，保留 `orchestrator`。三个示例的几何、材质与动画均由本目录的脚本生成。[上游固定版本](https://github.com/arjun988/blender-skills/tree/904f095d8f36a6e72adaebb08d07f884a074743d) · [MIT 许可](https://github.com/arjun988/blender-skills/blob/904f095d8f36a6e72adaebb08d07f884a074743d/LICENSE)
