# Whack Attack

A cute cartoon-mole arcade game built with React + Vite.

## Features
- 30-second arcade rounds
- 3×3 whack-a-mole board
- Easy, Medium, and Hard difficulty modes
- Bombs deduct 5 / 10 / 15 points (Easy / Medium / Hard)
- Moles award 10 points, with a +5 combo bonus
- Progressive difficulty: targets spawn faster and stay for less time
- Countdown, pause, restart, game-over screen
- Best score and Top 10 leaderboard (with player name prompt after each round) saved in browser LocalStorage
- Optional sound effects using the Web Audio API
- Responsive layout for desktop and mobile

## Run locally

Requirements: Node.js 18+ and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually http://localhost:5173).

## Production build

```bash
npm run build
npm run preview
```

## Controls
Click/tap a mole to whack it. Avoid bombs. Use Pause to freeze the round.
