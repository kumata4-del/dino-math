"""Bake the still pictures: every dinosaur in both colours for the album, and the icons of the app.

  python -X utf8 tools/posters.py            (after tools/sculpt.ts or a change of colours; needs: pip install pillow)
  python -X utf8 tools/posters.py spino ptera
"""
import base64
import io
import sys

from PIL import Image, ImageDraw, ImageFilter
from serve import ROOT, tool

OUT = ROOT / "src/assets/posters"


def picture(data: str) -> Image.Image:
    return Image.open(io.BytesIO(base64.b64decode(data.split(",")[1]))).convert("RGBA")


def icon(head: Image.Image) -> None:
    size = 1024
    ground = Image.new("RGB", (size, size))
    draw = ImageDraw.Draw(ground)
    for r in range(size, 0, -4):
        t = r / size
        draw.ellipse([size * 0.5 - r, size * 0.42 - r, size * 0.5 + r, size * 0.42 + r], fill=(int(255 - 105 * t), int(206 - 150 * t), int(70 - 45 * t)))
    # The face stays inside the circle that every phone leaves whole, the neck runs out of the picture.
    head = head.resize((int(size * 0.98),) * 2, Image.LANCZOS)
    shade = Image.new("RGBA", head.size, (60, 20, 0, 0))
    shade.putalpha(head.getchannel("A").filter(ImageFilter.GaussianBlur(14)).point(lambda a: a // 2))
    at = (int(size * -0.02), int(size * 0.07))
    ground.paste(shade, (at[0], at[1] + 18), shade)
    ground.paste(head, at, head)
    for n in (180, 192, 512):
        ground.resize((n, n), Image.LANCZOS).save(ROOT / f"public/icon-{n}.png", optimize=True)


OUT.mkdir(parents=True, exist_ok=True)
with tool("posters.html") as page:
    for name in sys.argv[1:] or page.evaluate("ids"):
        for rare in (False, True):
            made = picture(page.evaluate("([id, rare]) => draw(id, rare, 880, 760)", [name, rare])).resize((440, 380), Image.LANCZOS)
            made.save(OUT / f"{name}{'-rare' if rare else ''}.webp", quality=82, method=6)
    if not sys.argv[1:] or "trex" in sys.argv:
        icon(picture(page.evaluate("draw('trex', false, 1024, 1024, true)")))
print(sum(f.stat().st_size for f in OUT.iterdir()) // 1024, "kB")
