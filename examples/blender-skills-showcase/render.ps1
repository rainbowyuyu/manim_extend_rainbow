param(
    [Parameter(Mandatory=$true)]
    [ValidateSet('optic','pavilion','drape')][string]$Case,
    [string]$FramesDir,
    [string]$Blender = $env:BLENDER_PATH,
    [switch]$Rebuild
)
$ErrorActionPreference = 'Stop'
if (-not $Blender) { $Blender = 'blender' }
$folders = @{ optic='01-axial-lens'; pavilion='02-tidal-gallery'; drape='03-silk-drop' }
$sampleCounts = @{ optic=20; pavilion=24; drape=20 }
$destination = Join-Path $PSScriptRoot $folders[$Case]
$source = Join-Path $PSScriptRoot 'source/make.py'
if (-not $FramesDir) { $FramesDir = Join-Path $destination 'frames' }
$FramesDir = [IO.Path]::GetFullPath($FramesDir)
function Invoke-Study([string[]]$BlenderArgs) {
    & $Blender -b -noaudio --factory-startup --python-exit-code 1 -P $source -- $Case @BlenderArgs
    if ($LASTEXITCODE) { throw "Blender exited with $LASTEXITCODE" }
}
if ($Rebuild -or -not (Test-Path -LiteralPath (Join-Path $destination "$Case.blend"))) {
    Invoke-Study -BlenderArgs @('build')
}
Invoke-Study -BlenderArgs @('poster')
Invoke-Study -BlenderArgs @('frames','--out',$FramesDir,'--width','1280','--samples',[string]$sampleCounts[$Case])
$frames = if ($Case -eq 'drape') { 84 } else { 96 }
& ffmpeg -hide_banner -loglevel error -y -framerate 24 -start_number 1 -i (Join-Path $FramesDir 'frame-%04d.png') -frames:v $frames -c:v libx264 -preset medium -crf 17 -pix_fmt yuv420p -movflags +faststart (Join-Path $destination 'preview.mp4')
if ($LASTEXITCODE) { throw "FFmpeg exited with $LASTEXITCODE" }
