import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { Vector3 } from 'three'
import { BONES, PARENTS } from '../src/dino/bones.ts'
import { readModel } from '../src/dino/model.ts'
import { ACTS, pose, type Act } from '../src/dino/moves.ts'
import { Dino } from '../src/dino/rig.ts'
import { FINISHES, makeSkin } from '../src/dino/skin.ts'
import { KINDS, LEGENDS, SPECIES } from '../src/dino/species.ts'

const model = (id: string) => {
  const file = gunzipSync(readFileSync(`src/dino/models/${id}.bin`))
  return readModel(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer)
}

test('14 species for the eggs and two bosses for the medals, each with its model, sculpture, two pictures, a rare colour and texts a child can read', () => {
  assert.deepEqual([SPECIES.length, LEGENDS.map(l => l.id), KINDS.length], [14, ['giga', 'quetz'], 16])
  const ids = KINDS.map(s => s.id).sort(), names = (folder: string) => readdirSync(folder).map(f => f.replace(/\..*/, '')).sort()
  assert.equal(new Set(KINDS.flatMap(s => [s.name, s.rare.name])).size, KINDS.length * 2)
  assert.deepEqual(names('src/dino/models'), ids)
  assert.deepEqual(names('tools/sculpt/species'), ids)
  assert.deepEqual(names('src/assets/posters'), ids.flatMap(id => [id, `${id}-rare`]).sort())
  for (const s of KINDS) {
    assert.ok(s.rare.finish !== 'plain' && s.rare.finish !== 'shadow' && FINISHES.includes(s.rare.finish))
    assert.ok(s.moves.length >= 2 && s.moves.every(m => m.act in ACTS && m.act !== 'hit' && m.act !== 'faint'), s.id)
    for (const text of [s.name, s.rare.name, s.special, s.size, s.food, s.skill, ...s.moves.map(m => m.name)]) assert.match(text, /^[ぁ-んァ-ヶー0-9 ！]+$/, text)
    for (const c of Object.values(s.palette)) assert.match(c, /^#[0-9a-f]{6}$/i)
  }
})

test('every bone hangs on one that comes before it', () => {
  assert.equal(PARENTS[0], -1)
  PARENTS.slice(1).forEach((up, i) => assert.ok(up >= 0 && up <= i, BONES[i + 1]))
})

test('the models are whole, light enough for a phone, and stand on the ground', () => {
  for (const { id, stance } of KINDS) {
    const { head, geometry } = model(id), { position, normal, skinIndex, skinWeight, matter } = geometry.attributes, n = position.count, index = geometry.index!
    assert.ok(n === head.vertices && n > 4000 && n < 16500, `${id}: ${n} vertices`)
    assert.ok(statSync(`src/dino/models/${id}.bin`).size < 330_000, id)
    for (let i = 0; i < index.count; i++) assert.ok(index.getX(i) < n)
    for (let i = 0; i < n; i++) {
      const long = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)), sum = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i)
      assert.ok(Math.abs(long - 1) < 0.03 && Math.abs(sum - 1) < 1e-6, `${id} vertex ${i}: normal ${long}, weights ${sum}`)
      assert.ok([skinIndex.getX(i), skinIndex.getY(i), skinIndex.getZ(i), skinIndex.getW(i)].every(b => b < BONES.length))
    }
    const kinds = new Set(Array.from({ length: n }, (_, i) => matter.getX(i)))
    assert.ok(kinds.has(0) && kinds.has(3), `${id} has skin and eyes`)
    if (stance === 'biped' || stance === 'quad') assert.ok(head.box[1] > -0.03 && head.box[1] < 0.03, `${id}: feet at ${head.box[1]}`)
    // Mirrored: as wide to the left as to the right.
    assert.ok(Math.abs(head.box[2] + head.box[5]) < 0.12, `${id}: ${head.box[2]} ${head.box[5]}`)
  }
})

test('every movement starts and ends calm, and an attack reaches the enemy when it lands', () => {
  for (const stance of ['biped', 'quad', 'fly', 'swim'] as const) for (const act of Object.keys(ACTS) as Act[]) {
    const quiet = pose(stance, 3), first = pose(stance, 3, act, 0), last = pose(stance, 3, act, ACTS[act] * 0.9999)
    for (const [name, p] of act === 'faint' ? [['start', first]] as const : [['start', first], ['end', last]] as const) {
      for (const key of ['up', 'dash', 'lean', 'dip', 'shift', 'pitch', 'jaw'] as const) {
        const off = Math.abs(p[key] - quiet[key]) % (key === 'lean' ? Math.PI * 2 : Infinity)
        assert.ok(Math.min(off, key === 'lean' ? Math.PI * 2 - off : off) < 0.03, `${stance} ${act} ${name}: ${key} ${p[key]} / ${quiet[key]}`)
      }
      assert.ok(Math.abs(Math.sin((p.yaw - quiet.yaw) / 2)) < 0.03)
    }
    for (let i = 0; i <= 50; i++) for (const x of Object.values(pose(stance, 3, act, (ACTS[act] * i) / 50))) assert.ok(typeof x === 'object' || Number.isFinite(x))
  }
  for (const s of KINDS) for (const { act } of s.moves) if (act !== 'roar' && act !== 'gust') assert.ok(pose(s.stance, 1, act, ACTS[act] * 0.52).dash > 0.9, `${s.id} ${act}`)
})

test('nothing goes through the ground, whatever an animal does', () => {
  const at = new Vector3()
  for (const s of KINDS) {
    const dino = new Dino(model(s.id), makeSkin(s.palette), s.stance), { count } = dino.mesh.geometry.attributes.position
    for (const act of [undefined, 'roar', 'hop', 'hit', 'faint', ...s.moves.map(m => m.act)] as const) for (let k = 0; k < 8; k++) {
      dino.show(pose(s.stance, 2 + k * 0.4, act, act ? ACTS[act] * (k / 8) : 0))
      dino.updateMatrixWorld(true)
      let low = 9
      for (let i = 0; i < count; i += 9) low = Math.min(low, dino.mesh.getVertexPosition(i, at).applyMatrix4(dino.mesh.matrixWorld).y)
      assert.ok(low > -0.2, `${s.id} ${act} ${k / 8}: ${low.toFixed(2)}`)
    }
    dino.dispose()
  }
})

test('the feet stay on the ground while the body breathes, roars and is hit', () => {
  for (const s of KINDS.filter(s => s.stance === 'biped' || s.stance === 'quad')) {
    const shape = model(s.id), dino = new Dino(shape, makeSkin(s.palette), s.stance)
    for (const act of [undefined, 'roar', 'hit'] as const) for (const t of [0.2, 0.5, 0.8]) {
      const p = pose(s.stance, 2 + t, act, act ? ACTS[act] * t : 0)
      dino.show(p)
      dino.updateMatrixWorld(true)
      for (const name of ['footL', 'footR'] as const) {
        const now = dino.bone(name).matrixWorld.elements[13], was = shape.head.bones[BONES.indexOf(name) * 3 + 1]
        assert.ok(Math.abs(now - was) < 0.07, `${s.id} ${act} ${t}: ${name} at ${now.toFixed(3)}, sculpted at ${was}`)
      }
    }
    dino.dispose()
  }
})

test('an act that is cut short flows into the next one, without a jump', () => {
  const at = new Vector3(), before = new Vector3(), dt = 1 / 60
  for (const s of KINDS) for (const act of ['hop', ...s.moves.map(m => m.act)] as const) for (const part of [0.3, 0.45, 0.6]) {
    const dino = new Dino(model(s.id), makeSkin(s.palette), s.stance), step = () => {
      before.copy(at)
      dino.update(dt)
      dino.updateMatrixWorld(true)
      dino.mouth.getWorldPosition(at)
      return at.distanceTo(before)
    }
    void dino.play(act)
    for (let t = 0; t < ACTS[act] * part; t += dt) step()
    void dino.play('roar')
    for (let i = 0; i < 30; i++) {
      const jump = step()
      assert.ok(jump < 0.75, `${s.id} ${act} ${part}, picture ${i}: ${jump.toFixed(2)}`)
    }
    dino.dispose()
  }
})
