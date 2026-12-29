import type { Bone } from './bones.ts'

export type Stance = 'biped' | 'quad' | 'fly' | 'swim'
/** Everything a body does at one moment. Angles are radians around x (roll), y (yaw), z (nose up). */
export interface Pose {
  /** the whole animal: height of a jump, share of the way to the enemy, turn, lean, stretch (1 = none) */
  up: number
  dash: number
  yaw: number
  lean: number
  stretch: number
  /** the hips over the planted feet */
  dip: number
  shift: number
  pitch: number
  /** lifts one foot: + left, - right */
  step: number
  /** 0 shut, 1 wide open */
  jaw: number
  blink: number
  turn: Partial<Record<Bone, [number, number, number]>>
}
/** How long each act takes, in seconds. */
export const ACTS = { roar: 1.8, hop: 1.35, bite: 1.15, tail: 1.25, horn: 1.3, claw: 1.15, kick: 1.15, dive: 1.4, gust: 1.6, stomp: 1.3, hit: 0.75, faint: 1.6 } as const
export type Act = keyof typeof ACTS

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
/** 0 before a, up to 1 at b, stays until c, back to 0 at d */
const swell = (t: number, a: number, b: number, c: number, d: number) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)))
const { sin, cos, PI, max, abs } = Math

/** The moment an attack lands, as a share of its time. */
export const LANDS = 0.52

export function pose(stance: Stance, clock: number, act?: Act, seconds = 0): Pose {
  const p: Pose = { up: 0, dash: 0, yaw: 0, lean: 0, stretch: 1, dip: 0, shift: 0, pitch: 0, step: 0, jaw: 0, blink: 0, turn: {} }
  const turn = (bone: Bone, x: number, y: number, z: number) => {
    const old = p.turn[bone] ?? [0, 0, 0]
    p.turn[bone] = [old[0] + x, old[1] + y, old[2] + z]
  }
  const tail = (y: number, z: number, wave = 0) => {
    for (let i = 1; i <= 5; i++) turn(`tail${i}` as Bone, 0, y + wave * sin(clock * 1.5 - i * 0.75), z)
  }
  const both = (bone: 'arm' | 'fore' | 'hand' | 'leg' | 'shin' | 'foot', x: number, y: number, z: number) => {
    turn(`${bone}L`, -x, y, z)
    turn(`${bone}R`, x, -y, z)
  }

  // Waiting: breath, a slow look around, a swaying tail, a blink now and then.
  const breath = sin(clock * 1.9), look = sin(clock * 0.45) * sin(clock * 0.27 + 1)
  turn('chest', 0, 0, breath * 0.012)
  turn('neck1', 0, look * 0.1, breath * 0.022)
  turn('neck2', 0, look * 0.12, -breath * 0.012)
  turn('head', 0, look * 0.14, -breath * 0.02 + look * 0.03)
  tail(0, sin(clock * 0.95) * 0.012, 0.055)
  p.dip = breath * 0.008
  p.jaw = 0.1 + 0.05 * max(0, breath)
  const lid = (clock % 3.7) / 0.16
  p.blink = lid < 1 ? sin(lid * PI) : 0
  if (stance === 'biped') both('arm', 0, 0, sin(clock * 1.9 + 0.8) * 0.06), both('fore', 0, 0, sin(clock * 1.9) * 0.07)
  if (stance === 'fly') {
    const beat = clock * 4.2
    // High enough for the lower wing.
    p.up += 0.34 + sin(beat - 1.1) * 0.05
    // Banking, so that the wings are seen from above and not from the edge.
    p.lean = 0.46 + sin(clock * 0.8) * 0.1
    both('arm', sin(beat) * 0.34 + 0.08, 0, 0)
    both('fore', sin(beat - 0.7) * 0.26 + 0.05, 0, 0)
    both('hand', sin(beat - 1.3) * 0.32 + 0.03, 0, 0)
    both('leg', 0, 0, sin(beat) * 0.06)
  }
  if (stance === 'swim') {
    p.up += 0.3 + sin(clock * 1.4) * 0.06
    p.pitch += sin(clock * 1.4 + 1) * 0.04
    tail(0, 0, 0.13)
    both('arm', sin(clock * 1.9) * 0.22, sin(clock * 1.9 + 1) * 0.16, 0)
    both('leg', sin(clock * 1.9 + 2) * 0.2, 0, 0)
  }
  if (!act) return p

  const t = seconds / ACTS[act]
  if (act === 'roar') {
    const wind = swell(t, 0, 0.18, 0.2, 0.32), cry = swell(t, 0.2, 0.32, 0.78, 1), shake = cry * sin(seconds * 34)
    p.shift = -0.06 * wind + 0.08 * cry
    p.dip += -0.07 * wind + 0.02 * cry
    p.pitch += 0.13 * cry - 0.08 * wind
    p.jaw = max(p.jaw * (1 - cry), cry)
    p.blink = max(p.blink, 0.2 * cry)
    turn('neck1', 0, 0, -0.2 * wind + 0.16 * cry)
    turn('neck2', 0, 0, -0.15 * wind + 0.12 * cry)
    turn('head', shake * 0.03, shake * 0.035, 0.12 * wind + 0.1 * cry)
    tail(0, 0.05 * cry, 0.05 * cry)
    if (stance === 'biped') both('arm', 0.25 * cry, 0, 0.35 * cry), both('fore', 0, 0, 0.3 * cry)
    if (stance === 'fly') both('arm', 0.3 * cry, 0, 0)
  } else if (act === 'hop') {
    // Two jumps of joy.
    const beat = (t * 2) % 1, high = t < 1 ? max(0, sin((beat - 0.22) * (PI / 0.6))) * (beat > 0.22 && beat < 0.82 ? 1 : 0) : 0
    const crouch = swell(beat, 0, 0.12, 0.14, 0.24) + swell(beat, 0.8, 0.88, 0.9, 1)
    p.up += high * (t < 0.5 ? 0.42 : 0.3)
    p.dip -= crouch * 0.13
    p.stretch = 1 + high * 0.05 - crouch * 0.05
    p.pitch += high * 0.1
    p.jaw = max(p.jaw, 0.65 * swell(t, 0.05, 0.2, 0.8, 1))
    p.blink = max(p.blink, high * 0.3)
    turn('neck1', 0, 0, high * 0.12 - crouch * 0.1)
    turn('head', 0, sin(t * PI * 4) * 0.12, high * 0.12)
    tail(sin(t * PI * 6) * 0.1, high * 0.06)
    if (stance === 'biped' || stance === 'fly') both('arm', high * 0.5, 0, high * 0.5 + crouch * 0.4)
    if (stance === 'swim') p.lean += PI * 2 * smooth(t)
  } else if (act === 'hit') {
    const back = swell(t, 0, 0.18, 0.3, 1)
    p.dash = -0.16 * back
    p.pitch += 0.16 * back
    p.dip -= 0.05 * back
    p.blink = back
    p.jaw = max(p.jaw, 0.5 * back)
    turn('neck1', 0, 0, 0.2 * back)
    turn('head', 0, sin(seconds * 26) * 0.12 * back, 0.1 * back)
  } else if (act === 'faint') {
    // A low head and long claws must not sink into the ground.
    const fall = smooth(t / 0.55), low = stance === 'biped' ? 0.72 : 0.35
    if (stance === 'biped') both('arm', 0.2 * fall, 0, 1.1 * fall), both('fore', 0, 0, 0.8 * fall)
    if (stance === 'fly' || stance === 'swim') p.up -= 0.12 * fall
    p.dip -= 0.2 * low * fall
    p.pitch -= 0.12 * low * fall
    p.blink = max(p.blink, fall)
    p.jaw = max(p.jaw * (1 - fall), 0.35 * fall)
    turn('neck1', 0, 0, -0.35 * low * fall)
    turn('neck2', 0, 0, -0.2 * low * fall)
    turn('head', 0.2 * fall, 0, -0.1 * low * fall)
    tail(0, -0.05 * fall)
    p.lean += 0.12 * fall
  } else if (act === 'gust') {
    // Three mighty wing beats on the spot.
    const on = swell(t, 0, 0.14, 0.72, 1), beat = (t * 3.6 - 0.1) * PI * 2
    p.up += (0.16 + 0.08 * sin(beat - 1.2)) * on
    p.pitch += 0.4 * on
    p.lean *= 1 - 0.8 * on
    p.jaw = max(p.jaw, 0.8 * on)
    both('arm', 0.62 * sin(beat) * on, 0, 0)
    both('fore', 0.5 * sin(beat - 0.7) * on, 0, 0)
    both('hand', 0.5 * sin(beat - 1.3) * on, 0, 0)
    turn('neck1', 0, 0, -0.3 * on)
  } else {
    // Attacks: wind up, rush, strike at LANDS, come back.
    const wind = swell(t, 0, 0.2, 0.26, 0.4), rush = swell(t, 0.26, 0.48, 0.62, 0.95), strike = swell(t, 0.4, LANDS, 0.62, 0.85)
    p.dash = rush - 0.1 * wind
    p.dip -= 0.09 * wind
    p.up += (stance === 'fly' ? 0.35 * wind - 0.1 * strike : 0.16 * sin(PI * smooth((t - 0.26) / 0.24)) * (t > 0.26 && t < 0.5 ? 1 : 0)) + 0.1 * sin(PI * smooth((t - 0.64) / 0.3)) * (t > 0.64 && t < 0.94 ? 1 : 0)
    p.jaw = max(p.jaw * (1 - rush), 0.35 * rush)
    if (act === 'bite') {
      p.pitch += 0.14 * wind - 0.05 * strike
      p.jaw = max(p.jaw, swell(t, 0.24, 0.42, LANDS - 0.05, LANDS + 0.02)) * (1 - 0.95 * swell(t, LANDS, LANDS + 0.02, 0.66, 0.8))
      turn('neck1', 0, 0, 0.3 * wind - 0.12 * strike)
      turn('neck2', 0, 0, 0.2 * wind - 0.05 * strike)
      turn('head', sin(seconds * 40) * 0.1 * swell(t, LANDS, 0.56, 0.62, 0.7), 0, 0.25 * wind + 0.12 * strike)
    } else if (act === 'claw') {
      p.pitch += stance === 'quad' ? 0.35 * wind : 0.3 * wind + 0.18 * strike
      p.jaw = max(p.jaw, 0.8 * strike)
      both('arm', 0.4 * wind + 0.2 * strike, 0, 1.4 * wind - 0.5 * strike)
      both('fore', 0, 0, 0.7 * wind + 0.5 * strike)
      turn('neck1', 0, 0, 0.15 * wind)
    } else if (act === 'kick') {
      // Both big claws first: the body leans back and one foot flies out.
      p.pitch += 0.36 * strike - 0.06 * wind
      p.up += 0.2 * strike
      p.jaw = max(p.jaw, 0.8 * strike)
      both('arm', 0.5 * strike, 0, 0.5 * strike)
      turn('neck1', 0, 0, -0.25 * strike)
    } else if (act === 'horn') {
      // Head down until it hits, then a toss upwards.
      const toss = swell(t, LANDS - 0.02, 0.62, 0.68, 0.88)
      p.pitch += 0.16 * toss - 0.12 * wind - 0.05 * rush
      turn('neck1', 0, 0, -0.1 * wind - 0.32 * rush + 0.62 * toss)
      turn('neck2', 0, 0, -0.12 * wind - 0.15 * rush + 0.3 * toss)
      turn('head', 0, 0, -0.1 * rush + 0.25 * toss)
    } else if (act === 'tail') {
      const spin = smooth((t - 0.3) / 0.45)
      p.yaw = -0.35 * wind + PI * 2 * spin
      p.pitch -= 0.05 * strike
      tail(0.16 * wind - 0.22 * swell(t, 0.34, 0.48, 0.6, 0.85), 0.03 * strike)
    } else if (act === 'dive') {
      p.pitch += 0.3 * wind - 0.4 * strike
      p.jaw = max(p.jaw, 0.8 * swell(t, 0.3, 0.44, LANDS, 0.6))
      both('arm', 0.5 * wind - 0.35 * strike, 0, 0)
      tail(0, -0.05 * strike)
      if (stance === 'swim') p.up += 0.35 * wind + 0.4 * sin(PI * smooth((t - 0.2) / 0.5)) * (t > 0.2 && t < 0.7 ? 1 : 0)
    } else if (act === 'stomp') {
      p.pitch += 0.34 * swell(t, 0.05, 0.38, 0.42, LANDS) - 0.08 * strike
      p.up += 0.12 * swell(t, 0.1, 0.36, 0.4, LANDS)
      p.dip -= 0.06 * strike
      turn('neck1', 0, 0, 0.18 * swell(t, 0.05, 0.38, 0.42, LANDS) - 0.1 * strike)
    }
    if (stance === 'biped') p.step = cos(seconds * 16) * rush * (1 - strike) * (abs(rush) > 0.02 ? 1 : 0) + (act === 'kick' ? 2.6 * strike : 0)
  }
  return p
}
