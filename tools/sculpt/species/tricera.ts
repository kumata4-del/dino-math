import { add, clamp, HORN, mul, noise, SKIN, step, sub, unit, type Joint, type Species, type V } from '../kit.ts'

/** The head is sculpted level around its joint, made a little larger than life and then lowered: a bull about to charge. */
const H = 1.2, TILT = -10, C = Math.cos((TILT * Math.PI) / 180) * H, S = Math.sin((TILT * Math.PI) / 180) * H, O: V = [0.84, 1.67, 0]
const at = (x: number, y: number, z: number): V => [O[0] + x * C - y * S, O[1] + x * S + y * C, z * H]
const back = (p: V): V => [((p[0] - O[0]) * C + (p[1] - O[1]) * S) / H ** 2, ((p[1] - O[1]) * C - (p[0] - O[0]) * S) / H ** 2, p[2] / H]
const { sin, cos, PI, abs, hypot } = Math

/** The frill: `a` runs around the head (0 is the top, + is the left side), v from the skull to the rim. In head space. */
const SPAN = (126 * PI) / 180, POINTS = 8
function frill(a: number, v: number): V {
  const side = sin(a) ** 2, low = step(1.35, 2.2, abs(a))
  const far = (0.92 + 0.04 * side - 0.24 * low) * (1 + 0.02 * cos((a / SPAN) * POINTS * 2 * PI)), r = 0.2 + (far - 0.2) * v
  return [0.2 - (0.8 + 0.18 * side - 0.4 * low) * v ** 0.85 + 0.08 * v ** 6, 0.02 + cos(a) * r, sin(a) * r]
}

/** Triceratops: a wall of a body behind a shield with three horns. */
const tricera: Species = s => {
  s.bone({
    hips: [-0.75, 1.36, 0], chest: [0.15, 1.3, 0], neck1: [0.5, 1.42, 0], neck2: [0.68, 1.54, 0], head: O, jaw: at(0.24, -0.2, 0),
    tail1: [-1.2, 1.3, 0], tail2: [-1.52, 1.17, 0], tail3: [-1.8, 1.03, 0], tail4: [-2.05, 0.91, 0], tail5: [-2.27, 0.84, 0],
    arm: [0.3, 1.06, 0.38], fore: [0.06, 0.65, 0.54], hand: [0.27, 0.25, 0.53],
    leg: [-0.78, 1.18, 0.34], shin: [-0.48, 0.7, 0.47], foot: [-0.8, 0.28, 0.46], toe: [-0.7, 0.08, 0.46],
  })
  s.focus = [[1.2, 0.85, 0], [2.3, 2.1, 0.48], 0.029]
  s.mouth = at(1.0, -0.27, 0)
  s.cell = 0.05
  s.budget = 7600

  // Tail, barrel and neck.
  s.tube([
    [-2.5, 0.83, 0, 0.012, 0.012, 'tail5'], [-2.27, 0.84, 0, 0.07, 0.06, 'tail5'], [-2.05, 0.91, 0, 0.13, 0.11, 'tail4'], [-1.8, 1.03, 0, 0.21, 0.18, 'tail3'],
    [-1.52, 1.17, 0, 0.33, 0.28, 'tail2'], [-1.2, 1.28, 0, 0.47, 0.42, 'tail1'], [-0.82, 1.32, 0, 0.6, 0.53, 'hips'], [-0.35, 1.29, 0, 0.65, 0.65, 'hips'],
    [0.08, 1.25, 0, 0.63, 0.62, 'chest'], [0.38, 1.3, 0, 0.54, 0.5, 'chest'], [0.6, 1.45, 0, 0.45, 0.4, 'neck1'], [0.77, 1.57, 0, 0.37, 0.34, 'neck2'], [0.94, 1.65, 0, 0.3, 0.3, 'head'],
  ])

  // Skull: deep and wide at the cheeks, narrow at the nose.
  const head = (rows: number[][], bone: Joint) => rows.map(([x, y, h, w]) => [...at(x, y, 0), h * H, w * H, bone] as [number, number, number, number, number, Joint])
  s.tube(head([[0.06, 0.0, 0.28, 0.28], [0.32, 0.03, 0.275, 0.275], [0.56, 0.0, 0.235, 0.205], [0.78, -0.03, 0.2, 0.15], [0.96, -0.07, 0.165, 0.12]], 'head'), { k: 0.08, box: 2.6 })
  s.tube(head([[0.2, -0.27, 0.13, 0.2], [0.45, -0.36, 0.115, 0.17], [0.72, -0.4, 0.095, 0.12], [0.94, -0.41, 0.075, 0.09]], 'jaw'), { k: 0.02, box: 2.6 })
  s.tube(head([[0.4, -0.27, 0.05, 0.08], [0.65, -0.3, 0.045, 0.07], [0.86, -0.32, 0.03, 0.045]], 'jaw'), { k: 0.03 })
  // Cheek flares, the bone under the eye, angry brows that carry the horns, nose.
  const lump = (x: number, y: number, z: number, r: V, turn: V, k = 0.06, cut = false) => s.blob(at(x, y, z), mul(r, H), 'head', { k, cut, turn: [turn[0] + TILT, turn[1], turn[2]] })
  lump(0.28, -0.16, 0.27, [0.16, 0.17, 0.09], [-20, 0, 0])
  lump(0.52, -0.06, 0.21, [0.2, 0.05, 0.05], [-8, 12, 0], 0.05)
  lump(0.55, 0.1, 0.25, [0.1, 0.07, 0.05], [0, 0, 0], 0.04, true)
  lump(0.42, 0.24, 0.17, [0.15, 0.13, 0.12], [40, 0, 0], 0.07)
  lump(0.56, 0.188, 0.2, [0.17, 0.045, 0.085], [-24, 14, 0], 0.025)
  lump(0.86, 0.09, 0, [0.14, 0.11, 0.08], [-10, 0, 0], 0.07)
  lump(0.84, -0.01, 0.15, [0.05, 0.035, 0.04], [-20, 0, 0], 0.03, true)

  // Hind legs: huge thighs over columns.
  s.tube([[-0.84, 1.3, 0.3, 0.45, 0.25, 'leg'], [-0.7, 1.0, 0.42, 0.37, 0.24, 'leg'], [-0.51, 0.71, 0.49, 0.225, 0.2, 'shin'], [-0.67, 0.47, 0.48, 0.18, 0.165, 'shin'], [-0.8, 0.28, 0.46, 0.155, 0.155, 'foot'], [-0.73, 0.1, 0.46, 0.17, 0.19, 'toe']], { k: 0.045 })
  s.blob([-0.74, 0.55, 0.5], [0.14, 0.21, 0.14], 'shin', { k: 0.07, turn: [-35, 0, 0] })
  // Front legs: shoulders like a bull, elbows back.
  s.tube([[0.33, 1.22, 0.33, 0.37, 0.2, 'arm'], [0.2, 0.92, 0.48, 0.27, 0.19, 'arm'], [0.07, 0.66, 0.54, 0.185, 0.165, 'fore'], [0.18, 0.43, 0.53, 0.155, 0.145, 'fore'], [0.26, 0.25, 0.53, 0.14, 0.14, 'hand'], [0.3, 0.1, 0.53, 0.155, 0.175, 'hand']], { k: 0.045 })
  s.blob([0.3, 0.98, 0.55], [0.13, 0.24, 0.1], 'arm', { k: 0.08, turn: [-22, 0, 0] })
  const feet: [V, Joint, number][] = [[[-0.7, 0.09, 0.46], 'toe', 0.175], [[0.31, 0.09, 0.53], 'hand', 0.165]], nails: [V, V, Joint][] = []
  for (const [foot, bone, r] of feet) for (const deg of [-50, -4, 42, 88]) {
    const out: V = [cos((deg * PI) / 180), 0, sin((deg * PI) / 180)], tip = add(foot, mul(out, r))
    s.blob([tip[0], 0.08, tip[2]], [0.09, 0.09, 0.08], bone, { k: 0.03, turn: [0, deg, 0] })
    nails.push([tip, out, bone])
  }
  // Flat soles.
  s.tube([[-1.4, -0.3, 0, 0.3, 2, 'hips'], [1, -0.3, 0, 0.3, 2, 'hips']], { k: 0.02, cut: true, box: 8 })

  s.relief = p => {
    const [x, y, z] = p, neck = step(0.42, 0.6, x) * step(1.05, 0.9, x)
    const flank = step(-0.45, -0.25, x) * step(0.05, -0.15, x) * step(1.5, 1.2, y) * step(0.3, 0.45, abs(z))
    return 0.014 * sin(x * 34 - y * 10 + noise(p, 0.25) * 5) * neck + 0.012 * sin(x * 22 + y * 9 + noise(p, 0.3) * 4) * flank + (noise(p, 0.16) - 0.5) * 0.025 * step(1.2, 1.0, x)
  }

  s.paint = (p, n) => {
    const [x, y, z] = p, [hx, hy] = back(p), face = step(0.95, 1.1, x)
    const spine = x > 0.3 ? 1.4 : x > -0.9 ? 1.35 : 1.35 + (x + 0.9) * 0.36
    const limb = Math.max(step(0.92, 0.7, y) * step(0.24, 0.36, abs(z)), step(0.5, 0.4, y))
    const under = clamp(0.36 - (y - spine) * 0.78 - n[1] * 0.25), body = under * (1 - limb) + limb * (0.4 - 0.12 * n[2] * Math.sign(z) + 0.1 * noise(p, 0.2))
    const bands = sin(x * 8.5 + (noise(p, 0.5) - 0.5) * 4 - y * 1.5) * 0.5 + 0.5 + (noise(p, 0.13) - 0.5) * 0.25
    const eye = hypot(hx - 0.55, (hy - 0.1) * 1.15), wide = abs(z) / H, deep = 0.115 - 0.045 * step(0.4, 0.95, hx)
    const gums = Math.max(step(-0.5, -0.75, n[1]) * step(-0.32, -0.29, hy), step(0.4, 0.6, n[1]), step(deep + 0.015, deep - 0.015, wide))
    const mask = clamp(0.5 + (0.13 - eye) * 9) * step(0.12, 0.18, abs(z))
    return {
      belly: face ? clamp(0.42 - hy * 1.1 - n[1] * 0.2) * face + body * (1 - face) : body,
      pattern: face > 0.5 ? mask : clamp(bands) * step(0.62, 0.36, body) * step(0.28, 0.5, y),
      accent: face * step(0.1, 0.2, hy) * step(0.62, 0.75, hx),
      mouth: gums * step(0.28, 0.36, hx) * step(-0.42, -0.39, hy) * step(-0.13, -0.16, hy) * step(0.21, 0.18, wide),
      rough: 1.2 - face * 0.35,
      fine: clamp(0.08 + step(0.55, 0.85, body) * 0.6 + face * 0.6 + step(0.5, 0.2, y) * 0.3),
    }
  }

  // The shield: an eye spot on each side that stares back at the enemy.
  const place = (u: number, v: number) => at(...frill((u - 0.5) * 2 * SPAN, v))
  const ribs = (u: number, v: number) => 0.012 * cos((u - 0.5) * 2 * POINTS * 2 * PI) * step(0.25, 0.6, v)
  s.sheet(place, (u, v) => (0.04 + 0.07 * (1 - v) ** 2 + 0.02 * step(0.75, 0.92, v) + ribs(u, v)) * Math.sqrt(1 - v ** 14) * Math.min(1, 12 * Math.min(u, 1 - u) + 0.05), 'head', {
    nu: 72, nv: 16,
    paint: (u, v) => {
      const a = abs(u - 0.5) * 2 * SPAN, spot = hypot((a - 1.0) * (0.2 + 0.74 * v), (v - 0.58) * 0.95)
      const ring = clamp(0.5 + (0.25 - spot) * 12), core = clamp(0.5 + (0.15 - spot) * 12), rim = clamp(0.5 + Math.max(v - 0.88, (a / SPAN - 0.97) * 1.6) * 12)
      return { belly: step(0.36, 0.31, spot) * step(0.09, 0.15, spot), pattern: Math.max(core, rim), accent: clamp(0.5 + (v - 0.24) * 9) * (1 - ring) * (1 - rim), fine: 0.15, rough: 1.1 }
    },
  })
  // Bony points around the rim.
  for (let i = 0; i <= POINTS; i++) {
    const a = (i / POINTS) * SPAN * 0.96, root = at(...frill(a, 0.95)), out = unit(sub(at(...frill(a, 1)), at(...frill(a, 0.7)))), along = unit(sub(at(...frill(a + 0.05, 1)), at(...frill(a - 0.05, 1))))
    const w = 0.15 - 0.03 * (i / POINTS), h = 0.2 - 0.03 * (i / POINTS)
    s.sheet((u, v) => add(root, add(mul(along, (u - 0.5) * 2 * w * (1 - v ** 1.4)), mul(out, v * h))), (u, v) => 0.055 * (1 - v) * sin(PI * clamp(u, 0.02, 0.98)) + 0.002, 'head', { nu: 6, nv: 4, matter: HORN, mirror: i > 0, paint: (_, v) => ({ belly: 0.25 + v }) })
  }

  // Horns and beak.
  s.spike([at(0.4, 0.22, 0.17), at(0.48, 0.5, 0.24), at(0.66, 0.77, 0.31), at(0.92, 0.98, 0.35), at(1.24, 1.12, 0.35)], 0.115 * H, 'head', { sides: 14, steps: 16, power: 1.3 })
  s.spike([at(0.84, 0.1, 0), at(0.9, 0.28, 0), at(1.02, 0.43, 0)], 0.105 * H, 'head', { sides: 12, steps: 6, mirror: false, flat: 0.75, power: 1.2 })
  s.spike([at(0.88, -0.07, 0), at(1.08, -0.09, 0), at(1.22, -0.17, 0), at(1.27, -0.31, 0)], 0.175 * H, 'head', { sides: 16, steps: 12, mirror: false, flat: 0.68, power: 1.7 })
  s.spike([at(0.82, -0.402, 0), at(1.04, -0.4, 0), at(1.16, -0.325, 0)], 0.08 * H, 'jaw', { sides: 14, steps: 8, mirror: false, flat: 1, power: 2.2 })
  s.spike([at(0.26, -0.24, 0.3), at(0.22, -0.36, 0.4), at(0.14, -0.46, 0.46)], 0.08 * H, 'head', { sides: 10, steps: 6 })
  // Hoofs: a bent shell over the end of each toe.
  for (const [p, out, bone] of nails) s.sheet((u, v) => {
    const side = (u - 0.5) * 2, w = 0.082 * Math.sqrt(1 - (1 - v) ** 2 * 0.75) * side, far = 0.078 + 0.03 * v - 0.04 * side * side
    return [p[0] + out[0] * far - out[2] * w, 0.125 - 0.118 * v, p[2] + out[2] * far + out[0] * w]
  }, () => 0.02, bone, { nu: 6, nv: 3, matter: HORN, mirror: true, paint: (_, v) => ({ belly: 0.2 + v * 0.6 }) })
  // Large scales in rows along the back.
  for (const [row, up, r] of [[0, 1.35, 0.075], [1, 0.75, 0.085]]) for (let i = 0; i < 9 - row; i++) {
    const x = -1.5 + i * 0.22 + row * 0.11, p = s.hit([x, 1.35 + sin(up) * 1.5, cos(up) * 1.5], [x, 1.35, 0]), n = s.normal(p)
    s.stud(p, add(n, [-0.35, 0, 0]), r * (0.75 + 0.35 * sin(((i + 1) / 10) * PI)), 0.07, x < -1.35 ? 'tail1' : x < -0.1 ? 'hips' : 'chest', { matter: SKIN, sides: 7, paint: { ...s.paint(p, n), fine: 1, rough: 0.6 } })
  }
  s.eye(at(0.555, 0.1, 0.172), 0.08 * H, [0.45, 0, 1])
}
export default tricera
