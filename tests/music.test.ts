import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { fresh, read } from '../src/core/save.ts'
import { leave, play, setMusic, setMuted, sing, wake } from '../src/sound.ts'

/** A context that only notes what the music does. Every other part of it takes any call. */
interface Song { name: string; loop: boolean; goal: number; ends: number; on: Context; fades: number[][] }
const contexts: Context[] = [], songs: Song[] = [], fetched: string[] = []
let online = true, noises = 0, refused = 0
const any = (own: object = {}): any => new Proxy(own, { get: (o, key) => (key in o ? o[key as keyof typeof o] : key === 'gain' || key === 'frequency' ? any() : () => any()), set: (o, key, value) => ((o as Record<PropertyKey, unknown>)[key] = value, true) })
class Context {
  state = 'suspended'
  sampleRate = 100
  currentTime = 5
  destination = any()
  constructor() { contexts.push(this) }
  /** The first event of a tap does not count as a touch yet, so the browser refuses. */
  async resume() {
    if (!refused++) throw new DOMException('not allowed', 'NotAllowedError')
    this.state = 'running'
  }
  async suspend() { this.state = 'suspended' }
  async close() { this.state = 'closed' }
  createBuffer = () => ({ getChannelData: () => new Float32Array(4) })
  createDynamicsCompressor = () => any({ threshold: {}, ratio: {} })
  createConvolver = () => any()
  createOscillator = () => (noises++, any())
  createGain = () => {
    const node = any({ gain: any({
      setValueAtTime: (...a: number[]) => node.song.fades?.push(a),
      setTargetAtTime: (...a: number[]) => (node.song.fades?.push(a), (node.song.goal = a[0])),
    }) })
    return node
  }
  createBufferSource = () => {
    const song: Song = { name: '', loop: false, goal: -1, ends: Infinity, on: this, fades: [] }
    return {
      set buffer(b: { name: string }) { song.name = b.name },
      set loop(on: boolean) { song.loop = on },
      connect: (to: { song: Song }) => ((to.song = song), to),
      start: () => songs.push(song), stop: (t: number) => (song.ends = t),
    }
  }
}
Object.assign(globalThis, {
  AudioContext: Context, OfflineAudioContext: class { decodeAudioData = async (name: string) => ({ name }) },
  fetch: async (name: string) => {
    fetched.push(name)
    if (!online) throw new TypeError('no connection')
    return { arrayBuffer: async () => name }
  },
})
const settled = () => new Promise(done => setTimeout(done))
/** What a child hears: the songs that are neither fading nor in a closed or resting context. */
const heard = async () => (await settled(), songs.filter(s => s.goal > 0 && s.on.state === 'running').map(s => s.name))

test('the music begins with the first touch, changes with the screen, and stops for the sound button, the switch of the parents and another app', async () => {
  sing('home')
  assert.deepEqual([await heard(), contexts.length, fetched], [[], 0, []], 'nothing before the first touch')
  // One tap is three events.
  wake(), wake(), wake()
  assert.deepEqual([await heard(), contexts.length, fetched], [['home'], 1, ['home']])
  assert.ok(songs[0].loop && songs[0].goal >= 0.28 && songs[0].goal <= 0.35, 'softer than the other sounds')
  sing('home'), wake()
  assert.deepEqual([await heard(), songs.length], [['home'], 1], 'the same song goes on, not from the start')

  sing('battle')
  assert.ok(songs[0].goal > 0, 'the old song plays until the new one is there')
  assert.deepEqual([await heard(), songs[0].goal, songs[0].ends], [['battle'], 0, 6], 'one fades out while the other fades in')
  const [[from], [, begun, glide]] = songs[1].fades
  assert.ok(from === 0 && 3 * glide >= 0.4 && 3 * glide <= 0.6, `from silence, 95% of the way after ${3 * glide} seconds`)
  assert.deepEqual(songs[0].fades.at(-1), [0, begun, glide], 'the old one goes at the same time and as fast')
  assert.ok(songs[0].ends - begun > 5 * glide, 'and is cut off only when nobody hears it any more')
  sing('book'), sing('home'), sing('battle')
  assert.deepEqual([await heard(), songs.length], [['battle'], 2], 'a quick way there and back changes nothing')
  sing('book'), sing('home')
  assert.deepEqual([await heard(), songs.length], [['home'], 3], 'only the last one wanted is heard')

  setMuted(true)
  assert.deepEqual([await heard(), contexts[0].state], [[], 'closed'])
  sing('book'), wake()
  assert.deepEqual([await heard(), contexts.length], [[], 1], 'silent on every screen')
  setMuted(false)
  assert.deepEqual([await heard(), contexts.length], [['book'], 2], 'back at once, with the song of this screen')

  setMusic(false)
  assert.deepEqual([await heard(), contexts[1].state], [[], 'running'], 'only the music stops')
  sing('home'), wake(), setMuted(true), setMuted(false)
  assert.deepEqual(await heard(), [], 'the sound button does not bring it back')
  const before = noises
  play('tap')
  assert.equal(noises, before + 1, 'the other sounds are still there')
  setMusic(true)
  assert.deepEqual(await heard(), ['home'])

  leave(true)
  const count = songs.length
  assert.deepEqual(await heard(), [])
  wake(), setMuted(false), play('tap')
  assert.deepEqual([await heard(), noises], [[], before + 1], 'nothing behind another app, not even later')
  leave(false)
  assert.deepEqual([await heard(), songs.length], [['home'], count], 'it goes on where it was')
})

test('a song that cannot be fetched gives no error, leaves the old one on, and comes with a later touch', async () => {
  online = false
  sing('battle')
  assert.deepEqual(await heard(), ['home'])
  wake()
  assert.deepEqual(await heard(), ['home'])
  online = true
  wake()
  assert.deepEqual(await heard(), ['battle'])
})

test('coming back before the first touch makes no sound and no context', async () => {
  setMuted(true), setMuted(false), setMuted(true)
  const count = contexts.length
  leave(true), leave(false)
  assert.equal(contexts.length, count)
})

test('music is on in every old save, and off only for those who turned it off', () => {
  assert.equal(fresh().music, true)
  for (const old of ['{}', '{"muted":true,"medals":4}', '{"music":"x"}', '{"music":null}']) assert.equal(read(old).music, true, old)
  assert.equal(read(JSON.stringify({ ...fresh(), music: false })).music, false)
})

test('the three songs are small and carry no names, numbers or addresses in tags', () => {
  assert.deepEqual(readdirSync('src/assets/bgm').sort(), ['battle.mp3', 'book.mp3', 'home.mp3'])
  for (const name of ['battle', 'book', 'home']) {
    const file = readFileSync(`src/assets/bgm/${name}.mp3`)
    assert.ok(statSync(`src/assets/bgm/${name}.mp3`).size < 800_000, name)
    assert.ok(file[0] === 0xff && !file.includes('ID3') && !file.includes('suno'), `${name}: ffmpeg -i in.mp3 -map 0:a -c copy -map_metadata -1 -id3v2_version 0 -write_id3v1 0 out.mp3`)
  }
})
