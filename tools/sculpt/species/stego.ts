import { add, clamp, HORN, lerp, mul, noise, step, unit, type Joint, type Species, type V } from '../kit.ts'

/** The head is sculpted level around its joint, much larger than the real one, which was as small as a dog's. */
const H = 1.35, TILT = -8, C = Math.cos((TILT * Math.PI) / 180) * H, S = Math.sin((TILT * Math.PI) / 180) * H, O: V = [1.42, 1.15, 0]
const at = (x: number, y: number, z: number): V => [O[0] + x * C - y * S, O[1] + x * S + y * C, z * H]
const back = (p: V): V => [((p[0] - O[0]) * C + (p[1] - O[1]) * S) / H ** 2, ((p[1] - O[1]) * C - (p[0] - O[0]) * S) / H ** 2, p[2] / H]
const { sin, cos, PI, abs, hypot, sqrt } = Math

/** Stegosaurus: a mountain of a back with two rows of burning plates and four spears on the tail. */
const stego: Species = s => {
  s.bone({
    hips: [-0.5, 1.4, 0], chest: [0.28, 1.15, 0], neck1: [0.82, 0.98, 0], neck2: [1.13, 1.02, 0], head: O, jaw: at(0.12, -0.1, 0),
    tail1: [-0.95, 1.31, 0], tail2: [-1.25, 1.25, 0], tail3: [-1.55, 1.25, 0], tail4: [-1.82, 1.31, 0], tail5: [-2.04, 1.39, 0],
    arm: [0.56, 0.86, 0.33], fore: [0.36, 0.5, 0.47], hand: [0.56, 0.2, 0.47],
    leg: [-0.56, 1.26, 0.31], shin: [-0.22, 0.8, 0.43], foot: [-0.6, 0.3, 0.42], toe: [-0.5, 0.08, 0.42],
  })
  s.focus = [[1.5, 0.65, 0], [2.4, 1.5, 0.3], 0.024]
  s.mouth = at(0.62, -0.15, 0)
  s.cell = 0.05
  s.budget = 8800

  // Tail, arched body and neck.
  s.tube([
    [-2.32, 1.5, 0, 0.03, 0.03, 'tail5'], [-2.08, 1.4, 0, 0.11, 0.105, 'tail5'], [-1.82, 1.31, 0, 0.175, 0.155, 'tail4'], [-1.55, 1.25, 0, 0.25, 0.215, 'tail3'], [-1.25, 1.25, 0, 0.34, 0.285, 'tail2'],
    [-0.95, 1.3, 0, 0.47, 0.39, 'tail1'], [-0.55, 1.35, 0, 0.62, 0.5, 'hips'], [-0.1, 1.28, 0, 0.65, 0.57, 'hips'], [0.32, 1.13, 0, 0.58, 0.55, 'chest'], [0.66, 1.0, 0, 0.46, 0.44, 'chest'],
    [0.93, 0.97, 0, 0.345, 0.32, 'neck1'], [1.17, 1.03, 0, 0.265, 0.24, 'neck1'], [1.36, 1.11, 0, 0.215, 0.2, 'neck2'], [1.52, 1.15, 0, 0.185, 0.175, 'head'],
  ])

  // Skull and jaw.
  const head = (rows: number[][], bone: Joint) => rows.map(([x, y, h, w]) => [...at(x, y, 0), h * H, w * H, bone] as [number, number, number, number, number, Joint])
  s.tube(head([[0.02, 0.0, 0.14, 0.14], [0.2, 0.02, 0.15, 0.15], [0.36, 0.0, 0.125, 0.115], [0.5, -0.03, 0.105, 0.088], [0.6, -0.05, 0.09, 0.075]], 'head'), { k: 0.06, box: 2.6 })
  s.tube(head([[0.08, -0.15, 0.075, 0.105], [0.28, -0.205, 0.065, 0.09], [0.46, -0.23, 0.052, 0.07], [0.58, -0.235, 0.042, 0.055]], 'jaw'), { k: 0.015, box: 2.6 })
  s.tube(head([[0.2, -0.155, 0.03, 0.045], [0.4, -0.18, 0.025, 0.04], [0.54, -0.19, 0.015, 0.025]], 'jaw'), { k: 0.02 })
  const lump = (x: number, y: number, z: number, r: V, turn: V, k = 0.05, cut = false) => s.blob(at(x, y, z), mul(r, H), 'head', { k, cut, turn: [turn[0] + TILT, turn[1], turn[2]] })
  lump(0.14, -0.07, 0.13, [0.11, 0.1, 0.05], [-15, 0, 0])
  lump(0.34, -0.045, 0.11, [0.12, 0.03, 0.03], [-10, 10, 0], 0.04)
  lump(0.315, 0.055, 0.14, [0.06, 0.045, 0.03], [0, 0, 0], 0.025, true)
  lump(0.31, 0.115, 0.115, [0.12, 0.032, 0.055], [-22, 16, 0], 0.02)
  lump(0.19, 0.12, 0.1, [0.07, 0.045, 0.05], [10, 0, 0], 0.04)
  lump(0.55, 0.005, 0.085, [0.025, 0.018, 0.025], [-20, 0, 0], 0.015, true)

  // Hind legs: long pillars with huge thighs.
  s.tube([[-0.62, 1.36, 0.26, 0.48, 0.26, 'leg'], [-0.45, 1.06, 0.38, 0.39, 0.235, 'leg'], [-0.25, 0.79, 0.44, 0.22, 0.18, 'shin'], [-0.45, 0.52, 0.43, 0.175, 0.155, 'shin'], [-0.6, 0.3, 0.42, 0.14, 0.14, 'foot'], [-0.53, 0.1, 0.42, 0.15, 0.165, 'toe']], { k: 0.045 })
  s.blob([-0.52, 0.63, 0.45], [0.13, 0.22, 0.13], 'shin', { k: 0.07, turn: [-37, 0, 0] })
  // Front legs: short and strong, elbows back.
  s.tube([[0.58, 0.97, 0.28, 0.31, 0.19, 'arm'], [0.48, 0.73, 0.42, 0.23, 0.17, 'arm'], [0.37, 0.52, 0.47, 0.165, 0.15, 'fore'], [0.48, 0.34, 0.47, 0.135, 0.13, 'fore'], [0.55, 0.2, 0.47, 0.12, 0.12, 'hand'], [0.59, 0.09, 0.47, 0.13, 0.15, 'hand']], { k: 0.045 })
  const feet: [V, Joint, number][] = [[[-0.5, 0.09, 0.42], 'toe', 0.155], [[0.6, 0.09, 0.47], 'hand', 0.14]], nails: [V, V, Joint][] = []
  for (const [foot, bone, r] of feet) for (const deg of [-42, 8, 60]) {
    const out: V = [cos((deg * PI) / 180), 0, sin((deg * PI) / 180)], tip = add(foot, mul(out, r))
    s.blob([tip[0], 0.075, tip[2]], [0.085, 0.085, 0.08], bone, { k: 0.03, turn: [0, deg, 0] })
    nails.push([tip, out, bone])
  }
  // Flat soles.
  s.tube([[-1.4, -0.3, 0, 0.3, 2, 'hips'], [1.4, -0.3, 0, 0.3, 2, 'hips']], { k: 0.02, cut: true, box: 8 })

  s.relief = p => {
    const [x, y, z] = p, neck = step(0.72, 0.9, x) * step(1.46, 1.34, x)
    const flank = step(-0.2, -0.05, x) * step(0.4, 0.2, x) * step(1.4, 1.1, y) * step(0.25, 0.4, abs(z))
    return 0.011 * sin(x * 38 + y * 12 + noise(p, 0.25) * 5) * neck + 0.012 * sin(x * 22 + y * 9 + noise(p, 0.3) * 4) * flank + (noise(p, 0.15) - 0.5) * 0.022 * step(1.45, 1.25, x)
  }

  s.paint = (p, n) => {
    const [x, y, z] = p, [hx, hy] = back(p), face = step(1.38, 1.58, x), wide = abs(z) / H
    const spine = x > 0.9 ? 1.06 : x > -0.5 ? 1.4 - (x + 0.5) * 0.24 : 1.4 - step(-0.5, -1.3, x) * 0.13 + step(-1.6, -2.3, x) * 0.2
    const limb = Math.max(step(0.9, 0.68, y) * step(0.2, 0.32, abs(z)), step(0.42, 0.34, y))
    const under = clamp(0.38 - (y - spine) * 0.85 - n[1] * 0.26), body = under * (1 - limb) + limb * (0.4 - 0.12 * n[2] * Math.sign(z) + 0.1 * noise(p, 0.2))
    // Dark flames that run down from the plates and end in a point.
    const beat = x * 2.9 + (noise(p, 0.35) - 0.5) * 0.9, ring = y * 5.2 + (noise(p, 0.3) - 0.5) * 1.2 + x
    const flame = 0.3 - abs(beat - Math.floor(beat) - 0.5) - 0.36 * step(0.05, 0.62, under), hoop = 0.2 - abs(ring - Math.floor(ring) - 0.5) - 0.5 * step(0.5, 0.62, body)
    const mask = clamp(0.5 + (0.088 - hypot(hx - 0.32, (hy - 0.055) * 1.2)) * 13) * step(0.06, 0.1, wide)
    const deep = 0.062 - 0.02 * step(0.25, 0.55, hx), gums = Math.max(step(-0.5, -0.75, n[1]) * step(-0.17, -0.15, hy), step(0.4, 0.6, n[1]), step(deep + 0.01, deep - 0.01, wide))
    return {
      belly: lerp(body, clamp(0.4 - hy * 2.4 - n[1] * 0.2), face),
      pattern: face > 0.5 ? mask : clamp(0.5 + lerp(flame, hoop, limb) * 2.4) * step(0.22, 0.32, y),
      accent: face * step(0.03, 0.07, hy) * step(0.36, 0.42, hx),
      mouth: gums * step(0.12, 0.17, hx) * step(-0.24, -0.22, hy) * step(-0.07, -0.09, hy) * step(0.12, 0.1, wide),
      rough: 1.2 - face * 0.35,
      fine: clamp(0.08 + step(0.55, 0.85, body) * 0.6 + face * 0.6 + step(0.45, 0.2, y) * 0.3),
    }
  }

  // Plates: two rows, one a step behind the other, largest over the hips.
  const size = (x: number) => (x > -0.45 ? lerp(0.2, 1, step(1.45, -0.45, x)) : lerp(1, 0.24, step(-0.45, -1.95, x))), broad = (x: number) => 0.42 * size(x) ** 0.85
  for (let i = 0, x = 1.27; x > -1.98; i++, x -= broad(x - broad(x) / 2)) {
    const side = i % 2 ? 1 : -1, much = size(x), high = 0.98 * much, z = 0.1 * side * sqrt(much), root = s.hit([x, 3, z], [x, 1, z]), n = s.normal([root[0], root[1], 0])
    const up = unit([n[0] - 0.12, n[1], side * 0.2]), along = unit([n[1], -n[0], side * 0.14]), bones = s.weigh(root)
    const outline = (v: number) => (v < 0.36 ? lerp(0.62, 1, sin((v / 0.36) * PI * 0.5)) : (1 - ((v - 0.36) / 0.64) ** 1.2) ** 0.95)
    const nu = much > 0.6 ? 10 : 8, nv = much > 0.6 ? 13 : 9
    s.sheet((u, v) => {
      const w = (u - 0.5) * 2
      return add(root, add(mul(up, v * (high + 0.1) - 0.1), mul(along, w * broad(x) * outline(v) - 0.1 * high * v * v)))
    }, (u, v) => (0.02 + 0.04 * (1 - v)) * sqrt(much) * sqrt(1 - (2 * u - 1) ** 4) * sqrt(1 - v ** 6), () => bones, {
      nu, nv,
      paint: (u, v) => {
        const w = abs(u - 0.5) * 2, edge = 1 - (1 - w ** 2.2) * (1 - v ** 2.5), rays = 0.09 * sin(Math.atan2((u - 0.5) * 2, v + 0.15) * 15)
        return { belly: step(0.7, 0.85, edge), accent: step(0.28, 0.5, edge + rays + (v - 0.5) * 0.35) * (1 - 0.8 * step(0.78, 0.97, edge)), fine: 0.35, rough: 1.1 }
      },
    })
  }

  // Four spears on the tail.
  s.spike([[-1.96, 1.38, 0.03], [-2.04, 1.64, 0.34], [-2.18, 2.0, 0.76]], 0.1, 'tail5', { sides: 12, steps: 10, power: 1.3 })
  s.spike([[-2.18, 1.45, 0.02], [-2.42, 1.62, 0.3], [-2.76, 1.88, 0.64]], 0.094, 'tail5', { sides: 12, steps: 10, power: 1.3 })
  // Beak.
  s.spike([at(0.53, -0.05, 0), at(0.655, -0.06, 0), at(0.735, -0.1, 0), at(0.76, -0.17, 0)], 0.094 * H, 'head', { sides: 16, steps: 10, mirror: false, flat: 0.7, power: 1.6 })
  s.spike([at(0.5, -0.228, 0), at(0.65, -0.228, 0), at(0.72, -0.188, 0)], 0.046 * H, 'jaw', { sides: 14, steps: 7, mirror: false, flat: 1.15, power: 2.2 })
  // Hoofs: a bent shell over the end of each toe.
  for (const [p, out, bone] of nails) s.sheet((u, v) => {
    const side = (u - 0.5) * 2, w = 0.08 * sqrt(1 - (1 - v) ** 2 * 0.75) * side, far = 0.072 + 0.032 * v - 0.036 * side * side
    return [p[0] + out[0] * far - out[2] * w, 0.12 - 0.113 * v, p[2] + out[2] * far + out[0] * w]
  }, () => 0.018, bone, { nu: 6, nv: 3, matter: HORN, mirror: true, paint: (_, v) => ({ belly: 0.2 + v * 0.6 }) })
  s.eye(at(0.32, 0.055, 0.1), 0.05 * H, [0.45, 0, 1])
}
export default stego
