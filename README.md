# Papercraft Flight

A cozy, zero-stress, free-roaming 3D papercraft exploration and flight game designed for **Android** and **Web**.

## Features Included in This Prototype
- **The Papercraft Boy**: Layered cream cardstock head, spiky brown paper hair, red folded sweatshirt (no scarf), cuffed blue denim jeans, and cream-and-red sneakers.
- **Seamless Walk ↔ Flight Controls**: Stroll along dirt paths, bridges, and floating island decks; leap off any ledge or tap **Space / Fly** to spread your arms and soar freely with curled paper wind wisps and fluttering confetti.
- **3 Seamless Papercraft Biomes**:
  1. **The Lowland River Valley**: Patchwork hills, corrugated cardboard cliffs, meandering crinkled paper river, arched bridges, cottages, lantern posts, cliffside pagoda, and turning pinwheel windmills with rising thermal updrafts.
  2. **The Floating Archipelago**: Multi-tier floating islands connected by suspended paper-wood bridges with cascading waterfalls dissolving into mist.
  3. **The Snow-Covered Alpine Mountains**: Folded origami peaks, snow-dusted pines, alpine village, and the cliffside translucent **Ice & Frost Castle**.
- **Day ↔ Night Lighting**: Press `N` or tap the **☀ / ☾** button to transition smoothly between warm golden-hour sunlight and a starry indigo paper night with a glowing crescent moon and illuminated village lanterns.

## Controls
- **Move / Pitch & Bank**: `WASD` / Arrow Keys (Desktop) or **Floating Left Thumbstick** (Android Touch)
- **Look Around**: Click & drag mouse (Desktop) or **Right-side drag** (Android Touch)
- **Jump / Spread Arms to Fly / Gentle Lift**: `Space` or bottom-right **Fly / Lift** button
- **Toggle Day / Night**: `N` or top-right **☀** icon
- **Toggle Ambient Breeze**: `M` or top-right **♪** icon

## Play Locally Right Now (No Node.js Needed)
Because Three.js is bundled in `vendor/three.module.min.js`, you can launch it with Python:

```powershell
py -m http.server 8080
```

Then open `http://localhost:8080` in your browser!

## Package as an Android APK (Capacitor)
Once [Node.js](https://nodejs.org/) and [Android Studio](https://developer.android.com/studio) are installed:

```powershell
npm install
npm run build
npm run android:init
npm run android:sync
npm run android:open
```

In Android Studio, connect your Android phone via USB (with **USB Debugging** enabled) and click **Run** to install and play directly on your device!
