# 等距动态贴纸

双击 `index.html` 就可以离线播放三个循环。点动作名可停在对应帧，拖动时间轴可以比较动作的先后。选中时间轴后，左右方向键每次移动一帧。页面提供工作室、孔版印刷和抹茶三套配色。

| 样片 | 剪辑落点 | 改编入口 |
| --- | --- | --- |
| 场记板 `clapper` | 第 50 帧看开板角度，第 84 帧拍合，适合切入下一镜 | `clapper` 的 `arm` 层绕铆钉转，`board` 层在接触后回弹 |
| 罗盘 `compass` | 外圈领动，指针越过北向再回摆，第 126 帧归位，适合解释「为什么会过头」 | `bezelTurn` 控制外圈，`needleTurn` 控制指针的时差和振幅。这是阻尼运动示意 |
| 拍立得 `instant-camera` | 快门、闪光、显影分三个节拍，第 59 帧能看见相纸出槽，第 94 帧看整张照片 | `outlet` 固定槽口，`print` 的图层跟随 `filmTravel`。更换山景只需改相纸上的图形 |

`overlays/` 里是可直接叠加的透明 VP9 WebM，每支 640 × 640、60 fps、180 帧。`icons.ts` 里是三款贴纸，`studio.json` 定义颜色。页面和导出调用同一套绘制函数。改过 `icons.ts`、`studio.json` 或 `gallery.ts` 后，在本文件所在目录运行以下命令以更新离线页面。

```powershell
bun build ./gallery.ts --target browser --format iife --outfile ./gallery.js
```

## 检查与渲染

在本文件所在目录打开 PowerShell。下面的命令复用本机的 Playwright 和 Chromium。将 `$name` 换成上表中的 ID 即可渲染另一个案例。输出写入源包旁边的 `rendered/`。

```powershell
$src = (Get-Location).Path
$icons = Join-Path $src 'icons.ts'
$colors = Join-Path $src 'studio.json'
$dest = Join-Path (Split-Path -Parent $src) 'rendered'
$cli = 'C:/Users/zju/.codex/skills/fun-isometric/bin/fi.mjs'
$name = 'clapper'
Push-Location 'D:/python_project/manim_extend_rainbow/video_project/shared/node/268dce538bf2'
try {
    bun $cli check $icons
    if ($LASTEXITCODE -ne 0) { throw 'fi check failed' }
    bun $cli export $icons $name --px 640 --palette $colors --out (Join-Path $dest 'alpha')
    if ($LASTEXITCODE -ne 0) { throw 'WebM export failed' }
    bun $cli export $icons $name --px 640 --palette $colors --bg '#f8f7f1' --out (Join-Path $dest 'video')
    if ($LASTEXITCODE -ne 0) { throw 'MP4 export failed' }
} finally {
    Pop-Location
}
```

改用预设配色时，将 `--palette $colors` 改成 `--palette matcha` 或 `--palette riso`。每次导出也会生成对应的 PNG 海报。示例的图形与动作编排在本项目中绘制。绘制内核与关键帧来自 Kelvin Adithya 的 fun-isometric，灵感来自 Slush，MIT 许可随 `LICENSE` 保存。播放与暂停图标的署名和许可见 `lucide/LICENSE`。[fun-isometric 项目](https://github.com/kelvinkn17/skills/tree/main/skills/fun-isometric) · [Slush](https://slush.app)
