import type { Voice } from './dino/species.ts'

/** Every sound but the music is made here from waves and noise. Each function starts at `t` in any audio context, so tests can render them. */
export interface Out { ctx: BaseAudioContext; to: AudioNode; noise: AudioBuffer }

/** A volume that jumps up and dies away: [seconds from the start, volume], ... */
function shape(o: Out, t: number, points: [number, number][]): GainNode {
  const gain = o.ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  for (const [at, v] of points) gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, v), t + at)
  gain.connect(o.to)
  return gain
}
function tone(o: Out, t: number, type: OscillatorType, from: number, to: number, seconds: number, volume: number, attack = 0.006): void {
  const wave = o.ctx.createOscillator()
  wave.type = type
  wave.frequency.setValueAtTime(from, t)
  wave.frequency.exponentialRampToValueAtTime(to, t + seconds)
  wave.connect(shape(o, t, [[attack, volume], [seconds, 0.0001]]))
  wave.start(t)
  wave.stop(t + seconds + 0.05)
}
function hiss(o: Out, t: number, kind: BiquadFilterType, from: number, to: number, seconds: number, volume: number, q = 1, attack = 0.004): void {
  const source = o.ctx.createBufferSource(), filter = o.ctx.createBiquadFilter()
  source.buffer = o.noise
  source.loop = true
  filter.type = kind
  filter.Q.value = q
  filter.frequency.setValueAtTime(from, t)
  filter.frequency.exponentialRampToValueAtTime(to, t + seconds)
  source.connect(filter).connect(shape(o, t, [[attack, volume], [seconds, 0.0001]]))
  source.start(t, Math.random())
  source.stop(t + seconds + 0.05)
}
/** One clear note of a toy bell. */
const bell = (o: Out, t: number, f: number, seconds = 0.7, volume = 0.22) => {
  tone(o, t, 'sine', f, f, seconds, volume)
  tone(o, t, 'sine', f * 2.76, f * 2.76, seconds * 0.35, volume * 0.3)
  tone(o, t, 'triangle', f * 2, f * 2, seconds * 0.5, volume * 0.25)
}
/** One brass note: bright at the start, then rounder. */
function brass(o: Out, t: number, f: number, seconds: number, volume = 0.12): void {
  const filter = o.ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(f * 1.5, t)
  filter.frequency.linearRampToValueAtTime(f * 7, t + 0.05)
  filter.frequency.exponentialRampToValueAtTime(f * 3, t + seconds)
  filter.connect(shape(o, t, [[0.03, volume], [seconds * 0.8, volume * 0.7], [seconds, 0.0001]]))
  for (const shift of [-6, 5]) {
    const wave = o.ctx.createOscillator()
    wave.type = 'sawtooth'
    wave.frequency.value = f
    wave.detune.value = shift
    wave.connect(filter)
    wave.start(t)
    wave.stop(t + seconds + 0.05)
  }
}
const note = (n: number) => 440 * 2 ** ((n - 69) / 12)

export const SOUNDS = {
  tap: (o: Out, t: number) => tone(o, t, 'triangle', 520, 700, 0.1, 0.45),
  /** counting eggs: each one a step higher */
  count: (o: Out, t: number, n = 1) => bell(o, t, note(71 + [0, 2, 4, 5, 7, 9, 11, 12, 14, 16][(n - 1) % 10]), 0.35, 0.32),
  /** ピンポン♪ */
  right: (o: Out, t: number) => (bell(o, t, note(88), 0.5), bell(o, t + 0.16, note(84), 0.9)),
  /** soft and friendly, no buzzer */
  wrong: (o: Out, t: number) => (tone(o, t, 'sine', 330, 262, 0.2, 0.22, 0.02), tone(o, t + 0.17, 'sine', 277, 208, 0.3, 0.2, 0.02)),
  hint: (o: Out, t: number) => [76, 79, 83, 88].forEach((n, i) => bell(o, t + i * 0.07, note(n), 0.4, 0.12)),
  /** ビシッ */
  crack: (o: Out, t: number, n = 1) => {
    hiss(o, t, 'highpass', 2400, 900, 0.07, 0.55)
    for (let i = 0; i < 3 + n; i++) hiss(o, t + 0.02 + i * 0.028 + Math.random() * 0.015, 'bandpass', 2600 - i * 190, 1400, 0.045, 0.42, 3)
    tone(o, t, 'triangle', 210, 70, 0.2, 0.4)
    tone(o, t + 0.05, 'sine', 300 + n * 70, 700 + n * 160, 0.4, 0.08, 0.1)
  },
  /** パカッ */
  open: (o: Out, t: number) => {
    hiss(o, t, 'highpass', 1200, 400, 0.25, 0.6)
    hiss(o, t, 'lowpass', 900, 120, 0.6, 0.7)
    tone(o, t, 'triangle', 420, 90, 0.3, 0.5)
    for (let i = 0; i < 9; i++) hiss(o, t + 0.06 + Math.random() * 0.35, 'bandpass', 1500 + Math.random() * 2500, 1200, 0.05, 0.22, 4)
  },
  fanfare: (o: Out, t: number) => {
    const line: [number, number, number][] = [[67, 0, 0.13], [67, 0.14, 0.13], [67, 0.28, 0.13], [72, 0.42, 0.42], [70, 0.86, 0.2], [72, 1.08, 0.2], [76, 1.3, 1.1]]
    for (const [n, at, long] of line) for (const [step, v] of [[0, 0.12], [-5, 0.06], [-12, 0.07]]) brass(o, t + at, note(n + step), long, v)
    for (const at of [0, 0.42, 1.3]) tone(o, t + at, 'sine', 110, 55, 0.35, 0.4)
    ;[84, 88, 91, 96, 100].forEach((n, i) => bell(o, t + 1.35 + i * 0.08, note(n), 0.9, 0.1))
  },
  sparkle: (o: Out, t: number) => [91, 95, 98, 103, 107, 110].forEach((n, i) => bell(o, t + i * 0.06, note(n), 0.8, 0.09)),
  whoosh: (o: Out, t: number) => hiss(o, t, 'bandpass', 400, 1800, 0.32, 0.4, 1.4, 0.16),
  hit: (o: Out, t: number) => {
    tone(o, t, 'sine', 170, 42, 0.38, 0.9)
    tone(o, t, 'square', 240, 60, 0.12, 0.16)
    hiss(o, t, 'lowpass', 3800, 300, 0.24, 0.7)
    hiss(o, t, 'highpass', 3000, 5000, 0.06, 0.3)
  },
  stomp: (o: Out, t: number) => (tone(o, t, 'sine', 120, 34, 0.45, 0.9), hiss(o, t, 'lowpass', 500, 90, 0.35, 0.6)),
  /** the boss falls apart */
  boom: (o: Out, t: number) => {
    tone(o, t, 'sine', 130, 26, 1.4, 1)
    hiss(o, t, 'lowpass', 2600, 70, 1.6, 0.95)
    for (let i = 0; i < 8; i++) hiss(o, t + 0.1 + Math.random() * 0.8, 'bandpass', 500 + Math.random() * 1500, 300, 0.12, 0.3, 2)
  },
  /** ゴゴゴ…: power gathers before a great attack */
  charge: (o: Out, t: number) => {
    tone(o, t, 'sawtooth', 70, 420, 0.75, 0.1, 0.5)
    tone(o, t, 'sine', 140, 1250, 0.78, 0.2, 0.55)
    hiss(o, t, 'bandpass', 260, 3400, 0.8, 0.4, 2, 0.6)
    ;[72, 76, 79, 84, 88, 91].forEach((n, i) => bell(o, t + 0.1 + i * 0.1, note(n), 0.3, 0.05 + i * 0.012))
  },
  /** バリバリドーン！ */
  bolt: (o: Out, t: number) => {
    hiss(o, t, 'highpass', 5200, 1200, 0.16, 0.8)
    for (let i = 0; i < 7; i++) hiss(o, t + 0.03 + i * 0.045 + Math.random() * 0.02, 'bandpass', 3600 - i * 330, 900, 0.07, 0.5, 2)
    tone(o, t, 'square', 900, 60, 0.22, 0.12)
    tone(o, t + 0.04, 'sine', 120, 28, 1.3, 0.9)
    hiss(o, t + 0.04, 'lowpass', 1500, 70, 1.7, 0.8)
  },
  /** ヒュー… ドカーン！ It strikes a quarter of a second after it was called. */
  meteor: (o: Out, t: number) => {
    tone(o, t, 'sine', 1500, 260, 0.28, 0.16, 0.05)
    hiss(o, t, 'bandpass', 2600, 500, 0.3, 0.4, 1.5, 0.1)
    for (const [at, v] of [[0.26, 1], [0.36, 0.5], [0.46, 0.6]]) tone(o, t + at, 'sine', 150, 28, 0.9, 0.85 * v), hiss(o, t + at, 'lowpass', 2200, 80, 1.1, 0.75 * v)
  },
  /** ビィィーム！ */
  beam: (o: Out, t: number) => {
    tone(o, t, 'sawtooth', 1300, 240, 0.75, 0.13)
    tone(o, t, 'square', 660, 130, 0.75, 0.09)
    tone(o, t, 'sine', 2100, 520, 0.8, 0.15)
    hiss(o, t, 'bandpass', 4200, 1100, 0.8, 0.45, 1.2)
    tone(o, t + 0.05, 'sine', 100, 34, 0.9, 0.7)
  },
  /** a reward of the battles: a march for a king */
  glory: (o: Out, t: number) => {
    const line: [number, number, number][] = [[60, 0, 0.16], [64, 0.17, 0.16], [67, 0.34, 0.16], [72, 0.51, 0.5], [69, 1.04, 0.24], [71, 1.3, 0.24], [72, 1.56, 1.2]]
    for (const [n, at, long] of line) for (const [step, v] of [[0, 0.12], [-8, 0.07], [-12, 0.08], [7, 0.04]]) brass(o, t + at, note(n + step), long, v)
    for (const at of [0, 0.51, 1.04, 1.56]) tone(o, t + at, 'sine', 100, 46, 0.4, 0.45), hiss(o, t + at, 'highpass', 5000, 3500, at > 1.5 ? 1 : 0.25, 0.14)
    ;[84, 88, 91, 96, 100, 103].forEach((n, i) => bell(o, t + 1.6 + i * 0.09, note(n), 0.9, 0.1))
  },
  medal: (o: Out, t: number) => [79, 84, 88, 91, 96].forEach((n, i) => bell(o, t + i * 0.1, note(n), 0.9, 0.16)),
}
export type Sound = keyof typeof SOUNDS

let drive: Float32Array<ArrayBuffer> | undefined
/** ガオーッ: rough waves through a throat that opens and shuts. */
export function cry(o: Out, t: number, { kind, pitch, seconds }: Voice): void {
  const { ctx } = o, end = t + seconds
  const base = { roar: 82, screech: 520, horn: 118, song: 150 }[kind] * pitch, rough = { roar: 1, screech: 0.55, horn: 0.35, song: 0.12 }[kind]
  const volume = { roar: 0.62, screech: 0.3, horn: 0.5, song: 0.42 }[kind]
  const loud = shape(o, t, [[0.09, volume], [seconds * 0.55, volume * 0.85], [seconds, 0.0001]])
  // The throat: three resonances that rise when the mouth opens.
  const throat = ctx.createGain(), bend = ctx.createWaveShaper()
  bend.curve = drive ??= Float32Array.from({ length: 257 }, (_, i) => Math.tanh(((i - 128) / 128) * 3.2))
  throat.connect(bend)
  const spots = kind === 'screech' ? [[1100, 1.6], [2300, 0.9], [3600, 0.5]] : kind === 'song' ? [[420, 1.5], [900, 0.6], [1900, 0.16]] : [[330 * pitch ** 0.4, 1.7], [820 * pitch ** 0.4, 1.1], [1900, 0.45]]
  for (const [f, v] of spots) {
    const band = ctx.createBiquadFilter(), gain = ctx.createGain()
    band.type = 'bandpass'
    band.Q.value = 2.2
    band.frequency.setValueAtTime(f * 0.6, t)
    band.frequency.exponentialRampToValueAtTime(f * 1.35, t + seconds * 0.3)
    band.frequency.exponentialRampToValueAtTime(f * 0.55, end)
    gain.gain.value = v
    bend.connect(band).connect(gain).connect(loud)
  }
  // The voice slides up and falls, and trembles with noise.
  const glide = (p: AudioParam, f: number) => {
    p.setValueAtTime(f * 0.72, t)
    p.exponentialRampToValueAtTime(f * (kind === 'song' ? 1.35 : 1.22), t + seconds * 0.24)
    if (kind === 'song') p.exponentialRampToValueAtTime(f * 0.95, t + seconds * 0.5), p.exponentialRampToValueAtTime(f * 1.5, t + seconds * 0.72)
    p.exponentialRampToValueAtTime(f * 0.58, end)
  }
  const shake = ctx.createBufferSource(), slow = ctx.createBiquadFilter(), depth = ctx.createGain()
  shake.buffer = o.noise
  shake.loop = true
  slow.type = 'lowpass'
  slow.frequency.value = kind === 'screech' ? 70 : 38
  depth.gain.value = base * 2.4 * rough
  shake.connect(slow).connect(depth)
  for (const [ratio, v, type] of [[1, 0.5, 'sawtooth'], [1.007, 0.35, 'sawtooth'], [0.5, 0.42 * rough, 'square'], [2.02, 0.2, 'triangle']] as [number, number, OscillatorType][]) {
    const wave = ctx.createOscillator(), gain = ctx.createGain()
    wave.type = type
    glide(wave.frequency, base * ratio)
    depth.connect(wave.frequency)
    gain.gain.value = v
    wave.connect(gain).connect(throat)
    wave.start(t)
    wave.stop(end + 0.05)
  }
  // Breath, chopped by the growl.
  const breath = ctx.createBufferSource(), chop = ctx.createGain(), beat = ctx.createOscillator(), beatDepth = ctx.createGain()
  breath.buffer = o.noise
  breath.loop = true
  chop.gain.value = 0.42 * rough
  beat.frequency.value = kind === 'screech' ? 46 : 27
  beatDepth.gain.value = 0.3 * rough
  beat.connect(beatDepth).connect(chop.gain)
  breath.connect(chop).connect(throat)
  for (const source of [shake, breath, beat]) source.start(t), source.stop(end + 0.05)
}

export function makeOut(ctx: BaseAudioContext): Out {
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  // Dry sound, a little echo of the valley, and a limit so that nothing gets too loud for small ears.
  const to = ctx.createGain(), limit = ctx.createDynamicsCompressor(), room = ctx.createConvolver(), wet = ctx.createGain()
  const echo = ctx.createBuffer(2, ctx.sampleRate * 1.1, ctx.sampleRate)
  for (const side of [0, 1]) {
    const wave = echo.getChannelData(side)
    for (let i = 0; i < wave.length; i++) wave[i] = (Math.random() * 2 - 1) * (1 - i / wave.length) ** 4
  }
  room.buffer = echo
  wet.gain.value = 0.16
  to.gain.value = 0.62
  limit.threshold.value = -14
  limit.ratio.value = 12
  to.connect(limit)
  to.connect(room).connect(wet).connect(limit)
  limit.connect(ctx.destination)
  return { ctx, to, noise }
}

let out: Out | undefined, muted = false, away = false
/** Browsers let a page make sound only after a touch. Called on each one, because a phone call may have stopped it. */
export function wake(): void {
  if (muted || away) return
  try {
    out ??= makeOut(new AudioContext())
    void (out.ctx as AudioContext).resume().catch(() => {})
    void tune()
  } catch {
    // No sound card: the game goes on in silence.
  }
}
export function setMuted(on: boolean): void {
  muted = on
  if (!on) return wake()
  // Only stopped, it would play the rest of the old sounds later.
  void (out?.ctx as AudioContext | undefined)?.close()
  out = playing = undefined
}
/** Another app is in front: nothing sounds behind it, and the music goes on where it was afterwards. */
export function leave(on: boolean): void {
  away = on
  if (on) void (out?.ctx as AudioContext | undefined)?.suspend().catch(() => {})
  else if (out) wake()
}

/** How loud the music is: every cry has to be heard over it. */
const QUIET = 0.3
/** One song has taken over from the other after three times this long, in seconds. */
const GLIDE = 0.16
let music = true, song = ''
let loaded: { song: string; wave: Promise<AudioBuffer> } | undefined, playing: { song: string; source: AudioBufferSourceNode; gain: AudioParam } | undefined
/** The address of the song for this screen. The same one simply goes on. */
export function sing(address: string): void {
  song = address
  void tune()
}
export function setMusic(on: boolean): void {
  music = on
  void tune()
}
/** Not with the context that plays: it may be closed before the song is ready. */
const fetchSong = async (address: string, rate: number) => new OfflineAudioContext(2, 1, rate).decodeAudioData(await (await fetch(address)).arrayBuffer())
/** Brings the music in line with what is wanted. The old song goes on until the new one is there. */
async function tune(): Promise<void> {
  const o = out, want = music ? song : ''
  if (!o || want === (playing?.song ?? '')) return
  let wave: AudioBuffer | undefined
  if (want) {
    // Only one is kept: a minute of music takes 23 MB.
    if (loaded?.song !== want) loaded = { song: want, wave: fetchSong(want, o.ctx.sampleRate) }
    const mine = loaded
    try {
      wave = await mine.wave
    } catch {
      // The next touch tries again.
      if (loaded === mine) loaded = undefined
      return
    }
    if (o !== out || want !== (music ? song : '') || want === playing?.song) return
  }
  const t = o.ctx.currentTime
  playing?.gain.setTargetAtTime(0, t, GLIDE)
  playing?.source.stop(t + 1)
  playing = undefined
  if (!wave) return
  const source = o.ctx.createBufferSource(), volume = o.ctx.createGain(), { gain } = volume
  // Past the echo and the limit of the other sounds, which would press it down with each blow.
  source.connect(volume).connect(o.ctx.destination)
  source.buffer = wave
  source.loop = true
  gain.setValueAtTime(0, t)
  gain.setTargetAtTime(QUIET, t, GLIDE)
  source.start(t)
  playing = { song: want, source, gain }
}

/** While the page is hidden or a phone call holds the sound, its clock stands still: all that is played would come at once afterwards. */
const heard = (o: Out | undefined): o is Out => !muted && !away && !!o && o.ctx.state !== 'interrupted'
export function play(name: Sound, delay = 0, n?: number): void {
  if (heard(out)) SOUNDS[name](out, out.ctx.currentTime + 0.01 + delay, n)
}
export function roar(voice: Voice, delay = 0): void {
  if (heard(out)) cry(out, out.ctx.currentTime + 0.01 + delay, voice)
}
