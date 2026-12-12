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
| `src/machines/` | the interactive 3D machines in the application sections: `explorer.js` (tap a part, info cards, modes, guided tour, camera flights), `studio.js` (studio lighting, materials, glow shaders, geometry helpers), `car.js` (lab 1, self-driving car), `scanner.js` (lab 3, ultrasound scanner with elastography), `watch.js` (lab 3, smartwatch with fall detection) |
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

## The machine explorers

Each application section has an interactive 3D model of a modern machine where the lab's result is used: a self-driving car (lab 1), an ultrasound scanner with shear-wave elastography and a smartwatch with fall detection (lab 3). The reader turns the machine and taps any part, or one of the glowing points. The part lights up, the rest turns into a faint outline, the camera flies to it, and a card explains what the part does and where the lab's own numbers are used in it (*k* ± uncertainty in lab 1; the spring constant, *g* and the accelerometer readings in lab 3). The cards also link to the physics of Fysik 1 (echoes, waves, energy, Hooke's law).

- **Car:** *X-ray* shows the battery, the motor, the driving computer, the wheel-speed sensors with their toothed rings, and data flowing along the cables. *Sensors* shows the lidar point cloud, the cameras' views, the radar and the parking sensors. *Drive* counts wheel turns and pulses and shows how far off the car would be with the group's *k* instead of π.
- **Ultrasound scanner:** the monitor shows a live liver scan with a stiffness map. *Measure stiffness* compares a healthy liver, the group's spring as a column of liver (*E* = *k*·*l*/*A*) and a liver with cirrhosis; the shear wave crosses the box at *c* = √(*E*/3*ρ*), slowed down 100 times.
- **Smartwatch:** *Open it up* separates the glass, the display, the board with its chips, the battery, the haptic motor and the heart sensor. *Simulate a fall* plays a fall on the screen, beside a magnified accelerometer chip whose silicon mass hangs on silicon springs and moves against a 0–3 g scale with the group's readings (1 g in the hand, about 0 g in free fall, a jolt at the impact).
- *Guided tour* steps through every part by itself. On a phone the card opens under the model. Each model only draws while it is on screen, and it stands still under reduced motion.

The models are built in code with three.js (no downloaded 3D files): smooth lofted and extruded shapes, a studio environment map for the reflections, canvas textures for the screens and Fresnel shaders for the outlines and the X-ray view.

## Banners and the landing page

The landing page `docs/index.html` (https://gabrieldanho9988-sys.github.io/Physics-Labs-Upper-Secondary/, Swedish by default, English with **EN** or `?lang=en`) shows one banner per ML lab: physics → machine learning → application. The banners are made from screenshots of the built pages and come in Swedish (`docs/showcase/*-sv.png`) and English (`docs/showcase/*-en.png`, also `assets/showcase/` for the README, the GitHub profile and Gy25-Physics-Math-AI-Labs). After a change in a figure, make them again:

```bash
pip install playwright pillow imagequant && python -m playwright install chromium
python tools/showcase/capture.py --lang sv && python tools/showcase/make_banners.py --lang sv
python tools/showcase/capture.py --lang en && python tools/showcase/make_banners.py --lang en
```

Copy the new English PNG files to the other two repositories if they should change there too.

3D graphics: [three.js](https://threejs.org/) (MIT License), bundled with [esbuild](https://esbuild.github.io/).
