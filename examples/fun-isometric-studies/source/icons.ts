import { VIEWS, arc, ellipse, line, pill, poly, rect, ring, spark } from './fun'
import type { Icon, Layer, Motion, Shape, Vec } from './fun'
import { OUT, SNAP, press, shackle, slide, spring, springTurn, twinkle } from './motions'

// A fixed matte participates in transforms even when it has no visible paint.
function matte(id: string, parent: string, d: string): Layer {
  return { id, parent, o: 0, shapes: [{ d, line: false }] }
}

const hinge: Vec = [-112, -69]
const jaw = rect(-128, -88, 256, 32, 5)
const stripes: Shape[] = [-81, -23, 35, 93].map(x => ({
  d: poly([[x, -88], [x + 27, -88], [x + 7, -56], [x - 20, -56]]),
  fill: 'white', line: false,
}))

export const clapper: Icon = {
  name: 'clapper', frames: 180, still: 50, line: 5, extrude: VIEWS.right.extrude,
  layers: [
    { id: 'board', p: [259, 274], tilt: VIEWS.right.tilt,
      m: { p: [[0, [0, 0], 0], [84, [0, 0], OUT], ...spring([0, 0], 88, 0.65, [2.5, 6.4])] },
      shapes: [
        { d: rect(-128, -55, 256, 153, 10), fill: 'deep', depth: 1 },
        { d: rect(-128, -54, 256, 24, 3), fill: 'ink', depth: 0.16 },
        ...[-97, -40, 17, 74].map((x): Shape => ({
          d: poly([[x, -54], [x + 26, -54], [x + 40, -33], [x + 14, -33]]), fill: 'white', line: false,
        })),
        { d: rect(-106, -8, 109, 78, 4), fill: 'tint', depth: 0.2, line: 3 },
        { d: rect(-92, 5, 34, 49, 8), fill: 'ink', line: false },
        { d: rect(-82, 14, 14, 31, 4), fill: 'tint', line: false },
        { d: poly([[-48, 5], [-13, 5], [-13, 12], [-29, 54], [-41, 54], [-24, 15], [-48, 15]]), fill: 'ink', line: false },
        { d: rect(23, -1, 43, 11, 1), fill: 'gold', line: false },
        { d: rect(23, 23, 79, 5), fill: 'white', line: false },
        { d: rect(23, 45, 57, 5), fill: 'white', line: false },
        { d: ellipse(110, 80, 3.5), fill: 'tint', line: false },
      ] },
    { id: 'arm', parent: 'board', a: hinge, p: hinge, m: { r: shackle.r },
      shapes: [{ d: jaw, fill: 'ink', depth: 0.31 }, ...stripes] },
    { parent: 'board', shapes: [
      { d: poly([[-125, -80], [-112, -82], [-96, -62], [-98, -39], [-125, -39]], 4), fill: 'main', depth: 0.15, line: 3 },
      { d: ellipse(...hinge, 5), fill: 'white', line: 2.5 },
      { d: ellipse(-113, -48, 3), fill: 'ink', line: false },
    ] },
  ],
}

const bezelSlide = slide([39, 0], 7, 42, 35)
const bezelTurn: Motion = { r: bezelSlide.p!.map(([f, [x], ease]) => [f, x, ease] as const) }
const needleTurn: Motion = { r: [[0, 0, 0], [15, 0, SNAP], ...springTurn(0, 46, 0.78, 28)] }
function radial(radius: number, degrees: number): Vec {
  const a = degrees * Math.PI / 180
  return [Math.sin(a) * radius, -Math.cos(a) * radius]
}
const graduations: Shape[] = Array.from({ length: 31 }, (_, index) => index + 1).map(i => ({
  d: line(radial(i % 4 === 0 ? 78 : 84, i * 11.25), radial(91, i * 11.25)),
  line: i % 4 === 0 ? 3.6 : 1.9,
}))

export const compass: Icon = {
  name: 'compass', frames: 180, still: 54, line: 5, extrude: [-3, 15],
  layers: [
    { id: 'plane', p: [246, 269], tilt: [-17, 36], shapes: [] },
    { id: 'case', parent: 'plane', m: bezelTurn, shapes: [
      { d: ring(0, -141, 23, 14), fill: 'gold', depth: 0.26, line: 3.5 },
      { d: rect(-13, -126, 26, 23, 3), fill: 'deep', depth: 0.4, line: 3.5 },
      { d: ellipse(0, 0, 119), fill: 'gold', side: 'main', depth: 1 },
      { d: arc(0, 0, 110, 102, 166), line: 2.6 },
      { d: poly([[-6, -115], [6, -115], [0, -106]]), fill: 'ink', line: false },
    ] },
    { parent: 'plane', shapes: [
      { d: ellipse(0, 0, 100), fill: 'tint', line: 3.3 },
      ...graduations,
      { d: line([-6, -76], [-6, -90], [6, -76], [6, -90]), line: 3.5 },
      { d: poly([[-67, 0], [-8, -7], [0, 0], [-8, 7]]), fill: 'deep', line: false },
      { d: poly([[67, 0], [8, -7], [0, 0], [8, 7]]), fill: 'white', line: 1.4 },
      { d: ellipse(0, 0, 46), line: 1.7 },
    ] },
    { id: 'needle', parent: 'plane', m: needleTurn, shapes: [
      { d: poly([[0, -64], [15, 0], [0, 61], [-15, 0]]), fill: 'white', depth: 0.26, line: 3.5 },
      { d: poly([[0, -64], [15, 0], [-15, 0]]), fill: 'main', line: false },
      { d: poly([[0, -64], [0, 0], [-15, 0]]), fill: 'hot', line: false },
      { d: poly([[-15, 0], [0, 0], [0, 61]]), fill: 'deep', line: false },
    ] },
    { parent: 'plane', shapes: [{ d: ellipse(0, 0, 9), fill: 'gold', depth: 0.14, line: 3 }] },
  ],
}

const outletY = 64
const filmTravel = slide([0, 147], 39, 54, 42)
const flashPulse = [twinkle(19), twinkle(27, true)]
export const instantCamera: Icon = {
  name: 'instant-camera', frames: 180, still: 94, line: 5, extrude: [-5, 14],
  layers: [
    { id: 'face', p: [245, 213], tilt: [-14, 27], shapes: [] },
    { parent: 'face', p: [-80, -82], m: { ...press, k: 0.32 }, shapes: [
      { d: rect(-13, -10, 26, 16, 5), fill: 'main', depth: 0.32, line: 3 },
    ] },
    { parent: 'face', shapes: [
      { d: poly([[-117, -50], [-95, -78], [87, -78], [116, -56], [116, 29], [133, 52],
        [123, 78], [-123, 78], [-133, 52], [-117, 28]], [9, 10, 12, 8, 4, 5, 7, 7, 5, 4]),
        fill: 'white', side: 'deep', depth: 1 },
      { d: poly([[-132, 50], [-113, 30], [115, 30], [131, 50], [122, 77], [-122, 77]], 4),
        fill: 'deep', depth: 0.38, line: 3 },
      { d: line([-119, 49], [119, 49]), line: 2.5 },
      { d: rect(-90, -65, 38, 20, 4), fill: 'deep', line: 3.2 },
      { d: rect(-84, -60, 14, 4, 1), fill: 'white', line: false },
      { d: rect(55, -66, 42, 25, 4), fill: 'gold', line: 3.2 },
      ...[64, 72, 80, 88].map((x): Shape => ({ d: line([x,-61], [x,-46]), line: 1.5 })),
      { d: poly([[49,-28], [58,-28], [58,29], [49,29]]), fill: 'main', line: false },
      { d: rect(58,-28,9,57), fill: 'gold', line: false },
      { d: rect(67,-28,9,57), fill: 'ok', line: false },
      { d: ellipse(-24,-12,39), fill: 'ink', depth: 0.52, side: 'deep', line: 3.5 },
      { d: ellipse(-24,-12,29), fill: 'deep', line: 2.5 },
      { d: ellipse(-24,-12,16), fill: 'ink', line: 2 },
      { d: ellipse(-30,-18,6), fill: 'white', line: false },
      { d: ellipse(-18,-6,3), fill: 'tint', line: false },
      { d: rect(-77, 59, 154, 13, 5), fill: 'ink', line: 2.5 },
    ] },
    matte('outlet', 'face', rect(-83, outletY, 166, 159)),
    { id: 'print', parent: 'face', clip: 'outlet', a: [0,-2], p: [0,-2], op: 133,
      m: [filmTravel, twinkle(103, true)], shapes: [
        { d: rect(-56,-44,112,85,3), fill: 'white', side: 'grey', depth: 0.2, line: 3.3 },
        { d: rect(-47,-35,94,55), fill: 'tint', line: 1.7 },
        { d: ellipse(26,-22,9), fill: 'gold', line: false },
        { d: poly([[-47,9], [-31,-9], [-20,0], [-5,-18], [23,12], [47,-2], [47,20], [-47,20]]), fill: 'deep', line: false },
        { d: poly([[-47,15], [-20,10], [-3,15], [18,4], [47,12], [47,20], [-47,20]]), fill: 'ok', line: false },
      ] },
    { parent: 'face', shapes: [{ d: rect(-74,60,148,4,1), fill: 'ink', line: false }] },
    { parent: 'face', p: [92,-91], m: flashPulse, shapes: [{ d: spark(0,0,21), fill: 'white', line: 3.3 }] },
  ],
}
