"""Look at every kind of question without playing for it, and check that all of them fit on every screen.

  python -X utf8 tools/boards.py work/boards             a sheet of pictures for each genre and screen
  python -X utf8 tools/boards.py work/boards --check     every kanji, story, sentence and hundreds of puzzles, with and without hint: does anything stick out?
  python -X utf8 tools/boards.py work/boards --pictures  all small drawings on one sheet; names those that are cut off at an edge

Waits its turn for the Chrome lock every project on this PC shares.
"""
import argparse
import io
import pathlib
import sys

from PIL import Image, ImageChops

from serve import tool
from chrome import LAYOUT, VIEWS

p = argparse.ArgumentParser()
p.add_argument("out", type=pathlib.Path)
p.add_argument("--views", default="tate,yoko,pc")
p.add_argument("--kinds", default="")
p.add_argument("--check", action="store_true")
p.add_argument("--pictures", action="store_true")
o = p.parse_args()
o.out.mkdir(parents=True, exist_ok=True)
sizes = {**VIEWS, **{v: tuple(map(int, v.split("x"))) for v in o.views.split(",") if "x" in v}}
CHECK = """each => {
  const look = (LAYOUT), out = new Map(), { boards } = window, list = [...boards.texts, ...boards.puzzles(each)]
  for (const q of list) for (const help of [false, true]) {
    boards.show(q, help)
    for (const x of look()) out.set(x, [...out.get(x) ?? [], `${q.key}${help ? ' (hint)' : ''}`])
  }
  return [list.length, [...out]]
}""".replace("LAYOUT", LAYOUT)
bad = 0
with tool("boards.html") as page:
    if o.pictures:
        page.set_viewport_size({"width": 1500, "height": 1250})
        page.evaluate("() => boards.gallery(boards.PICTURES)")
        page.wait_for_timeout(700)
        page.screenshot(path=o.out / "pictures.png")
        # Every drawing once more with room around its square of 100: whatever is there would be cut off. One with a sky behind it is a frame of its own, and earth and water go on to both sides.
        page.add_style_tag(content=".gallery { grid-template-columns: repeat(4, 1fr) !important } .gallery div > svg > svg { overflow: visible }")
        names = page.evaluate("""() => [...document.querySelectorAll('.gallery figure')].map(f => {
          f.querySelector('div > svg').setAttribute('viewBox', '-40 -40 180 180')
          const name = f.querySelector('figcaption').textContent
          return f.innerHTML.includes('M0 0h100v100H0z') || ['ground', 'low', 'deep', 'shallow'].includes(name) ? '' : name
        })""")
        for i, name in enumerate(names):
            if not name:
                continue
            shot = Image.open(io.BytesIO(page.locator(".gallery div").nth(i).screenshot())).convert("RGB")
            unit = shot.width / 180
            ink = ImageChops.difference(shot, Image.new("RGB", shot.size, shot.getpixel((1, 1)))).convert("L").point(lambda v: 255 * (v > 20)).getbbox()
            over = [round(max(0, x), 1) for x in (40 - ink[0] / unit, 40 - ink[1] / unit, ink[2] / unit - 140, ink[3] / unit - 140)]
            if max(over) > 0.6:
                bad += 1
                print("cut off:", name, dict(zip(("left", "top", "right", "bottom"), over)))
        sys.exit(bool(bad))
    # What rises or pops up is measured where it ends.
    page.add_style_tag(content="*, ::before, ::after { animation-duration: 0s !important; animation-delay: 0s !important; transition: none !important }")
    for view in o.views.split(","):
        page.set_viewport_size({"width": sizes[view][0], "height": sizes[view][1]})
        if o.check:
            count, errors = page.evaluate(CHECK, 9)
            print(view, count, "questions,", len(errors), "troubles")
            for what, where in errors[:60]:
                print(f"  {what} ({len(where)}x, as in {where[0]})")
            bad += len(errors)
            continue
        # One of each kind, and of a few that differ from level to level.
        names = page.evaluate("""kinds => { const seen = new Map(); window.list = [...boards.texts, ...boards.puzzles(3)].filter(q => { const key = q.scene.kind + (q.scene.scales ?? '') + (q.choices[0].look?.order ? 'order' : ''), n = seen.get(key) ?? 0; seen.set(key, n + 1); return n < 1 && (!kinds || kinds.split(',').includes(q.scene.kind)) }); return list.map(q => q.genre) }""", o.kinds)
        shots = []
        for i, genre in enumerate(names):
            for help in (False, True):
                page.evaluate("([i, help]) => boards.show(list[i], help)", [i, help])
                page.wait_for_timeout(60)
                shots.append((genre, Image.open(io.BytesIO(page.screenshot())).convert("RGB")))
        for genre in dict.fromkeys(names):
            own = [s for g, s in shots if g == genre]
            wide = {"tate": 6, "yoko": 3}.get(view, 2)
            w, h = own[0].size
            sheet = Image.new("RGB", (wide * (w + 8), -(-len(own) // wide) * (h + 8)), "white")
            for i, s in enumerate(own):
                sheet.paste(s, (i % wide * (w + 8), i // wide * (h + 8)))
            sheet.thumbnail((2300, 2300))
            sheet.save(o.out / f"{view}-{genre}.png")
sys.exit(bool(bad))
