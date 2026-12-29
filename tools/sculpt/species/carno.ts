import { add, clamp, curve, lerp, mix, mul, noise, SKIN, step, sub, unit, type Knot, type Paint, type Species, type V } from '../kit.ts'

/** The head is drawn larger than life: this moves a place on the skull away from the neck. */
const H = 1.3, X = (x: number) => 1.36 + (x - 1.4) * H, Y = (y: number) => 2.12 + (y - 2.2) * H
const skull = (rows: Knot[]): Knot[] => rows.map(([x, y, z, a, b, bone]) => [X(x), Y(y), z * H, a * H, b * H, bone])
const at = (x: number, y: number, z: number): V => [X(x), Y(y), z * H]
const big = (...r: V): V => [r[0] * H, r[1] * H, r[2] * H]

/** Carnotaurus: a bulldog with the horns of a bull, a slim runner's body, huge thighs, arms like stubs. */
const carno: Species = s => {
  s.bone({
    hips: [-0.1, 1.42, 0], chest: [0.5, 1.5, 0], neck1: [0.88, 1.7, 0], neck2: [1.08, 1.94, 0], head: at(1.44, 2.22, 0), jaw: at(1.5, 2.05, 0),
    tail1: [-0.5, 1.42, 0], tail2: [-0.95, 1.4, 0], tail3: [-1.4, 1.4, 0], tail4: [-1.82, 1.44, 0], tail5: [-2.2, 1.52, 0],
    arm: [0.88, 1.42, 0.27], fore: [0.85, 1.24, 0.35], hand: [0.97, 1.17, 0.36],
    leg: [-0.04, 1.36, 0.24], shin: [0.3, 0.94, 0.37], foot: [-0.2, 0.48, 0.34], toe: [0.0, 0.1, 0.34],
  })
  s.focus = [[X(1.42), Y(1.62), 0], [X(2.2), Y(2.66), 0.36], 0.025]
  s.mouth = at(1.98, 1.96, 0)

  // Tail, body and neck in one line: thick at the root of the tail, tucked in at the waist.
  const body: Knot[] = [
    [-2.62, 1.62, 0, 0.012, 0.012, 'tail5'], [-2.2, 1.52, 0, 0.065, 0.055, 'tail5'], [-1.82, 1.44, 0, 0.13, 0.105, 'tail4'], [-1.4, 1.4, 0, 0.21, 0.17, 'tail3'],
    [-0.95, 1.4, 0, 0.31, 0.25, 'tail2'], [-0.5, 1.42, 0, 0.38, 0.33, 'tail1'], [-0.1, 1.45, 0, 0.4, 0.36, 'hips'], [0.28, 1.47, 0, 0.37, 0.34, 'hips'],
    [0.6, 1.54, 0, 0.4, 0.35, 'chest'], [0.86, 1.73, 0, 0.37, 0.3, 'chest'], [1.02, 1.96, 0, 0.33, 0.27, 'neck1'], [1.16, 2.12, 0, 0.31, 0.27, 'neck2'], [1.38, 2.22, 0, 0.29, 0.27, 'head'],
  ]
  s.tube(body)
  // Skull: short, high and blunt.
  s.tube(skull([
    [1.42, 2.28, 0, 0.22, 0.225, 'head'], [1.58, 2.3, 0, 0.245, 0.235, 'head'], [1.76, 2.285, 0, 0.24, 0.185, 'head'], [1.92, 2.26, 0, 0.23, 0.155, 'head'], [2.04, 2.24, 0, 0.212, 0.14, 'head'], [2.12, 2.215, 0, 0.165, 0.115, 'head'],
  ]), { k: 0.07, box: 3.5 })
  // Lower jaw, sculpted half open: a bulldog's chin.
  s.tube(skull([
    [1.42, 1.99, 0, 0.155, 0.21, 'jaw'], [1.58, 1.885, 0, 0.135, 0.195, 'jaw'], [1.76, 1.81, 0, 0.108, 0.158, 'jaw'], [1.92, 1.785, 0, 0.102, 0.135, 'jaw'], [2.05, 1.805, 0, 0.088, 0.11, 'jaw'],
  ]), { k: 0.02, box: 2.8 })
  s.blob(at(1.72, 1.895, 0), big(0.22, 0.035, 0.08), 'jaw', { k: 0.03, turn: [-12, 0, 0] })
  // Jaw muscles, cheek ridge, eye socket, the root of the horn running down into an angry brow.
  s.blob(at(1.5, 2.13, 0.17), big(0.13, 0.2, 0.08), 'head', { k: 0.07 })
  s.tube(skull([[1.58, 2.24, 0.21, 0.05, 0.04, 'head'], [1.74, 2.215, 0.19, 0.045, 0.04, 'head'], [1.92, 2.14, 0.15, 0.03, 0.03, 'head']]), { k: 0.04 })
  s.tube(skull([[1.82, 2.42, 0.155, 0.034, 0.036, 'head'], [1.96, 2.39, 0.135, 0.036, 0.036, 'head'], [2.09, 2.32, 0.112, 0.04, 0.036, 'head']]), { k: 0.035 })
  s.blob(at(1.74, 2.345, 0.215), big(0.08, 0.056, 0.045), 'head', { k: 0.035, cut: true })
  s.blob(at(1.755, 2.435, 0.175), big(0.15, 0.042, 0.064), 'head', { k: 0.026, turn: [-22, 14, 0] })
  s.blob(at(1.6, 2.5, 0.165), big(0.11, 0.075, 0.085), 'head', { k: 0.06 })
  // Lumps on the nose, a hollow in the snout, nostrils.
  for (const [x, y, r] of [[1.86, 2.495, 0.05], [1.95, 2.48, 0.055], [2.035, 2.448, 0.05], [2.105, 2.395, 0.045]]) s.blob(at(x, y, 0.052), big(r * 1.1, r * 0.62, r * 0.95), 'head', { k: 0.03, turn: [-18, 0, 0] })
  s.blob(at(1.92, 2.27, 0.18), big(0.095, 0.06, 0.06), 'head', { k: 0.05, cut: true, turn: [-14, 6, 0] })
  s.blob(at(2.115, 2.285, 0.135), big(0.036, 0.024, 0.036), 'head', { k: 0.015, cut: true })

  // Legs of a runner: enormous thighs, a long shin and foot.
  s.tube([[-0.12, 1.36, 0.19, 0.38, 0.255, 'leg'], [0.06, 1.18, 0.3, 0.37, 0.25, 'leg'], [0.28, 0.93, 0.37, 0.205, 0.17, 'shin'], [0.06, 0.72, 0.37, 0.18, 0.145, 'shin'], [-0.17, 0.48, 0.34, 0.1, 0.092, 'foot'], [-0.1, 0.27, 0.34, 0.09, 0.09, 'foot'], [0, 0.11, 0.34, 0.098, 0.12, 'toe']], { k: 0.12 })
  s.blob([-0.04, 0.76, 0.38], [0.12, 0.21, 0.12], 'shin', { k: 0.07, turn: [-46, 0, 0] })
  const toes: [V, V, V][] = [[[0.02, 0.1, 0.28], [0.19, 0.1, 0.21], [0.32, 0.06, 0.17]], [[0.04, 0.11, 0.34], [0.26, 0.115, 0.35], [0.42, 0.065, 0.36]], [[0.02, 0.1, 0.4], [0.17, 0.1, 0.48], [0.28, 0.06, 0.54]]]
  for (const [a, b, c] of toes) s.tube([[...a, 0.088, 0.075, 'toe'], [...b, 0.074, 0.064, 'toe'], [...c, 0.052, 0.05, 'toe']], { k: 0.03 })

  // Arms like stubs, with small fingers.
  s.tube([[0.88, 1.46, 0.25, 0.13, 0.095, 'arm'], [0.85, 1.24, 0.35, 0.068, 0.062, 'fore'], [0.96, 1.18, 0.36, 0.055, 0.052, 'hand']], { k: 0.045 })
  const fingers: [V, V][] = [[[0.96, 1.19, 0.335], [1.03, 1.17, 0.315]], [[0.97, 1.17, 0.36], [1.045, 1.14, 0.365]], [[0.955, 1.15, 0.385], [1.02, 1.105, 0.405]]]
  for (const [a, b] of fingers) s.tube([[...a, 0.03, 0.026, 'hand'], [...b, 0.024, 0.022, 'hand']], { k: 0.012 })

  // Folds on the throat, a snarl on the snout, lumps on the rest.
  s.relief = p => 0.011 * Math.sin(p[0] * 48 + p[1] * 34) * step(X(1.86), X(1.92), p[0]) * step(X(2.08), X(2.02), p[0]) * step(Y(2.12), Y(2.18), p[1]) * step(Y(2.44), Y(2.38), p[1]) +
    0.011 * Math.sin(p[0] * 34 + p[1] * 24 + noise(p, 0.25) * 5) * step(0.7, 0.92, p[0]) * step(1.4, 1.18, p[0]) + (noise(p, 0.14) - 0.5) * 0.02

  const line = curve(body.map(knot => knot.slice(0, 5) as number[]))
  /** Height above the middle line of the body. */
  const above = (x: number, y: number) => {
    const i = Math.max(1, line.findIndex(l => l[0] >= x)), [a, b] = [line[i - 1], line[i]]
    return y - lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0])))
  }
  s.paint = (p, n) => {
    const [x, y, z] = p, side = Math.abs(z), high = above(Math.min(x, 1.3), y) * (x > 0.75 ? 0.8 : 1), face = step(1.2, 1.4, x)
    const limb = Math.max(step(1.24, 1.02, y) * step(0.16, 0.24, side), step(0.98, 0.88, y), step(0.66, 0.5, Math.abs(x)) * step(1.5, 1.36, y) * step(0.2, 0.27, side))
    const tone = clamp(0.42 - high * 1.15 - n[1] * 0.28) * (1 - limb) + limb * (0.4 - 0.2 * n[2] * Math.sign(z) + 0.1 * noise(p, 0.2))
    // Stripes like flames: wide on the back, pointed on the flank.
    const wave = Math.sin(x * 16 + high * 5 + (noise(p, 0.4) - 0.5) * 2.6), stripes = step(-0.25, 0.25, wave + lerp(0.55, -1.35, tone / 0.6))
    const gap = x > X(1.56) && side < 0.24 && ((n[1] < -0.8 && y > Y(1.94) && y < Y(2.085)) || (n[1] > 0.6 && y < Y(1.98) && y > Y(1.74)))
    // A dark ring round the eye with a tear running down to the lip.
    const drop = clamp((Y(2.35) - y) / (0.27 * H)), tear = step(0.012, -0.012, Math.abs(x - X(1.8 + drop * 0.07)) - 0.045 * H * (1 - drop)) * step(Y(2.36), Y(2.34), y)
    const eye = Math.max(tear, step(0.12 * H, 0.09 * H, Math.hypot((x - X(1.74)) * 0.8, y - Y(2.35)))) * step(0.12, 0.18, side)
    const slope = y - Y(2.44) + (x - X(1.755)) * 0.4, brow = step(0.012, -0.012, Math.abs(slope) - 0.062 * H * clamp((X(1.95) - x) / (0.3 * H)) ** 0.6) * step(0.1, 0.16, side)
    const nose = step(1.4, 1.5, x) * step(0.24, 0.17, tone + 0.05 * Math.sin(x * 34) + (noise(p, 0.12) - 0.5) * 0.16)
    return {
      belly: tone,
      pattern: Math.max(eye, nose, stripes * (1 - face) * step(0.3, 0.5, y)),
      accent: brow,
      mouth: gap ? 1 : 0,
      rough: 1.25 - face * 0.4,
      fine: clamp(0.1 + step(0.5, 0.85, tone) * 0.6 + face * 0.55 + step(0.5, 0.2, y) * 0.3),
    }
  }

  // Cone-shaped scutes in rows from the neck to the tail: [angle above the flank, size, first, last, step along the body]
  const cone = (from: V, to: V, r: number, paint: Paint) => {
    const root = s.hit(from, to), out = s.normal(root), weights = s.weigh(root)
    if (weights.some(([bone, w]) => /leg|arm/.test(bone) && w > 0.3)) return
    s.spike([sub(root, mul(out, r * 0.3)), add(add(root, mul(out, r * 1.25)), [-r * 0.5, 0, 0])], r, 'hips', { matter: SKIN, sides: 7, steps: 2, power: 0.8 })
    const made = s.hard.at(-1)!
    made.weights = made.positions.map(() => weights.slice())
    made.paint = () => paint
  }
  for (const [angle, r, first, last, gap] of [[78, 0.05, 5, 92, 4], [44, 0.044, 9, 90, 4], [12, 0.052, 7, 88, 4]]) for (let i = first; i < last; i += gap) {
    const a = line[i], along = unit(sub(line[i + 1] as V, a as V)), up: V = [-along[1], along[0], 0], c = Math.cos((angle * Math.PI) / 180), d = Math.sin((angle * Math.PI) / 180)
    cone(add(a as V, add(mul(up, d * 1.2), [0, 0, c * 1.2])), a as V, r * Math.min(1, 0.3 + a[3] * 2.2), { belly: 0.3, accent: angle < 20 ? 1 : 0, pattern: angle < 20 ? 0 : 1, fine: 1, rough: 0.7 })
  }

  for (const [x, z, r] of [[1.84, 0.06, 0.04], [1.93, 0.068, 0.046], [2.02, 0.062, 0.042], [2.095, 0.05, 0.034]]) cone(at(x + 0.12, 2.9, z * 2.2), at(x - 0.05, 2.3, z * 0.4), r, { accent: 1, fine: 1, rough: 0.7 })

  // Teeth on the lips, claws, eyes, and the horns of a bull.
  /** A point on the lip, just inside the skin: along the side first, then round the blunt front. */
  const lip = (t: number, x0: number, x1: number, y: number): V => {
    const turn = clamp((t - 0.6) / 0.4) * 1.36, mid = at(lerp(x0, x1, clamp(t / 0.6)), y, 0), out: V = [Math.sin(turn), 0, Math.cos(turn)]
    return add(s.hit(add(mid, out), mid), mul(out, lerp(-0.034, -0.12, clamp(turn))))
  }
  const row = (t: number, x0: number, x1: number, y: number, edge: number): V => [lip(t, x0, x1, y)[0], Y(edge), lip(t, x0, x1, y)[2]]
  s.teeth(12, t => row(t, 1.68, 1.99, 2.1, 2.045), (t, i) => [0.095, 0.13, 0.11, 0.145][i % 4] * (0.7 + 0.42 * Math.sin(t * Math.PI)), [0, -1, 0.05], 'head')
  s.teeth(10, t => row(t, 1.72, 1.94, 1.84, 1.885), (_, i) => [0.085, 0.115, 0.1][i % 3], [0, 1, 0.05], 'jaw')
  for (const [, b, c] of toes) {
    const root = mix(b, c, 0.8), out = (c[2] - b[2]) * 0.6
    s.spike([[root[0], c[1] + 0.02, root[2]], [c[0] + 0.07, c[1] + 0.03, c[2] + out], [c[0] + 0.17, 0.012, c[2] + out * 1.8]], 0.046, 'toe')
  }
  for (const [a, b] of fingers) s.spike([mix(a, b, 0.7), add(b, [0.03, 0, 0]), add(b, [0.055, -0.045, 0])], 0.018, 'hand', { sides: 6 })
  s.spike([at(1.6, 2.46, 0.14), at(1.6, 2.6, 0.27), at(1.645, 2.73, 0.38), at(1.78, 2.88, 0.41)], 0.104 * H, 'head', { sides: 14, steps: 21, rings: 5, power: 1.5 })
  // Smooth horns, dark at the root and light at the tip.
  const horn = s.hard.at(-1)!, last = horn.positions.length - 1
  horn.paint = i => ({ belly: (i / last) ** 1.5, rough: 0.35 })
  s.eye(at(1.75, 2.345, 0.138), 0.076 * H, [0.5, -0.02, 1])
}
export default carno
