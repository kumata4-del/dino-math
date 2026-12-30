import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { bossFor, win } from '../src/core/battle.ts'
import { hatch } from '../src/core/egg.ts'
import { has, medalFor, next, REWARDS, unseen } from '../src/core/rewards.ts'
import { fresh, read, type Save } from '../src/core/save.ts'
import { readModel } from '../src/dino/model.ts'
import { ACTS, pose } from '../src/dino/moves.ts'
import { Dino } from '../src/dino/rig.ts'
import { makeSkin } from '../src/dino/skin.ts'
import { KINDS, LEGENDS, SPECIES } from '../src/dino/species.ts'
import { LEAD } from '../src/scene/blast.ts'
import { dice } from './dice.ts'

const bosses = (save: Save) => LEGENDS.map(l => [save.dinos[l.id]?.normal ?? 0, save.dinos[l.id]?.rare ?? 0]).flat()

test('battle after battle: the rewards come with medal 3, 5, 7, 10, 12 and 15, neither earlier nor later', () => {
  const save = fresh(), log: Record<number, string[]> = {}
  assert.deepEqual([bosses(save), unseen(save)], [[0, 0, 0, 0], []])
  for (let n = 1; n <= 40; n++) {
    const before = [has(save.medals, 'crown'), has(save.medals, 'special'), ...bosses(save)]
    // The egg of each battle changes nothing about it.
    win(save)
    hatch(save, dice(n))
    const after = [has(save.medals, 'crown'), has(save.medals, 'special'), ...bosses(save)], names = ['crown', 'special', 'giga', 'giga rare', 'quetz', 'quetz rare']
    const news = names.filter((_, i) => Number(after[i]) > Number(before[i]))
    if (news.length) log[n] = news
    assert.ok(names.every((_, i) => Number(after[i]) >= Number(before[i])), 'nothing is ever taken away')
    assert.deepEqual(unseen(save).map(r => r.at), news.length ? [n] : [], 'and there is something to celebrate at that moment only')
    save.cheered = save.medals
  }
  assert.deepEqual(log, { 3: ['crown'], 5: ['special'], 7: ['giga'], 10: ['quetz'], 12: ['giga rare'], 15: ['quetz rare'] })
  assert.equal(KINDS.filter(k => save.dinos[k.id].normal && save.dinos[k.id].rare).length * 2, 32, 'all 32 patterns can be had')
})

test('the way to the next reward is counted down, and a master has no way left', () => {
  assert.deepEqual(Array.from({ length: 17 }, (_, n) => next(n)).map(to => to && [to.reward.at, to.from, to.left]), [
    [3, 0, 3], [3, 0, 2], [3, 0, 1], [5, 3, 2], [5, 3, 1], [7, 5, 2], [7, 5, 1], [10, 7, 3], [10, 7, 2], [10, 7, 1], [12, 10, 2], [12, 10, 1], [15, 12, 3], [15, 12, 2], [15, 12, 1], undefined, undefined])
  assert.deepEqual(LEGENDS.flatMap(l => [medalFor(l.id, false), medalFor(l.id, true)]), [7, 12, 10, 15])
  assert.deepEqual(REWARDS.map(r => r.at), [3, 5, 7, 10, 12, 15])
})

test('an old save has at once what its medals are worth, is shown each reward once, and loses nothing', () => {
  // What version 2.0.0 (commit 22e6dc4) wrote: 28 patterns, a partner in its rare colour, any number of medals.
  const dinos = Object.fromEntries(SPECIES.map(s => [s.id, { normal: 1, rare: 2 }])), tally = { calc: { solved: 90, right: 80, wrong: 10 }, space: { solved: 5, right: 5, wrong: 0 }, info: { solved: 0, right: 0, wrong: 0 }, search: { solved: 1, right: 0, wrong: 1 }, kanji: { solved: 7, right: 6, wrong: 1 }, words: { solved: 0, right: 0, wrong: 0 } }
  const old = { partner: { id: 'ptera', rare: true }, dinos, solved: 103, day: { date: '2026-12-30', solved: 7 }, clears: { 1: 3, 2: 1, 3: 0, 4: 6, space: 1, info: 0, search: 0, kanji: 1, words: 0, all: 2 }, tally, off: ['words'], streak: 4, best: 12, misses: { '7+5': 3 }, recent: ['3+4'], shiny: 2, dry: 3, muted: true, level: 'hard', timer: true }
  for (const [medals, seen, own] of [[0, [], [0, 0, 0, 0]], [2, [], [0, 0, 0, 0]], [3, [3], [0, 0, 0, 0]], [8, [3, 5, 7], [1, 0, 0, 0]], [11, [3, 5, 7, 10], [1, 0, 1, 0]], [12, [3, 5, 7, 10, 12], [1, 1, 1, 0]], [99, [3, 5, 7, 10, 12, 15], [1, 1, 1, 1]]] as const) {
    const save = read(JSON.stringify({ ...old, medals }))
    const { giga, quetz, ...eggs } = save.dinos
    assert.deepEqual([eggs, bosses(save), save.medals, save.crown, save.cheered], [dinos, own, medals, true, 0], `${medals} medals`)
    for (const key of Object.keys(old).filter(k => k !== 'dinos') as (keyof Save & keyof typeof old)[]) assert.deepEqual(save[key], old[key], key)
    assert.deepEqual(unseen(save).map(r => r.at), seen)
    assert.deepEqual(read(JSON.stringify(save)), save, 'reading it again changes nothing')
  }
})

test('crown on or off, a boss as the partner and what was celebrated survive a restart; a boss without its medals does not', () => {
  const save = fresh()
  for (let n = 0; n < 12; n++) win(save)
  Object.assign(save, { crown: false, cheered: 12, partner: { id: 'giga', rare: true } })
  assert.deepEqual(read(JSON.stringify(save)), save)
  assert.deepEqual(read(JSON.stringify({ ...save, partner: { id: 'quetz', rare: true } })).partner, { id: 'quetz', rare: false }, 'its rare colour takes 15')
  const none = read(JSON.stringify({ ...save, medals: 2 }))
  assert.deepEqual([bosses(none), none.partner], [[0, 0, 0, 0], { id: 'trex', rare: false }])
  for (const odd of ['"x"', '-3', 'null', '{}']) assert.deepEqual([read(`{"cheered":${odd},"crown":${odd}}`).cheered, read(`{"cheered":${odd},"crown":${odd}}`).crown], [0, true])
})

test('no egg ever holds a boss: 27 eggs fill the 28 patterns, whatever the medals have brought', () => {
  for (let seed = 1; seed <= 200; seed++) for (const medals of [0, 7, 15]) {
    const save = fresh(), random = dice(seed)
    for (let i = 0; i < medals; i++) win(save)
    const won = bosses(save)
    for (let i = 1; i <= 27; i++) {
      const egg = hatch(save, random)
      assert.ok(egg.isNew && !LEGENDS.some(l => l.id === egg.id), `egg ${i}: ${egg.id}`)
    }
    assert.ok(SPECIES.every(s => save.dinos[s.id].normal === 1 && save.dinos[s.id].rare === 1))
    assert.deepEqual([bosses(save), hatch(save, random).isNew], [won, false])
  }
})

test('a boss is fought just before it joins, and one who is the partner is never the enemy', () => {
  assert.deepEqual([6, 9].map(n => [bossFor(n, 'trex').who, bossFor(n, 'trex').legend]), [['giga', true], ['quetz', true]])
  for (const { id } of KINDS) for (let n = 0; n < 48; n++) assert.notEqual(bossFor(n, id).who, id)
})

test('every rare colour has a great attack, named in the words of a child, and it lands within the act', () => {
  assert.equal(new Set(KINDS.map(k => k.special)).size, KINDS.length, 'each its own')
  for (const k of KINDS) assert.match(k.special, /^[ぁ-んァ-ヶー]+！$/)
  for (const seconds of Object.values(LEAD)) assert.ok(seconds > 0 && seconds < Math.min(...Object.values(ACTS)) * 0.52)
})

test('the crown sits on all 16 heads: it touches, does not float, is not buried, and stays there in every act', () => {
  const at = new Vector3(), ray = new Raycaster()
  for (const s of KINDS) {
    const file = gunzipSync(readFileSync(`src/dino/models/${s.id}.bin`)), dino = new Dino(readModel(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer), makeSkin(s.palette), s.stance)
    const head = dino.bone('head'), bare = head.children.length
    dino.wear(s.crown)
    const { size, at: [x, y] } = s.crown, p = dino.model.geometry.attributes.position, near = Array.from({ length: p.count }, (_, i) => i).filter(i => Math.hypot(p.getX(i) - x, p.getY(i) - y, p.getZ(i)) < size * 2.2)
    // How far the skin is from 24 places on the rim, in radii of the crown.
    const gaps = () => {
      dino.updateMatrixWorld(true)
      const skin = near.map(i => dino.mesh.getVertexPosition(i, new Vector3()).applyMatrix4(dino.mesh.matrixWorld))
      return Array.from({ length: 24 }, (_, k) => {
        dino.crown!.localToWorld(at.set(Math.cos((k / 12) * Math.PI), 0, Math.sin((k / 12) * Math.PI)))
        return Math.min(...skin.map(v => v.distanceTo(at))) / size
      })
    }
    for (const act of [undefined, 'roar', 'hop', 'hit', 'faint', ...s.moves.map(m => m.act)] as const) for (const t of [0.25, 0.5, 0.75]) {
      dino.show(pose(s.stance, 2, act, act ? ACTS[act] * t : 0))
      const all = gaps(), mean = all.reduce((a, b) => a + b) / 24
      assert.ok(Math.min(...all) < 0.15 && mean < 0.35 && Math.max(...all) < 0.65, `${s.id} ${act} ${t}: gaps ${Math.min(...all).toFixed(2)} ${mean.toFixed(2)} ${Math.max(...all).toFixed(2)}`)
    }
    // From a point inside of the body there is skin on both sides and above.
    const body = new Mesh(dino.model.geometry, new MeshBasicMaterial({ side: DoubleSide })), { bones, boneInverses } = dino.mesh.skeleton
    // The crown that is drawn, on the head of the animal as it was sculpted.
    const rest = boneInverses[bones.indexOf(head)].clone().invert().multiply(dino.crown!.matrix).multiply(dino.crown!.children[0].matrix)
    const seen = Array.from({ length: 6 }, (_, k) => {
      at.set(1.2 * Math.cos((k / 3) * Math.PI), 1.19, 1.2 * Math.sin((k / 3) * Math.PI)).applyMatrix4(rest)
      return [[0, 0, 1], [0, 0, -1], [0, 1, 0]].some(d => (ray.set(at, new Vector3(...d)), !ray.intersectObject(body).length))
    })
    assert.ok(seen.filter(Boolean).length >= 4, `${s.id}: only ${seen.filter(Boolean).length} of 6 points stick out`)
    assert.equal(head.children.length, bare + 1)
    dino.wear()
    assert.ok(!dino.crown && !dino.top && head.children.length === bare, 'and it comes off')
    dino.dispose()
  }
})
