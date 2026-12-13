# VILLAGER — Dusk Mystery (Team ZENX)

> A 2D dusk village mystery & cipher-relay simulation built with **JavaScript (Phaser 3 + Vite)** and **Node.js / Express**.

## 🌟 Game Overview

- **Team:** **ZENX**
  - **N. Uday Charan Rudra** — Team Lead & UI / Graphic Game Developer
  - **K. Gopichand** — Programmer
  - **K. Eshwar** — 3D Designer
  - **T. Ravi Kiran** — Graphic Designer
- **Genre:** Dusk Mystery / Deduction / 2D Village Simulation
- **Core Objective:** Patrol cobblestone roads, call villagers out from their cottages, assemble a relay route to the **Village Headman**, verify exact-match dispatches, and walk to mark & bomb the hidden traitor before losing all **3 ❤️ Lives**.

---

## 🛠️ Technology Stack

- **Game Engine:** Phaser 3 (`HTML5 Canvas / WebGL`)
- **Frontend Build:** Vite 5 (`ES Modules`)
- **Backend & Persistence:** Node.js, Express, MongoDB / Mongoose (with cached local JSON fallback)
- **Audio:** Procedural Web Audio API (dusk music loop, footsteps, door knocks, UI & explosion SFX)
- **Testing:** Node built-in test runner (`node --test`)

---

## 📁 Project Structure

```text
game/
├── public/assets/           # Generated dusk village art, portraits, spritesheets & props
├── server/                  # Express REST API, Mongoose models & fallback store
├── src/
│   ├── api/                 # Backend client wrapper
│   ├── entities/            # Player, VillagerEntity, AnimalEntity, AmbientTownsfolk
│   ├── gameLogic/           # Levels (1–15+ & Endless), traits, transmission, accusation, scoring
│   ├── scenes/              # MenuScene, VillageScene, TransmissionScene, InvestigationScene, ResultScene
│   ├── systems/             # VillageBuilder, RoadSystem, WaterSystem, MovementSystem
│   ├── ui/                  # DuskHeader, FeatureTour (Level 1 7-step guide)
│   └── utils/               # audioSystem, assetLoader, characterAnimator, uiHelpers, theme
├── tests/                   # Automated gameLogic unit tests
├── index.html
├── package.json
├── vite.config.js
└── README.md
```

---

## 🚀 Getting Started

### 1. Install Dependencies
```bash
npm install
npm run install:server
```

### 2. Run Backend & Frontend Dev Servers
```bash
npm run server
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

### 3. Run Unit Tests & Production Build
```bash
npm test
npm run build
```

---

## 🎮 Controls

- **`W / A / S / D` or Arrow Keys:** Walk along village cobblestone roads (`Shift` to sprint)
- **`E` / `CALL OUT`:** Summon a villager from their cottage door and inspect relay links
- **`K` / `KILL`:** Throw a bomb at a targeted suspect's cottage (traitors are eliminated; innocents are shielded and spared at `−1 ❤️`)
- **Mouse Wheel / `+` / `−` / `0`:** Zoom in, zoom out, or reset camera
