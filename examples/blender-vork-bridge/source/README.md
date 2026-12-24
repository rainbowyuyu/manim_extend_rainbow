# 从 Blender 到 Vork 的三条镜头

这套工程用同一份 Blender 模型重拍三个镜头。导出任意一个混合案例，就能直接渲染三套现成的 Vork 场景。要改装配机构、建筑参数或重新解算布料，可以按下表取出对应的 Blender 原工程。

| 想改变什么 | 现成 Vork 场景 | 对应的 Blender 原版 ID |
| --- | --- | --- |
| 从侧面看清镜片、光阑和前环怎样分开 | `optic/scene.json` | `blender-axial-lens-v01` |
| 从拱廊外面穿进内部，读出肋架间距 | `gallery/scene.json` | `blender-tidal-gallery-v01` |
| 绕到丝巾滑落的一侧，看布褶怎样堆起来 | `cloth/scene.json` | `blender-silk-contact-v01` |

## 先用现成的镜头重拍

以下 PowerShell 从你自己的项目目录运行。`library.py export` 会创建新目录，目标取一个尚未使用的名字。Vork 共享安装使用 0.6.0，本组样片用 `std/final`、8 采样、1280 × 720、24 fps。

```powershell
$library = 'D:/python_project/manim_extend_rainbow/motion-library/app/library.py'
$runner = 'C:/Users/zju/.codex/tools/vork/run.py'
$shot = Join-Path (Get-Location) 'blender-vork-take-01'
python -X utf8 $library export vork-blender-axial-lens-v01 $shot
$src = Join-Path $shot 'source'
$scene = Join-Path $src 'optic/scene.json'
python -X utf8 $runner check $scene --profile std/final
python -X utf8 $runner render $scene --profile std/final --set samples=8 --at 2.5 --out "$shot/exploded.png"
python -X utf8 $runner render $scene --profile std/final --set samples=8 --out "$shot/optic.mp4"
```

`build_scenes.py` 里每个案例都有自己的摄影机位置、注视点、焦距、灯和材质。改 `optic()` 后运行 `python -X utf8 "$src/build_scenes.py" optic`，它只重写该案例的 `scene.json`。也可以直接在导出副本的 `scene.json` 里调参，此时保留这份手改场景即可。`model.glb` 应始终与自己的 `scene.json` 同目录。

## 哪些变化要回到 Blender

- **镜筒**。九片光阑在内的 112 个节点保留层级。八组零件在 Blender 求出 96 个时刻的位置，存入 `optic/motion.json`。首末组轴向间距从 2.18 展开至 8.14，再回拢。移机位和换条光可直接在 Vork 做。要换装配轴或改分组先后，编辑原工程的控制器，再采样导出。本例演示装配关系，光学性能另需设计验证。
- **木廊**。原版为 16 米、35 榀。导出脚本以相同跨度生成 23 榀建筑，求值面数由 17,482 变为 11,698，随后将实例实体化。木肋沿拱弧分配 UV，铺板顺长边分配 UV，两张纹理嵌在 GLB 内。Vork 拍摄建筑模型，海岸、海水和原场景光照保存在 Blender 版。改间距用 `--ribs`，改跨度或拱顶起伏用原版几何节点组的输入。
- **丝巾**。Blender 求解网格有 3,551 个顶点。第一个姿态做基形，后续 83 个姿态做 Morph Target，在 Vork 以相邻权重插值。四个材质区共 6,864 个三角面。胶片里的 84 个整数帧均检查过，按 0.045 场景单位的接触容差，布面分别在第 23、32 帧接近玉球、铜球。改镜头和灯光可以重用这次落布。改球的位置、重力或材料刚度，要在 Blender 重新解算。逐帧读回能检查这些时刻的间隙，连续时间碰撞要另行检查。

Blender 坐标在本组资产中按 `[x, z, -y]` 转至 glTF 的 Y 向上坐标。第一帧对应 `t = 0`，第 `f` 帧对应 `(f - 1) / 24` 秒。导出脚本保留了本组各自的对象名与拓扑约束，迁移到其他工程时，要先适配对象、层级和碰撞体。灯、相机和布景由 Vork 场景建立。

## 从原工程重建

沿用上面的 `$library`、`$shot`、`$src`。三个导出命令会在 `$shot` 下各建一个原版副本。Blender 5.1.2 随附的 Python 运行资产导出，普通 Python 运行场景构建。单做一个镜头时，取对应的那一行即可。

```powershell
$blender = 'D:/blender/blender.exe'
python -X utf8 $library export blender-axial-lens-v01 "$shot/original-optic"
python -X utf8 $library export blender-tidal-gallery-v01 "$shot/original-gallery"
python -X utf8 $library export blender-silk-contact-v01 "$shot/original-cloth"
$derived = Join-Path $shot 'rebuilt'
& $blender -b "$shot/original-optic/source/01-axial-lens/optic.blend" --python-exit-code 1 --python "$src/export_blender.py" -- optic --out $derived
& $blender -b "$shot/original-gallery/source/02-tidal-gallery/pavilion.blend" --python-exit-code 1 --python "$src/export_blender.py" -- gallery --ribs 23 --out $derived
& $blender -b "$shot/original-cloth/source/03-silk-drop/drape.blend" --python-exit-code 1 --python "$src/export_blender.py" -- cloth --out $derived
python -X utf8 "$src/build_scenes.py" --root $derived
python -X utf8 "$src/verify_cloth.py" --folder "$derived/cloth" --report "$shot/cloth-contact.json"
python -X utf8 $runner render "$derived/gallery/scene.json" --profile std/final --set samples=8 --at 3.5 --out "$shot/new-gallery.png"
```

`transfer.json` 记录每个案例的 Blender 版本、对象或姿态计数及导出参数。`verify_cloth.py` 需要 NumPy，会读回 GLB 的三角面、场景的形变轨道和地面高度。测试版中玉球、铜球与布面在采样帧内的最小间隙分别为 0.02871、0.02986，到地面的最小间隙为 0.02611。若换成其他碰撞体，同步修改验证器。

## 画面适用范围

Vork 中的金属和玻璃采用为重拍设计的灯位和材质参数。丝巾以平滑着色的解算网格重拍，Blender 原版另有细分、厚度和程序织纹。Vork 0.6.0 导入此 GLB 时报告 `KHR_materials_anisotropy` 未应用，场景单独设置了丝料各向异性。需要经纬纹或布边厚度的特写时，使用原版作为画面参照。两版采用不同布光和镜头，成片适合比较动作如何复用。性能比较需要另做同硬件、同场景、同画质的实验。
