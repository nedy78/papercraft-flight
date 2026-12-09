import * as THREE from 'three';

export const WORLD_SIZE = 720;
export const WATER_LEVEL = 1.6;

/**
 * Smooth deterministic 2D value noise (zero external dependencies)
 */
function hash2(x, z) {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function noise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm(x, z, octaves = 3) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += noise2D(x * freq, z * freq) * amp;
    freq *= 2.02;
    amp *= 0.48;
  }
  return val;
}

/**
 * Centerline X coordinate of the meandering Lowland Valley river as a function of Z
 */
export function getRiverCenterX(z) {
  return Math.sin(z * 0.017) * 28 + Math.cos(z * 0.0085) * 14 + 4;
}

/**
 * River half-width at a given Z (widens into a peaceful southern lake)
 */
export function getRiverHalfWidth(z) {
  const lakeWidening = THREE.MathUtils.smoothstep(z, 85, 195) * 42;
  return 12 + Math.sin(z * 0.03) * 2.5 + lakeWidening;
}

/**
 * Snow / Alpine biome blend factor: 0 = Lowland Valley, 1 = Snow-Covered Alpine Mountains
 */
export function getAlpineFactor(x, z) {
  const ridgeCurve = -78 + Math.sin(x * 0.014) * 18;
  return THREE.MathUtils.smoothstep(-z, -ridgeCurve, -ridgeCurve + 78);
}

/**
 * Subtle paper terracing helper so hillsides read like tiered overlapping cardstock sheets
 */
function softTerrace(h, step, softness) {
  const scaled = h / step;
  const fl = Math.floor(scaled);
  const frac = scaled - fl;
  const smooth = THREE.MathUtils.smoothstep(frac, 0.5 - softness, 0.5 + softness);
  return (fl + smooth) * step;
}

/**
 * Base terrain height at (x, z) across all 3 seamless regions
 */
export function getTerrainHeight(x, z) {
  const alpine = getAlpineFactor(x, z);

  // Rolling Lowland Valley patchwork hills
  const valleyNoise = fbm(x * 0.0085 + 3.1, z * 0.0085 - 1.4, 3);
  let valleyH = 4.2 + (valleyNoise - 0.35) * 20;

  // Gently terraced cardstock hill layers in the valley
  valleyH = THREE.MathUtils.lerp(valleyH, softTerrace(valleyH, 4.2, 0.22), 0.48);

  // Pinwheel Windmill Ridge (West-Central rolling golden hill)
  const wmDist = Math.hypot((x + 68) * 0.9, (z - 12) * 0.85);
  const wmHill = Math.max(0, 1 - wmDist / 68);
  valleyH += wmHill * wmHill * 14.5;

  // Eastern Cliffside Pagoda plateau overlooking the river valley
  const pagDist = Math.hypot((x - 86) * 1.0, (z + 24) * 1.0);
  if (pagDist < 42) {
    const t = THREE.MathUtils.smoothstep(42 - pagDist, 0, 16);
    valleyH = THREE.MathUtils.lerp(valleyH, 23.5, t);
  }

  // Starting gentle hillside overlook (South-West trail looking right across the valley!)
  const startDist = Math.hypot((x + 26) * 0.9, (z - 76) * 0.9);
  if (startDist < 36) {
    const st = THREE.MathUtils.smoothstep(36 - startDist, 0, 18);
    valleyH = THREE.MathUtils.lerp(valleyH, 10.5, st * 0.65);
  }

  // Sharply folded Origami Alpine Mountains in the North
  const mtn1 = Math.abs(fbm(x * 0.011 + 11.4, z * 0.011 + 5.2, 3) - 0.5) * 2.0;
  const ridgePeaks = Math.pow(1.0 - mtn1, 1.55) * 78;
  const secondaryPeaks = fbm(x * 0.02 + 2.7, z * 0.02 - 4.1, 2) * 26;
  let alpineH = 12 + ridgePeaks + secondaryPeaks;

  // Dramatic sheer Ice Castle cliff plateau in the Alpine region (x ≈ 24, z ≈ -205)
  const castleDist = Math.hypot(x - 24, z + 205);
  if (castleDist < 54) {
    const ct = THREE.MathUtils.smoothstep(54 - castleDist, 0, 18);
    alpineH = THREE.MathUtils.lerp(alpineH, 42.0, ct);
  }
  // Towering frosty origami peak directly behind the Ice Castle
  const spirePeakDist = Math.hypot((x - 42) * 0.85, (z + 248) * 0.85);
  if (spirePeakDist < 75) {
    const pt = Math.max(0, 1 - spirePeakDist / 75);
    alpineH += Math.pow(pt, 1.4) * 62;
  }

  // Blend Lowland Valley seamlessly into Alpine Mountains
  let h = THREE.MathUtils.lerp(valleyH, alpineH, alpine);

  // Carve the meandering river & southern lake channel
  const riverX = getRiverCenterX(z);
  const riverHalfW = getRiverHalfWidth(z);
  const distToRiver = Math.abs(x - riverX);

  if (z > -185 && distToRiver < riverHalfW + 18) {
    const channelT = 1 - THREE.MathUtils.smoothstep(distToRiver, riverHalfW * 0.55, riverHalfW + 16);
    // Keep alpine frozen river slightly elevated, sloping down into valley water
    const riverBed = WATER_LEVEL - 2.6 + alpine * 3.8;
    h = THREE.MathUtils.lerp(h, riverBed, channelT);
  }

  // Soft outer rim mountains so the horizon always looks like folded origami hills
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  if (edgeDist > 265) {
    const rimT = THREE.MathUtils.smoothstep(edgeDist, 265, 345);
    const rimPeaks = 16 + fbm(x * 0.018, z * 0.018, 2) * 34;
    h += rimT * rimPeaks;
  }

  return h;
}

/**
 * Vertex color palette for tactile layered cardstock terrain
 */
export function getTerrainColor(x, z, h, slope) {
  const alpine = getAlpineFactor(x, z);
  const patch = noise2D(x * 0.032 + 7.2, z * 0.032 - 3.5);
  const warmPatch = noise2D(x * 0.021 - 4.1, z * 0.021 + 9.3);

  const col = new THREE.Color();

  // Corrugated cardboard cliff brown on steep faces!
  if (slope > 0.34 && alpine < 0.65) {
    col.setHex(0xb88b5f);
    return col;
  }

  // Lowland valley patchwork cardstock: sage green, meadow olive, golden ochre, terracotta
  if (h < WATER_LEVEL + 0.9 && alpine < 0.3) {
    col.setHex(0xdcc8a4); // sandy paper riverbank
  } else if (warmPatch > 0.64 && x < 20 && z > -60 && z < 75) {
    col.setHex(0xddb36a); // golden ochre patchwork hill
  } else if (warmPatch > 0.72 && x > 18 && z > -55 && z < 45) {
    col.setHex(0xd48e66); // warm terracotta cardstock hill
  } else if (patch > 0.54) {
    col.setHex(0x98b56d); // sunlit meadow sage
  } else {
    col.setHex(0x7e9e61); // deeper craft-paper green
  }

  // Subtle dirt walking path ribbon near spawn leading to village bridge
  const pathX = -26 + (74 - z) * 0.45 + Math.sin(z * 0.08) * 3.5;
  if (z > 14 && z < 84 && Math.abs(x - pathX) < 3.4) {
    col.lerp(new THREE.Color(0xd9c29c), 0.78);
  }

  // Blend into snowy origami alpine palette
  if (alpine > 0.02) {
    const snowCol = new THREE.Color();
    if (h > 44 || slope < 0.24) {
      snowCol.setHex(0xf1f6f9); // crinkled white cardstock snow
    } else if (slope > 0.42) {
      snowCol.setHex(0x9fb4c4); // folded slate-blue alpine rock
    } else {
      snowCol.setHex(0xd5e4ee); // frosted pale-blue snow shadow
    }
    col.lerp(snowCol, alpine);
  }

  return col;
}

/**
 * Floating Archipelago platform definitions (shared between visual builder and player landing physics!)
 */
export const FLOATING_ISLANDS = [
  {
    id: 'arch-main',
    x: -78,
    y: 62,
    z: -32,
    radius: 26,
    thickness: 22,
    hasVillage: true,
    hasWindmill: true,
    hasWaterfall: true,
    waterfallAngle: 0.6
  },
  {
    id: 'arch-tower',
    x: -116,
    y: 52,
    z: -16,
    radius: 17,
    thickness: 16,
    hasTower: true,
    hasWaterfall: true,
    waterfallAngle: -0.2
  },
  {
    id: 'arch-east-mini',
    x: -42,
    y: 56,
    z: -48,
    radius: 14,
    thickness: 13,
    hasCottage: true,
    hasWaterfall: false
  },
  {
    id: 'arch-pagoda',
    x: 68,
    y: 68,
    z: -56,
    radius: 19,
    thickness: 18,
    hasPagoda: true,
    hasWaterfall: true,
    waterfallAngle: 2.2
  },
  {
    id: 'arch-high-spire',
    x: -54,
    y: 86,
    z: -74,
    radius: 12,
    thickness: 12,
    hasCottage: true,
    hasWaterfall: false
  }
];

/**
 * Bridges (both valley river bridges and floating-island suspension bridges)
 */
export const BRIDGES = [
  {
    // Main cozy wooden-paper village bridge across the river
    start: new THREE.Vector3(getRiverCenterX(24) - 15, WATER_LEVEL + 2.4, 24),
    end: new THREE.Vector3(getRiverCenterX(24) + 15, WATER_LEVEL + 2.4, 24),
    width: 4.4,
    arch: 2.3,
    suspended: false
  },
  {
    // Second village footbridge further north
    start: new THREE.Vector3(getRiverCenterX(-34) - 14, WATER_LEVEL + 2.8, -34),
    end: new THREE.Vector3(getRiverCenterX(-34) + 14, WATER_LEVEL + 2.8, -34),
    width: 4.0,
    arch: 2.0,
    suspended: false
  },
  {
    // Suspended paper-wood bridge linking main floating island to watchtower island
    start: new THREE.Vector3(-99, 62.2, -23),
    end: new THREE.Vector3(-102, 52.3, -19),
    width: 3.4,
    arch: -2.4,
    suspended: true
  },
  {
    // Suspended bridge linking main floating island to eastern mini island
    start: new THREE.Vector3(-54, 62.2, -41),
    end: new THREE.Vector3(-51, 56.2, -43),
    width: 3.2,
    arch: -1.8,
    suspended: true
  }
];

/**
 * Thermal updraft zones (over pinwheel windmills, waterfalls, and valley thermals)
 */
export const THERMALS = [
  { x: -64, z: 10, baseY: 14, topY: 96, radius: 22, lift: 15.5 },   // Windmill Ridge primary updraft
  { x: -86, z: -2, baseY: 14, topY: 92, radius: 18, lift: 14.0 },   // West Windmill updraft
  { x: 64, z: -28, baseY: 12, topY: 98, radius: 20, lift: 15.0 },   // Pagoda Waterfall mist thermal
  { x: 0, z: -96, baseY: 10, topY: 108, radius: 26, lift: 16.5 },   // Alpine Pass updraft toward Ice Castle
  { x: -18, z: 62, baseY: 8, topY: 74, radius: 18, lift: 13.0 }     // Gentle starter valley breeze near spawn
];

/**
 * Unified surface query for walking & landing: checks terrain, floating islands, and bridges
 */
export function getWalkableHeight(x, z, currentY = 0) {
  let bestY = getTerrainHeight(x, z);

  // Check Floating Island top decks (allow landing if player is above deck - 3.5)
  for (const isl of FLOATING_ISLANDS) {
    const dist = Math.hypot(x - isl.x, z - isl.z);
    if (dist <= isl.radius * 0.95 && currentY >= isl.y - 3.5) {
      // Gentle slight dome on island top
      const dome = Math.cos((dist / isl.radius) * Math.PI * 0.5) * 0.85;
      const deckY = isl.y + dome;
      if (deckY > bestY) bestY = deckY;
    }
  }

  // Check Bridges
  for (const br of BRIDGES) {
    const dx = br.end.x - br.start.x;
    const dz = br.end.z - br.start.z;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 0.01) continue;
    const t = ((x - br.start.x) * dx + (z - br.start.z) * dz) / lenSq;
    if (t >= -0.05 && t <= 1.05) {
      const clampedT = THREE.MathUtils.clamp(t, 0, 1);
      const px = br.start.x + dx * clampedT;
      const pz = br.start.z + dz * clampedT;
      const perpDist = Math.hypot(x - px, z - pz);
      if (perpDist <= br.width * 0.62) {
        const archOffset = Math.sin(clampedT * Math.PI) * br.arch;
        const deckY = THREE.MathUtils.lerp(br.start.y, br.end.y, clampedT) + archOffset + 0.15;
        if (currentY >= deckY - 3.0 && deckY > bestY) {
          bestY = deckY;
        }
      }
    }
  }

  return bestY;
}

/**
 * Returns the gentle region name for soft biome transitions
 */
export function getRegionName(x, y, z) {
  if (y > 42 && z > -115 && (x < -15 || x > 38)) {
    return 'The Floating Archipelago';
  }
  if (Math.hypot(x - 24, z + 205) < 62) {
    return 'Ice & Frost Castle';
  }
  if (getAlpineFactor(x, z) > 0.52) {
    return 'Snow-Covered Alpine Mountains';
  }
  if (Math.hypot(x + 68, z - 12) < 52) {
    return 'Pinwheel Windmill Ridge';
  }
  return 'The Lowland River Valley';
}
