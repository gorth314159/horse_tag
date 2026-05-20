# Derby Kart 🐎🏎️

A retro horse racing arcade game built using vanilla HTML5 Canvas, modern JavaScript (ES modules), and Vite.

## Features
- **3 Unique Tracks**: Emerald Valley (Easy), Neon Speedway (Medium), Volcano Ridge (Hard).
- **Procedural Horse Rendering & Animation**: Dynamic legs, waving tails, and rider gear.
- **Power-ups & Items**: Carrots (boost), farts (gas hazard), homing horseshoes (projectiles), and lucky clovers (shields).
- **Smooth 3D Perspective Projection**: Custom Catmull-Rom spline track interpolation and fake 3D depth-sorted rendering.
- **Dynamic AI Opponents**: Intelligent pathfinding, hazard avoidance, and strategic item deployment.
- **Interactive Minimap & HUD**: Standings, speedometers, and lap counters.

## Tech Stack
- HTML5 Canvas
- Vanilla CSS / Modern typography
- JavaScript (ES Modules)
- Vite (Dev server & Bundler)

## Getting Started

### Prerequisites
- Node.js (version 18 or higher recommended)

### Installation
1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the development server:
   ```bash
   npm run dev
   ```

3. Open the game in your browser (usually at `http://localhost:5173/`).

### Controls
- **Steer**: `WASD` or `Arrow Keys`
- **Jump**: `SPACE` or `J`
- **Drift**: `SHIFT` (Hold while turning at speed)
- **Use Item**: `E` or `ENTER`
- **Mute Audio**: `M`

## License
MIT License
