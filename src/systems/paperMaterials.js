import * as THREE from 'three';

/**
 * Generates procedural tactile paper, cardstock, corrugated cardboard,
 * and crinkled translucent paper-water textures with zero external image load delay.
 */
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Seeded deterministic PRNG so paper fibers look consistent every session
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createPaperGrainMaps() {
  const size = 256;
  const albedoCanvas = makeCanvas(size, size);
  const bumpCanvas = makeCanvas(size, size);
  const actx = albedoCanvas.getContext('2d');
  const bctx = bumpCanvas.getContext('2d');
  const rand = mulberry32(4219);

  // Neutral warm off-white base so tinted materials keep true colors
  actx.fillStyle = '#f5f1e8';
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Fine fibrous pulp speckles
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 1.5 + rand() * 5.5;
    const ang = rand() * Math.PI * 2;
    const light = rand() > 0.48;

    actx.strokeStyle = light
      ? `rgba(255, 253, 247, ${0.06 + rand() * 0.1})`
      : `rgba(175, 160, 140, ${0.05 + rand() * 0.08})`;
    actx.lineWidth = 0.7 + rand() * 0.9;
    actx.beginPath();
    actx.moveTo(x, y);
    actx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    actx.stroke();

    bctx.strokeStyle = light
      ? `rgba(210, 210, 210, ${0.12 + rand() * 0.14})`
      : `rgba(70, 70, 70, ${0.12 + rand() * 0.14})`;
    bctx.lineWidth = 0.9 + rand() * 0.8;
    bctx.beginPath();
    bctx.moveTo(x, y);
    bctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bctx.stroke();
  }

  // Faint scored origami fold lines
  for (let i = 0; i < 10; i++) {
    const x1 = rand() * size;
    const y1 = rand() * size;
    const ang = rand() * Math.PI;
    const dist = 60 + rand() * 140;
    const x2 = x1 + Math.cos(ang) * dist;
    const y2 = y1 + Math.sin(ang) * dist;

    bctx.strokeStyle = 'rgba(235,235,235,0.16)';
    bctx.lineWidth = 1.4;
    bctx.beginPath();
    bctx.moveTo(x1, y1);
    bctx.lineTo(x2, y2);
    bctx.stroke();

    bctx.strokeStyle = 'rgba(55,55,55,0.12)';
    bctx.lineWidth = 1;
    bctx.beginPath();
    bctx.moveTo(x1 + 1, y1 + 1);
    bctx.lineTo(x2 + 1, y2 + 1);
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.repeat.set(2, 2);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  return { map, bumpMap };
}

function createCorrugatedMaps() {
  const size = 256;
  const c = makeCanvas(size, size);
  const b = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const bctx = b.getContext('2d');
  const rand = mulberry32(8831);

  // Kraft brown cardboard base
  ctx.fillStyle = '#b4875d';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#7c7c7c';
  bctx.fillRect(0, 0, size, size);

  // Subtle vertical kraft corrugation ribs
  const ribs = 24;
  const ribW = size / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * ribW;
    const grad = ctx.createLinearGradient(x, 0, x + ribW, 0);
    grad.addColorStop(0, 'rgba(92, 60, 34, 0.28)');
    grad.addColorStop(0.5, 'rgba(236, 204, 165, 0.14)');
    grad.addColorStop(1, 'rgba(92, 60, 34, 0.28)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, ribW, size);

    const bgrad = bctx.createLinearGradient(x, 0, x + ribW, 0);
    bgrad.addColorStop(0, '#3e3e3e');
    bgrad.addColorStop(0.5, '#d4d4d4');
    bgrad.addColorStop(1, '#3e3e3e');
    bctx.fillStyle = bgrad;
    bctx.fillRect(x, 0, ribW, size);
  }

  // Distinct fluted cardboard top seam band (signature corrugated cliff edge!)
  ctx.fillStyle = '#8b5f3a';
  ctx.fillRect(0, 0, size, 18);
  ctx.strokeStyle = '#5c3b20';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let x = 0; x <= size; x += 4) {
    const y = 9 + Math.sin((x / size) * Math.PI * 2 * 18) * 5.5;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Pulp specks
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,244,225,0.08)' : 'rgba(65,40,20,0.09)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

function createCrinkledWaterMaps() {
  const size = 256;
  const c = makeCanvas(size, size);
  const b = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const bctx = b.getContext('2d');
  const rand = mulberry32(9912);

  ctx.fillStyle = '#6db5cf';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Layered scalloped paper wave strips
  const layers = 9;
  for (let row = 0; row < layers; row++) {
    const baseY = (row / layers) * size;
    const shade = row % 2 === 0 ? 'rgba(150, 212, 232, 0.36)' : 'rgba(72, 148, 182, 0.34)';
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= size; x += 16) {
      const y = baseY + Math.sin((x / size) * Math.PI * 4 + row * 1.4) * 6;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(size, baseY + 34);
    ctx.lineTo(0, baseY + 34);
    ctx.closePath();
    ctx.fill();

    // Crisp cut-paper wave rim highlight
    ctx.strokeStyle = 'rgba(242, 252, 255, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 16) {
      const y = baseY + Math.sin((x / size) * Math.PI * 4 + row * 1.4) * 6;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Matching crinkle bump ridge
    bctx.strokeStyle = '#e8e8e8';
    bctx.lineWidth = 3;
    bctx.beginPath();
    for (let x = 0; x <= size; x += 16) {
      const y = baseY + Math.sin((x / size) * Math.PI * 4 + row * 1.4) * 6;
      if (x === 0) bctx.moveTo(x, y);
      else bctx.lineTo(x, y);
    }
    bctx.stroke();
  }

  // Subtle paper fibers
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(40,90,120,0.08)';
    ctx.fillRect(rand() * size, rand() * size, 3, 1);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.repeat.set(10, 10);

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(10, 10);

  return { map, bumpMap };
}

export class PaperMaterialLibrary {
  constructor() {
    this.paperMaps = createPaperGrainMaps();
    this.corrugatedMaps = createCorrugatedMaps();
    this.waterMaps = createCrinkledWaterMaps();

    this.cache = new Map();
    this.glowWindows = [];
    this.glowLanterns = [];
    this.glowIce = [];
    this.waterMaterials = [];
    this.waterfallMaterials = [];
  }

  /**
   * Standard tactile flat-shaded cardstock material
   */
  cardstock(hex, opts = {}) {
    const key = `cs_${hex}_${opts.roughness ?? 0.9}_${opts.side ?? 0}_${opts.vertexColors ? 1 : 0}_${opts.bumpScale ?? 0.14}`;
    if (this.cache.has(key) && !opts.unique) {
      return this.cache.get(key);
    }
    const mat = new THREE.MeshStandardMaterial({
      color: opts.vertexColors ? 0xffffff : hex,
      vertexColors: Boolean(opts.vertexColors),
      map: this.paperMaps.map,
      bumpMap: this.paperMaps.bumpMap,
      bumpScale: opts.bumpScale ?? 0.14,
      roughness: opts.roughness ?? 0.9,
      metalness: 0.0,
      flatShading: opts.flatShading ?? true,
      side: opts.side ?? THREE.FrontSide
    });
    if (!opts.unique) this.cache.set(key, mat);
    return mat;
  }

  /**
   * Corrugated kraft cardboard material for cliff ledges & bridges
   */
  corrugated(hex = 0xc59a72, repeatX = 1, repeatY = 1) {
    const map = this.corrugatedMaps.map.clone();
    map.needsUpdate = true;
    map.repeat.set(repeatX, repeatY);
    const bump = this.corrugatedMaps.bumpMap.clone();
    bump.needsUpdate = true;
    bump.repeat.set(repeatX, repeatY);

    return new THREE.MeshStandardMaterial({
      color: hex,
      map,
      bumpMap: bump,
      bumpScale: 0.26,
      roughness: 0.94,
      metalness: 0.0,
      flatShading: true
    });
  }

  /**
   * Crinkled translucent layered blue paper water
   */
  water() {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x7bc2da,
      map: this.waterMaps.map,
      bumpMap: this.waterMaps.bumpMap,
      bumpScale: 0.22,
      roughness: 0.42,
      metalness: 0.08,
      transparent: true,
      opacity: 0.88,
      flatShading: true
    });
    this.waterMaterials.push(mat);
    return mat;
  }

  /**
   * Cascading paper waterfall ribbon material
   */
  waterfall() {
    const map = this.waterMaps.map.clone();
    map.needsUpdate = true;
    map.repeat.set(1.5, 4);

    const mat = new THREE.MeshStandardMaterial({
      color: 0xa4dff0,
      map,
      roughness: 0.55,
      metalness: 0.02,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
      flatShading: true
    });
    this.waterfallMaterials.push(mat);
    return mat;
  }

  /**
   * Warm village window cardstock (soft cream by day, glowing amber lantern by night)
   */
  windowGlow() {
    if (this._windowMat) return this._windowMat;
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfff0c8,
      emissive: new THREE.Color(0xffb44c),
      emissiveIntensity: 0.22,
      roughness: 0.7,
      flatShading: true
    });
    this._windowMat = mat;
    this.glowWindows.push(mat);
    return mat;
  }

  /**
   * Tiny hanging paper lantern material
   */
  lanternGlow() {
    if (this._lanternMat) return this._lanternMat;
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffe4a0,
      emissive: new THREE.Color(0xffaa38),
      emissiveIntensity: 0.45,
      roughness: 0.65,
      flatShading: true
    });
    this._lanternMat = mat;
    this.glowLanterns.push(mat);
    return mat;
  }

  /**
   * Translucent faceted pale-blue & white frosted cardstock for the Alpine Ice Castle
   */
  iceCardstock(hex = 0xdaf2fb) {
    const key = `ice_${hex}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const mat = new THREE.MeshStandardMaterial({
      color: hex,
      map: this.paperMaps.map,
      bumpMap: this.paperMaps.bumpMap,
      bumpScale: 0.1,
      emissive: new THREE.Color(0x66b8e0),
      emissiveIntensity: 0.08,
      roughness: 0.48,
      metalness: 0.05,
      transparent: true,
      opacity: 0.92,
      flatShading: true
    });
    this.cache.set(key, mat);
    this.glowIce.push(mat);
    return mat;
  }

  /**
   * Animate scrolling paper water & waterfalls, and update night glow intensity
   */
  update(dt, nightFactor) {
    this.waterMaps.map.offset.y -= dt * 0.09;
    this.waterMaps.bumpMap.offset.y -= dt * 0.09;
    this.waterMaps.map.offset.x += Math.sin(performance.now() * 0.0004) * dt * 0.015;

    for (const wf of this.waterfallMaterials) {
      if (wf.map) wf.map.offset.y += dt * 0.55;
    }

    // Warm lanterns & windows bloom beautifully as night falls
    for (const m of this.glowWindows) {
      m.emissiveIntensity = THREE.MathUtils.lerp(0.18, 2.2, nightFactor);
    }
    for (const m of this.glowLanterns) {
      m.emissiveIntensity = THREE.MathUtils.lerp(0.4, 2.8, nightFactor);
    }
    for (const m of this.glowIce) {
      m.emissiveIntensity = THREE.MathUtils.lerp(0.06, 0.48, nightFactor);
    }
    for (const m of this.waterMaterials) {
      m.roughness = THREE.MathUtils.lerp(0.45, 0.2, nightFactor);
      m.metalness = THREE.MathUtils.lerp(0.06, 0.28, nightFactor);
      m.color.setHex(0x7bc2da).lerp(new THREE.Color(0x284e74), nightFactor * 0.65);
    }
  }
}
