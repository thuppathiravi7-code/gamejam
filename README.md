# VILLAGER – Game Jam: Small Beginnings

> A Mystery + Logic Puzzle game about how small word changes degrade communication through a village community.

## 🌟 Game Overview

**Genre:** Mystery, Puzzle, Logical Reasoning, Strategy  
**Theme Connection:** *Small Beginnings* — A single changed word causes confusion across an entire village.

### **Core Objective:**
Investigate the message transmission network to identify the one villain responsible for corrupting the sentence.

---

## 🛠️ Technology Stack

- **Engine:** Phaser.js 3.80
- **Build Tool:** Vite 5
- **Language:** JavaScript (ES Modules)
- **Styling:** Custom CSS & Phaser WebGL/Canvas Graphics

---

## 📁 Project Structure

```
game/
├── public/
│   └── assets/
├── src/
│   ├── gameLogic/
│   │   ├── traits.js         # 20 Unique villager traits & personalities
│   │   ├── villagers.js       # Dynamic villager generation & memory
│   │   ├── message.js         # Message pool & corruption engine
│   │   ├── transmission.js    # Graph topologies & cycle-preventing transmission simulator
│   │   ├── villain.js         # Secret villain selection & elimination
│   │   ├── scoring.js         # Attempt tracking (3 max), score & hint penalties
│   │   └── levels.js          # 10 Level configurations (5 to 35 villagers)
│   ├── scenes/
│   │   ├── MenuScene.js          # Main Menu & How to Play
│   │   ├── VillageScene.js       # Village network map & node inspection
│   │   ├── TransmissionScene.js  # Animated step-by-step transmission
│   │   ├── InvestigationScene.js # Evidence logs, hints, & accusation UI
│   │   └── ResultScene.js        # Victory/Defeat screen & villain reveal
│   └── main.js                # Phaser Game configuration
├── index.html
├── style.css
├── package.json
└── README.md
```

---

## 🚀 Getting Started

### **1. Install Dependencies**
```bash
npm install
```

### **2. Run Development Server**
```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

### **3. Build for Production**
```bash
npm run build
```

---

## 🎮 Core Game Rules

1. Each round starts with an **Original Message** given to the first villager.
2. The message travels through the network graph.
3. **EXACTLY ONE villager is the Villain** who deliberately alters the sentence when forwarding.
4. All other villagers pass on whatever sentence they receive without further changes.
5. Inspect step-by-step logs to pinpoint the exact moment of sentence corruption.
6. Make an accusation before running out of attempts (3 hearts max).
