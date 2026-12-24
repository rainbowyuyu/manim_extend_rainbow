import { paint, PALETTES } from './fun'
import type { Palette } from './fun'
import { clapper, compass, instantCamera } from './icons'
import studio from './studio.json'

const scenes = [clapper, compass, instantCamera].map(icon => ({
  icon, canvas: document.getElementById(icon.name) as HTMLCanvasElement,
}))
const palettes: Record<string, Partial<Palette>> = { studio, riso: PALETTES.riso, matcha: PALETTES.matcha }
const slider = document.querySelector<HTMLInputElement>('#frame')!
const position = document.querySelector<HTMLOutputElement>('#position')!
const play = document.querySelector<HTMLButtonElement>('#play')!
const playIcon = play.querySelector('img')!
const cues = [...document.querySelectorAll<HTMLButtonElement>('button[data-frame]')]
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)')
const fps = 60
const frames = clapper.frames
let frame = motionPreference.matches ? 50 : 0
let palette = palettes.studio
let playing = false
let request = 0
let startFrame = frame
let startTime: number | undefined

function show(frameNumber: number) {
  frame = frameNumber
  for (const scene of scenes) paint(scene.canvas, scene.icon, frame, 1, palette)
  slider.value = String(frame)
  slider.setAttribute('aria-valuetext', '第 ' + frame + ' 帧')
  position.value = (frame / fps).toFixed(2) + ' s · F' + String(frame).padStart(3, '0')
  if (!playing) {
    for (const cue of cues) cue.setAttribute('aria-current', String(Number(cue.dataset.frame) === frame))
  }
}

function tick(time: number) {
  startTime ??= time
  const next = (startFrame + Math.floor((time - startTime) * fps / 1000)) % frames
  if (next !== frame) show(next)
  request = requestAnimationFrame(tick)
}

function setPlaying(value: boolean) {
  cancelAnimationFrame(request)
  playing = value
  const action = playing ? '暂停' : '播放'
  play.setAttribute('aria-label', action)
  play.title = action
  playIcon.src = playing ? 'lucide/pause.svg' : 'lucide/play.svg'
  if (playing) {
    for (const cue of cues) cue.removeAttribute('aria-current')
    startFrame = frame
    startTime = undefined
    request = requestAnimationFrame(tick)
  }
  show(frame)
}

play.addEventListener('click', () => setPlaying(!playing))
function seek(target: number) {
  if (playing) setPlaying(false)
  show(target)
}
slider.addEventListener('pointerdown', () => { if (playing) setPlaying(false) })
slider.addEventListener('input', () => seek(slider.valueAsNumber))
for (const cue of cues) {
  cue.title = '第 ' + cue.dataset.frame + ' 帧'
  cue.addEventListener('click', () => seek(Number(cue.dataset.frame)))
}
for (const radio of document.querySelectorAll<HTMLInputElement>('input[name="palette"]')) {
  radio.addEventListener('change', () => {
    palette = palettes[radio.value]
    show(frame)
  })
}
const resize = new ResizeObserver(() => show(frame))
for (const { canvas } of scenes) resize.observe(canvas)
motionPreference.addEventListener('change', () => setPlaying(!motionPreference.matches))
setPlaying(!motionPreference.matches)
