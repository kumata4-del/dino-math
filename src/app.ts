import { Dino } from './dino/rig.ts'
import { loadModel, type Model } from './dino/model.ts'
import { makeSkin, type Finish } from './dino/skin.ts'
import { KINDS, type Kind } from './dino/species.ts'
import { has } from './core/rewards.ts'
import { store, type Save } from './core/save.ts'
import type { Stage } from './scene/stage.ts'
import { play, setMuted, sing } from './sound.ts'
import { h, picture } from './ui/dom.ts'

const FILES = import.meta.glob<string>('./dino/models/*.bin', { eager: true, query: '?url', import: 'default' })
const POSTERS = import.meta.glob<string>('./assets/posters/*.webp', { eager: true, query: '?url', import: 'default' })
const SONGS = import.meta.glob<string>('./assets/bgm/*.mp3', { eager: true, query: '?url', import: 'default' })
export const poster = (id: string, rare: boolean) => POSTERS[`./assets/posters/${id}${rare ? '-rare' : ''}.webp`]
export const kindOf = (id: string): Kind => KINDS.find(s => s.id === id)!
export const titleOf = (id: string, rare: boolean) => (rare ? kindOf(id).rare.name : kindOf(id).name)

const models = new Map<string, Promise<Model>>()
export function modelOf(id: string): Promise<Model> {
  let model = models.get(id)
  if (!model) models.set(id, (model = fetchModel(id)))
  return model
}
/** Without a connection it tries again until there is one. */
async function fetchModel(id: string): Promise<Model> {
  for (;;) {
    try {
      return await loadModel(FILES[`./dino/models/${id}.bin`])
    } catch {
      await new Promise(done => setTimeout(done, 2500))
    }
  }
}
async function summon(id: string, finish: Finish | 'rare' = 'plain'): Promise<Dino> {
  const kind = kindOf(id)
  return new Dino(await modelOf(id), makeSkin(kind.palette, finish === 'rare' ? kind.rare.finish : finish, kind.scales), kind.stance)
}

/** The time a screen is shown. What waits for it simply never goes on once the screen is left. */
export class Life {
  on = true
  hold<T>(work: Promise<T>): Promise<T> {
    return new Promise((done, fail) => work.then(x => this.on && done(x), e => this.on && fail(e)))
  }
  /** Not over while the page is hidden, where nothing is drawn: a phone call must not play a show to nobody. */
  wait(ms: number): Promise<void> {
    return this.hold(new Promise<void>(done => {
      const over = () => (document.hidden ? document.addEventListener('visibilitychange', over, { once: true }) : done())
      setTimeout(over, ms)
    }))
  }
}
export type Screen = (app: App, root: HTMLElement, life: Life) => void

export class App {
  readonly save: Save
  readonly stage: Stage
  /** The music of this screen. Battles and the album choose their own. */
  song: 'home' | 'battle' | 'book' = 'home'
  private root: HTMLElement
  private life = new Life()
  private fit?: () => void
  private home: Screen
  private returning = false
  /** Touches that began before this moment press nothing. */
  private deaf = 0
  private pause = 0
  private touched = 0

  constructor(save: Save, stage: Stage, root: HTMLElement, home: Screen) {
    this.save = save
    this.stage = stage
    this.root = root
    this.home = home
    addEventListener('resize', () => this.fit?.())
    // The second touch of a double tap, or a finger still down, must not press what has just appeared under it. Keys (detail 0) may.
    addEventListener('pointerdown', e => (this.touched = e.timeStamp), true)
    addEventListener('click', e => {
      if (e.detail && this.touched < this.deaf) e.stopPropagation(), e.preventDefault()
    }, true)
    // The back button of the phone leads home, not out of the game.
    addEventListener('popstate', () => {
      if (!this.returning) this.show(this.home)
      this.returning = false
    })
  }

  keep = (): void => store(this.save)
  /** Something new to press has appeared: touches rest for a moment. */
  rest(ms: number): void {
    const waiting = this.deaf === Infinity
    this.pause = waiting ? Math.max(this.pause, ms) : ms
    this.deaf = Infinity
    // Counted from when it can be seen: the first picture of a new scene takes a while.
    if (!waiting) requestAnimationFrame(() => requestAnimationFrame(() => (this.deaf = performance.now() + this.pause)))
  }

  go(screen: Screen): void {
    if (screen === this.home) {
      // Shown at once: a second quick touch must not go back once more and leave the page.
      if (history.state?.inside && !this.returning) (this.returning = true), history.back()
    } else history[history.state?.inside ? 'replaceState' : 'pushState']({ inside: true }, '')
    this.show(screen)
  }
  private show(screen: Screen): void {
    this.life.on = false
    this.life = new Life()
    this.fit = undefined
    this.stage.clear()
    this.stage.start()
    this.root.replaceChildren()
    delete this.root.dataset.screen
    delete this.root.dataset.waiting
    this.rest(350)
    this.song = 'home'
    screen(this, this.root, this.life)
    sing(SONGS[`./assets/bgm/${this.song}.mp3`])
  }
  goHome = (): void => {
    play('tap')
    this.go(this.home)
  }

  /** Brings an animal for this screen, and says so if that takes long. */
  async meet(id: string, finish: Finish | 'rare'): Promise<Dino> {
    const { life, root } = this, late = setTimeout(() => life.on && (root.dataset.waiting = ''), 1200)
    const dino = await life.hold(summon(id, finish))
    clearTimeout(late)
    delete root.dataset.waiting
    return dino
  }

  /** With the crown on, or without. */
  dress(dino: Dino, id: string): void {
    dino.wear(this.save.crown && has(this.save.medals, 'crown') ? kindOf(id).crown : undefined)
  }

  /** Keeps `wide` times `tall` units of the scene inside this element, on every size of screen. */
  look(at: HTMLElement, wide: number, tall: number, cut = false): void {
    this.fit = () => {
      const { left, top, width, height: all } = at.getBoundingClientRect(), hint = at.querySelector('.hint')
      // What the eggs to count leave free.
      const height = hint ? all - (hint as HTMLElement).offsetHeight - 6 : all
      if (width && height > 40) this.stage.frame({ left, top, width, height, wide, tall }, cut)
      cut = true
    }
    this.fit()
  }
  /** The free part of the screen has changed. */
  refit(): void {
    this.fit?.()
  }

  /** The bar on top: the way back, something in the middle, the sound. */
  bar(middle: Node, back = h('button.round', { onclick: this.goHome, 'aria-label': 'ホームへ' }, picture('home'))): HTMLElement {
    return h('header.bar', {}, back, h('div.middle', {}, middle), this.speaker())
  }
  speaker(): HTMLButtonElement {
    const button = h('button.round', {
      onclick: () => {
        this.save.muted = !this.save.muted
        setMuted(this.save.muted)
        this.keep()
        draw()
        play('tap')
      },
    })
    const draw = () => {
      button.replaceChildren(picture(this.save.muted ? 'silent' : 'sound'))
      button.setAttribute('aria-label', this.save.muted ? 'おとを だす' : 'おとを けす')
    }
    draw()
    return button
  }
}
