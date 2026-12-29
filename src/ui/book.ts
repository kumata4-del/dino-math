import { kindOf, poster, titleOf, type Screen } from '../app.ts'
import { SPECIES } from '../dino/species.ts'
import type { Act } from '../dino/moves.ts'
import type { Dino } from '../dino/rig.ts'
import { play, roar } from '../sound.ts'
import { aura, breath, room } from './actors.ts'
import { h, named, picture, shout } from './dom.ts'

/** All dinosaurs on one page. Those not found yet are dark shapes. */
export const book: Screen = (app, root) => {
  const { dinos } = app.save, have = SPECIES.filter(s => dinos[s.id])
  root.dataset.screen = 'book'
  app.stage.place('mori')
  app.stage.stop()
  root.append(
    app.bar(h('h2', {}, `ずかん ${have.length}／${SPECIES.length}`)),
    h('div.shelf', {}, ...SPECIES.map(({ id, name }) => {
      const own = dinos[id], face = h('img', { src: poster(id, !!own && !own.normal), alt: '', draggable: false })
      if (!own) return h('div.entry.unknown', { role: 'img', 'aria-label': 'まだ みつけていない' }, face, h('span', {}, '？？？'))
      return h('button.entry', { onclick: () => (play('tap'), app.go(page(id))) }, face, h('span', {}, h('b', {}, ...named(name))), own.rare > 0 && picture('star'))
    })),
  )
}

/** One dinosaur, alive: touch it and it answers, drag it and it turns. */
export const page = (id: string, rare = false): Screen => (app, root, life) => {
  const { save, stage } = app, kind = kindOf(id), own = save.dinos[id], have = SPECIES.filter(s => save.dinos[s.id]), at = have.indexOf(kind)
  if (!own.normal) rare = true
  root.dataset.screen = 'page'
  stage.place('mori')
  const view = h('button.view', { 'aria-label': `${titleOf(id, rare)}に さわる` }), turn = (step: number) => () => (play('tap'), app.go(page(have[(at + step + have.length) % have.length].id)))
  const mine = save.partner.id === id && save.partner.rare === rare
  const join = h('button.big.dig', { disabled: mine, onclick: () => {
    save.partner = { id, rare }
    app.keep()
    play('medal')
    join.disabled = true
    join.textContent = 'ぼくの あいぼう！'
    cheer()
  } }, mine ? 'ぼくの あいぼう！' : 'あいぼうに する')
  root.append(
    app.bar(h('h2', {}, ...named(titleOf(id, rare))), h('button.round', { onclick: () => (play('tap'), app.go(book)), 'aria-label': 'ずかんへ' }, picture('book'))),
    h('div.wrap', {}, have.length > 1 && h('button.round.left', { onclick: turn(-1), 'aria-label': 'まえの きょうりゅう' }, picture('left')), view, have.length > 1 && h('button.round.right', { onclick: turn(1), 'aria-label': 'つぎの きょうりゅう' }, picture('right'))),
    h('section.panel', {},
      h('dl', {}, ...([['おおきさ', kind.size], ['たべもの', kind.food], ['とくぎ', kind.skill]] as const).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
      h('div.next', {},
        own.rare > 0 && own.normal > 0 && h('button.big.fight', { onclick: () => (play('tap'), app.go(page(id, !rare))) }, picture('star'), rare ? 'ふつうの いろ' : 'レアの いろ'),
        join)),
  )
  let dino: Dino | undefined, yaw = -0.62, next = 0
  const acts: [Act, string][] = [['roar', 'ガオーッ！'], ...kind.moves.filter(m => m.act !== 'roar').map((m): [Act, string] => [m.act, m.name])]
  const cheer = () => {
    play('stomp', 0.35)
    play('stomp', 1.02)
    void dino?.play('hop')
  }
  const answer = () => {
    if (!dino) return
    // First a jump and a roar, then the tricks it can do.
    const [act, word] = acts[next++ % acts.length]
    void dino.play(act)
    roar(kind.voice, act === 'roar' ? 0.3 : 0)
    if (act !== 'roar') play('whoosh', 0.25)
    void life.wait(420).then(() => {
      if (act === 'roar') breath(app, dino!), stage.shake(0.5)
      shout(view, word, 'roar', true)
    })
  }
  let from = 0, moved = 0
  view.onpointerdown = e => {
    if (!e.isPrimary) return
    view.setPointerCapture(e.pointerId)
    from = e.clientX
    moved = 0
  }
  view.onpointermove = e => {
    if (!e.isPrimary || !view.hasPointerCapture(e.pointerId)) return
    yaw += (e.clientX - from) * 0.012
    moved += Math.abs(e.clientX - from)
    from = e.clientX
  }
  view.onclick = e => (!e.detail || moved < 12) && answer()
  app.look(view, 4.6, 3.1, true)
  void app.meet(id, rare ? 'rare' : 'plain').then(d => {
    dino = d
    d.reach = 0.1
    d.rotation.y = yaw
    stage.add(d)
    app.look(view, ...room(d, yaw), true)
    stage.tick = dt => {
      d.rotation.y += (yaw - d.rotation.y) * Math.min(1, dt * 12)
      if (rare) aura(app, d, kind.rare.finish, dt)
    }
    void d.play('hop')
    play('stomp', 0.35)
  })
}
