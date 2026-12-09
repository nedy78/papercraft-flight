import * as THREE from 'three';
import { PaperMaterialLibrary } from './systems/paperMaterials.js';
import { buildPapercraftWorld } from './world/worldBuilder.js';
import { createPapercraftBoy } from './player/papercraftBoy.js';
import { PlayerController } from './player/playerController.js';
import { DayNightCycle } from './systems/dayNightCycle.js';
import { InputManager } from './systems/inputManager.js';
import { AmbientAudio } from './systems/ambientAudio.js';

// =========================================================
// RENDERER & SCENE SETUP (Mobile-friendly 60 FPS defaults)
// =========================================================
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  56,
  window.innerWidth / window.innerHeight,
  0.25,
  900
);

// =========================================================
// INITIALIZE GAME SYSTEMS
// =========================================================
const mats = new PaperMaterialLibrary();
const dayNight = new DayNightCycle(scene);
const world = buildPapercraftWorld(scene, mats);
const boy = createPapercraftBoy(mats);
scene.add(boy.root);

const audio = new AmbientAudio();

// Minimal HUD hooks
const regionBanner = document.getElementById('region-banner');
const btnDayNight = document.getElementById('btn-daynight');
const iconDayNight = document.getElementById('icon-daynight');
const btnAudio = document.getElementById('btn-audio');
const btnHelp = document.getElementById('btn-help');
const btnSpeed = document.getElementById('btn-speed');
const speedLabel = document.getElementById('speed-label');
const btnFly = document.getElementById('btn-fly');
const flyLabel = document.getElementById('fly-label');
const introOverlay = document.getElementById('intro-overlay');
const btnStart = document.getElementById('btn-start');

const SPEED_LEVELS = [0.5, 1, 2, 3];
let speedIdx = 1; // Starts at 1x (new half-speed calm default)

let bannerTimeout = null;
function showRegionWhisper(name) {
  if (!regionBanner) return;
  regionBanner.textContent = name;
  regionBanner.classList.add('visible');
  clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => {
    regionBanner.classList.remove('visible');
  }, 3400);
}

function handleToggleDayNight() {
  const isNight = dayNight.toggle();
  if (iconDayNight) iconDayNight.textContent = isNight ? '☾' : '☀';
}

function handleToggleAudio() {
  audio.start();
  const muted = audio.toggleMute();
  if (btnAudio) btnAudio.classList.toggle('muted', muted);
}

function handleCycleSpeed() {
  speedIdx = (speedIdx + 1) % SPEED_LEVELS.length;
  const mult = SPEED_LEVELS[speedIdx];
  player.setSpeedMultiplier(mult);
  if (speedLabel) speedLabel.textContent = `${mult}x`;
  if (audio) audio.playPaperRustle(0.8 + mult * 0.15);
}

const player = new PlayerController(
  scene,
  camera,
  boy,
  mats,
  showRegionWhisper,
  (state) => {
    if (!btnFly || !flyLabel) return;
    const flying = state === 'GLIDE';
    btnFly.classList.toggle('flying', flying);
    flyLabel.textContent = flying ? 'Lift' : 'Fly';
  }
);

const input = new InputManager(canvas, {
  onToggleDayNight: handleToggleDayNight,
  onToggleAudio: handleToggleAudio,
  onCycleSpeed: handleCycleSpeed
});

// UI Buttons
if (btnDayNight) btnDayNight.addEventListener('click', handleToggleDayNight);
if (btnAudio) btnAudio.addEventListener('click', handleToggleAudio);
if (btnSpeed) {
  btnSpeed.addEventListener('click', (e) => {
    e.stopPropagation();
    handleCycleSpeed();
  });
  btnSpeed.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    handleCycleSpeed();
  }, { passive: false });
}
if (btnHelp) {
  btnHelp.addEventListener('click', () => {
    introOverlay.classList.toggle('hidden');
  });
}

function beginWandering() {
  introOverlay.classList.add('hidden');
  audio.start();
  showRegionWhisper('The Lowland River Valley');
}

if (btnStart) btnStart.addEventListener('click', beginWandering);
if (introOverlay) {
  introOverlay.addEventListener('click', (e) => {
    if (e.target === introOverlay) beginWandering();
  });
}

// Responsive resize for Android portrait/landscape rotation & desktop
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// =========================================================
// MAIN SERENE GAME LOOP
// =========================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  const controls = input.sample();
  player.update(dt, controls, audio);

  const nightFactor = dayNight.update(dt, player.position);
  mats.update(dt, nightFactor);
  world.update(dt, elapsed, nightFactor);

  renderer.render(scene, camera);
}

animate();
