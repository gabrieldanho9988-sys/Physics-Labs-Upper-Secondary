# Step 2 of the banners: one banner per lab, physics -> machine learning -> application,
# composed from the screenshots of step 1 (capture.py) and rendered in Chromium.
# Output (1760 px wide, rounded corners with transparency):
#   docs/showcase/ml-labb-1-<lang>.png, docs/showcase/ml-labb-3-<lang>.png   (the landing page)
#   assets/showcase/<english name>.png                                      (README, English only)
# With the package imagequant installed each PNG is reduced to ~200 kB with no visible loss;
# otherwise it is saved in full colour (~800 kB).
#
#   pip install playwright pillow imagequant && python -m playwright install chromium
#   python tools/showcase/make_banners.py              # English
#   python tools/showcase/make_banners.py --lang sv    # Swedish
#
# Text uses Fira Sans (installed, or the subset in fonts/) and DejaVu Sans Mono.
import asyncio, html, io, os, sys
from pathlib import Path
from PIL import Image
from playwright.async_api import async_playwright

LANG = "sv" if "--lang" in sys.argv and sys.argv[sys.argv.index("--lang") + 1] == "sv" else "en"
SRC = Path(__file__).resolve().parents[2]          # ML-labs_3D_source
WORK = SRC / "dist" / "showcase"
RAW, CROP = WORK / f"raw-{LANG}", WORK / f"crop-{LANG}"
OUT_PAGES = SRC.parent / "docs" / "showcase"
OUT_README = SRC.parent / "assets" / "showcase"
for d in (CROP, OUT_PAGES, OUT_README):
    d.mkdir(parents=True, exist_ok=True)
FONTS = SRC / "fonts"

ASPECT = 1.79  # panel width / height
# crop boxes in raw pixels (left, top, right); the height follows from ASPECT
BOX = {
    "roll": (60, 40, 1520), "bowl": (240, 300, 1460), "car": (440, 120, 1608),
    "osc": (2, 0, 1606), "sindy": (40, 130, 1010), "tissue": (230, 215, 1380),
}

# colours of the profile banner: physics, AI, application
C_PHYS, C_AI, C_APP = "#7cc4ff", "#a78bfa", "#2dd4bf"

NB = "&nbsp;"
TEXT = {
    "en": {
        "badge": "Interactive 3D", "cta": "Open the interactive 3D summary ↗",
        "labs": [
            {
                "name": "ml-labb-1", "readme": "ml-lab-1-pi-to-self-driving-cars",
                "label": "ML LAB 1 · PHYSICS 1 × MACHINE LEARNING",
                "title": "From π to self-driving cars",
                "steps": [
                    ("roll", C_PHYS, "PHYSICS", f"8 objects roll one turn: <i>C</i>{NB}={NB}3{NB}diameters and a bit"),
                    ("bowl", C_AI, "MACHINE LEARNING", f"Loss bowl and gradient descent: <i>k</i>{NB}={NB}3.145{NB}±{NB}0.007, π{NB}inside"),
                    ("car", C_APP, "SELF-DRIVING CARS", f"Wheel odometry: using <i>k</i> instead of π, a car drifts 1.2{NB}m per{NB}km"),
                ],
                "tags": ["Python", "Least squares", "Gradient descent", "three.js"],
            },
            {
                "name": "ml-labb-3", "readme": "ml-lab-3-springs-to-healthcare-ai",
                "label": "ML LAB 3 · PHYSICS 1 × MACHINE LEARNING",
                "title": "From springs and free fall to healthcare AI",
                "steps": [
                    ("osc", C_PHYS, "PHYSICS", f"A motion sensor measures free fall (<i>g</i>{NB}={NB}9.81{NB}m/s²) and the oscillating spring"),
                    ("sindy", C_AI, "AI · EQUATION DISCOVERY", f"Finds <i>a</i>{NB}≈{NB}−93.5<i>x</i>{NB}−{NB}0.28<i>v</i> and 62{NB}g that nobody weighed"),
                    ("tissue", C_APP, "HEALTHCARE", "Ultrasound measures tissue stiffness; watches detect falls"),
                ],
                "tags": ["Python", "Regression", "Train / test", "SINDy", "three.js"],
            },
        ],
    },
    "sv": {
        "badge": "Interaktiv 3D", "cta": "Öppna den interaktiva 3D-sammanfattningen ↗",
        "labs": [
            {
                "name": "ml-labb-1",
                "label": "ML-LABB 1 · FYSIK 1 × MASKININLÄRNING",
                "title": "Från π till självkörande bilar",
                "steps": [
                    ("roll", C_PHYS, "FYSIK", f"8 föremål rullar exakt ett varv: <i>C</i>{NB}={NB}3{NB}diametrar och lite till"),
                    ("bowl", C_AI, "MASKININLÄRNING", f"Datorn hittar botten i felsummans skål: <i>k</i>{NB}={NB}3,145{NB}±{NB}0,007, π{NB}ryms"),
                    ("car", C_APP, "SJÄLVKÖRANDE BILAR", f"Hjulodometri: med <i>k</i> i stället för π hamnar bilen 1,2{NB}m fel per{NB}km"),
                ],
                "tags": ["Python", "Minsta kvadratmetoden", "Gradient descent", "three.js"],
            },
            {
                "name": "ml-labb-3",
                "label": "ML-LABB 3 · FYSIK 1 × MASKININLÄRNING",
                "title": "Från fjädrar och fritt fall till AI i vården",
                "steps": [
                    ("osc", C_PHYS, "FYSIK", f"En rörelsesensor mäter fritt fall (<i>g</i>{NB}={NB}9,81{NB}m/s²) och en svängande fjäder"),
                    ("sindy", C_AI, "AI · EKVATIONSUPPTÄCKT", f"Hittar <i>a</i>{NB}≈{NB}−93,5<i>x</i>{NB}−{NB}0,28<i>v</i> och 62{NB}g som ingen vägde"),
                    ("tissue", C_APP, "SJUKVÅRD", "Ultraljud mäter vävnadens styvhet och klockor upptäcker fall"),
                ],
                "tags": ["Python", "Regression", "Träning och test", "SINDy", "three.js"],
            },
        ],
    },
}

CSS = """
@font-face { font-family: 'Fira Sans Subset'; font-weight: 400; src: url('""" + (FONTS / "FiraSans-Regular.woff2").as_uri() + """'); }
@font-face { font-family: 'Fira Sans Subset'; font-weight: 600; src: url('""" + (FONTS / "FiraSans-SemiBold.woff2").as_uri() + """'); }
@font-face { font-family: 'Fira Sans Subset'; font-weight: 700; src: url('""" + (FONTS / "FiraSans-Bold.woff2").as_uri() + """'); }
@font-face { font-family: 'Fira Sans Subset'; font-style: italic; src: url('""" + (FONTS / "FiraSans-Italic.woff2").as_uri() + """'); }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: transparent; }
body { font-family: 'Fira Sans', 'Fira Sans Subset', sans-serif; -webkit-font-smoothing: antialiased; }
.card { position: relative; width: 880px; height: 360px; border-radius: 16px; overflow: hidden;
  background: linear-gradient(135deg, #0f1c30 0%, #0b1424 100%); }
.card::before { content: ''; position: absolute; inset: 0;
  background: radial-gradient(ellipse 70% 90% at 100% 0%, rgba(96,165,250,.20), rgba(96,165,250,0) 70%); }
.card::after { content: ''; position: absolute; inset: 0; border-radius: 16px; border: 1.5px solid #24364f; pointer-events: none; }
.bar { position: absolute; left: 0; top: 0; bottom: 0; width: 5px; background: linear-gradient(180deg, #7cc4ff, #a78bfa 55%, #2dd4bf); }
.head { position: absolute; left: 30px; right: 28px; top: 21px; }
.label { font-family: 'DejaVu Sans Mono', monospace; font-size: 11.5px; letter-spacing: 1.5px; color: #60a5fa; font-weight: 700; }
.title { margin-top: 7px; font-size: 27px; font-weight: 700; color: #f3f7fc; letter-spacing: -0.2px; }
.badge { position: absolute; right: 0; top: -3px; font-size: 12.5px; font-weight: 600; color: #60a5fa;
  padding: 4px 12px 5px; border-radius: 12px; background: rgba(96,165,250,.14); border: 1px solid rgba(96,165,250,.55); }
.row { position: absolute; left: 30px; right: 28px; top: 92px; display: flex; align-items: flex-start; }
.step { width: 256px; flex: none; }
.gap { width: 27px; flex: none; height: 143px; display: flex; align-items: center; justify-content: center; }
.gap svg { width: 20px; height: 20px; }
.panel { position: relative; width: 256px; height: 143px; border-radius: 10px; overflow: hidden; background: #eef3f8;
  box-shadow: 0 0 0 1px rgba(255,255,255,.10), 0 6px 18px rgba(0,0,0,.35); }
.panel img { display: block; width: 100%; height: 100%; }
.num { display: inline-flex; width: 17px; height: 17px; border-radius: 9px; color: #0b1424; margin-right: 7px; letter-spacing: 0;
  font-family: 'Fira Sans', 'Fira Sans Subset', sans-serif; font-size: 11px; font-weight: 700; align-items: center; justify-content: center; }
.kind { margin-top: 10px; display: flex; align-items: center; font-family: 'DejaVu Sans Mono', monospace; font-size: 10.5px; letter-spacing: 1.3px; font-weight: 700; }
.txt { margin-top: 4px; font-size: 13.5px; line-height: 17.5px; color: #c3d1e2; }
.txt i { font-style: italic; }
.foot { position: absolute; left: 30px; right: 28px; bottom: 18px; display: flex; align-items: center; }
.tag { font-size: 12.5px; color: #d3e2f4; background: #15243a; border: 1px solid #2b405e; border-radius: 7px; padding: 4px 10px 5px; margin-right: 7px; }
.cta { margin-left: auto; font-size: 14px; font-weight: 600; color: #60a5fa; }
"""

ARROW = """<svg viewBox="0 0 20 20"><defs><linearGradient id="g{n}" x1="0" x2="1"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient></defs>
<path d="M3 10h12M10.5 4.5 16 10l-5.5 5.5" fill="none" stroke="url(#g{n})" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>"""


def crop(name):
    l, t, r = BOX[name]
    h = round((r - l) / ASPECT)
    im = Image.open(RAW / f"{name}.png").convert("RGB")
    assert t + h <= im.height, (name, t + h, im.height)
    out = CROP / f"{name}.jpg"
    im.crop((l, t, r, t + h)).resize((512, 286), Image.LANCZOS).save(out, quality=94, subsampling=0)
    return out


def page(lab, t):
    parts = []
    for i, (scene, col, kind, txt) in enumerate(lab["steps"]):
        if i:
            parts.append(f'<div class="gap">{ARROW.format(n=i, a=lab["steps"][i-1][1], b=col)}</div>')
        parts.append(f'''<div class="step"><div class="panel"><img src="{crop(scene).as_uri()}"></div>
<div class="kind" style="color:{col}"><span class="num" style="background:{col}">{i+1}</span>{html.escape(kind)}</div><div class="txt">{txt}</div></div>''')
    tags = "".join(f'<span class="tag">{html.escape(t)}</span>' for t in lab["tags"])
    return f'''<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>
<div class="card"><div class="bar"></div>
<div class="head"><div class="label">{html.escape(lab["label"])}</div><div class="title">{html.escape(lab["title"])}</div>
<div class="badge">{html.escape(t["badge"])}</div></div>
<div class="row">{"".join(parts)}</div>
<div class="foot">{tags}<span class="cta">{html.escape(t["cta"])}</span></div>
</div></body></html>'''


def save(png_bytes, *paths):
    im = Image.open(io.BytesIO(png_bytes))
    try:
        import imagequant
        im = imagequant.quantize_pil_image(im, dithering_level=1.0, max_colors=256)
        opts = {"optimize": True}
    except ImportError:
        opts = {}
    for path in paths:
        im.save(path, **opts)
        print("wrote", path.relative_to(SRC.parent), path.stat().st_size // 1024, "kB")


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME") or None)
        pg = await b.new_page(viewport={"width": 920, "height": 400}, device_scale_factor=2)
        t = TEXT[LANG]
        for lab in t["labs"]:
            f = WORK / f"{lab['name']}-{LANG}.html"
            f.write_text(page(lab, t), encoding="utf-8")
            await pg.goto(f.as_uri())
            await pg.wait_for_timeout(400)
            # every caption must fit in two lines above the tags
            bottoms = await pg.evaluate("() => [...document.querySelectorAll('.txt')].map(e => e.getBoundingClientRect().bottom)")
            assert max(bottoms) <= 305, f"a caption is too long in {lab['name']} ({LANG}): {bottoms}"
            wide = await pg.evaluate("() => { const f = document.querySelector('.foot'); return f.scrollWidth > f.clientWidth + 1; }")
            assert not wide, f"the tags and the link do not fit in {lab['name']} ({LANG})"
            png = await (await pg.query_selector(".card")).screenshot(omit_background=True)
            paths = [OUT_PAGES / f"{lab['name']}-{LANG}.png"]
            if LANG == "en":
                paths.append(OUT_README / f"{lab['readme']}.png")
            save(png, *paths)
        await b.close()

asyncio.run(main())
