"""Cut the two typefaces down to the characters the app uses.

  python -X utf8 tools/make_fonts.py        (needs: pip install fonttools brotli)

Run it when tests/fonts.test.ts says a character is missing. The full fonts are fetched from the Google Fonts
repository into work/fonts/ the first time. The app itself never goes to the network.
"""
import io
import pathlib
import re
import urllib.request

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "src/assets/fonts"
CACHE = ROOT / "work/fonts"
SOURCE = "https://raw.githubusercontent.com/google/fonts/main/ofl/"
ASCII = "".join(map(chr, range(0x20, 0x7F)))
KANA = "".join(map(chr, [*range(0x3041, 0x3097), *range(0x30A1, 0x30FD)]))
EXTRA = "　、。「」！？ー・〜～…＋－×＝★☆□％"
# The kanji of the first school year. src/core/kanji.ts asks for all 80.
KANJI = "一二三四五六七八九十日月火水木土山川田石空雨天気花草竹林森犬虫貝人口目耳手足大小上下左右中赤青白百千円年王玉金糸音力夕早名文字学校先生本車休見立出入町村正男女子"


def full(path: str) -> io.BytesIO:
    file = CACHE / path.split("/")[-1]
    if not file.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        file.write_bytes(urllib.request.urlopen(SOURCE + path, timeout=60).read())
    return io.BytesIO(file.read_bytes())


def cut(path: str, name: str, text: str) -> None:
    font = TTFont(full(path))
    cutter = subset.Subsetter(subset.Options(flavor="woff2", layout_features=["kern"], hinting=False, desubroutinize=True))
    cutter.populate(text=text)
    cutter.subset(font)
    font.flavor = "woff2"
    # The same input gives the same file on every day.
    font["head"].modified = font["head"].created
    font.recalcTimestamp = False
    OUT.mkdir(parents=True, exist_ok=True)
    font.save(OUT / name)
    missing = [c for c in text if ord(c) not in font.getBestCmap() and c.strip()]
    print(name, (OUT / name).stat().st_size, "bytes", "missing: " + "".join(missing) if missing else "")


def used() -> str:
    """Every character in the texts of the app. Comments are English, so nothing extra comes along."""
    files = [ROOT / "index.html", ROOT / "src/style.css", *sorted((ROOT / "src").rglob("*.ts"))]
    text = "".join(f.read_text("utf8") for f in files)
    return "".join(sorted(set(re.sub(r"[\x00-\x1f]", "", text + ASCII + KANA + EXTRA + KANJI))))


if __name__ == "__main__":
    # Everything is read in the round face. The heavy face is for the logo and the shouts, all kana.
    cut("mplusrounded1c/MPLUSRounded1c-ExtraBold.ttf", "maru.woff2", used())
    cut("delagothicone/DelaGothicOne-Regular.ttf", "dela.woff2", "".join(sorted(set(ASCII + KANA + EXTRA))))
