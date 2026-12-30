import { kindOf, titleOf, type Screen } from '../app.ts'
import { ABOUT, LOGO } from '../brand.ts'
import { unseen } from '../core/rewards.ts'
import type { Dino } from '../dino/rig.ts'
import { play, roar } from '../sound.ts'
import { aura, breath, CRY, crownButton, room } from './actors.ts'
import { book } from './book.ts'
import { h, picture, shout } from './dom.ts'
import { gate } from './grownup.ts'
import { prize, road } from './prize.ts'
import { genres } from './stages.ts'

/** The front screen: the partner in the open, and three things to do. */
export const home: Screen = (app, root, life) => {
  const { save, stage } = app, { id, rare } = save.partner, kind = kindOf(id)
  root.dataset.screen = 'home'
  stage.place('mori')
  const view = h('button.view', { 'aria-label': titleOf(id, rare) })
  let partner: Dino | undefined
  const open = (mode: 'dig' | 'fight') => () => (play('tap'), app.go(genres(mode)))
  root.append(
    h('header.bar', {}, gate(app), h('h1.logo', {}, ...LOGO.map(line => h('span', {}, line)), h('small', {}, ABOUT)), app.speaker()),
    view, crownButton(app, id, () => partner) || '',
    h('nav.menu', {},
      // Won in an old version, or the child left before the show.
      unseen(save).length ? h('button.big.gift', { onclick: () => (play('tap'), app.go(prize)) }, picture('gift'), 'ごほうびが きたよ！') : road(save.medals),
      h('button.big.dig', { onclick: open('dig') }, picture('egg'), 'たまご はっくつ', save.shiny > 0 && h('em', {}, 'キラキラ')),
      h('button.big.fight', { onclick: open('fight') }, picture('claw'), 'バトル', save.medals > 0 && h('em', { 'aria-label': `メダル ${save.medals}こ` }, picture('medal'), String(save.medals))),
      h('button.big.book', { onclick: () => (play('tap'), app.go(book)) }, picture('book'), 'ずかん'),
    ),
  )
  const yaw = -0.62
  app.look(view, 4.6, 3.1, true)
  void app.meet(id, rare ? 'rare' : 'plain').then(dino => {
    partner = dino
    app.dress(dino, id)
    dino.rotation.y = yaw
    stage.add(dino)
    app.look(view, ...room(dino, yaw), true)
    stage.tick = dt => rare && aura(app, dino, kind.rare.finish, dt)
    let next = 0
    view.onclick = () => {
      // A roar, a jump for joy, and round again.
      if (next++ % 2) {
        play('stomp', 0.35)
        play('stomp', 1.02)
        void dino.play('hop')
      } else {
        roar(kind.voice, 0.3)
        void dino.play('roar')
        void life.wait(CRY).then(() => (breath(app, dino), stage.shake(0.6), shout(view, 'ガオーッ！', 'roar', true)))
      }
    }
  })
}
