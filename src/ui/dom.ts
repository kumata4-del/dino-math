/** A name of an animal, which may break before its last part only. */
export const named = (name: string): Child[] => name.split(/(?=サウルス|サウロロフス|ラプトル|コアトルス)/).flatMap((part, i) => (i ? [h('wbr'), part] : part))

type Child = Node | string | false | null | undefined

/** h('button.big', { onclick }, 'text') makes an element. Keys with a dash become attributes, the others properties. */
export function h<K extends keyof HTMLElementTagNameMap>(what: K | `${K}.${string}`, props: Partial<HTMLElementTagNameMap[K]> & { [attribute: `${string}-${string}`]: string } = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const [tag, ...classes] = what.split('.'), el = document.createElement(tag as K)
  el.className = classes.join(' ')
  for (const [key, value] of Object.entries(props as Record<string, unknown>)) key.includes('-') ? el.setAttribute(key, String(value)) : ((el as unknown as Record<string, unknown>)[key] = value)
  el.append(...children.filter(c => c !== false && c != null) as (Node | string)[])
  return el
}

/** Keeps the little word after 」 on the same line. */
export const glued = (text: string) => text.replace(/」(?=[ぁ-ん])/g, '」\u2060')

/** An element with a drawing of src/ui/boards.ts inside. The addresses of the posters are known only to the page. */
export function drawn(what: 'div' | `div.${string}`, html: string, poster: (id: string, rare: boolean) => string): HTMLElement {
  const box = h(what)
  box.innerHTML = glued(html).replace(/poster:([a-z]+)(-rare)?/g, (_, id: string, rare?: string) => poster(id, !!rare))
  return box
}

const PICTURES = {
  home: '<path d="M4 15 16 4l12 11v12a2 2 0 0 1-2 2h-6v-8h-8v8H6a2 2 0 0 1-2-2z" fill="currentColor"/>',
  sound: '<path d="M4 12h6l8-7v22l-8-7H4z" fill="currentColor"/><path d="M22 11q4 5 0 10M25.500 7q8 9 0 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  silent: '<path d="M4 12h6l8-7v22l-8-7H4z" fill="currentColor"/><path d="m22 12 8 8m0-8-8 8" fill="none" stroke="currentColor" stroke-width="3.500" stroke-linecap="round"/>',
  egg: '<path d="M16 2c6 0 11 9 11 16a11 11 0 0 1-22 0C5 11 10 2 16 2z" fill="#fff3d6"/><path d="m5 17 4 3 4-5 4 5 4-4 6 3" fill="none" stroke="#7a4a1d" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round"/><circle cx="13" cy="9" r="2" fill="#f0762b"/><circle cx="20" cy="11" r="1.600" fill="#f0762b"/><circle cx="12" cy="24" r="2" fill="#f0762b"/>',
  claw: '<path d="M25 3C14 8 8 16 5 29 14 23 22 14 25 3z" fill="#fff3d6"/><path d="M15 3C9 7 5 12 3 20c6-4 10-9 12-17zM30 13c-7 3-12 8-15 16 8-3 13-8 15-16z" fill="#fff3d6"/>',
  book: '<path d="M16 7C12 4 7 4 3 5v21c4-1 9-1 13 2 4-3 9-3 13-2V5c-4-1-9-1-13 2z" fill="#fff3d6" stroke="#7a4a1d" stroke-width="1.600"/><path d="M16 7v21" stroke="#7a4a1d" stroke-width="2"/><path d="M7 12c2 0 4 0 6 1M7 17c2 0 4 0 6 1M25 12c-2 0-4 0-6 1M25 17c-2 0-4 0-6 1" stroke="#7a4a1d" stroke-width="2" stroke-linecap="round"/>',
  star: '<path d="m16 2 4.300 9.200 10 1.200-7.400 6.900 2 10L16 24.300 7.100 29.300l2-10L1.700 12.400l10-1.200z" fill="currentColor"/>',
  left: '<path d="M21 5 9 16l12 11" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>',
  right: '<path d="m11 5 12 11-12 11" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>',
  crown: '<path d="M3 9.500 9 15l7-10 7 10 6-5.500-2.800 15H5.800z" fill="#ffc52e" stroke="#a86400" stroke-width="1.800" stroke-linejoin="round"/><path d="M6 24.500h20v3.500H6z" fill="#ffe08a" stroke="#a86400" stroke-width="1.600" stroke-linejoin="round"/><circle cx="16" cy="19" r="2.300" fill="#ff2f4a"/><circle cx="10" cy="20" r="1.600" fill="#2f7bff"/><circle cx="22" cy="20" r="1.600" fill="#2f7bff"/><circle cx="16" cy="4.500" r="2.200" fill="#ffe08a" stroke="#a86400"/><circle cx="3.500" cy="9" r="2" fill="#ffe08a" stroke="#a86400"/><circle cx="28.500" cy="9" r="2" fill="#ffe08a" stroke="#a86400"/>',
  bolt: '<path d="M19 1 5 18h8l-3 13 16-19h-9z" fill="#ffd23f" stroke="#8a4a00" stroke-width="1.800" stroke-linejoin="round"/>',
  gift: '<path d="M5 14h22v15H5z" fill="#e03a2e"/><path d="M3 9h26v6H3z" fill="#ff5a45"/><path d="M13.500 9h5v20h-5z" fill="#ffd23f"/><path d="M16 9C12 1 5 2 7 6c1 2 5 3 9 3 4 0 8-1 9-3 2-4-5-5-9 3z" fill="none" stroke="#ffd23f" stroke-width="2.600" stroke-linejoin="round"/>',
  medal: '<path d="m9 2 5 11M23 2l-5 11" stroke="#d9421e" stroke-width="6"/><circle cx="16" cy="20" r="10" fill="#ffc52e" stroke="#c47a0a" stroke-width="2"/><path d="m16 14 1.800 3.800 4.200.5-3.100 2.900.8 4.200-3.700-2.100-3.700 2.100.8-4.200-3.100-2.900 4.200-.5z" fill="#fff6d6"/>',
}
export type Picture = keyof typeof PICTURES
export function picture(name: Picture): SVGElement {
  const box = document.createElement('div')
  box.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true">${PICTURES[name]}</svg>`
  return box.firstElementChild as SVGElement
}

/** A word that jumps at you and is gone. It never takes part in the layout. A `low` one leaves the heads free where there is no sky above them. */
export function shout(where: HTMLElement, text: string, look: 'roar' | 'good' | 'soft' = 'roar', low = false): void {
  where.querySelectorAll('.shout').forEach(old => old.remove())
  const word = h('p.shout', { textContent: text, 'aria-live': 'polite' })
  word.dataset.look = look
  word.classList.toggle('low', low)
  // Long shouts get smaller letters, so that every one stays on its line.
  word.style.setProperty('--letters', String(Math.max(5, text.length)))
  word.onanimationend = () => word.remove()
  where.append(word)
}
