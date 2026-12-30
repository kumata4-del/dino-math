// Everything that is wrong with the way the screen is laid out, as a list of texts. Runs inside of the page.
() => {
  const out = [], W = innerWidth, H = innerHeight, screen = document.querySelector('#app').dataset.screen
  // A shouted word swings out for a moment. The box of a letter is a little higher than its line.
  for (const e of document.querySelectorAll('#app:not(:has(.shout)), .panel, .shelf, .levels, .genres, .menu, .board:not(:has(.flower)), .say, .story, .story p, .clues, .clues li, .card, .genre, .hint')) if (e.scrollHeight > e.clientHeight + (e.matches('p, li, .card') ? 3 : 1) || e.scrollWidth > e.clientWidth + 1) out.push(`does not fit: ${e.id || e.className} ${e.scrollWidth}x${e.scrollHeight} in ${e.clientWidth}x${e.clientHeight}`)
  // The page for parents may be longer than a phone, but never wider.
  for (const e of document.querySelectorAll('.sheet')) if (e.scrollWidth > e.clientWidth + 1) out.push(`too wide: ${e.scrollWidth} in ${e.clientWidth}`)
  const words = [], sheet = document.querySelector('.sheet')?.getBoundingClientRect()
  const walk = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const node = walk.currentNode, el = node.parentElement
    if (!node.data.trim() || el.closest('.shout') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const range = document.createRange(); range.selectNodeContents(node)
    for (const r of range.getClientRects()) if (!sheet || !el.closest('.sheet') || (r.top >= sheet.top && r.bottom <= sheet.bottom)) words.push({ text: node.data, el, r })
  }
  for (const { text, el, r } of words) {
    if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) out.push(`off the screen: ${text}`)
    const box = el.closest('button, .sum, .hint, .ask, .art, .panel, .sheet')?.getBoundingClientRect()
    if (box && (r.left < box.left - 1 || r.right > box.right + 1 || (el.closest('.art, .card') && (r.top < box.top - 3 || r.bottom > box.bottom + 3)))) out.push(`sticks out of its box: ${text}`)
  }
  words.forEach((a, i) => words.slice(i + 1).forEach(b => {
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
    if (a.el !== b.el && w > 2 && h > Math.min(a.r.height, b.r.height) * .3) out.push(`on top of each other: ${a.text} / ${b.text}`)
  }))
  for (const b of document.querySelectorAll('button')) {
    const r = b.getBoundingClientRect(), least = b.matches('.card, .level, .genre, .menu button, .entry') ? 64 : b.matches('.slot') ? 26 : 44
    if (r.width && (r.width < least || r.height < least - .5)) out.push(`too small to touch: ${b.textContent || b.ariaLabel} ${r.width | 0}x${r.height | 0}`)
    if (r.width && !b.matches('.slot') && !b.closest('.sheet') && (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1)) out.push(`button off the screen: ${b.textContent || b.ariaLabel}`)
  }
  const place = what => document.querySelector(what)?.getBoundingClientRect(), hint = place('.hint'), bar = place('.bar'), board = place('.board'), art = place('.art')
  if (hint && hint.top < bar.bottom - 1) out.push(`the hint reaches into the bar: ${bar.bottom - hint.top | 0}`)
  if (hint && board?.width && hint.bottom > board.top + 1 && hint.right > board.left + 1) out.push('the hint covers the board')
  if (art?.width && (art.height < 120 || art.width < 200 || art.bottom > board.bottom + 1)) out.push(`the board is too small: ${art.width | 0}x${art.height | 0}`)
  for (const i of document.querySelectorAll('.entry img')) if (i.getBoundingClientRect().height < 24) out.push(`picture too small: ${i.closest('.entry').textContent} ${i.getBoundingClientRect().height | 0}`)
  for (const i of document.images) if (i.complete && !i.naturalWidth) out.push(`no picture: ${i.src}`)
  return out.map(x => `${screen}: ${x}`)
}
