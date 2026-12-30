"""Plays the built game in real Chrome. One job at a time on this PC: the lock is in chrome.py.

  python -X utf8 tests/e2e.py                        everything (about a quarter of an hour)
  python -X utf8 tests/e2e.py dig --views tate       one part on one screen
  python -X utf8 tests/e2e.py --shots work/shots     keeps a picture of every screen

Parts: dig (sums, hint, hatching), slip (a wrong answer, then home), fight (attack to victory), genres (an egg with each of the other genres and with
the mix, a battle with one of them), medals (three battles that bring rewards, the great attack, the crown), gifts (an old save with many medals:
six shows, a boss as the partner, crown off, restart), hole (a sum like ？＋3＝8, which only the mix has), book (album, partner, rare colours), adult (parents' page, genres on and off, reset), offline (no connection),
music (the song of each screen, sound button, switch of the parents, another app in front, no connection), sound (every noise is there and not too loud). All but dig begin with a save of version 1.0.0, from before there were genres.
"""
import argparse
import io
import json
import pathlib
import re
import sys

from PIL import Image

from chrome import LAYOUT, ROOT, VIEWS, chrome, open_page, site

sys.path.insert(0, str(ROOT / "tools"))
GPU = ("--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu")
GENRES = ["space", "info", "search", "kanji", "words", "all"]
STAGES = ["10までの たしざん", "くりあがりの たしざん", "ひきざん"]
PUZZLES = {
    "space:blocks": "積み木の数", "space:piece": "形合わせ", "space:sky": "上から見た形", "space:shade": "影当て", "space:island": "島の地図", "space:mirror": "鏡うつし",
    "info:row": "並びの決まり", "info:grow": "数の並び", "info:clues": "比べっこ推理", "info:scale": "天びん", "info:graph": "グラフ",
    "search:maze": "迷路", "search:vines": "あみだくじ", "search:arrows": "矢印の道", "search:latin": "マス目のパズル", "search:pair": "合わせていくつ",
    "words:blank": "文の穴うめ", "words:chain": "しりとり", "words:story": "お話の読み取り",
}
ALL = ["trex", "tricera", "stego", "spino", "brachio", "ptera", "ankylo", "raptor", "mosa", "pachy", "carno", "para", "therizino", "dilopho", "giga", "quetz"]
# The save after so many battles, with everything celebrated.
MASTER = {"medals": 15, "cheered": 15}

SUM = """() => { const [a, b] = [...document.querySelectorAll('.sum span')].map(e => +e.textContent), plus = document.querySelector('.sum i').textContent === '＋', hole = document.querySelector('.sum').firstElementChild.matches('.answer')
  return { a, b, plus, hole, answer: hole ? b - a : plus ? a + b : a - b, cards: [...document.querySelectorAll('.card')].map(c => +c.textContent), hint: !!document.querySelector('.hint') } }"""


# Notes which song starts and stops, and listens to all that goes to the speaker.
EARS = """(() => {
  const names = new WeakMap(), notes = new WeakMap(), songs = [], base = BaseAudioContext.prototype, { arrayBuffer } = Response.prototype, { decodeAudioData } = base, { connect } = AudioNode.prototype
  const { start } = AudioBufferSourceNode.prototype, { stop } = AudioScheduledSourceNode.prototype
  let ear
  Response.prototype.arrayBuffer = async function () { const all = await arrayBuffer.call(this); names.set(all, /(home|battle|book)-[^/]*mp3$/.exec(this.url)?.[1]); return all }
  base.decodeAudioData = async function (all) { const name = names.get(all), wave = await decodeAudioData.call(this, all); names.set(wave, name); return wave }
  AudioBufferSourceNode.prototype.start = function (...a) { const name = names.get(this.buffer); if (name) { const s = { name, ctx: this.context, ends: Infinity }; songs.push(s); notes.set(this, s) } return start.apply(this, a) }
  AudioScheduledSourceNode.prototype.stop = function (...a) { if (notes.has(this)) notes.get(this).ends = a[0]; return stop.apply(this, a) }
  AudioNode.prototype.connect = function (to, ...a) {
    if (to instanceof AudioDestinationNode && this.context instanceof AudioContext) { if (ear?.context !== this.context) ear = new AnalyserNode(this.context, { fftSize: 32768 }); connect.call(this, ear) }
    return connect.call(this, to, ...a)
  }
  window.ears = () => {
    const wave = new Float32Array(32768), on = ear?.context.state === 'running'
    if (on) ear.getFloatTimeDomainData(wave)
    return { on: songs.filter(s => s.ends === Infinity && s.ctx.state === 'running').map(s => s.name), started: songs.length, loud: Math.sqrt(wave.reduce((n, x) => n + x * x, 0) / wave.length) }
  }
})()"""


class Player:
    def __init__(self, browser, url, view, shots, save=None, before=""):
        self.view, self.shots, self.errors = view, shots, []
        start = f"localStorage.getItem('dino-math') || localStorage.setItem('dino-math', {json.dumps(json.dumps(save))})" if save else ""
        self.page, self.trouble = open_page(browser, url, view, start + ";\n" + before)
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

    def put(self, save):
        """Goes on with another save."""
        self.page.evaluate(f"localStorage.setItem('dino-math', {json.dumps(json.dumps(save))})")
        self.page.reload()
        self.at("home")
        self.page.wait_for_timeout(700)

    def look(self, name):
        self.dark = self.page.evaluate("document.querySelector('#backdrop').matches('[data-dim]')")
        self.errors += [f"{self.view} {name}: {x}" for x in self.page.evaluate(LAYOUT)]
        if self.shots:
            self.page.screenshot(path=self.shots / f"{self.view}-{name}.png")

    def gold(self):
        """How much of the scene has the colour of the crown."""
        picture = Image.open(io.BytesIO(self.page.locator(".view").screenshot())).convert("RGB")
        return sum(n for n, (r, g, b) in picture.getcolors(1 << 24) if r > 215 and 140 < g < 215 and b < 90)

    def save(self):
        return json.loads(self.page.evaluate("localStorage.getItem('dino-math')"))

    def open(self, mode, genre, stage=None):
        self.page.click(f".menu .{mode}")
        self.at("genres")
        self.page.click(f".genre.{genre}")
        if stage:
            self.at("stages")
            self.page.click(f".level:nth-child({stage})")
        self.at("play")

    def ready(self):
        self.until("!!document.querySelector('.card:not(:disabled)') && !document.querySelector('.card.right')", "the next question")
        self.page.wait_for_timeout(400)
        return self.page.evaluate(SUM) if self.page.locator(".sum").count() else None

    def solve(self, name="", hint=False):
        """Any question, by trying one card after the other. Returns what kind it was and how many wrong ones it took."""
        q, page = self.ready(), self.page
        if q:
            self.tap(q["answer"])
            return "sum", 0
        kind, cards = page.locator(".board").get_attribute("data-kind"), page.locator(".card")
        # The poster of a dinosaur may still be on its way.
        page.wait_for_timeout(250)
        self.look(f"{name}-{kind}")
        if hint:
            page.click(".help")
            page.wait_for_timeout(500)
            self.look(f"{name}-{kind}-hint")
            self.check(page.locator(".hint p").count() == 1 and page.locator(".help").is_disabled(), f"a hint for {kind}")
        for n in range(4):
            before = sum(self.save()["misses"].values())
            cards.nth(n).click()
            if page.locator(".card.right").count():
                # When the card has stopped to jump, before a low screen puts the board away.
                page.wait_for_timeout(430)
                self.look(f"{name}-{kind}-right")
                self.check(page.locator(".flower").count() == 1, f"a flower for {kind}")
                return kind, n
            self.check(sum(self.save()["misses"].values()) == before + 1, f"a wrong answer to {kind} is kept at once")
            self.ready()
            self.check(page.locator(".card:visible").count() == 3 - n, f"the wrong card of {kind} is gone")
            if n == 1:
                page.wait_for_timeout(300)
                self.check(page.locator(".hint p").count() == 1, f"the hint for {kind} after two wrong answers")
        self.check(False, f"no card is right: {kind}")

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
    p.at("genres")
    p.look("genres")
    p.check(page.locator(".genre span:not(.stars)").all_text_contents() == ["ぜんぶ", "けいさん", "くうかん", "じょうほう", "たんさく", "かんじ", "こくご"], "seven ways to play")
    page.click(".genre.calc")
    p.at("stages")
    p.look("stages")
    p.check(page.locator(".level span:not(.stars)").all_text_contents()[:3] == STAGES, "the names of the stages")
    page.click(f".level:nth-child({stage})")
    p.at("play")
    q = p.ready()
    p.check((q["plus"], q["answer"] > 10) == [(True, False), (True, True), (False, False)][stage - 1], f"stage {stage} asks {q}")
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
    p.check(len(s["dinos"]) == 2 and s["solved"] == 5 and s["clears"][str(stage)] == 1 and s["tally"]["calc"] == {"solved": 5, "right": 4, "wrong": 1} and s["streak"] == 4 and sum(s["misses"].values()) == 2, f"the save after the first egg: {s}")
    page.wait_for_timeout(1300)


def slip(p):
    """Ten right in a row, one wrong answer, and home without the right one."""
    page = p.page
    p.open("dig", "calc", 1)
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
    p.check(page.locator(".worst li span").all_text_contents() == [key.replace("+", "＋").replace("-", "－")], "and the parents see it")
    p.look("slip-adult")
    page.reload()
    p.at("home")
    p.check((p.save()["streak"], p.save()["misses"]) == (0, {key: 1}), "also after a restart")


def fight(p, first):
    page, before = p.page, p.save()
    p.open("fight", "calc", 1)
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
    # Two rounds of sums before the first battle: no star for this stage, but the first one more on the card of けいさん.
    p.check(page.locator(".prize", has_text="ほしを ゲット").count() == (not first), "a star when there is a new one")


def genres(p):
    page, kinds, slips = p.page, {}, 0
    for genre in GENRES:
        before = p.save()
        p.open("dig", genre)
        for i in range(5):
            kind, n = p.solve(f"{genre}{i}", hint=i == 0)
            slips += n > 0
            kinds.setdefault(genre, []).append(kind)
        p.at("born")
        p.until("!!document.querySelector('.news')", "the news")
        s = p.save()
        solved, right, wrong = (sum(t[k] for t in s["tally"].values()) for k in ("solved", "right", "wrong"))
        p.check(s["solved"] == solved == before["solved"] + 5 and s["clears"][genre] == 1 and wrong == slips and right + wrong == solved - 41, f"the save after {genre}: {s}")
        page.wait_for_timeout(1300)
        page.click(".bar .round")
        p.at("home")
    p.check(all(len(set(k)) > 1 for g, k in kinds.items()), f"not five times the same: {kinds}")
    # A battle, too: here the board has to share the screen with two dinosaurs.
    p.open("fight", ["words", "space", "search"][list(VIEWS).index(p.view)])
    count = page.locator(".hearts i").count()
    for i in range(count):
        p.solve(f"battle{i}", hint=i == 1)
        if i < 2:
            page.wait_for_timeout(1130)
            p.look(f"battle{i}-attack")
    p.at("born")
    p.until("!!document.querySelector('.news')", "the medal")
    page.wait_for_timeout(1400)
    p.look("battle-won")
    page.click(".bar .round")
    p.at("home")
    p.hold(".gate")
    p.at("grownup")
    p.look("adult-genres")
    page.evaluate("document.querySelector('.sheet').scrollTo(0, 1e4)")
    p.look("adult-genres-end")
    s = p.save()
    want = [x for t in s["tally"].values() for x in (f"{100 * t['right'] // (t['right'] + t['wrong'])}%" if t["right"] + t["wrong"] else "まだ", f"{t['solved']}問")]
    p.check(page.locator(".meter b").all_text_contents() == want, f"the numbers of each genre: {want}")
    p.check(page.evaluate("[...document.querySelectorAll('.meter.share')].map(m => Math.round(100 * m.style.getPropertyValue('--share')))") == [round(100 * t["right"] / max(1, t["right"] + t["wrong"])) for t in s["tally"].values()], "and the length of the bars")
    shown, hard = page.locator(".worst li span").all_text_contents(), {g: sorted((n for k, n in s["misses"].items() if (k.split(":")[0] if ":" in k else "calc") == g), reverse=True)[:4] for g in s["tally"]}
    p.check(len(shown) == sum(map(len, hard.values())), f"what went wrong, by genre: {shown}")
    p.check(all(PUZZLES[k] in shown for k, n in s["misses"].items() if k in PUZZLES and n > (hard[k.split(":")[0]] + [0] * 4)[3]), f"the names of the puzzles: {shown} / {s['misses']}")


def hole(p):
    """？＋2＝9: with this die the mix begins with it."""
    page = p.page
    page.evaluate("Math.random = () => 0.9")
    p.open("dig", "all")
    q = p.ready()
    p.check(q["hole"] and (q["a"], q["b"]) == (2, 9), f"a sum with a hole: {q}")
    p.look("hole")
    p.tap(next(n for n in q["cards"] if n != q["answer"]))
    p.ready()
    page.click(".help")
    page.wait_for_timeout(1500)
    p.look("hole-hint")
    eggs = page.locator(".slot.first")
    p.check(eggs.count() == q["answer"] and page.locator(".slot.known").count() == q["a"], "the eggs that are there and those that are missing")
    p.tap(q["answer"])
    page.wait_for_timeout(500)
    p.look("hole-right")
    p.ready()
    s = p.save()
    p.check((s["misses"].get("?+2=9"), s["tally"]["calc"]) == (1, {"solved": 42, "right": 0, "wrong": 1}), f"the save after a hole: {s}")
    page.click(".bar .round")
    p.at("home")
    p.hold(".gate")
    p.at("grownup")
    p.check("□＋2＝9" in page.locator(".worst li span").all_text_contents(), "and the parents see it")


def book(p):
    page = p.page
    page.click(".menu .book")
    p.at("book")
    page.wait_for_timeout(500)
    p.look("book")
    p.check(page.locator(".entry").count() == len(ALL) and page.locator(".unknown").count() == 0, "all in the album")
    p.check(page.locator(".bosses .entry b").all_text_contents() == ["ギガノトサウルス", "ケツァルコアトルス"], "the two bosses in a frame of their own")
    for i, name in enumerate(ALL):
        page.locator(".entry").nth(i).click()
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


def meter(p, words):
    text = p.page.locator(".road").inner_text().replace("\n", " ")
    p.check(text == words, f"the way to the next reward: {text} / {words}")
    # The last picture of the slots is an arrow.
    empty = p.page.locator(".road .slots > svg:not(.on)").count() - 1
    p.check("バトル マスター" in words or f"あと {empty}こ" in words, f"{empty} empty places for medals")


def beat(p, name, great):
    """A battle without a wrong answer. With five medals every blow is a great one."""
    page = p.page
    p.open("fight", "calc", 1)
    page.wait_for_timeout(500)
    p.look(f"{name}-foe")
    count = page.locator(".hearts i").count()
    for i in range(count):
        p.tap(p.ready()["answer"])
        if i in (0, count - 1):
            dark = False
            if great:
                p.until(f"document.querySelector('.shout')?.textContent === '{'とどめだ！' if i else 'ひっさつわざ！'}'", "the name of the great attack")
            for k, ms in enumerate([450, 500, 380, 160, 260] if great else [900]):
                page.wait_for_timeout(ms)
                p.look(f"{name}-blow{i}-{k}")
                dark = dark or p.dark
            p.check(dark == great, "the landscape gets dark for the great attack")
    p.until("!!document.querySelector('.news')", "the medal")


def medals(p):
    page = p.page
    for before, partner, great, title, way in [(2, "trex", False, "おうかんを ゲット！", "つぎの ごほうびまで メダル あと 2こ！"), (6, ["spino", "stego", "tricera"][list(VIEWS).index(p.view)], True, "ギガノトサウルス", "つぎの ごほうびまで メダル あと 3こ！"), (14, "quetz", True, "にじいろケツァル", "バトル マスター！")]:
        p.put({**FULL, "medals": before, "cheered": before, "partner": {"id": partner, "rare": False}})
        p.check(page.locator(".crown").count() == (before > 2), "a button for the crown only when it is won")
        meter(p, "つぎの ごほうびまで メダル あと 1こ！")
        p.look(f"medal{before}-home")
        beat(p, f"medal{before}", great)
        s = p.save()
        p.check((s["medals"], s["cheered"], "giga" in s["dinos"], "quetz" in s["dinos"]) == (before + 1, before, before + 1 >= 7, before + 1 >= 10), f"kept before the show: {s}")
        page.wait_for_timeout(900)
        p.look(f"medal{before}-won")
        # Nobody touches anything: the show begins by itself.
        p.until("!document.querySelector('.news')", "the show")
        for k in range(4):
            page.wait_for_timeout(650)
            p.look(f"medal{before}-show{k}")
        p.until(f"document.querySelector('.news h2')?.textContent === '{title}'", title)
        page.wait_for_timeout(1500)
        p.look(f"medal{before}-news")
        meter(p, way)
        p.check(p.save()["cheered"] == before + 1, "celebrated")
        page.click(".next .fight" if before == 2 else ".next .book")
        p.at("genres" if before == 2 else "home")
        if before == 2:
            page.go_back()
            p.at("home")
        page.wait_for_timeout(500)
        p.look(f"medal{before}-after")
        p.check(page.locator(".gift").count() == 0 and page.locator(".crown[aria-pressed=true]").count() == 1, "nothing left to unwrap, and the crown is on")
        meter(p, way)


def gifts(p):
    """What the save of a child looks like who had 28 patterns and 23 medals before there were rewards."""
    page = p.page
    p.look("gifts-home")
    p.check(all(p.save()[k] == v for k, v in OLD.items()), "nothing is touched before")
    page.click(".menu .gift")
    names = ["おうかんを ゲット！", "ひっさつわざを おぼえた！", "ギガノトサウルス", "ケツァルコアトルス", "かみなりギガノト", "にじいろケツァル"]
    for i, name in enumerate(names):
        p.at("born")
        p.until(f"document.querySelector('.news h2')?.textContent === '{name}'", name)
        page.wait_for_timeout(1200)
        p.look(f"gift{i}")
        if i == 1:
            # Home in the middle of it: the rest waits.
            page.click(".bar .round")
            p.at("home")
            page.click(".menu .gift")
        elif i < 5:
            page.click(".next .gift")
    page.click(".next .dig")
    page.wait_for_timeout(200)
    s = p.save()
    p.check((s["partner"], s["cheered"], s["dinos"]["giga"], s["dinos"]["quetz"]) == ({"id": "quetz", "rare": True}, 15, {"normal": 1, "rare": 1}, {"normal": 1, "rare": 1}), f"the save after six gifts: {s}")
    p.check(all(s[k] == v for k, v in OLD.items() if k not in ("partner", "dinos")) and all(s["dinos"][k] == v for k, v in OLD["dinos"].items()), "and all that was there is still there")
    page.click(".next .book")
    p.at("home")
    page.click(".crown")
    page.wait_for_timeout(300)
    p.check(p.save()["crown"] is False and page.locator(".crown[aria-pressed=false]").count() == 1, "the crown is off")
    page.reload()
    p.at("home")
    page.wait_for_timeout(900)
    p.look("gifts-uncrowned")
    p.check(page.locator(".crown[aria-pressed=false]").count() == 1 and page.locator(".view").get_attribute("aria-label") == "にじいろケツァル", "and stays off, and the partner stays")
    page.click(".crown")
    page.click(".menu .book")
    p.at("book")
    p.look("gifts-book")
    page.click(".bosses .entry")
    p.at("page")
    page.wait_for_timeout(900)
    p.look("gifts-giga")
    page.click("text=レアの いろ")
    p.at("page")
    page.wait_for_timeout(900)
    p.look("gifts-giga-rare")
    crowned = p.gold()
    page.click(".wrap .crown")
    page.wait_for_timeout(1500)
    p.check(p.save()["crown"] is False and crowned > p.gold() + 300, f"also here the crown comes off: {crowned} and {p.gold()} golden points")
    p.look("gifts-giga-bare")
    # The fullest news there is: a rare boss and three places for medals. Nobody sees the show while the page is hidden, so it waits.
    p.put({**OLD, "medals": 12, "cheered": 10})
    page.click(".menu .gift")
    p.at("born")
    page.evaluate("Object.defineProperty(document, 'hidden', { get: () => window.away, configurable: true }), (window.away = true)")
    page.wait_for_timeout(6000)
    p.check(p.save()["cheered"] == 10 and page.locator(".news").count() == 0, "the show waits for the child")
    page.evaluate("window.away = false, document.dispatchEvent(new Event('visibilitychange'))")
    p.until("document.querySelector('.news h2')?.textContent === 'かみなりギガノト'", "and goes on")
    page.wait_for_timeout(1200)
    p.look("gifts-rare")
    p.check(p.save()["cheered"] == 12, "now it was seen")
    # Taken off before its show: whoever celebrates the crown wears it.
    p.put({**OLD, "medals": 4, "cheered": 0, "crown": False})
    page.click(".menu .gift")
    p.at("born")
    p.until("!!document.querySelector('.news')", "the crown")
    p.check(p.save()["crown"] is True, "the crown is on after its show")
    # Fewer medals: the album shows what is to be won.
    p.put({**OLD, "medals": 8, "cheered": 8})
    page.click(".menu .book")
    p.at("book")
    p.look("gifts-goal")
    p.check(page.locator(".bosses .unknown").inner_text().strip() == "メダル 10こ" and "15／16" in page.locator(".bar h2").inner_text(), "one boss is there, the other has its goal")
    page.click(".bosses .entry")
    p.at("page")
    p.check(page.locator(".panel .prize").inner_text() == "メダル 12こで レアの いろ！", "the goal of the rare colour")
    p.look("gifts-goal-page")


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
    p.check(page.locator(".worst li span").all_text_contents() == ["7＋5", "13－5", "8＋6"], "the hard sums, worst first")
    p.check(page.locator(".meter b").all_text_contents() == ["まだ", "41問"] + ["まだ", "0問"] * 5, "what an old save knows belongs to the sums")
    for name in ["計算", "空間認識", "探索", "漢字", "国語"]:
        page.get_by_label(name, exact=True).uncheck()
    p.check(p.save()["off"] == ["calc", "space", "search", "kanji", "words"], f"genres that are off: {p.save()['off']}")
    page.get_by_label("情報読解", exact=True).click()
    p.check(page.get_by_label("情報読解", exact=True).is_checked() and page.locator(".note").is_visible(), "one genre has to stay")
    p.look("adult-one")
    page.get_by_label("漢字", exact=True).check()
    page.click(".bar .round")
    p.at("home")
    page.click(".menu .dig")
    p.at("genres")
    p.look("genres-two")
    p.check(page.locator(".genre span:not(.stars)").all_text_contents() == ["ぜんぶ", "じょうほう", "かんじ"], "only what is on")
    page.click(".genre.all")
    p.at("play")
    p.ready()
    p.check(page.locator(".board").get_attribute("data-kind") in ("row", "clues", "graph", "grow", "read", "find"), "the mix asks only what is on")
    page.go_back()
    p.at("home")
    hold(".gate")
    p.at("grownup")
    for name in ["計算", "空間認識", "探索", "国語"]:
        page.get_by_label(name, exact=True).check()
    page.get_by_role("radio", name="むずかしい").check()
    page.get_by_role("radio", name="20秒でヒント").check()
    p.check((p.save()["level"], p.save()["timer"]) == ("hard", True), "the choices are kept")
    p.check(p.save()["medals"] == 3, "what the other window won is kept")
    # The clock only brings the eggs. Nothing is lost.
    page.click(".bar .round")
    p.at("home")
    p.open("dig", "calc", 4)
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
    page.click(".bosses .entry:last-child")
    p.at("page")
    page.wait_for_timeout(900)
    p.look("offline-page")
    page.go_back()
    p.at("home")
    p.open("dig", "kanji")
    p.solve("offline", hint=True)


def music(p):
    page, speaker = p.page, ".bar .round:last-child"

    def plays(name, what, started=None):
        """This song and no other comes from the speaker, or none."""
        want = [name] if name else []
        p.until(f"JSON.stringify(ears().on) === '{json.dumps(want)}'", f"{what}: {want}, not {page.evaluate('ears()')}", 8)
        # The noises of the buttons are over, and so is the other song.
        page.wait_for_timeout(1900)
        now = page.evaluate("ears()")
        print(f"  {p.view} {what}: {now['on']} {now['loud']:.4f}, {now['started']} started")
        p.check(now["on"] == want, f"{what}: {now['on']}")
        p.check(0.008 < now["loud"] < 0.12 if name else now["loud"] < 0.0005, f"{what}: loudness {now['loud']:.4f}")
        p.check(started in (None, now["started"]), f"{what}: {now['started']} songs were started, not {started}")

    def away(on):
        page.evaluate(f"Object.defineProperty(document, 'hidden', {{ get: () => {json.dumps(on)}, configurable: true }}), document.dispatchEvent(new Event('visibilitychange'))")

    p.check(page.evaluate("ears()") == {"on": [], "started": 0, "loud": 0}, "nothing before the first touch")
    # A real finger: its first event does not yet allow any sound.
    (page.click if p.view == "pc" else page.tap)(".menu .dig")
    p.at("genres")
    plays("home", "genres", 1)
    page.click(".genre.kanji")
    p.at("play")
    plays("home", "egg", 1)
    page.go_back()
    p.at("home")
    p.open("fight", "calc", 1)
    plays("battle", "battle", 2)
    p.look("music-battle")
    page.go_back()
    p.at("home")
    page.click(".menu .book")
    p.at("book")
    page.click(".entry:first-child")
    p.at("page")
    plays("book", "album")
    started = page.evaluate("ears()")["started"]
    page.click(speaker)
    plays(None, "sound off", started)
    page.click(speaker)
    p.until("ears().on.join() === 'book'", "the song at once after sound on", 1)
    plays("book", "sound on", started + 1)
    away(True)
    plays(None, "another app in front", started + 1)
    away(False)
    plays("book", "back again", started + 1)
    page.go_back()
    p.at("home")
    p.hold(".gate")
    p.at("grownup")
    plays("home", "parents")
    page.get_by_role("radio", name="OFF").check()
    plays(None, "music off")
    p.look("music-adult")
    p.check(p.save()["music"] is False and p.save()["muted"] is False, "the switch is kept")
    page.reload()
    p.at("home")
    page.click(".menu .fight")
    p.at("genres")
    plays(None, "music off after a restart", 0)
    page.go_back()
    p.at("home")
    p.hold(".gate")
    p.at("grownup")
    page.get_by_role("radio", name="ON", exact=True).check()
    plays("home", "music on")
    p.check(p.save()["music"] is True, "the switch is kept")
    p.until("!!navigator.serviceWorker && !!navigator.serviceWorker.controller", "the offline copy", 30)
    page.context.set_offline(True)
    page.reload()
    p.at("home")
    page.click(".menu .book")
    p.at("book")
    plays("book", "album without a connection")
    page.go_back()
    p.at("home")
    plays("home", "home without a connection")
    p.open("fight", "kanji")
    plays("battle", "battle without a connection")


def sound():
    from serve import tool
    with tool("look.html", "?id=trex&views=side&w=64&h=64") as page:
        loud = page.evaluate("""async () => {
          const { SOUNDS, cry, makeOut } = await import('/src/sound.ts'), { KINDS } = await import('/src/dino/species.ts'), out = {}
          const take = async (name, make) => {
            const ctx = new OfflineAudioContext(1, 44100 * 3.2, 44100); make(makeOut(ctx))
            const wave = (await ctx.startRendering()).getChannelData(0); let top = 0, sum = 0
            for (const x of wave) { top = Math.max(top, Math.abs(x)); sum += x * x }
            out[name] = [top, Math.sqrt(sum / wave.length), wave.some(x => !Number.isFinite(x))]
          }
          for (const [name, make] of Object.entries(SOUNDS)) await take(name, o => make(o, 0.02, 1))
          for (const s of KINDS) await take(s.id, o => cry(o, 0.02, s.voice))
          return out }""")
    wrong = [f"sound {k}: loudest {top:.2f}, middle {mid:.4f}" for k, (top, mid, bad) in loud.items() if bad or not 0.03 < top < 1.05 or mid < 0.0015]
    print("sound", " ".join(f"{k} {v[0]:.2f}" for k, v in loud.items()))
    return wrong


FULL = {"dinos": {i: {"normal": 1, "rare": 1} for i in ALL[:14]}, "partner": {"id": "trex", "rare": False}, "misses": {"7+5": 3, "13-5": 2, "8+6": 1}, "solved": 41, "best": 9, "medals": 0}
# Version 2.0.0 wrote no "cheered" and no "crown".
OLD = {**FULL, "medals": 23, "solved": 900, "shiny": 4, "dry": 2, "partner": {"id": "mosa", "rare": True}}

if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("parts", nargs="*", default=["dig", "slip", "fight", "medals", "gifts", "genres", "hole", "book", "adult", "offline", "music", "sound"])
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
                        save = None if part == "dig" else {**FULL, "streak": 10, "best": 10, "misses": {}} if part == "slip" else {**FULL, "medals": turn, "clears": {"1": 1 + 2 * turn, "2": 1}, "partner": {"id": ["trex", "spino"][turn], "rare": bool(turn)}} if part == "fight" else {**FULL, "off": ["space", "info", "search", "words"]} if part == "hole" else OLD if part == "gifts" else {**FULL, **MASTER} if part in ("book", "offline") else FULL
                        p = Player(browser, url, view, shots, save, EARS if part == "music" else "")
                        try:
                            {"dig": lambda: dig(p, 1 + (list(VIEWS).index(view) + 1) % 3), "slip": lambda: slip(p), "fight": lambda: fight(p, turn), "medals": lambda: medals(p), "gifts": lambda: gifts(p), "genres": lambda: genres(p), "hole": lambda: hole(p), "book": lambda: book(p), "adult": lambda: adult(p), "offline": lambda: offline(p), "music": lambda: music(p)}[part]()
                        except Exception as e:
                            p.errors.append(f"{view} {part}: {e}")
                            if shots:
                                p.page.screenshot(path=shots / f"{view}-{part}-failed.png")
                        errors += p.errors + [f"{view} {part}: {t}" for t in p.trouble]
                        p.page.context.close()
                    print(view, part, "done")
    print("\n".join(dict.fromkeys(errors)) or "nothing wrong")
    sys.exit(bool(errors))
