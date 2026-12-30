"""Draw an animal with the real renderer and save a picture to look at.

  python -X utf8 tools/look.py trex work/trex.png
  python -X utf8 tools/look.py trex work/trex.png --views side,quarter,head,face,roar@0.5,rare
  python -X utf8 tools/look.py trex,spino work/crowns.png --views crown,crown-back,roar@0.5 --columns 3 --crown

Views: side quarter front back top head face jaws rare shadow crown crown-front crown-back, or an act at a share of its time (bite@0.52).
Waits its turn for the Chrome lock every project on this PC shares.
"""
import argparse
import urllib.parse

from serve import ROOT, tool

p = argparse.ArgumentParser()
p.add_argument("id")
p.add_argument("out")
p.add_argument("--views", default="side,quarter,head,roar@0.5")
p.add_argument("--w", default="760")
p.add_argument("--h", default="560")
p.add_argument("--columns", default="2")
p.add_argument("--crown", action="store_true", help="with the crown on")
o = p.parse_args()
# Colours still being tried out: {"back": "#...", ...} in work/<id>.json wins over src/dino/species.ts.
trial = ROOT / f"work/{o.id}.json"
colours = trial.read_text("utf8") if trial.exists() else "{}"

with tool("look.html", f"?id={o.id}&views={o.views}&w={o.w}&h={o.h}&columns={o.columns}&palette={urllib.parse.quote(colours)}{'&crown' if o.crown else ''}") as page:
    page.locator("canvas").screenshot(path=o.out)
print(o.out)
