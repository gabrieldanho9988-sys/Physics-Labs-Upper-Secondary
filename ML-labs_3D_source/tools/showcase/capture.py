# Step 1 of the banners: screenshots of chosen 3D figures of the built pages
# (docs/<page>/index.html), at 2x pixels and in their final state
# (reduced motion makes the animated figures jump to their end).
# Output: ML-labs_3D_source/dist/showcase/raw-<lang>/<figure>.png
#
#   pip install playwright && python -m playwright install chromium
#   python tools/showcase/capture.py                  # English, all figures
#   python tools/showcase/capture.py --lang sv        # Swedish
#   python tools/showcase/capture.py roll car         # only some
#
# Set CHROME=/path/to/chrome to use an installed Chrome instead of Playwright's Chromium.
import asyncio, os, sys
from pathlib import Path
from playwright.async_api import async_playwright

SRC = Path(__file__).resolve().parents[2]          # ML-labs_3D_source
DOCS = SRC.parent / "docs"
LANG = "sv" if "--lang" in sys.argv and sys.argv[sys.argv.index("--lang") + 1] == "sv" else "en"
RAW = SRC / "dist" / "showcase" / f"raw-{LANG}"
JOBS = {  # page -> (figure name, index of the figure on the page)
    "ml-labb-1-pi-3d": [("roll", 0), ("bowl", 3), ("car", 5)],
    "ml-labb-3-tyngdkraft-fjaderkraft-3d": [("osc", 4), ("tissue", 5), ("sindy", 7)],
}
HIDE = ".stage .hint, .stage .reset { display: none !important; }"


async def prepare(pg, name, fig):
    if name == "roll":  # almost one full turn: the labels still show only the names
        await pg.evaluate("(f) => { const s = f.querySelector('input[type=range]'); s.value = '0.965'; s.dispatchEvent(new Event('input')); }", fig)
    if name == "tissue":  # show the region that the AI marks as stiff
        await (await fig.query_selector("button[data-a=ai]")).click()


async def main():
    only = set(a for a in sys.argv[1:] if a not in ("--lang", "sv", "en"))
    RAW.mkdir(parents=True, exist_ok=True)
    args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME") or None, args=args)
        for page, figures in JOBS.items():
            ctx = await b.new_context(viewport={"width": 1280, "height": 900}, device_scale_factor=2, reduced_motion="reduce")
            pg = await ctx.new_page()
            errors = []
            pg.on("pageerror", lambda e: errors.append(str(e)))
            await pg.goto((DOCS / page / "index.html").as_uri() + f"?lang={LANG}")
            await pg.add_style_tag(content=HIDE)
            await pg.wait_for_timeout(2000)
            figs = await pg.query_selector_all("figure.fig")
            for name, i in figures:
                if only and name not in only:
                    continue
                fig = figs[i]
                await fig.scroll_into_view_if_needed()
                await pg.evaluate("window.scrollBy(0, -40)")
                await pg.wait_for_timeout(3500)
                await prepare(pg, name, fig)
                await pg.wait_for_timeout(4200 if name == "car" else 2500)
                await (await fig.query_selector(".stage")).screenshot(path=str(RAW / f"{name}.png"))
                print("captured", LANG, name)
            if errors:
                print(page, "page errors:", errors)
            await ctx.close()
        await b.close()

asyncio.run(main())
