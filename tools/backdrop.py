"""Bake the two pictures the animals stand in front of.

  python -X utf8 tools/backdrop.py                    both, to src/assets/scene-<id>.webp (needs: pip install pillow)
  python -X utf8 tools/backdrop.py --quick mori       one of them at half size, to work/backdrop-mori.png

The same code gives the same picture.
"""
import argparse
import base64
import io

from PIL import Image
from serve import ROOT, tool

LIMIT = 350_000

p = argparse.ArgumentParser()
p.add_argument("--quick", choices=("mori", "kazan"))
o = p.parse_args()
width, frames = (1280, 24) if o.quick else (2560, 96)


def save(image: Image.Image, name: str) -> str:
    """The best quality that stays under the limit."""
    for quality in range(85, 59, -1):
        data = io.BytesIO()
        image.save(data, "webp", quality=quality, method=6)
        if data.tell() <= LIMIT:
            out = ROOT / f"src/assets/scene-{name}.webp"
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_bytes(data.getvalue())
            return f"{out} quality {quality}, {data.tell() // 1000} kB"
    raise SystemExit(f"scene-{name}.webp does not fit into {LIMIT} bytes")


for scene in [o.quick] if o.quick else ["mori", "kazan"]:
    # One picture for each turn with the shared Chrome lock.
    with tool("backdrop.html", f"?id={scene}&w={width}&frames={frames}") as page:
        made = page.evaluate("bake()")
        print(page.evaluate("notes.join('\\n')"))
    picture = Image.open(io.BytesIO(base64.b64decode(made.split(",")[1]))).convert("RGB")
    if o.quick:
        (ROOT / "work").mkdir(exist_ok=True)
        picture.save(ROOT / f"work/backdrop-{scene}.png")
    else:
        print(save(picture, scene))
