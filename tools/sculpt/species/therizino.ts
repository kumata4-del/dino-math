import { add, clamp, cross, curve, dot, len, lerp, mix, mul, noise, step, sub, unit, type Joint, type Knot, type Paint, type Species, type V } from '../kit.ts'
import { quill } from './raptor.ts'

/** Therizinosaurus: an upright, pot-bellied guardian with a mane of quills and three scythes on each hand. */
const therizino: Species = s => {
  s.bone({
    hips: [-0.12, 1.2, 0], chest: [0.26, 1.62, 0], neck1: [0.52, 2.0, 0], neck2: [0.68, 2.36, 0], head: [0.9, 2.7, 0], jaw: [1.05, 2.67, 0],
    tail1: [-0.46, 1.18, 0], tail2: [-0.78, 1.12, 0], tail3: [-1.08, 1.09, 0], tail4: [-1.34, 1.1, 0], tail5: [-1.58, 1.13, 0],
    arm: [0.4, 1.82, 0.34], fore: [0.26, 1.4, 0.58], hand: [0.83, 1.1, 0.7],
    leg: [-0.08, 1.1, 0.28], shin: [0.22, 0.77, 0.43], foot: [-0.15, 0.4, 0.41], toe: [0.02, 0.11, 0.41],
  })
  s.cell = 0.042
  s.budget = 7400
  s.focus = [[0.98, 2.42, 0], [1.72, 3.02, 0.26], 0.02]
  s.mouth = [1.6, 2.6, 0]

  // Short tail, barrel of a body, long neck in one line.
  const spine: Knot[] = [
    [-1.78, 1.17, 0, 0.012, 0.012, 'tail5'], [-1.5, 1.12, 0, 0.075, 0.068, 'tail5'], [-1.18, 1.09, 0, 0.145, 0.125, 'tail3'], [-0.84, 1.11, 0, 0.24, 0.2, 'tail2'],
    [-0.5, 1.18, 0, 0.36, 0.3, 'tail1'], [-0.18, 1.29, 0, 0.47, 0.4, 'hips'], [0.1, 1.46, 0, 0.51, 0.44, 'hips'], [0.3, 1.7, 0, 0.45, 0.4, 'chest'], [0.47, 1.96, 0, 0.32, 0.29, 'chest'],
    [0.59, 2.2, 0, 0.22, 0.19, 'neck1'], [0.69, 2.44, 0, 0.175, 0.15, 'neck2'], [0.82, 2.66, 0, 0.155, 0.135, 'neck2'], [0.98, 2.79, 0, 0.15, 0.14, 'head'],
  ]
  s.tube(spine)
  s.blob([0.3, 1.2, 0], [0.54, 0.47, 0.47], 'hips', { k: 0.16, turn: [35, 0, 0] })
  // A small, hard head.
  s.tube([[0.98, 2.79, 0, 0.15, 0.15, 'head'], [1.12, 2.82, 0, 0.17, 0.175, 'head'], [1.28, 2.805, 0, 0.152, 0.145, 'head'], [1.45, 2.765, 0, 0.115, 0.105, 'head'], [1.6, 2.74, 0, 0.085, 0.078, 'head']], { k: 0.05, box: 2.7 })
  s.tube([[1.0, 2.66, 0, 0.1, 0.14, 'jaw'], [1.13, 2.6, 0, 0.09, 0.135, 'jaw'], [1.31, 2.555, 0, 0.07, 0.1, 'jaw'], [1.48, 2.54, 0, 0.056, 0.074, 'jaw'], [1.58, 2.545, 0, 0.042, 0.056, 'jaw']], { k: 0.016, box: 2.7 })
  s.blob([1.08, 2.76, 0.115], [0.11, 0.13, 0.065], 'head', { k: 0.05 })
  s.blob([1.255, 2.862, 0.15], [0.078, 0.056, 0.05], 'head', { k: 0.026, cut: true })
  s.blob([1.27, 2.922, 0.122], [0.165, 0.038, 0.064], 'head', { k: 0.02, turn: [-24, 14, 0] })
  s.blob([1.46, 2.822, 0.09], [0.032, 0.015, 0.022], 'head', { k: 0.012, cut: true, turn: [15, 0, 0] })

  // Pillars of legs on broad feet with four toes.
  s.tube([[-0.14, 1.2, 0.2, 0.41, 0.26, 'leg'], [0.0, 0.98, 0.36, 0.34, 0.235, 'leg'], [0.21, 0.76, 0.43, 0.2, 0.175, 'shin'], [0.03, 0.58, 0.43, 0.185, 0.155, 'shin'], [-0.14, 0.39, 0.41, 0.125, 0.115, 'foot'], [-0.08, 0.23, 0.41, 0.115, 0.12, 'foot'], [0.02, 0.11, 0.41, 0.105, 0.15, 'toe']], { k: 0.06 })
  s.blob([0.0, 0.6, 0.44], [0.115, 0.19, 0.125], 'shin', { k: 0.07, turn: [-45, 0, 0] })
  const toes: [V, V, V][] = [
    [[0.03, 0.1, 0.32], [0.17, 0.1, 0.24], [0.27, 0.07, 0.19]], [[0.06, 0.11, 0.38], [0.28, 0.115, 0.35], [0.42, 0.075, 0.335]],
    [[0.06, 0.11, 0.44], [0.28, 0.115, 0.47], [0.41, 0.075, 0.49]], [[0.03, 0.1, 0.5], [0.17, 0.1, 0.59], [0.27, 0.07, 0.64]],
  ]
  for (const [a, b, c] of toes) s.tube([[...a, 0.092, 0.08, 'toe'], [...b, 0.08, 0.07, 'toe'], [...c, 0.06, 0.056, 'toe']], { k: 0.03 })

  // The arms: as long as the legs, held wide.
  s.tube([[0.38, 1.86, 0.27, 0.21, 0.13, 'arm'], [0.32, 1.64, 0.45, 0.15, 0.115, 'arm'], [0.26, 1.41, 0.58, 0.115, 0.1, 'fore'], [0.44, 1.29, 0.62, 0.125, 0.105, 'fore'], [0.68, 1.17, 0.67, 0.092, 0.082, 'fore'], [0.84, 1.09, 0.7, 0.085, 0.095, 'hand'], [0.93, 1.06, 0.72, 0.075, 0.1, 'hand']], { k: 0.045 })
  const wrist: V = [0.92, 1.05, 0.72]
  const scythes: [V, V, V, V][] = [
    [[0, 0.035, -0.075], [0.4, 0.12, -0.1], [0.78, 0, -0.08], [1.0, -0.33, -0.03]],
    [[0.02, 0, 0.005], [0.42, 0.02, 0.05], [0.78, -0.16, 0.11], [0.94, -0.52, 0.15]],
    [[0, -0.035, 0.08], [0.34, -0.08, 0.17], [0.62, -0.29, 0.25], [0.7, -0.62, 0.29]],
  ]
  for (const [a, b, c, d] of scythes) {
    s.tube([[...add(wrist, a), 0.062, 0.05, 'hand'], [...add(wrist, mix(a, b, 0.36)), 0.068, 0.052, 'hand']], { k: 0.02 })
    s.spike([mix(a, b, 0.2), mix(a, b, 0.6), b, c, d].map(p => add(wrist, p)), 0.082, 'hand', { flat: 0.42, steps: 16, sides: 10, power: 1.7 })
  }

  // Folds across the belly, soft lumps elsewhere.
  s.relief = p => (noise(p, 0.15) - 0.5) * 0.018 * step(2.5, 2.3, p[1]) + 0.013 * Math.sin(p[1] * 34 - p[0] * 16 + noise(p, 0.3) * 3) * step(0.25, 0.55, p[0]) * step(0.42, 0.25, Math.abs(p[2])) * step(2.45, 2.3, p[1])

  const line = curve(spine.map(k => [k[0], k[1], k[2]]), 8) as V[]
  /** towards the tail, and away from the belly, at a point of the spine line */
  const down = (k: number) => unit(sub(line[Math.max(0, k - 1)], line[Math.min(line.length - 1, k + 1)])), back = (k: number) => unit(cross(down(k), [0, 0, 1]))

  s.paint = (p, n) => {
    const [x, y, z] = p, side = Math.abs(z), head = step(2.52, 2.66, y) * step(0.84, 1.0, x)
    const limb = Math.max(step(1.95, 1.75, y) * step(0.36, 0.46, side), step(0.95, 0.8, y))
    const far = line.map(l => len(sub(p, l))), k = far.indexOf(Math.min(...far)), off = sub(p, line[k]), flat = unit(sub(off, mul(down(k), dot(off, down(k)))))
    const round = Math.acos(clamp(dot(flat, back(k)), -1, 1)) / Math.PI, body = clamp(round * 1.3 - 0.13 + (noise(p, 0.25) - 0.5) * 0.12)
    const under = lerp(body, clamp(0.45 - (y - 2.76) * 2.2 - n[1] * 0.2), head)
    const belly = under * (1 - limb) + limb * (0.36 - 0.12 * n[2] * Math.sign(z) + 0.12 * noise(p, 0.2))
    // The stripes of a tiger: across the spine on the body, around the arms and legs.
    const stripe = (along: number) => {
      const wave = along + (noise(p, 0.45) - 0.5) * 1.1, beat = Math.abs((wave - Math.floor(wave)) * 2 - 1)
      return clamp(0.5 + (lerp(0.62, -0.25, step(0.2, 0.95, belly)) - beat) * 1.1) * (1 - head)
    }
    const bars = lerp(stripe((k / 8) * 1.6), stripe(y > 1.5 ? y * 4.8 + x * 0.8 : x * 5.2 + Math.min(y, 0.8) * 3.6), limb)
    const ring = step(0.115, 0.08, Math.hypot((x - 1.27) * 0.75, y - 2.86)) * step(0.07, 0.1, side)
    const cheek = step(0.045, 0.02, Math.abs(y - 2.745 - (x - 1.25) * 0.12)) * step(0.98, 1.08, x) * step(0.07, 0.1, side)
    const lip = lerp(0.135, 0.065, step(1.1, 1.55, x)), gap = step(1.1, 1.14, x) * step(lip, lip - 0.02, side) * (y > 2.6 && y < 2.74 ? step(-0.5, -0.8, n[1]) : y > 2.5 && y < 2.68 ? step(0.5, 0.8, n[1]) : 0)
    return {
      belly, pattern: Math.max(bars * step(0.2, 0.4, y), ring), accent: Math.max(cheek * (1 - ring), step(2.9, 2.94, y) * head),
      mouth: gap, rough: 1.15 - head * 0.4, fine: clamp(0.15 + step(0.5, 0.85, belly) * 0.45 + head * 0.65 + step(0.5, 0.2, y) * 0.3),
    }
  }

  // A hooked beak.
  s.spike([[1.5, 2.762, 0], [1.61, 2.75, 0], [1.705, 2.712, 0], [1.742, 2.625, 0]], 0.098, 'head', { flat: 0.88, steps: 12, sides: 16, power: 1.9, mirror: false })
  s.spike([[1.45, 2.54, 0], [1.59, 2.545, 0], [1.7, 2.588, 0]], 0.059, 'jaw', { flat: 1.35, steps: 10, sides: 16, power: 2.4, mirror: false })
  s.eye([1.25, 2.856, 0.09], 0.071, [0.5, -0.02, 1])
  for (const [, b, c] of toes) {
    const root = mix(b, c, 0.75), out = (c[2] - b[2]) * 0.6
    s.spike([[root[0], c[1] + 0.02, root[2]], [c[0] + 0.08, c[1] + 0.035, c[2] + out], [c[0] + 0.2, 0.012, c[2] + out * 1.8]], 0.052, 'toe')
  }

  // The mane: rows of quills from the crown down the neck and over the back.
  const glowing = (u: number): Paint => ({ accent: step(0.3, 0.5, u), pattern: step(0.45, 0.25, u), belly: 0 })
  const rows = [{ tilt: 0, count: 17 }, { tilt: 34, count: 13 }, { tilt: 66, count: 11 }]
  for (const { tilt, count } of rows) for (let i = 0; i < count; i++) {
    const t = i / (count - 1), k = Math.round(lerp(94 - tilt * 0.04, 36 + tilt * 0.12, t)), at = line[k], a = (tilt * Math.PI) / 180, out: V = add(mul(back(k), Math.cos(a)), [0, 0, Math.sin(a)])
    const root = s.hit(add(at, mul(out, 1.4)), at), way = unit(add(mul(out, 0.75), mul(down(k), 0.8))), long = lerp(0.42, 0.54, Math.sin(Math.PI * t ** 0.8)) * (tilt ? 0.85 : 1)
    const names = spine.map(n => n[5]), bone = names[Math.round(k / 8)] as Joint
    quill(s, [add(root, mul(way, -0.04)), add(add(root, mul(way, long * 0.5)), mul(out, 0.05)), add(root, mul(way, long))], tilt ? unit(add(cross(way, out), mul(out, 0.5))) : out, 0.046, bone, glowing, tilt > 0)
  }
  // Fringes on the forearms, a brush on the tail.
  for (let i = 0; i < 7; i++) {
    const t = i / 6, root = mix([0.26, 1.36, 0.6], [0.8, 1.08, 0.72], t), long = lerp(0.34, 0.5, Math.sin(t * Math.PI * 0.8)), way = unit([-0.75, lerp(-0.5, -0.9, t), 0.3])
    quill(s, [root, add(root, mul(way, long * 0.5)), add(root, mul(way, long))], [0.8, -0.5, 0.1], 0.052, 'fore', glowing)
  }
  for (let i = 0; i < 5; i++) for (const up of [1, -1]) {
    const t = i / 4, root: V = [lerp(-1.3, -1.72, t), lerp(1.1, 1.16, t) + up * 0.03, 0.03], way = unit([-1, 0.1 + up * lerp(0.55, 0.12, t), 0.35])
    quill(s, [root, add(root, mul(way, 0.17)), add(root, mul(way, 0.36))], [0, 1, up], 0.045, t < 0.4 ? 'tail4' : 'tail5', glowing)
  }
}
export default therizino
