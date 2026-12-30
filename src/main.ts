import './style.css'
import { App, modelOf } from './app.ts'
import { follow, load } from './core/save.ts'
import { KINDS } from './dino/species.ts'
import { goOffline } from './offline.ts'
import { Stage } from './scene/stage.ts'
import { leave, setMusic, setMuted, wake } from './sound.ts'
import { h } from './ui/dom.ts'
import { home } from './ui/home.ts'

const at = (id: string) => document.getElementById(id)!
const save = load()
if (save.muted) setMuted(true)
setMusic(save.music)
for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, wake, { capture: true })
document.addEventListener('visibilitychange', () => leave(document.hidden))
// Two quick touches or a long one must not zoom, select or open a menu.
addEventListener('contextmenu', e => e.preventDefault())
addEventListener('gesturestart', e => e.preventDefault())

let stage: Stage
try {
  if (!('DecompressionStream' in window)) throw new Error('too old')
  stage = new Stage(at('scene') as HTMLCanvasElement, at('backdrop'))
} catch (error) {
  at('app').append(h('p.sheet', {}, 'この たんまつでは うごきません。ブラウザを あたらしく してください。'))
  throw error
}
const app = new App(save, stage, at('app'), home)
// What is on this screen is out of date then.
follow(save, () => (setMuted(save.muted), setMusic(save.music), app.go(home)))
if (history.state?.inside) history.replaceState(null, '')
// A picture without its letters jumps when they come. A font that fails must not stop the game.
await Promise.all(['Maru', 'Dela'].map(name => document.fonts.load(`1em ${name}`, 'あ').catch(() => {})))
app.go(home)

// One after the other, so that the next egg opens without a wait.
void (async () => {
  for (const { id } of KINDS) await modelOf(id)
})()
void goOffline()
