# VILLAGER – Figma UI/UX Design System & Screen Specifications

This folder contains the complete Figma design specifications, design tokens, visual assets, layout grids, and visual templates for the **VILLAGER** 2D RPG Mystery game.

---

## 🎨 Figma File Structure

**File Name:** `Villager - Game UI Design.fig`

| Page Number | Page Name | Contents & Specifications |
| ----------- | --------- | ------------------------- |
| **Page 01** | **Design System** | Palette tokens, Typography scale, Button states, Frame containers, Icons, HUD meters |
| **Page 02** | **Main Menu** | Game Logo, Start Game button, How to Play modal, Hackathon badge |
| **Page 03** | **Village Map & HUD** | 1024x768 Canvas, Clay-Roof Houses, Temple, Well, Farm, Player Stats, D-Pad, Minimap |
| **Page 04** | **Message Transmission** | Network Topology Graph, Step-by-Step Message Envelope animations, Skip button |
| **Page 05** | **Investigation Screen** | Message Comparison Matrix, Villager Memory Inspector, Accuse Villager panel, Hint system |
| **Page 06** | **Results Screen** | Victory/Defeat state card, True Villain Reveal, Score Summary, Next Level button |

---

## 🖌️ Design Tokens & Color Palette

### **Primary Colors**
- **Deep Mystery Background:** `#1a1625` / `#111827`
- **Gold Accent (Titles & Highlights):** `#f59e0b` / `#fbbf24`
- **Purple Primary Button:** `#7c3aed` (Hover: `#8b5cf6`, Stroke: `#a78bfa`)
- **Green Victory / Action Button:** `#059669` (Hover: `#10b981`, Stroke: `#34d399`)
- **Red Danger / Accuse Button:** `#dc2626` (Hover: `#ef4444`, Stroke: `#f87171`)
- **Blue Info & Energy:** `#2563eb` (Stroke: `#60a5fa`)

### **Typography Scale**
- **Title / Logo:** `68px Bold` (Shadow: `4px 4px #000000`)
- **Header H1:** `24px Bold`
- **Header H2:** `20px Bold`
- **Body / Dialogue:** `14px Regular / Italic`
- **HUD Labels:** `11px Bold`

---

## 🖥️ Screen Layout Specifications (1024 x 768 px)

### **1. Top-Left HUD Bar**
- **Player Avatar Box:** `54x54 px`, Stroke: `#94a3b8`
- **Health Bar:** `110x18 px` Red Fill (`#dc2626`), Text: `❤️ 100 / 100`
- **Energy Bar:** `110x18 px` Blue Fill (`#2563eb`), Text: `⚡ 50 / 50`
- **Quest Tracker Box:** `190x42 px`, Border: `#f59e0b`, Text: `! Main Quest`

### **2. Top-Right Minimap Frame**
- **Frame Size:** `100x100 px`, Border: `#64748b`
- **Player Marker:** Yellow Triangle (`#facc15`)
- **Structure Indicators:** Red circles for houses, Yellow circle for Temple, Green circle for Farm

### **3. Bottom Controls**
- **Virtual D-Pad Joystick:** `90px` Circle at `(90, 678)`
- **Action / Speech Button:** `64px` Circle (`#059669`) at `(944, 688)`
- **Sprint Button:** `48px` Circle (`#2563eb`) at `(874, 698)`

### **4. RPG Dialogue Window Container**
- **Container Size:** `600x360 px`, Background: `#1e1b2e` (Alpha: `0.98`), Border: `3px #f59e0b`
- **Villager Avatar Box:** `90x100 px`, Portrait Image, Trait Badge
- **Message Memory Box:** `380x110 px`, Received vs Forwarded text comparison
- **Buttons:** `ACCUSE VILLAIN ⚖️` (`180x44 px` Red) | `ALL EVIDENCE 📜` (`180x44 px` Blue)

---

## 🌐 Interactive HTML Visual Template Preview
To view the full Figma design system and screen layout templates visually in your browser:
Open `Figma-Design/Figma-UI-Templates.html` in any web browser.
