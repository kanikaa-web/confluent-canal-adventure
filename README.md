# G0789: Hydra Thermopile

A single-screen **2D HTML5 Canvas / JavaScript** harvest-driven simulation set inside **braided delta aqueducts**. Route heat from cooling ember beds through confluent-canal thermopile arrays to charge and unlock auxiliary doors — while periodic EMP pulses temporarily lock your most recently used switch and active silted floodgate locks threaten your station integrity and jam flow.

---

## Playable Levels

### Level 1 · Calm Confluence (Guided Starter Stage)
- Calm braided delta section with **2 cooling embers**, **2 flow switches**, **2 thermopile arrays**, and **1 auxiliary door (`A1`)**.
- Step-by-step on-canvas guided prompts highlight the next recommended action.
- Gentle EMP cycle (`16.0s` interval, `4.5s` lock) introduces the last-used switch lock safely.
- One slow preview silted floodgate (`FG-1`) on the lower side branch teaches the warning-stripe telegraph.

### Level 2 · Braided Surge (Advanced Multi-Node Stage)
- Interconnected multi-node braided network with **3 cooling embers**, **4 cross-linked switches (`S1–S4`)**, **3 thermopile arrays** (including central confluence hub `T2`), and **2 auxiliary doors (`A1` & `A2`)**.
- Rapid EMP pulses (`9.5s` interval, `5.0s` lock) force continuous rerouting across alternate switches whenever your last-used switch locks down.
- **3 staggered silted floodgate locks (`FG-1`, `FG-2`, `FG-3`)** slam shut across the canal crossings, forcing rapid repositioning while reducing adjacent thermopile output when active.

---

## Core Mechanics

| Mechanic | How It Works |
| :--- | :--- |
| **Cooling Embers** | Heat decays over time (faster when linked switches are open). Click any ember to remote-stoke (`+28%`), or walk close and press `E`/`Space` (`+44%`). If all embers hit `0%` before doors open, it triggers a thermal blackout loss. |
| **Confluent-Canal Thermopiles** | Hot ember runoff meets cool delta water at each thermopile node to harvest `ΔT` temperature gradients into electrical wattage. Feeding two hot streams into the same hub unlocks a confluence synergy bonus. |
| **Periodic EMP Pulses** | When the EMP gauge reaches zero, an electromagnetic shockwave expands across the aqueduct and **temporarily locks the most recently toggled switch**, displayed with an electric cage and live countdown ring. |
| **Silted Floodgate Locks** | Gates telegraph with flashing amber stripes and radial progress arcs (`warning`) before surging murky silt (`active`). Standing inside damages suit integrity and knocks the engineer back; active gates throttle nearby thermopile output and leave a temporary **silt slick** that slows movement (`0.68×`) with murky splash particles. |
| **Thermal Surge Core** | Periodically spawns on safe aqueduct decks. Collect it to boost **all embers `+22%`** and restore **`+10%` integrity**. |
| **Auxiliary Doors & Exit** | Doors charge up to `100%` and slide open permanently once powered. Step through the open doors to the glowing east exit gate to clear the level. |
| **Best Times & Stars** | Saves fastest clear time and `1–3★` efficiency ratings per level in `localStorage` (displayed directly on the header level pills). |

---

## Controls

- **Move:** `W A S D` or `Arrow Keys` (or mobile direction pad)
- **Toggle Switch / Stoke Ember:** `E` / `Space` when nearby, or **click directly** on any switch or ember
- **Quick-Switch Hotkeys:** `1`, `2`, `3`, `4` (and `Q` to toggle the next alternate unlocked switch)
- **Quick-Stoke Coldest Ember:** `F`
- **Restart Level:** `R`
- **Pause / Resume:** `Esc` or `P` (auto-pauses when switching browser tabs)
- **Mute / Unmute SFX:** `M` or header `SFX` button

---

## Architecture (Zero Build Step)

Works directly by opening `index.html` in any modern browser or serving statically (e.g., GitHub Pages):

- `index.html` — Single-screen layout shell, header level switcher, canvas overlays, HUD cards, and touch controls.
- `style.css` — Responsive slate-teal aqueduct & copper-ember industrial theme.
- `levels.js` — Braided canal paths, level definitions (`Calm Confluence` and `Braided Surge`), and state factory.
- `audio.js` — Procedural Web Audio synthesizer (`HydraAudio`) for switch clicks, stoking, EMP pulses, floodgate surges, door unlocks, and win/lose cues.
- `renderer.js` — Layered 2D Canvas renderer for masonry, animated water/hot flows, embers, rotating thermopile rotors, switches, EMP shockwaves, floodgates, particles, guided hints, and engineer sprite.
- `script.js` — Simulation loop, `ΔT` harvesting math, EMP lock controller, silted floodgate hazards, circle-rect collisions, keyboard/mouse/touch input, win/lose flow, and throttled HUD telemetry sync.

---

## Run Locally

Open `index.html` directly in your browser, or run any static file server in the project root.
