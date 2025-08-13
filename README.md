# FP-Pacman (First-Person Pac-like in Three.js)

A tiny first-person “Pac-like” made with **React + Vite + TypeScript + Three.js**.
Wander a dark maze, eat pellets, and avoid 👻. One ghost hunts you from the start; a second spawns after you collect half the pellets. You’ve got **3 lives**—each catch respawns you back at the start while keeping the maze state.

## ✨ Features

* True **3D** maze with first-person camera + flashlight
* **Pellets** you can collect (win when you eat them all)
* **Lives (3)** with respawn & brief invulnerability
* **Ghost AI** (grid BFS). 2nd ghost spawns at **half pellets**
* **Screamer vibe**: proximity drone, pellet ding, jumpscare burst
* **Pause** with **Space**, **Restart** with **R**
* Clean structure following **Single Responsibility** (small, focused modules)

## 🧱 Tech Stack

* **Vite** (React + TypeScript template)
* **Three.js** for rendering
* **Web Audio API** for sounds

## 📁 Project Structure

```
src/
  audio/
    sound.ts           # Web Audio: proximity drone, pellet ding, scream
  core/
    maze.ts            # maze data + helpers (grid/world, BFS, constants)
    physics.ts         # collisions & distance helpers
  entities/
    ghosts.ts          # ghost sprite factory + update/reset logic
  App.tsx              # minimal wrapper
  Game.tsx             # orchestrates scene, input, loop, HUD
  index.css
  main.tsx
```

## 🚀 Quick Start

### Prereqs

* **Node.js 18+** (check with `node -v`)
* **npm** (ships with Node) or **pnpm/yarn** if you prefer

### Install & Run (dev)

```bash
# if you haven't already created the Vite app:
npm create vite@latest fp-pacman -- --template react-ts
cd fp-pacman

# install deps
npm i
npm i three

# drop the provided src/ files over the template, keeping main.tsx/index.css

# start dev server
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

### Build & Preview (prod-like)

```bash
npm run build
npm run preview
```

This removes dev-only stuff (like HMR) and is closest to what you’ll deploy.

## 🎮 How to Play

* **Click** the canvas to **lock the mouse** (FPS look)
* **W/A/S/D**: move
* **Space**: pause/resume
* **R**: restart level (full reset)
* **Goal**: eat all pellets
* **Lives**: you have **3**. When caught, you and ghosts reset to start positions; pellets remain as-is
* **Ghosts**: 1 at start; a 2nd 👻 spawns automatically when you’ve collected **half** the pellets

> Audio starts after your first click (browser autoplay policy).

## ⚙️ Configuration / Tuning

Edit these values to tweak feel and difficulty:

* **Maze layout**: `src/core/maze.ts` → `MAZE_RAW`

  * `#` = wall, `.` = pellet, `P` = player start, `G` = ghost start
* **Heights & sizes**: `maze.ts`

  * `PLAYER_Y` (camera/eye height), `TILE`, `WALL_H`, `PLAYER_RADIUS`
* **Ghost speed**: `Game.tsx` → `BASE_GHOST_SPEED`
* **Flashlight**: `Game.tsx` (SpotLight params + flicker)
* **Pickup radius**: `Game.tsx` → `pickupR2` (pellet collision)
* **Invulnerability**: `Game.tsx` → `invulnUntil = now + 1500;`

## 🧩 Architecture (why it’s stable now)

* `core/maze.ts`: maze data + grid/world math + BFS pathfinding
* `core/physics.ts`: collision resolver & horizontal distance helper
* `entities/ghosts.ts`: ghost sprite creation, update (BFS step), reset
* `audio/sound.ts`: Web Audio routing and proximity update
* `Game.tsx`: sets up scene, HUD, inputs, game loop, rules

Keeping responsibilities small fixes common HMR/duplication issues and makes new features (e.g., power pellets, minimap) easy to add later.

## 🛟 Troubleshooting

* **Audio is silent**
  Audio initializes on your **first click** (autoplay rule). Click inside the canvas.
* **Pointer lock doesn’t work**
  Click the canvas; some browsers block pointer lock inside cross-origin iframes.
* **CSP warning about `eval` in dev**
  That’s from Vite’s HMR using `eval` for source maps. It **won’t** appear in production (`npm run build && npm run preview`). You can ignore it during dev.
* **“Identifier 'clock' has already been declared”**
  Caused by a hot-reload edge case. Stop the dev server and run `npm run dev` again.
* **“does not provide an export named 'Ghost'”**
  Use a **type-only** import in `Game.tsx`:

  ```ts
  import type { Ghost } from "./entities/ghosts";
  import { spawnGhost, resetGhost, updateGhost, minGhostDist2XZ } from "./entities/ghosts";
  ```
* **Emoji 👻 looks monochrome**
  On some Linux setups without color-emoji fonts, sprites may render grayscale. Consider installing **Noto Color Emoji** or swapping sprites for PNGs.

## 🌐 Deploy

This is a static site—host anywhere:

* **Vercel** / **Netlify**: import repo → framework “Vite (React)” → deploy
* **GitHub Pages**:

  ```bash
  npm run build
  # push the /dist folder to gh-pages branch using your preferred tool
  ```

## 🗺️ Roadmap Ideas

* Power pellets (stun/slow ghosts + tint)
* Minimap with fog-of-war
* Procedural mazes (DFS/Prim)
* Keys/doors & simple puzzles
* Post-processing (vignette/bloom), camera shake on catch
* Mobile controls (virtual joystick + swipe look)

