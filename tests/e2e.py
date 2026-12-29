"""Plays the built game in real Chrome. One job at a time on this PC: the lock is in chrome.py.

  python -X utf8 tests/e2e.py                        everything (about four minutes)
  python -X utf8 tests/e2e.py dig --views tate       one part on one screen
  python -X utf8 tests/e2e.py --shots work/shots     keeps a picture of every screen

Parts: dig (sums, hint, hatching), slip (a wrong answer, then home), fight (attack to victory), book (album, partner, rare colours), adult (parents'
page, reset), offline (no connection), sound (every noise is there and not too loud).
"""
import argparse
import json
import pathlib
import re
import sys

from chrome import ROOT, VIEWS, chrome, open_page, site

sys.path.insert(0, str(ROOT / "tools"))
GPU = ("--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu")
ALL = ["trex", "tricera", "stego", "spino", "brachio", "ptera", "ankylo", "raptor", "mosa", "pachy", "carno", "para", "therizino", "dilopho"]

# Everything that is wrong with the way the screen is laid out.
LAYOUT = """() => {
  const out = [], W = innerWidth, H = innerHeight, screen = document.querySelector('#app').dataset.screen
  // A shouted word swings out for a moment.
  for (const e of document.querySelectorAll('#app:not(:has(.shout)), .sheet, .panel, .shelf, .levels, .menu')) if (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) out.push(`does not fit: ${e.id || e.className} ${e.scrollWidth}x${e.scrollHeight} in ${e.clientWidth}x${e.clientHeight}`)
  const words = []
  const walk = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const node = walk.currentNode, el = node.parentElement
    if (!node.data.trim() || el.closest('.shout') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const range = document.createRange(); range.selectNodeContents(node)
    for (const r of range.getClientRects()) words.push({ text: node.data, el, r })
  }
  for (const { text, el, r } of words) {
    if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) out.push(`off the screen: ${text}`)
    const box = el.closest('button, .sum, .hint, .panel, .sheet')?.getBoundingClientRect()
    if (box && (r.left < box.left - 1 || r.right > box.right + 1)) out.push(`sticks out of its box: ${text}`)
  }
  words.forEach((a, i) => words.slice(i + 1).forEach(b => {
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
    if (a.el !== b.el && w > 2 && h > Math.min(a.r.height, b.r.height) * .3) out.push(`on top of each other: ${a.text} / ${b.text}`)
  }))
  for (const b of document.querySelectorAll('button')) {
    const r = b.getBoundingClientRect(), least = b.matches('.card, .level, .menu button, .entry') ? 64 : b.matches('.slot') ? 26 : 44
    if (r.width && (r.width < least || r.height < least - .5)) out.push(`too small to touch: ${b.textContent || b.ariaLabel} ${r.width | 0}x${r.height | 0}`)
    if (r.width && !b.matches('.slot') && (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1)) out.push(`button off the screen: ${b.textContent || b.ariaLabel}`)
  }
  for (const i of document.images) if (i.complete && !i.naturalWidth) out.push(`no picture: ${i.src}`)
  return out.map(x => `${screen}: ${x}`)
}"""
SUM = """() => { const [a, b] = [...document.querySelectorAll('.sum span')].map(e => +e.textContent), plus = document.querySelector('.sum i').textContent === '＋'
  return { a, b, plus, answer: plus ? a + b : a - b, cards: [...document.querySelectorAll('.card')].map(c => +c.textContent), hint: !!document.querySelector('.hint') } }"""


class Player:
    def __init__(self, browser, url, view, shots, save=None):
        self.view, self.shots, self.errors = view, shots, []
        start = f"localStorage.getItem('dino-math') || localStorage.setItem('dino-math', {json.dumps(json.dumps(save))})" if save else ""
        self.page, self.trouble = open_page(browser, url, view, start)
        self.at("home")
        self.page.wait_for_timeout(900)

    def check(self, fine, what):
        if not fine:
            self.errors.append(f"{self.view}: {what}")

    def until(self, js, what, seconds=12):
        # The page forbids eval, so waiting inside of it is not possible.
        for _ in range(seconds * 20):
            if self.page.evaluate(js):
                return True
            self.page.wait_for_timeout(50)
        raise AssertionError(f"{self.view}: never came: {what}")

    def at(self, screen, seconds=12):
        self.until(f"document.querySelector('#app')?.dataset.screen === '{screen}'", screen, seconds)
        # A new screen ignores touches for a moment.
        self.page.wait_for_timeout(700)

    def shows(self, screen):
        return self.page.evaluate("document.querySelector('#app').dataset.screen") == screen

    def look(self, name):
        self.errors += [f"{self.view} {name}: {x}" for x in self.page.evaluate(LAYOUT)]
        if self.shots:
            self.page.screenshot(path=self.shots / f"{self.view}-{name}.png")

    def save(self):
        return json.loads(self.page.evaluate("localStorage.getItem('dino-math')"))

    def ready(self):
        self.until("!!document.querySelector('.card:not(:disabled)') && !document.querySelector('.answer.right')", "the next sum")
        self.page.wait_for_timeout(400)
        return self.page.evaluate(SUM)

    def tap(self, number):
        self.page.locator(".card").filter(has_text=re.compile(f"^{number}$")).click()

    def hold(self, selector, ms=1800):
        page = self.page
        page.hover(selector)
        if self.view == "pc":
            page.mouse.down()
            page.wait_for_timeout(ms)
            page.mouse.up()
        else:
            # A real finger: lifting it clicks what is under it by then.
            box, touch = page.locator(selector).bounding_box(), page.context.new_cdp_session(page)
            touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": box["x"] + box["width"] / 2, "y": box["y"] + box["height"] / 2}]})
            page.wait_for_timeout(ms)
            touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        page.wait_for_timeout(250)


def dig(p, stage):
    page = p.page
    p.look("home")
    page.click(".view")
    page.wait_for_timeout(650)
    p.look("home-roar")
    spot = page.locator(".menu .dig").bounding_box()
    for _ in range(2):
        page.mouse.click(spot["x"] + spot["width"] / 2, spot["y"] + spot["height"] / 2)
        page.wait_for_timeout(120)
    p.at("stages")
    p.look("stages")
    page.click(f".level:nth-child({stage})")
    p.at("play")
    q = p.ready()
    page.wait_for_timeout(500)
    p.look("sum")
    wrong = [n for n in q["cards"] if n != q["answer"]]
    p.check(page.locator(".clock").count() == 0, "no clock unless a parent wants one")
    p.tap(wrong[0])
    p.check(page.locator(".shout").last.text_content() == "おしい！ もういっかい！", "kind words")
    page.wait_for_timeout(250)
    p.look("wrong")
    p.check(page.locator(".card.wrong:disabled").count() == 1 and not page.evaluate(SUM)["hint"], "one wrong answer drops one card and nothing else")
    p.ready()
    page.wait_for_timeout(450)
    p.tap(wrong[1])
    p.until("!!document.querySelector('.hint')", "the hint after two wrong answers")
    page.wait_for_timeout(1800)
    p.look("hint")
    eggs = page.locator(".slot.first, .slot.second")
    p.check(eggs.count() == q["answer"] and page.locator(".slot.gone").count() == (0 if q["plus"] else q["b"]), f"eggs for {q}")
    for i in range(eggs.count()):
        eggs.nth(i).click()
    p.check(eggs.last.text_content() == str(q["answer"]), "counting the eggs leads to the answer")
    p.look("counted")
    p.ready()
    p.tap(q["answer"])
    page.wait_for_timeout(500)
    p.look("right")
    for i in range(4):
        q = p.ready()
        p.check(not q["hint"], "a new sum starts without the hint")
        if i == 1:
            page.click(".help")
            page.wait_for_timeout(1500)
            p.check(page.evaluate(SUM)["hint"], "the hint button")
            p.look("hint-asked")
        if i == 3:
            p.look("cracked")
        p.tap(q["answer"])
    p.at("born")
    page.wait_for_timeout(330)
    p.look("hatching")
    p.until("!!document.querySelector('.news')", "the news")
    page.wait_for_timeout(1100)
    p.look("born")
    s = p.save()
    p.check(len(s["dinos"]) == 2 and s["solved"] == 5 and s["clears"][str(stage)] == 1 and s["streak"] == 4 and sum(s["misses"].values()) == 2, f"the save after the first egg: {s}")
    page.wait_for_timeout(1300)


def slip(p):
    """Ten right in a row, one wrong answer, and home without the right one."""
    page = p.page
    page.click(".menu .dig")
    p.at("stages")
    page.click(".level:nth-child(1)")
    p.at("play")
    q = p.ready()
    places = "[...document.querySelectorAll('.card')].map(c => { const r = c.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round) })"
    before, wrong = page.evaluate(places), next(n for n in q["cards"] if n != q["answer"])
    p.tap(wrong)
    p.ready()
    p.look("gone")
    p.check(not page.locator(".card.wrong").is_visible() and page.locator(".card:visible").count() == 3, "the wrong card is gone")
    p.check(page.evaluate("getComputedStyle(document.querySelector('.card.wrong')).opacity") == "0", "nothing of it is left to see")
    p.check(page.get_by_role("button", name=str(wrong), exact=True).count() == 0, "nor to hear for a screen reader")
    p.check(page.evaluate(places) == before, "the other cards stay where they were")
    x, y, w, h = before[q["cards"].index(wrong)]
    page.mouse.click(x + w / 2, y + h / 2)
    s, key = p.save(), f"{q['a']}{'+' if q['plus'] else '-'}{q['b']}"
    p.check((s["streak"], s["best"], s["misses"], s["solved"]) == (0, 10, {key: 1}, 41), f"the wrong answer is kept at once: {s}")
    p.check(s["recent"][-1:] == [key], "the next round does not begin with the sum that was left")
    page.click(".bar .round")
    p.at("home")
    p.hold(".gate")
    p.at("grownup")
    p.check(page.locator(".sheet li").all_text_contents() == [key.replace("+", "＋").replace("-", "－")], "and the parents see it")
    p.look("slip-adult")
    page.reload()
    p.at("home")
    p.check((p.save()["streak"], p.save()["misses"]) == (0, {key: 1}), "also after a restart")


def fight(p, first):
    page, before = p.page, p.save()
    page.click(".menu .fight")
    p.at("stages")
    page.click(".level:nth-child(1)")
    p.at("play")
    page.wait_for_timeout(700)
    p.look(f"foe{first}")
    count = page.locator(".hearts i").count()
    p.check(5 <= count <= 7, f"{count} hearts")
    for i in range(count):
        q = p.ready()
        if i == 1:
            p.tap(next(n for n in q["cards"] if n != q["answer"]))
            p.check(page.locator(".hearts .gone").count() == 1, "a wrong answer costs nothing")
            p.ready()
            page.wait_for_timeout(500)
        p.tap(q["answer"])
        if i < 3:
            page.wait_for_timeout(1130)
            p.look(f"attack{first}-{i}")
    p.at("born")
    page.wait_for_timeout(250)
    p.look(f"beaten{first}")
    p.until("!!document.querySelector('.news')", "the medal")
    page.wait_for_timeout(1400)
    p.look(f"won{first}")
    after = p.save()
    p.check(after["medals"] == before["medals"] + 1 and after["shiny"] == before.get("shiny", 0) + 1, "medal and glittering egg")
    p.check(page.locator(".hearts .gone").count() == count, "all hearts gone")


def book(p):
    page = p.page
    page.click(".menu .book")
    p.at("book")
    page.wait_for_timeout(500)
    p.look("book")
    p.check(page.locator(".entry").count() == len(ALL) and page.locator(".unknown").count() == 0, "all in the album")
    for i, name in enumerate(ALL):
        page.click(f".entry:nth-child({i + 1})")
        p.at("page")
        page.wait_for_timeout(1050)
        p.look(f"page-{name}")
        if i == 1:
            page.click(".view")
            page.wait_for_timeout(700)
            p.look("page-roar")
            page.click("text=レアの いろ")
            page.wait_for_timeout(900)
            p.look("page-rare")
            page.click("text=あいぼうに する")
            page.wait_for_timeout(300)
            p.check(p.save()["partner"] == {"id": name, "rare": True}, "the new partner is kept")
            page.reload()
            p.at("home")
            page.wait_for_timeout(900)
            p.look("home-rare")
            page.click(".menu .book")
            p.at("book")
            continue
        page.click(".bar .round")
        p.at("book")
    page.click(".entry:nth-child(3)")
    p.at("page")
    page.go_back()
    p.at("home")


def adult(p):
    page = p.page
    page.click(".gate")
    page.wait_for_timeout(400)
    p.check(p.shows("home"), "a short touch does not open the parents' page")

    hold = p.hold
    hold(".gate", 800)
    p.check(p.shows("home"), "nor does half a hold")
    hold(".gate")
    p.at("grownup")
    p.look("adult")
    # The same game in a second window: neither may write over the other.
    other = page.context.new_page()
    other.goto(page.url)
    other.evaluate("localStorage.setItem('dino-math', JSON.stringify({ ...JSON.parse(localStorage.getItem('dino-math')), medals: 3 }))")
    other.close()
    p.at("home")
    hold(".gate")
    p.at("grownup")
    p.check(page.locator(".sheet li").all_text_contents() == ["7＋5", "13－5", "8＋6"], "the hard sums, worst first")
    page.get_by_role("radio", name="むずかしい").check()
    page.get_by_role("radio", name="20秒でヒント").check()
    p.check((p.save()["level"], p.save()["timer"]) == ("hard", True), "the choices are kept")
    p.check(p.save()["medals"] == 3, "what the other window won is kept")
    # The clock only brings the eggs. Nothing is lost.
    page.click(".bar .round")
    p.at("home")
    page.click(".menu .dig")
    p.at("stages")
    page.click(".level:nth-child(4)")
    p.at("play")
    p.ready()
    p.look("clock")
    p.check(page.locator(".clock").count() == 1, "the clock runs")
    p.until("!!document.querySelector('.hint')", "the hint after 20 seconds", 25)
    page.go_back()
    p.at("home")
    hold(".gate")
    p.at("grownup")
    page.click("text=データを初期化")
    page.wait_for_timeout(100)
    p.look("adult-reset")
    page.click(".danger")
    page.wait_for_timeout(300)
    p.check(p.save()["solved"] == 41, "one touch deletes nothing")
    hold(".danger")
    p.at("home")
    s = p.save()
    p.check((s["solved"], list(s["dinos"]), s["level"]) == (0, ["trex"], "normal"), "everything is gone after the reset")


def offline(p):
    page = p.page
    p.until("!!navigator.serviceWorker && !!navigator.serviceWorker.controller", "the offline copy", 30)
    page.context.set_offline(True)
    page.reload()
    p.at("home")
    page.wait_for_timeout(1200)
    p.look("offline")
    page.click(".menu .book")
    p.at("book")
    page.click(".entry:last-child")
    p.at("page")
    page.wait_for_timeout(900)
    p.look("offline-page")


def sound():
    from serve import tool
    with tool("look.html", "?id=trex&views=side&w=64&h=64") as page:
        loud = page.evaluate("""async () => {
          const { SOUNDS, cry, makeOut } = await import('/src/sound.ts'), { SPECIES } = await import('/src/dino/species.ts'), out = {}
          const take = async (name, make) => {
            const ctx = new OfflineAudioContext(1, 44100 * 3.2, 44100); make(makeOut(ctx))
            const wave = (await ctx.startRendering()).getChannelData(0); let top = 0, sum = 0
            for (const x of wave) { top = Math.max(top, Math.abs(x)); sum += x * x }
            out[name] = [top, Math.sqrt(sum / wave.length), wave.some(x => !Number.isFinite(x))]
          }
          for (const [name, make] of Object.entries(SOUNDS)) await take(name, o => make(o, 0.02, 1))
          for (const s of SPECIES) await take(s.id, o => cry(o, 0.02, s.voice))
          return out }""")
    wrong = [f"sound {k}: loudest {top:.2f}, middle {mid:.4f}" for k, (top, mid, bad) in loud.items() if bad or not 0.03 < top < 1.05 or mid < 0.0015]
    print("sound", " ".join(f"{k} {v[0]:.2f}" for k, v in loud.items()))
    return wrong


FULL = {"dinos": {i: {"normal": 1, "rare": 1} for i in ALL}, "partner": {"id": "trex", "rare": False}, "misses": {"7+5": 3, "13-5": 2, "8+6": 1}, "solved": 41, "best": 9, "medals": 0}

if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("parts", nargs="*", default=["dig", "slip", "fight", "book", "adult", "offline", "sound"])
    a.add_argument("--views", default="pc,tate,yoko")
    a.add_argument("--shots")
    a.add_argument("--site", default=str(ROOT / "docs"))
    o = a.parse_args()
    shots = pathlib.Path(o.shots) if o.shots else None
    if shots:
        shots.mkdir(parents=True, exist_ok=True)
    errors = sound() if "sound" in o.parts else []
    if any(part != "sound" for part in o.parts):
        with site(pathlib.Path(o.site)) as url, chrome(*GPU) as browser:
            for n, view in enumerate(o.views.split(",")):
                for part in o.parts:
                    if part == "sound" or (part == "offline" and n):
                        continue
                    for turn in range(2 if part == "fight" else 1):
                        save = None if part == "dig" else {**FULL, "streak": 10, "best": 10, "misses": {}} if part == "slip" else {**FULL, "medals": turn, "partner": {"id": ["trex", "spino"][turn], "rare": bool(turn)}} if part == "fight" else FULL
                        p = Player(browser, url, view, shots, save)
                        try:
                            {"dig": lambda: dig(p, 1 + (list(VIEWS).index(view) + 1) % 3), "slip": lambda: slip(p), "fight": lambda: fight(p, turn), "book": lambda: book(p), "adult": lambda: adult(p), "offline": lambda: offline(p)}[part]()
                        except Exception as e:
                            p.errors.append(f"{view} {part}: {e}")
                            if shots:
                                p.page.screenshot(path=shots / f"{view}-{part}-failed.png")
                        errors += p.errors + [f"{view} {part}: {t}" for t in p.trouble]
                        p.page.context.close()
                    print(view, part, "done")
    print("\n".join(dict.fromkeys(errors)) or "nothing wrong")
    sys.exit(bool(errors))
