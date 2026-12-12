# ML labs – interactive 3D summaries (source)

The two web pages below are built from the files in this folder:

- [ML-labb 1 – Hur exakt är π? 3D-sammanfattning](https://gabrieldanho9988-sys.github.io/Physics-Labs-Upper-Secondary/ml-labb-1-pi-3d/): from π to self-driving cars
- [ML-labb 3 – Tyngdkraft, fjäderkraft och parameterskattning: 3D-sammanfattning](https://gabrieldanho9988-sys.github.io/Physics-Labs-Upper-Secondary/ml-labb-3-tyngdkraft-fjaderkraft-3d/): from springs and free fall to healthcare

Every number on the pages is calculated in the browser with the same formulas as in the notebooks, from the data that the notebooks were run with. The pages are in Swedish, but the application and AI sections (and their figures) are always in English, and a glossary before them links the lab's Swedish terms to the English machine-learning terms. The whole page switches to English with the button **EN**, or `?lang=en` in the address. Sections are made English-only with the class `force-en`.

| File | Contents |
|---|---|
| `data/lab1.json`, `data/lab3.json` | the data and results exported when the notebooks were run (example data) |
| `src/engine/main.js` | draws all figures of a page through one shared WebGL canvas, with labels, rotation and animation (the same engine as the 3D version of the Ohm's law lab) |
| `src/engine/kit.js` | helpers for the 3D models: materials, tubes, arrows, axes, surfaces, least squares |
| `src/engine/i18n.js`, `src/engine/style.css` | Swedish/English text and number formats; layout and colours |
| `src/pi/` | ML-labb 1: `data.js` (all results), `scenes.js` (7 figures), `page.html` (text) |
| `src/fjader/` | ML-labb 3: `data.js` (all results and the equation discovery), `scenes.js` (8 figures), `page.html` (text) |
| `src/iso/` | the isometric cutaways in the application sections: `wheel.js` (lab 1, wheel-speed sensor), `elasto.js` (lab 3, shear-wave elastography), `drop.js` (lab 3, drop test of a fall sensor), `common.js` |
| `vendor/anatomy/` | the Anatomy kit (`iso-kit.mjs`, `lathe.mjs`, `tube.mjs`, MIT licence) that the cutaways are drawn with |
| `tools/run_notebooks.py` | runs both notebooks, saves their outputs and writes `data/*.json` |
| `tools/showcase/` | makes the README banners from screenshots of the pages (see below) |
| `fonts/` | Fira Sans and Fira Math subsets ([SIL Open Font License 1.1](fonts/OFL.txt)) |

## The students' own results

The last cell of each notebook prints a link to the 3D summary with the group's own data after `#`, for example
`…/ml-labb-1-pi-3d/#d=2.5,7.6,…&C=7.9,24.1,…&namn=1-krona|Tejprulle|…&klass=3.145,3.09,…`.
The page then recalculates every result from that data. Nothing is sent anywhere: the part after `#` stays in the browser.

## Build

Requires Node.js 18 or later.

```bash
npm ci
node build.mjs --deploy    # writes dist/<page>/index.html and copies it to ../docs/<page>/index.html
```

After a change in a notebook, run it again and rebuild:

```bash
pip install nbformat nbclient ipykernel numpy pandas scipy matplotlib plotly
python tools/run_notebooks.py
node build.mjs --deploy
```

The pages are published with GitHub Pages from the `docs/` folder of this repository.

## The isometric cutaways

The three cutaways in the application sections follow the method of the [Anatomy](https://github.com/wheresryan22/anatomy) skill: a real machine built from many small solid parts, one lit part to watch (the sensor, the shear wave, the mass on its spring), a live readout from the same model that moves the parts, calm motion that stops off screen, and a still picture under reduced motion. They take the group's own numbers from the page (*k* in lab 1; the spring constant and the accelerometer readings in lab 3). The skill's line check (`node scripts/lines.mjs page.html` in the Anatomy repository, which checks that every line ends on something) reports 0 floating line ends for all three.

## Banners and the landing page

The landing page `docs/index.html` (https://gabrieldanho9988-sys.github.io/Physics-Labs-Upper-Secondary/, Swedish by default, English with **EN** or `?lang=en`) shows one banner per ML lab: physics → machine learning → application. The banners are made from screenshots of the built pages and come in Swedish (`docs/showcase/*-sv.png`) and English (`docs/showcase/*-en.png`, also `assets/showcase/` for the README, the GitHub profile and Gy25-Physics-Math-AI-Labs). After a change in a figure, make them again:

```bash
pip install playwright pillow imagequant && python -m playwright install chromium
python tools/showcase/capture.py --lang sv && python tools/showcase/make_banners.py --lang sv
python tools/showcase/capture.py --lang en && python tools/showcase/make_banners.py --lang en
```

Copy the new English PNG files to the other two repositories if they should change there too.

3D graphics: [three.js](https://threejs.org/) (MIT License), bundled with [esbuild](https://esbuild.github.io/).
