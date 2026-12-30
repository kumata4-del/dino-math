import { add, clamp, cross, curve, dot, FILM, HORN, len, lerp, mix, mul, noise, SKIN, step, sub, unit, type Joint, type Knot, type Paint, type Sculpt, type Species, type V } from '../kit.ts'

/** The wing arm from the shoulder to the knuckle: x, y, z, thickness, bone. The membrane follows the same bones. */
const ARM: [number, number, number, number, Joint][] = [
  [-0.2, 1.86, 0.14, 0.24, 'arm'], [-0.35, 1.96, 0.42, 0.18, 'arm'], [-0.51, 2.04, 0.74, 0.115, 'fore'], [-0.2, 2.13, 1.0, 0.15, 'fore'], [0.13, 2.19, 1.3, 0.098, 'fore'], [0.11, 2.26, 1.62, 0.082, 'hand'],
]
/** The long wing finger carries the outer half. */
const FINGER: V[] = [[0.13, 2.235, 1.5], [-0.08, 2.33, 1.99], [-0.38, 2.33, 2.36], [-0.8, 2.27, 2.69], [-1.38, 2.14, 2.95]]
const spot = (line: number[][], t: number): V => {
  const x = clamp(t) * (line.length - 1), i = Math.min(line.length - 2, Math.floor(x))
  return mix(line[i] as V, line[i + 1] as V, x - i)
}
const FRONT = curve([...ARM.map(([x, y, z]) => [x, y, z]), ...FINGER.slice(1)], 8)
const REAR = curve([[-1.66, 1.385, 0.23], [-1.71, 1.55, 0.72], [-1.78, 1.77, 1.24], [-1.83, 1.96, 1.8], [-1.78, 2.1, 2.38], [-1.39, 2.14, 2.94]], 8)
const SIDE = curve([[-0.2, 1.84, 0.12], [-0.58, 1.68, 0.16], [-0.95, 1.57, 0.14], [-1.32, 1.47, 0.2], [-1.66, 1.385, 0.23]], 8)
/** The membrane has this many panels, one flame in each. */
const PANELS = 7

/** A crisp part that hangs on whatever bones carry the skin at its root. */
const grow = (s: Sculpt, path: V[], r: number, options: Parameters<Sculpt['spike']>[3] = {}) => {
  s.spike(path, r, 'head', options)
  const part = s.hard.at(-1)!, w = s.weigh(path[0])
  part.weights = part.positions.map(() => w)
}

/** Quetzalcoatlus, king of the sky: a crown of plumes, a golden spear of a beak on a long neck, and wings on fire. */
const quetz: Species = s => {
  s.bone({
    hips: [-0.84, 1.63, 0], chest: [-0.32, 1.78, 0], neck1: [0.12, 2.02, 0], neck2: [0.61, 2.55, 0], head: [0.96, 3.22, 0], jaw: [1.28, 3.17, 0],
    tail1: [-1.04, 1.58, 0], tail2: [-1.16, 1.55, 0], tail3: [-1.26, 1.53, 0], tail4: [-1.34, 1.51, 0], tail5: [-1.42, 1.5, 0],
    arm: [-0.2, 1.86, 0.16], fore: [-0.51, 2.04, 0.74], hand: [0.11, 2.25, 1.56],
    leg: [-0.99, 1.56, 0.12], shin: [-1.34, 1.465, 0.2], foot: [-1.68, 1.38, 0.23], toe: [-1.86, 1.29, 0.24],
  })
  s.cell = 0.034
  s.budget = 5300
  s.focus = [[1.0, 2.67, 0], [2.9, 3.72, 0.28], 0.025]
  s.mouth = [2.1, 3.03, 0]

  // Body and neck in one proud curve, a deep breast that carries the flight muscles.
  const spine: Knot[] = [
    [-1.48, 1.49, 0, 0.012, 0.012, 'tail4'], [-1.24, 1.53, 0, 0.075, 0.07, 'tail2'], [-0.96, 1.59, 0, 0.2, 0.19, 'hips'], [-0.64, 1.68, 0, 0.3, 0.28, 'hips'], [-0.3, 1.8, 0, 0.385, 0.35, 'chest'],
    [0.0, 1.95, 0, 0.32, 0.285, 'chest'], [0.29, 2.13, 0, 0.225, 0.2, 'neck1'], [0.53, 2.38, 0, 0.166, 0.15, 'neck1'], [0.69, 2.71, 0, 0.145, 0.13, 'neck2'], [0.8, 3.04, 0, 0.15, 0.135, 'neck2'], [1.06, 3.31, 0, 0.185, 0.155, 'head'],
  ]
  s.tube(spine)
  s.blob([-0.26, 1.6, 0.12], [0.34, 0.18, 0.17], 'chest', { k: 0.1, turn: [20, 0, 0] })

  // Skull and beak, longer than the body. The lower half is sculpted open.
  s.tube([
    [1.04, 3.33, 0, 0.19, 0.155, 'head'], [1.24, 3.38, 0, 0.235, 0.185, 'head'], [1.46, 3.35, 0, 0.23, 0.155, 'head'], [1.72, 3.295, 0, 0.187, 0.112, 'head'], [2.06, 3.195, 0, 0.133, 0.078, 'head'], [2.44, 3.09, 0, 0.056, 0.032, 'head'], [2.64, 3.045, 0, 0.022, 0.016, 'head'],
  ], { k: 0.06, box: 2.5 })
  s.tube([
    [1.2, 3.13, 0, 0.1, 0.14, 'jaw'], [1.42, 3.03, 0, 0.105, 0.125, 'jaw'], [1.72, 2.945, 0, 0.078, 0.095, 'jaw'], [2.06, 2.865, 0, 0.05, 0.067, 'jaw'], [2.36, 2.8, 0, 0.026, 0.04, 'jaw'], [2.5, 2.77, 0, 0.014, 0.014, 'jaw'],
  ], { k: 0.015, box: 2.5 })
  s.blob([1.07, 3.14, 0], [0.15, 0.13, 0.12], 'neck2', { k: 0.12, turn: [40, 0, 0] })
  // Jaw muscle over the corner of the mouth, eye socket, a hard brow.
  s.blob([1.22, 3.19, 0.105], [0.17, 0.16, 0.08], 'head', { k: 0.05, turn: [-25, 0, 0] })
  s.blob([1.41, 3.395, 0.18], [0.14, 0.11, 0.055], 'head', { k: 0.03, cut: true })
  s.blob([1.43, 3.49, 0.145], [0.26, 0.058, 0.09], 'head', { k: 0.018, turn: [-28, 14, 0] })

  // Wing arm and legs.
  s.tube(ARM.map(([x, y, z, r, b]): Knot => [x, y, z, r, r, b]), { k: 0.07 })
  s.blob([-0.24, 1.95, 0.28], [0.24, 0.19, 0.24], 'arm', { k: 0.07 })
  s.blob([-0.16, 1.72, 0.23], [0.27, 0.19, 0.17], 'chest', { k: 0.035, turn: [35, 0, -25] })
  s.tube([[-0.92, 1.58, 0.09, 0.18, 0.15, 'leg'], [-1.16, 1.52, 0.17, 0.15, 0.125, 'leg'], [-1.34, 1.465, 0.2, 0.1, 0.09, 'shin'], [-1.48, 1.44, 0.21, 0.108, 0.09, 'shin'], [-1.68, 1.38, 0.23, 0.064, 0.062, 'foot'], [-1.86, 1.29, 0.24, 0.075, 0.085, 'toe']], { k: 0.05 })

  const line = curve(spine.map(k => [k[0], k[1], k[2]]), 8) as V[]
  /** towards the tail, and away from the belly, at a point of the spine line */
  const down = (k: number) => unit(sub(line[Math.max(0, k - 1)], line[Math.min(line.length - 1, k + 1)])), back = (k: number) => unit(cross(down(k), [0, 0, 1]))
  /** The nearest place on the spine line, and how far round the body: 0 on the back, 1 on the belly. */
  const around = (p: V): [number, number] => {
    let k = 0, best = Infinity
    line.forEach((l, i) => {
      const d = (p[0] - l[0]) ** 2 + (p[1] - l[1]) ** 2
      if (d < best) (best = d), (k = i)
    })
    const off = sub(p, line[k]), flat = unit(sub(off, mul(down(k), dot(off, down(k)))))
    return [k, Math.acos(clamp(dot(flat, back(k)), -1, 1)) / Math.PI]
  }

  /** The breast and the throat wear broad shields like the belly of a snake: 0 in a groove, 1 in the middle of a shield. */
  const shield = ([x, y, z]: V) => Math.abs((((y + x * 0.5 + Math.abs(z) * 0.5) * 4.3) % 1) - 0.5) * 2
  s.relief = p => {
    const front = p[0] > -0.6 && p[0] < 1.05 && Math.abs(p[2]) < 0.3 ? step(-0.6, -0.4, p[0]) * step(1.05, 0.95, p[0]) * step(0.3, 0.2, Math.abs(p[2])) * step(0.4, 0.52, around(p)[1]) : 0
    return (noise(p, 0.12) - 0.5) * 0.014 * step(1.1, 0.9, p[0]) * (1 - front) - 0.016 * step(0.4, 0, shield(p)) * front
  }

  s.paint = (p, n) => {
    const [x, y, z] = p, side = Math.abs(z), head = step(1.0, 1.16, x), arm = step(0.3, 0.42, side), leg = step(-1.02, -1.17, x), limb = Math.max(arm, leg)
    const [k, round] = around(p), under = Math.max(0.17, round * 1.25 - 0.1), scarlet = lerp(0.5, 1.25, step(2.2, 3.2, y))
    // Turquoise and gold meet in one line: a narrow golden seam along the scarlet, all of the throat under the jaw.
    const gold = lerp((under - Math.min(scarlet - 0.1, 0.7)) / 2.6, 3.08 - 0.45 * Math.max(0, x - 1.25) - y, head)
    const ridge = 3.34 - (x - 1.4) * 0.2, lips = x > 1.36 && side < lerp(0.085, 0.14, step(1.42, 1.55, x)), rim = 3.07 - (x - 1.42) * 0.36
    const inside = lips ? Math.max(step(-0.25, -0.6, n[1]) * step(ridge - 0.34, ridge - 0.28, y), step(rim, rim + 0.03, y) * step(ridge - 0.17, ridge - 0.21, y)) : 0
    // Tiger bars across the nape and the back, rings on the limbs.
    const wave = (arm > 0.5 ? side * 3 + 0.25 : leg > 0.5 ? x * 3.6 : k * 0.135) + (noise(p, 0.4) - 0.5) * 0.35 * (1 - arm), beat = Math.abs((wave - Math.floor(wave)) * 2 - 1)
    const bars = clamp(0.5 + (lerp(0.6, -0.15, clamp((under - 0.2) / 0.6)) * (1 - limb) + 0.36 * limb - beat) * 1.6) * (1 - head) * lerp(clamp(-gold * 25 - 0.5), 1, limb)
    const mask = clamp(0.5 + (0.18 - Math.hypot((x - 1.39 + (y - 3.4) * 0.7) * 0.62, (y - 3.4) * 1.25)) * 8) * step(0.05, 0.09, side)
    return {
      belly: lerp(Math.max(Math.min(0.5, lerp(under, 0.42 - (y - 3.34) * 1.5 - n[1] * 0.2, head)), clamp(0.74 + gold * 20)), 0.32 + 0.2 * noise(p, 0.15) - n[1] * 0.14, limb),
      pattern: Math.max(mask, bars),
      // The scarlet breast of the quetzal bird runs up the throat like a flame.
      accent: Math.max(clamp(0.5 + (under - scarlet) * 6) * clamp(0.5 + (shield(p) - 0.25) * 3.4) * (1 - limb) * (1 - head) * step(-0.68, -0.54, x), clamp(0.5 + (y - 3.44 + (x - 1.4) * 0.36) * 22) * head) * clamp((0.7 - mask) * 3.5),
      mouth: inside, rough: 1.1 - head * 0.5, fine: clamp(0.3 + step(0.5, 0.8, under) * 0.4 + head * 0.5),
    }
  }

  // The golden sheath of the beak, two shells with sharp edges, from one lip over the ridge to the other.
  // `open` is how far its edge draws back on the ridge, where the scarlet of the forehead runs into the gold. The edge at the
  // root is laid on the skin, so that the sheath grows out of the face: above it a gap shows, far below it the shade is black.
  const shell = (root: number, open: number, tip: number, top: (t: number) => number, lip: (t: number) => number, wide: number, bone: Joint) => s.sheet((u, v) => {
    const place = (u: number): V => {
      const a = (2 * v - 1) * Math.PI / 2, x = lerp(root + open * (1 - Math.abs(2 * v - 1) ** 1.3), tip, u), t = clamp((x - root) / (tip - root))
      return [x, lerp(lip(t), top(t), Math.cos(a) ** 0.8), (wide * lerp(0.82, 1, step(0, 0.16, t)) * (1 - t) ** 0.8 + 0.003) * Math.sin(a)]
    }
    if (u > 0.06) return place(u)
    const edge = place(0)
    return add(place(u), mul(s.normal(edge), -(s.distance(edge) + 0.003) * (1 - step(0, 0.06, u))))
  }, u => 0.012 * step(0, 0.03, u) * (1 - u ** 4), bone, { nu: 15, nv: 12, matter: HORN, paint: (u, v) => ({ belly: Math.max(0.1 + 0.9 * step(-0.1, 0.25, u) * Math.cos((2 * v - 1) * 1.2), step(0.6, 0.8, u)) }) })
  shell(1.6, 0.62, 2.88, t => lerp(3.53, 3.0, t ** 0.98), t => lerp(3.115, 2.99, t ** 1.4) + 0.11 * clamp(1 - t / 0.17) ** 2, 0.138, 'head')
  shell(1.58, 0.2, 2.74, t => lerp(2.87, 2.705, t ** 1.2), t => lerp(3.025, 2.715, t) - 0.055 * clamp(1 - t / 0.17) ** 2, 0.115, 'jaw')
  // The tip of the lower one is solid.
  s.spike([[2.4, 2.795, 0], [2.56, 2.76, 0], [2.74, 2.716, 0]], 0.022, 'jaw', { flat: 1.8, sides: 7, mirror: false })
  s.hard.at(-1)!.paint = () => ({ belly: 0.9 })

  // The crown: fans between golden rays, a tall scarlet one and an emerald one on each side that leans away from it.
  // The narrow root leaves room for a ring. `rays` are angles from the beak upwards and lengths.
  const fan = (heart: V, rays: [number, number][], out: number, size: [number, number], thick: number, paint: (v: number) => Paint) => {
    const last = rays.length - 1, mirror = out > 0
    const plume = (u: number, r: number): V => {
      const [a, l] = spot(rays.map(([a, l]) => [a, l, 0]), u), rad = (a * Math.PI) / 180, sweep = 0.2 * r * r * l, x = Math.cos(rad) * l * r - sweep * Math.sin(rad), y = Math.sin(rad) * l * r + sweep * Math.cos(rad)
      return add(heart, [x, y * Math.cos(out), Math.hypot(x, y) * Math.sin(out)])
    }
    const gap = (u: number) => 1 - Math.abs(((u * last) % 1) * 2 - 1)
    s.sheet((u, v) => plume(u, lerp(0.1, 0.94 - 0.27 * gap(u) ** 0.8, v)), (_, v) => thick * (0.7 * (1 - v) + 0.1), 'head', { nu: size[0], nv: size[1], mirror, paint: (_, v) => ({ ...paint(v), rough: 0.6, fine: 0.7 }) })
    for (let i = 0; i <= last; i++) s.spike([0.1, 0.45, 0.75, 1.04].map(r => plume(i / last, r)), thick, 'head', { mirror, steps: 9, sides: mirror ? 5 : 7, power: 1.6 })
  }
  const band = (v: number, a: number) => clamp(0.5 + (v - a) * 8)
  fan([1.12, 3.47, 0], [[70, 0.7], [86, 1.06], [103, 1.3], [121, 1.32], [141, 1.1], [161, 0.82]], 0, [40, 9], 0.042, v => ({ belly: band(v, 0.55), accent: band(0.82, v) * band(v, 0.3), pattern: band(0.3, v) }))
  fan([1.08, 3.37, 0.12], [[128, 0.56], [150, 0.74], [173, 0.78], [197, 0.6]], 0.55, [18, 6], 0.034, v => ({ belly: lerp(0.45, 1, band(v, 0.8)), pattern: band(0.4, v) }))

  // A mane of flat blades that lie back along the nape, large at the skull. None on the crease above the shoulders.
  const arc = line.map((l, i) => (i ? len(sub(l, line[i - 1])) : 0))
  arc.forEach((_, i) => i && (arc[i] += arc[i - 1]))
  for (let i = 0; i < 7; i++) {
    const t = i / 6, far = lerp(arc[77], arc[50], t), k = arc.findIndex(a => a >= far), at = line[k], root = s.hit(add(at, back(k)), at), way = unit(add(back(k), mul(down(k), 0.9))), long = lerp(0.7, 0.36, t)
    grow(s, [add(root, mul(way, -0.06)), add(add(root, mul(way, long * 0.5)), mul(back(k), 0.05)), add(root, mul(way, long))], lerp(0.115, 0.085, t), { matter: FILM, sides: 6, steps: 8, flat: 0.26, power: 1.25, mirror: false })
    s.hard.at(-1)!.paint = i => ({ belly: 1, accent: clamp(0.5 + (0.7 - Math.floor(i / 6) / 8) * 8), rough: 0.2, fine: 1 })
  }

  // The membrane from the arm and the finger to the ankle, and the small one before the elbow.
  const bones = ARM.map(a => a[4]), last = bones.length - 1, body = Array.from({ length: 41 }, (_, i) => s.weigh(spot(SIDE, i / 40)))
  const pull = (u: number, hold: [Joint, number][], b: number): [Joint, number][] => {
    const k = Math.min(u * (FRONT.length - 1) / 8, last), i = Math.min(last - 1, Math.floor(k)), t = k - i, sum = new Map<Joint, number>()
    for (const [bone, w] of [[bones[i], (1 - t) * (1 - b)], [bones[i + 1], t * (1 - b)], ...hold.map(([bone, w]) => [bone, w * b])] as [Joint, number][]) sum.set(bone, (sum.get(bone) ?? 0) + w)
    return [...sum]
  }
  const even = (w: [Joint, number][]) => {
    const total = w.reduce((a, [, x]) => a + x, 0)
    return w.map(([b, x]): [Joint, number] => [b, x / total])
  }
  /** 1 on a rib, 0 between two */
  const rib = (u: number) => Math.abs(((u * PANELS) % 1) - 0.5) * 2
  // The mesh follows the flames: rows at their tip and at the rim, and in each half of a panel the columns rib, emerald, gold,
  // scarlet, scarlet, middle. So every edge runs along the mesh and stays one clean line.
  const ROWS = [0, 0.1, 0.2, 0.295, 0.31, 0.37, 0.44, 0.52, 0.6, 0.68, 0.76, 0.83, 0.89, 0.935, 0.95, 1], TIP = 4, RIM = 14
  const row = (v: number) => spot(ROWS.map(r => [r, 0, 0]), v)[0]
  const column = (u: number) => {
    const c = u * PANELS - Math.min(PANELS - 1, Math.floor(u * PANELS + 1e-9))
    return c < 0.5 ? [c * 10, 1] : [10 - c * 10, -1]
  }
  /** Where column k of a half lies, 0 on the rib. The flame licks to and fro. */
  const place = (k: number, v: number, way: number) => {
    const t = clamp((v - ROWS[TIP]) / 0.58), lick = way * 0.07 * Math.sin(v * 9) * (1 - t), edge = lerp(0.5, 0.1, t ** 0.85) + lick, middle = 0.5 + lick
    const goal = [0, edge - 0.075, edge - 0.06, edge, (edge + middle) / 2, middle][k]
    return lerp(clamp(goal, k * 0.008, middle - (5 - k) * 0.008), k * 0.1, Math.max(step(ROWS[TIP - 1], 0.1, v), step(0.94, 1, v)))
  }
  const warp = (u: number, v: number) => {
    const [c, way] = column(u), k = Math.min(4, Math.floor(c)), q = lerp(place(k, v, way), place(k + 1, v, way), c - k)
    return (Math.min(PANELS - 1, Math.floor(u * PANELS + 1e-9)) + (way > 0 ? q : 1 - q)) / PANELS
  }
  s.sheet((i, j) => {
    const v = row(j), u = warp(i, v), p = mix(spot(FRONT, u), spot(REAR, u), v), fix = mul(sub(spot(SIDE, v), mix(spot(SIDE, 0), spot(SIDE, 1), v)), (1 - u) ** 5)
    // Every rib ends in a point.
    const point = 0.26 * (rib(u) ** 2 - 0.3) * v ** 4 * step(1, 0.93, u) * step(0, 0.08, u)
    return add(add(p, fix), [-point, 0.1 * Math.sin(Math.PI * v ** 0.8) * step(0, 0.2, u) * step(1, 0.6, u), point * 0.4 * u])
  }, (i, j) => {
    const v = row(j), u = warp(i, v)
    return lerp(0.035, lerp(0.015, 0.005, step(0, 0.35, u)), v ** 0.7) * lerp(1, 0.4, u) + 0.007 * step(0.7, 1, rib(u)) * (1 - v)
  }, (i, j) => {
    const v = row(j), u = warp(i, v)
    return pull(u, even(body[Math.round(v * 40)]), 1 - step(0, 0.12 + 0.4 * v, u))
  }, {
    nu: PANELS * 10, nv: ROWS.length - 1, matter: FILM, mirror: true,
    paint: (i, j) => {
      const r = Math.round(j * (ROWS.length - 1)), v = ROWS[r], u = warp(i, v), [c, way] = column(i), k = Math.round(c), fire = r >= TIP && r < RIM && k > (r > TIP ? 2 : 3), first = place(1, v, way), wide = Math.min(0.17 * (1 - v) + 0.01, first > 0.12 ? 1 : first * 0.7), q = place(k, v, way)
      return {
        belly: r >= RIM || (r >= TIP && k > 1) ? 1 : 0.24 * step(0.1, 0.7, v),
        pattern: r >= RIM ? 0 : Math.max(clamp(0.5 + ((wide - q) * 0.5) / Math.max(wide, first - wide)), clamp(0.5 + (0.09 - v) * 10), step(0.9, 0.97, u)),
        accent: fire ? 1 : 0,
        rough: 0.1 + 0.4 * step(0.1, 0.5, u), fine: 1,
      }
    },
  })
  const lip = curve([[0.13, 2.0, 0.08], [0.01, 2.07, 0.4], [-0.04, 2.12, 0.78], [0.11, 2.19, 1.24]]), reach = (4 * 8) / (FRONT.length - 1)
  s.sheet((u, v) => add(mix(spot(lip, u), spot(FRONT, u * reach), v), [0, 0.03 * Math.sin(Math.PI * v), 0]), (_, v) => 0.012 + 0.02 * v, (u, v) => pull(u * reach, [['chest', 1]], (1 - step(0, 0.35, u)) * (1 - v * 0.5)), {
    nu: 20, nv: 5, matter: FILM, mirror: true, paint: (_, v) => ({ belly: 0.1, accent: clamp(0.5 + (0.45 - v) * 6), rough: 0.4, fine: 1 }),
  })
  // Film takes less of the light along the edge than skin, so the finger stays black.
  grow(s, FINGER, 0.083, { matter: FILM, steps: 24, sides: 9, blunt: 0.12 })
  s.hard.at(-1)!.weights.fill([['hand', 1]])
  s.hard.at(-1)!.paint = () => ({ belly: 0.05, pattern: 1, fine: 0.8 })

  // A spur at the elbow, three claws at the wrist, talons on the feet.
  grow(s, [[-0.51, 2.06, 0.74], [-0.7, 2.13, 0.76], [-0.86, 2.27, 0.8]], 0.07, { steps: 8 })
  for (const [a, b] of [[0.07, 0.12], [0.0, 0.0], [-0.07, -0.11]]) {
    const root: V = [0.14, 2.21 + a * 0.5, 1.49 + a * 1.5]
    grow(s, [root, add(root, [0.15, 0.015, b * 0.6]), add(root, [0.25, -0.05, b])], 0.058, { matter: SKIN, blunt: 0.62, sides: 7 })
    s.hard.at(-1)!.paint = () => ({ belly: 0.4, fine: 0.8 })
    grow(s, [add(root, [0.2, -0.015, b * 0.8]), add(root, [0.33, -0.09, b * 1.2]), add(root, [0.37, -0.23, b * 1.3])], 0.04, { flat: 0.8, steps: 8, sides: 6 })
  }
  for (const [dz, l] of [[-0.075, 0.9], [-0.025, 1.1], [0.03, 1.1], [0.08, 0.9]]) {
    const root: V = [-1.86, 1.28, 0.24 + dz * 0.6], end = add(root, [-0.17 * l, -0.07 * l, dz])
    grow(s, [root, mix(root, end, 0.6), end], 0.042, { matter: SKIN, blunt: 0.75, sides: 6 })
    s.hard.at(-1)!.paint = () => ({ belly: 0.4, fine: 0.8 })
    grow(s, [mix(root, end, 0.85), add(end, [-0.1, -0.03, dz * 0.4]), add(end, [-0.14, -0.17, dz * 0.5])], 0.042, { flat: 0.7, steps: 8, sides: 6 })
  }
  s.eye([1.41, 3.395, 0.1], 0.122, [0.36, -0.02, 1])
}
export default quetz
