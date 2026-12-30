import { add, clamp, curve, lerp, mix, mul, noise, SKIN, step, sub, TOOTH, unit, type Joint, type Knot, type Species, type V } from '../kit.ts'

/** The head is drawn larger than life: this moves a place on the skull away from the neck. */
const H = 1.1, X = (x: number) => 1.41 + (x - 1.6) * H, Y = (y: number) => 2.14 + (y - 2) * H
const at = (x: number, y: number, z: number): V => [X(x), Y(y), z * H]
const big = (...r: V): V => [r[0] * H, r[1] * H, r[2] * H]
const skull = (rows: Knot[]): Knot[] => rows.map(([x, y, z, a, b, bone]) => [X(x), Y(y), z * H, a * H, b * H, bone])

/** Giganotosaurus, the boss on land: a long low skull with a square chin, blades down its back, flames on its flanks. */
const giga: Species = s => {
  s.bone({
    hips: [-0.15, 1.52, 0], chest: [0.52, 1.6, 0], neck1: [0.93, 1.79, 0], neck2: [1.15, 1.97, 0], head: at(1.64, 1.98, 0), jaw: at(1.76, 1.86, 0),
    tail1: [-0.62, 1.5, 0], tail2: [-1.1, 1.44, 0], tail3: [-1.56, 1.41, 0], tail4: [-2.0, 1.44, 0], tail5: [-2.42, 1.53, 0],
    arm: [0.9, 1.46, 0.37], fore: [0.8, 1.08, 0.57], hand: [1.1, 0.86, 0.62],
    leg: [-0.08, 1.42, 0.28], shin: [0.3, 0.94, 0.44], foot: [-0.18, 0.48, 0.41], toe: [0.04, 0.12, 0.41],
  })
  s.focus = [[X(1.72), Y(1.3), 0], [3.05, Y(2.46), 0.38], 0.026]
  s.budget = 10500
  s.cell = 0.036
  s.mouth = at(2.62, 1.77, 0)

  // Tail, body and neck in one long low line, deepest at the chest.
  const body: Knot[] = [
    [-2.86, 1.68, 0, 0.012, 0.012, 'tail5'], [-2.42, 1.53, 0, 0.1, 0.08, 'tail5'], [-2.0, 1.44, 0, 0.175, 0.135, 'tail4'], [-1.56, 1.41, 0, 0.26, 0.205, 'tail3'],
    [-1.1, 1.44, 0, 0.355, 0.29, 'tail2'], [-0.62, 1.5, 0, 0.445, 0.375, 'tail1'], [-0.15, 1.54, 0, 0.51, 0.45, 'hips'], [0.25, 1.52, 0, 0.53, 0.47, 'hips'],
    [0.62, 1.57, 0, 0.57, 0.49, 'chest'], [0.92, 1.72, 0, 0.53, 0.45, 'chest'], [1.11, 1.89, 0, 0.46, 0.38, 'neck1'], [1.28, 2.04, 0, 0.385, 0.33, 'neck2'], [1.5, 2.13, 0, 0.3, 0.29, 'head'],
  ]
  s.tube(body)
  // Skull: very long and low, flat on top and below, square in front.
  s.tube(skull([
    [1.46, 2.03, 0, 0.21, 0.23, 'head'], [1.68, 2.055, 0, 0.23, 0.26, 'head'], [1.88, 2.065, 0, 0.23, 0.265, 'head'], [2.12, 2.06, 0, 0.208, 0.21, 'head'], [2.41, 2.035, 0, 0.187, 0.175, 'head'], [2.7, 2, 0, 0.17, 0.158, 'head'], [2.9, 1.975, 0, 0.155, 0.15, 'head'], [2.995, 1.96, 0, 0.135, 0.135, 'head'],
  ]), { k: 0.07, box: 3.4 })
  // Lower jaw, sculpted half open: slim and narrower than the skull, so that the upper teeth hang outside it. The square chin drops off its tip.
  s.tube(skull([
    [1.66, 1.87, 0, 0.165, 0.235, 'jaw'], [1.88, 1.755, 0, 0.14, 0.22, 'jaw'], [2.14, 1.635, 0, 0.11, 0.14, 'jaw'], [2.43, 1.587, 0, 0.095, 0.105, 'jaw'], [2.84, 1.575, 0, 0.09, 0.09, 'jaw'],
  ]), { k: 0.02, box: 4 })
  s.tube(skull([[2.62, 1.54, 0, 0.05, 0.08, 'jaw'], [2.8, 1.45, 0, 0.055, 0.094, 'jaw'], [2.93, 1.44, 0, 0.055, 0.096, 'jaw'], [2.95, 1.57, 0, 0.055, 0.09, 'jaw']]), { k: 0.06, box: 5 })
  s.blob(at(2.24, 1.7, 0), big(0.38, 0.05, 0.075), 'jaw', { k: 0.03, turn: [-13, 0, 0] })
  // The throat closes the view through the open mouth.
  s.blob(at(2.04, 1.76, 0), big(0.19, 0.1, 0.1), 'jaw', { k: 0.03 })
  // Jaw muscles, cheek ridge, eye socket, a brow that juts out like a roof.
  s.blob(at(1.8, 1.95, 0.19), big(0.17, 0.23, 0.1), 'head', { k: 0.08 })
  s.tube(skull([[1.86, 2.02, 0.25, 0.055, 0.045, 'head'], [2.08, 2.0, 0.225, 0.05, 0.045, 'head'], [2.34, 1.93, 0.175, 0.03, 0.03, 'head']]), { k: 0.05 })
  s.blob(at(2.07, 2.145, 0.25), big(0.125, 0.085, 0.075), 'head', { k: 0.035, cut: true })
  s.tube(skull([[1.78, 2.29, 0.19, 0.05, 0.05, 'head'], [1.95, 2.28, 0.23, 0.052, 0.062, 'head'], [2.12, 2.212, 0.235, 0.05, 0.058, 'head'], [2.3, 2.13, 0.175, 0.04, 0.045, 'head']]), { k: 0.035 })
  // The rough ridge along the nose, hollows in the snout, nostrils.
  for (const [x, y, r] of [[2.32, 2.23, 0.055], [2.46, 2.21, 0.055], [2.6, 2.185, 0.052], [2.74, 2.155, 0.048], [2.87, 2.12, 0.042]]) s.blob(at(x, y, 0.05), big(r * 1.15, r * 0.7, r * 1.1), 'head', { k: 0.03, turn: [-16, 0, 0] })
  s.blob(at(2.46, 2.06, 0.22), big(0.17, 0.065, 0.075), 'head', { k: 0.05, cut: true, turn: [-8, 0, 0] })
  s.blob(at(2.9, 2.045, 0.152), big(0.045, 0.026, 0.035), 'head', { k: 0.015, cut: true, turn: [-20, 0, 0] })

  /** How far a place on the edge of a jaw is turned to the front, t from 0 (corner of the mouth) to 1 (front). */
  const turned = (t: number) => clamp((t - 0.74) / 0.26) * 1.3
  /** Where a tooth stands: `deep` behind the skin that a level ray meets at height y, on the side that looks towards the other jaw. */
  const gum = (t: number, from: number, to: number, y: number, deep: number, up: number): V => {
    const mid: V = [X(lerp(from, to, clamp(t / 0.74))), Y(y), 0], out: V = [Math.sin(turned(t)), 0, Math.cos(turned(t))], [x, , z] = add(s.hit(add(mid, out), mid), mul(out, -deep))
    return s.hit([x, Y(y) - up * 0.15, z], [x, Y(y), z])
  }
  const row = (n: number, place: (t: number) => V) => Array.from({ length: n }, (_, i) => place(i / (n - 1)))
  // The upper lip runs level to the tip of the snout.
  const high = (t: number): V => {
    const [x, y, z] = gum(t, 2.14, 2.9, 1.9, 0.038 + turned(t) * 0.012, 1)
    return [x, Math.min(y, Y(1.85)) + 0.012, z]
  }
  const low = (t: number) => gum(t, 2.22, 2.82, 1.6, 0.045, -1)
  const upper = row(13, high), lower = row(13, low), fangs = row(9, high), stakes = row(8, low)
  // A fleshy lip carries the big teeth: their roots end inside it.
  const front = upper[12]
  s.tube([...upper, [front[0] + 0.012, front[1], 0] as V].map(p => [...p, 0.046, 0.036, 'head']), { k: 0.02 })

  // Legs: massive thighs, strong calves, three toes.
  s.tube([[-0.17, 1.42, 0.27, 0.51, 0.32, 'leg'], [0.05, 1.2, 0.4, 0.46, 0.3, 'leg'], [0.29, 0.94, 0.46, 0.28, 0.225, 'shin'], [0.07, 0.72, 0.45, 0.24, 0.195, 'shin'], [-0.16, 0.48, 0.42, 0.15, 0.138, 'foot'], [-0.08, 0.28, 0.41, 0.135, 0.135, 'foot'], [0.04, 0.12, 0.41, 0.118, 0.15, 'toe']], { k: 0.05 })
  s.blob([-0.05, 0.77, 0.46], [0.15, 0.26, 0.155], 'shin', { k: 0.07, turn: [-42, 0, 0] })
  const toes: [V, V, V][] = [[[0.06, 0.12, 0.33], [0.25, 0.115, 0.24], [0.4, 0.07, 0.19]], [[0.08, 0.125, 0.41], [0.34, 0.13, 0.42], [0.52, 0.075, 0.43]], [[0.06, 0.12, 0.49], [0.23, 0.115, 0.59], [0.37, 0.07, 0.65]]]
  for (const [a, b, c] of toes) s.tube([[...a, 0.108, 0.092, 'toe'], [...b, 0.092, 0.08, 'toe'], [...c, 0.064, 0.06, 'toe']], { k: 0.03 })

  // Strong arms: shoulder, upper arm, forearm, three fingers.
  s.blob([0.87, 1.5, 0.36], [0.2, 0.25, 0.14], 'arm', { k: 0.08, turn: [20, 0, 0] })
  s.tube([[0.9, 1.46, 0.39, 0.18, 0.145, 'arm'], [0.83, 1.25, 0.505, 0.16, 0.135, 'arm'], [0.8, 1.08, 0.57, 0.115, 0.11, 'fore'], [0.94, 0.96, 0.6, 0.13, 0.12, 'fore'], [1.1, 0.86, 0.62, 0.09, 0.09, 'hand'], [1.19, 0.805, 0.625, 0.09, 0.112, 'hand']], { k: 0.035 })
  const fingers: [V, V][] = [[[1.2, 0.83, 0.55], [1.33, 0.79, 0.485]], [[1.23, 0.8, 0.625], [1.37, 0.72, 0.632]], [[1.18, 0.76, 0.69], [1.28, 0.64, 0.75]]]
  for (const [a, b] of fingers) s.tube([[...a, 0.058, 0.052, 'hand'], [...b, 0.055, 0.051, 'hand']], { k: 0.018 })

  // Folds on the throat, lumps on the rest.
  s.relief = p => 0.012 * Math.sin(p[0] * 30 + p[1] * 26 + noise(p, 0.25) * 5) * step(0.85, 1.1, p[0]) * step(1.62, 1.4, p[0]) + (noise(p, 0.14) - 0.5) * 0.02 * step(1.65, 1.45, p[0])

  const rows = body.map(knot => knot.slice(0, 5) as number[]), line = curve(rows)
  /** The row k of a line at x. */
  const along = (l: number[][], x: number, k: number) => {
    const i = Math.max(1, l.findIndex(p => p[0] >= x)), [a, b] = [l[i - 1], l[i]]
    return lerp(a[k], b[k], clamp((x - a[0]) / (b[0] - a[0])))
  }
  /** The middle line of the body at x: its height and half its thickness. */
  const middle = (x: number) => [along(line, x, 1), Math.max(0.1, along(line, x, 3))]
  // Between these two lines everything is gum and tongue. They meet in the corner of the mouth.
  const corner = at(1.99, 1.85, 0), above = [corner, ...upper], below = [corner, ...lower]
  // Flames along the flank: where each one stands, and how high it licks in parts of the body's height. On the thigh they start lower.
  const fires = [[0.9, 1.15], [0.47, 0.85], [0.05, 1.2], [-0.4, 0.95], [-0.87, 1.15], [-1.29, 0.85], [-1.67, 1.1], [-2.03, 0.85]].map(([place, top], i) => {
    const [axis, thick] = middle(place), foot = axis - thick * (Math.abs(place + 0.2) < 0.35 ? 0.72 : 0.36)
    return { place, foot, tall: axis + thick * top - foot, wide: 0.187 - i * 0.008, lean: 1.15 * thick }
  })
  /** How deep inside a flame: it is pointed at both ends and leans back. Below 0 is outside. `size` below 1 is the bright heart of it. */
  const flame = (x: number, y: number, size = 1) => Math.max(...fires.map(({ place, foot, tall, wide, lean }) => {
    const t = (y - foot) / tall, u = (t > 0 ? t : t * -2.4) / size, off = x - place + lean * (t > 0 ? t ** 1.7 : t * 0.7)
    return wide * (size < 1 ? 0.38 : 1) * (u > 1 ? 1 - u : (1 - u) ** 1.3 * (1 + 0.8 * u)) - Math.abs(off) * 0.9
  }))
  /** War paint: a stroke from a to b on the head that ends in a point. */
  const stroke = (x: number, y: number, [ax, ay]: number[], [bx, by]: number[], wide: number) => {
    const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))
    return wide * (1 - t) - Math.hypot(x - lerp(ax, bx, t), y - lerp(ay, by, t))
  }
  s.paint = (p, n) => {
    const [x, y, z] = p, side = Math.abs(z), [axis, thick] = middle(Math.min(x, 1.5)), level = (y - axis) / thick, head = step(1.45, 1.6, x), hx = (x - 1.41) / H + 1.6, hy = (y - 2.14) / H + 2
    const arm = x > 0.6 ? step(1.42, 1.3, y) * step(0.4, 0.45, side) : 0, limb = Math.max(step(0.6, 0.45, Math.abs(x + 0.02)) * step(1.45, 1.25, y) * step(0.33, 0.42, side), step(1.1, 0.9, y) * step(0.16, 0.24, side), step(0.92, 0.82, y), arm)
    const under = clamp(0.36 - level * 0.42 - n[1] * 0.26), tone = under * (1 - limb) + limb * (0.36 - 0.2 * n[2] * Math.sign(z) + 0.1 * noise(p, 0.2))
    const gap = x < 1.5 ? -1 : Math.max(Math.min(along(above, x, 1) - y, y - along(below, x, 1) + 0.03, x - corner[0]), Math.min(0.12 - side, x - X(1.8), X(2.85) - x, y - Y(1.68), Y(1.95) - y))
    const paint = side < 0.1 ? -1 : Math.max(stroke(hx, hy, [2.06, 2.15], [1.42, 2.2], 0.12), stroke(hx, hy, [2, 2.1], [1.12, 1.76], 0.125), stroke(hx, hy, [2.1, 2.1], [2.44, 1.95], 0.075))
    // Black under the brow, red only below it.
    const hood = 2.17 - (hx - 2.1) * 0.45 - hy, flank = (1 - arm) * step(0.85, 0.7, tone)
    return {
      belly: hx > 1.72 ? (hy < 1.72 ? clamp(0.46 + (1.54 - hy) * 3.6 - n[1] * 0.2) : 0.32 - (hy - 2) * 0.7 - n[1] * 0.15) : tone,
      pattern: Math.max(clamp(0.5 + flame(x, y) * 7) * flank, clamp(0.5 + Math.min(paint, hood) * 8)),
      accent: clamp(0.5 + flame(x, y, 0.62) * 18) * flank,
      mouth: clamp(0.5 + gap * 18),
      rough: 1.3 - head * 0.4,
      fine: clamp(0.08 + step(0.5, 0.85, tone) * 0.6 + head * 0.55 + step(0.5, 0.2, y) * 0.3),
    }
  }

  /** A curved blade that leans back, set on the skin where a ray towards the body meets it: plain bone, or charcoal, bone and blood red if it is `hot`. */
  const blade = (from: V, to: V, long: number, wide: number, flat: number, steps: number, hot: boolean) => {
    const root = s.hit(from, to), out = unit(sub(from, to)), weights = s.weigh(root).filter(([bone]) => !/leg|arm|head/.test(bone)), back: V = [-1, 0.12, 0]
    s.spike([sub(root, mul(out, wide * 0.5)), add(add(root, mul(out, long * 0.5)), mul(back, long * 0.22)), add(add(root, mul(out, long * 0.92)), mul(back, long * 0.85))], wide, 'hips', { matter: SKIN, sides: 8, steps, flat, power: 1.5, mirror: from[2] !== 0 })
    const made = s.hard.at(-1)!
    made.weights = made.positions.map(() => weights.slice())
    made.paint = i => {
      const t = Math.floor(i / 8) / steps
      return { belly: t < (hot ? 0.36 : 0.2) ? 0.1 : 1, pattern: hot && t > 0.66 ? 1 : 0, rough: 0.3, fine: 1 }
    }
  }
  /** Height of the blades along the back: tallest over shoulders and hips. */
  const tall = (x: number) => (x > 0.66 ? lerp(0.56, 0.22, step(0.66, 1.42, x)) : x > -0.3 ? 0.56 : lerp(0.56, 0.12, clamp((-0.3 - x) / 2.3) ** 0.8))
  for (let x = 1.32; x > -2.65; x -= 0.09 + tall(x) * 0.5) blade([x, 3, 0], [x, 1.4, 0], tall(x), 0.035 + tall(x) * 0.29, 0.28, 10, true)
  // Smaller ones beside them at even distances over the skin, from the neck to the root of the tail.
  const fine = curve(rows, 40)
  for (let i = 440, last: V = [9, 9, 9]; fine[i][0] > -1.65; i--) {
    const a = fine[i] as V, way = sub(fine[i + 1] as V, a), from = add([a[0], a[1], 0], add(unit([-way[1], way[0], 0]), [0, 0, 0.95])), root = s.hit(from, [a[0], a[1], 0]), thick = fine[i][3]
    if (Math.hypot(...sub(root, last)) < 0.09 + thick * 0.31) continue
    blade(from, [a[0], a[1], 0], 0.035 + thick * 0.34, 0.015 + thick * 0.143, 0.5, 4, false)
    last = root
  }

  // Blade teeth that curve backwards along the lip, claws, eyes.
  const fang = (root: V, turn: number, down: number, long: number, bone: Joint) => {
    // The upper ones flare a little, so that their points stay outside the lower jaw.
    const flare = down < 0 ? 0.09 : 0, place = (far: number, back: number): V => add(root, mul([Math.sin(turn) * far * flare - Math.cos(turn) * back, far * down, Math.cos(turn) * far * flare + Math.sin(turn) * back], long))
    s.spike([place(-0.08, 0), place(0.5, 0), place(1, 0.24)], long * 0.25, bone, { matter: TOOTH, sides: 6, steps: 6, flat: lerp(0.45, 0.75, turn / 1.3), power: 1.6 })
  }
  fangs.forEach((root, i) => fang(root, turned(i / 8), -1, [0.13, 0.22, 0.19, 0.3, 0.22, 0.28, 0.17, 0.15, 0.15][i], 'head'))
  stakes.forEach((root, i) => fang(add(root, [0, -0.025, 0]), turned(i / 7), 1, [0.12, 0.16][i % 2], 'jaw'))
  for (const [, b, c] of toes) {
    const root = mix(b, c, 0.8), out = (c[2] - b[2]) * 0.6
    s.spike([[root[0], c[1] + 0.03, root[2]], [c[0] + 0.09, c[1] + 0.045, c[2] + out], [c[0] + 0.23, 0.014, c[2] + out * 2]], 0.062, 'toe')
  }
  fingers.forEach(([a, b], i) => {
    const long = [1.15, 1.3, 1.05][i], on = unit(sub(b, a)), place = (far: number, down: number): V => add(b, add(mul(on, far * long), [0, -down * long, 0]))
    s.spike([mix(a, b, 0.9), place(0.08, 0), place(0.16, 0.07), place(0.17, 0.18)], 0.044, 'hand', { steps: 9, flat: 0.8, power: 1.5 })
  })
  // The brow ends in a point; rough scutes on the ridge of the nose.
  s.spike([at(2.42, 2.075, 0.095), at(2.16, 2.235, 0.24), at(1.94, 2.325, 0.265), at(1.64, 2.4, 0.265)], 0.075 * H, 'head', { matter: SKIN, sides: 10, steps: 12, flat: 0.8, power: 2.4 })
  s.hard.at(-1)!.paint = () => ({ belly: 0.05, fine: 0.7 })
  for (const [x, long] of [[2.34, 0.15], [2.47, 0.16], [2.6, 0.155], [2.73, 0.14], [2.85, 0.12]]) {
    const root = s.hit(at(x, 2.9, 0), at(x, 2, 0)), out = s.normal(root), place = (far: number, back: number) => add(root, [out[0] * far - back * long, out[1] * far, 0])
    s.spike([place(-0.07, -0.1), place(long * 0.4, 0.1), place(long * 0.9, 0.8)], long * 0.56, 'head', { matter: SKIN, sides: 8, steps: 6, flat: 0.5, power: 1.4, mirror: false })
    s.hard.at(-1)!.paint = () => ({ belly: 0.05, fine: 1, rough: 0.6 })
  }
  s.eye(at(2.085, 2.145, 0.155), 0.105 * H, [0.5, -0.04, 1])
}
export default giga
