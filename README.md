# 🧪 OPEN LAB

**A free virtual science lab that runs in your browser.**
25 interactive experiments in physics, chemistry and astronomy, with draggable apparatus, live meters, graphs, data tables and quizzes. No sign-up, no install, no tracking, and it works offline.

[Experiments](#-experiments) · [Features](#-features) · [Run it](#-run-it-locally) · [Deploy](#-deploy-for-free) · [Structure](#-project-structure)

---

## ✨ Features

- **Hands-on apparatus.** Drag, connect and adjust parts directly on the stage, with sliders, toggles and play, pause and reset controls.
- **Live measurements.** Meters, energy bars and graphs update as the simulation runs.
- **Record and export.** Press **Record** to log a trial in the results table, then export it as CSV for a spreadsheet or lab report.
- **Learn drawer.** Key ideas and formulas for every experiment, followed by a three-question quiz.
- **My Lab.** Tracks trials, best quiz scores and completed experiments. Progress can be exported and imported as a JSON file to move between devices.
- **Search and filters.** Find an experiment by name or browse by section.
- **Works offline.** Installable as an app (PWA); once opened from a web address, it keeps working without internet.
- **Private by design.** No accounts, no ads, no analytics and no network calls. Everything stays on your device.
- **Responsive.** Built for phones, tablets and desktops (see below).

---

## 🔬 Experiments

| Section | Experiment | Level |
|---|---|---|
| **Mechanics** | Projectile Motion | Beginner |
| | Pendulum Lab | Beginner |
| | Springs & Hooke's Law | Beginner |
| | Collisions | Intermediate |
| | Inclined Plane | Intermediate |
| **Electricity** | Circuit Construction Kit | Beginner |
| | Ohm's Law | Beginner |
| **Magnetism** | Magnetic Field & Compass | Beginner |
| | Electromagnet | Intermediate |
| | Faraday's Law | Intermediate |
| **Optics** | Snell's Law & Refraction | Beginner |
| | Ray Optics Bench | Intermediate |
| | Double-Slit Interference | Advanced |
| **Thermodynamics** | States of Matter | Beginner |
| | Ideal Gas Law | Intermediate |
| | Heat Transfer | Intermediate |
| **Waves & Sound** | Wave on a String | Beginner |
| | Doppler Effect | Intermediate |
| **Modern Physics** | Radioactive Decay | Intermediate |
| | Photoelectric Effect | Advanced |
| | Bohr Atom & Spectra | Advanced |
| | Blackbody Radiation | Advanced |
| **Chemistry** | pH Scale | Beginner |
| | Reaction Rates | Intermediate |
| **Astronomy** | Gravity & Orbits | Beginner |

---

## 📱 Responsive layout

| Screen | Layout |
|---|---|
| Desktop and tablets | Simulation on the left, control panel on the right |
| Phones in portrait | Controls become a bottom sheet you can collapse or expand |
| Phones in landscape | Compact header and a side control column, so the simulation stays large |
| Small phones | Condensed navigation and tighter controls |

Touch targets are at least 44 px, safe areas on notched phones are respected, and animations are reduced when the system asks for reduced motion.

---

## 🚀 Run it locally

No build step and no dependencies.

- Double-click `index.html`, or
- serve the folder over HTTP to enable offline install:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

---

## 🌐 Deploy for free

The app is fully static, so any static host works.

**GitHub Pages**
1. Create a public repository and upload all files in this folder.
2. Go to **Settings → Pages**, choose *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. The site goes live at `https://<username>.github.io/<repo-name>/`.

**Netlify or Cloudflare Pages:** drag and drop the folder, no settings needed.

---

## 🗂 Project structure

```
index.html        layout: home, experiment view, Learn drawer, My Lab, About
css/app.css       design system and responsive layouts
js/core.js        router, catalog, shared controls, meters, tables, quizzes
js/exp-*.js       one file per experiment (25 in total)
js/mylab.js       progress tracking, export and import
manifest.json     app manifest
sw.js             service worker for offline use
```

Each experiment is a self-contained module that registers itself with the core: its stage drawing, controls, measurements, Learn content and quiz.

**Tech stack:** HTML, CSS and vanilla JavaScript · Canvas 2D · Service Worker · localStorage. No frameworks and no external libraries.

---

## 📝 Notes

Simulations use simplified models for learning. Values are illustrative, not laboratory-grade.
