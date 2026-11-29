# Resistors and Ohm's law – interactive 3D version (source)

The interactive web page [Resistorer och Ohms lag – interaktiv 3D-version](https://gabrieldanho9988-sys.github.io/Physics-Labs-Upper-Secondary/resistors-ohms-law-3d/) is built from the files in this folder.
It has the same seven pages, text and figures as the [PDF version](../Lab_Resistors_Ohms_Law_Physics1.pdf), but every figure is a 3D model that can be rotated, and moving dots show the direction of the current (from + to −).

| File | Contents |
|---|---|
| `src/page.html` | the seven pages of the lab: text, tables and answer fields (Swedish) |
| `src/style.css` | layout and colours, the same palette as the PDF |
| `src/models.js`, `src/tex.js` | 3D models of the equipment (multimeter, power supply, breadboard, resistors, LED, battery, lamp) and their textures |
| `src/scenes.js` | one scene per figure, laid out like the figures in the PDF |
| `src/main.js` | draws all figures through one shared WebGL canvas, with labels and rotation |
| `src/graph.js` | the interactive *I*–*U* graph (figure 9) |
| `src/forms.js` | keeps the students' answers in their own browser only (localStorage) |
| `fonts/` | Fira Sans and Fira Math subsets ([SIL Open Font License 1.1](fonts/OFL.txt)) |

## Build

Requires Node.js 18 or later.

```bash
npm ci
npm run build      # writes dist/index.html: one self-contained file with script, styles and fonts
cp dist/index.html ../docs/resistors-ohms-law-3d/index.html
```

The page is published with GitHub Pages from the `docs/` folder of this repository.

3D graphics: [three.js](https://threejs.org/) (MIT License), bundled with [esbuild](https://esbuild.github.io/).
