import * as THREE from 'three';
import {
  WORLD_SIZE,
  WATER_LEVEL,
  FLOATING_ISLANDS,
  BRIDGES,
  THERMALS,
  getTerrainHeight,
  getTerrainColor,
  getRiverCenterX,
  getRiverHalfWidth,
  getAlpineFactor
} from './terrainMath.js';

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildPapercraftWorld(scene, mats) {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const animated = {
    pinwheels: [],
    clouds: [],
    balloons: [],
    birds: [],
    thermals: [],
    smokePuffs: [],
    boats: [],
    mistPuffs: [],
    lanternLights: []
  };

  const rand = seededRand(202604);

  // =========================================================
  // 1. CONTINUOUS 3-BIOME FACETED PAPERCRAFT TERRAIN
  // =========================================================
  const segs = 148;
  const terrainGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = getTerrainHeight(x, z);
    pos.setY(i, h);
  }
  terrainGeo.computeVertexNormals();

  const normals = terrainGeo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = normals.getY(i);
    const slope = 1.0 - THREE.MathUtils.clamp(ny, 0, 1);
    const col = getTerrainColor(x, z, y, slope);
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const terrainMat = mats.cardstock(0xffffff, { vertexColors: true, roughness: 0.92, bumpScale: 0.16 });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  worldGroup.add(terrainMesh);

  // =========================================================
  // 2. CRINKLED LAYERED BLUE PAPER WATER & LAKE
  // =========================================================
  const waterGeo = new THREE.PlaneGeometry(WORLD_SIZE * 0.9, WORLD_SIZE * 0.85, 56, 56);
  waterGeo.rotateX(-Math.PI / 2);
  const wPos = waterGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const wx = wPos.getX(i);
    const wz = wPos.getZ(i);
    // Gentle paper crinkle undulation
    wPos.setY(i, Math.sin(wx * 0.08 + wz * 0.06) * 0.18 + Math.cos(wz * 0.11) * 0.1);
  }
  waterGeo.computeVertexNormals();

  const waterMesh = new THREE.Mesh(waterGeo, mats.water());
  waterMesh.position.set(0, WATER_LEVEL, 20);
  waterMesh.receiveShadow = true;
  worldGroup.add(waterMesh);

  // Corrugated cardboard cliff collar around the eastern Pagoda Terrace
  const pagodaCliffMat = mats.corrugated(0xbf9368, 8, 2);
  const pagodaCliff = new THREE.Mesh(new THREE.CylinderGeometry(28, 34, 22, 11, 1, true), pagodaCliffMat);
  pagodaCliff.position.set(86, 12.2, -24);
  pagodaCliff.castShadow = true;
  pagodaCliff.receiveShadow = true;
  worldGroup.add(pagodaCliff);

  // Corrugated cliff accent ledge near spawn valley (just like Environment Asset 1!)
  const spawnCliff = new THREE.Mesh(new THREE.CylinderGeometry(16, 19, 10, 8, 1, true), mats.corrugated(0xb88b5e, 5, 1.5));
  spawnCliff.position.set(-48, 6.2, 46);
  spawnCliff.receiveShadow = true;
  worldGroup.add(spawnCliff);

  // =========================================================
  // HELPER BUILDERS FOR TACTILE PAPERCRAFT PROPS
  // =========================================================
  const matPineDark = mats.cardstock(0x4b7752);
  const matPineMid = mats.cardstock(0x5f8f62);
  const matPineSnow = mats.cardstock(0xeaf2f7);
  const matTrunk = mats.cardstock(0x7c593c);
  const matLeaf1 = mats.cardstock(0x7ca159);
  const matLeaf2 = mats.cardstock(0x95b867);
  const matWallCream = mats.cardstock(0xf3ead8);
  const matRoofWarm = mats.cardstock(0xcf7b53);
  const matRoofOchre = mats.cardstock(0xdba159);
  const matRoofSnow = mats.cardstock(0xf0f6fa);
  const matWood = mats.cardstock(0x9e744e);
  const matWoodDark = mats.cardstock(0x725035);
  const matWindow = mats.windowGlow();
  const matLantern = mats.lanternGlow();
  const matCloud = mats.cardstock(0xf8f5ee, { roughness: 0.96, side: THREE.DoubleSide });
  const matString = new THREE.MeshBasicMaterial({ color: 0xd9d1c2, transparent: true, opacity: 0.55 });
  const matWaterfall = mats.waterfall();
  const matMist = mats.cardstock(0xf3f9fc, { roughness: 0.95 });

  function makePineTree(scale = 1, snowy = false) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 2.2, 6), matTrunk);
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    g.add(trunk);

    const tiers = 3;
    for (let i = 0; i < tiers; i++) {
      const r = (2.1 - i * 0.48) * 1.05;
      const h = 2.6 - i * 0.35;
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(r, h, 7),
        i % 2 === 0 ? matPineDark : matPineMid
      );
      cone.position.y = 2.6 + i * 1.65;
      cone.rotation.y = i * 0.5;
      cone.castShadow = true;
      cone.receiveShadow = true;
      g.add(cone);

      if (snowy) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.78, h * 0.52, 7), matPineSnow);
        cap.position.y = cone.position.y + h * 0.27;
        cap.rotation.y = cone.rotation.y;
        g.add(cap);
      }
    }
    g.scale.setScalar(scale);
    return g;
  }

  function makeCutoutLeafTree(scale = 1) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.42, 3.0, 6), matTrunk);
    trunk.position.y = 1.5;
    trunk.castShadow = true;
    g.add(trunk);

    const puffs = [
      [0, 3.8, 0, 1.85, matLeaf1],
      [-1.1, 3.2, 0.4, 1.25, matLeaf2],
      [1.1, 3.3, -0.3, 1.3, matLeaf2],
      [0.1, 4.7, 0.2, 1.15, matLeaf2]
    ];
    for (const [px, py, pz, r, m] of puffs) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), m);
      puff.position.set(px, py, pz);
      puff.scale.set(1.05, 0.85, 0.72); // slightly flattened cut-paper layers
      puff.castShadow = true;
      puff.receiveShadow = true;
      g.add(puff);
    }
    g.scale.setScalar(scale);
    return g;
  }

  function makeCottage(scale = 1, opts = {}) {
    const g = new THREE.Group();
    const w = 3.8;
    const h = 2.8;
    const d = 3.2;

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matWallCream);
    body.position.y = h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Folded cardstock pitched roof (4-sided pyramid stretched as gable prism)
    const roofGeo = new THREE.ConeGeometry(3.2, 2.2, 4);
    roofGeo.rotateY(Math.PI / 4);
    const roofMat = opts.snowy ? matRoofSnow : opts.ochre ? matRoofOchre : matRoofWarm;
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.scale.set(1.02, 1.0, 0.9);
    roof.position.y = h + 1.05;
    roof.castShadow = true;
    roof.receiveShadow = true;
    g.add(roof);

    // Door
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.4, 0.14), matWoodDark);
    door.position.set(0, 0.7, d * 0.5 + 0.02);
    g.add(door);

    // Glowing paper windows on front & sides
    const winGeo = new THREE.BoxGeometry(0.68, 0.68, 0.12);
    const winPositions = [
      [-1.1, 1.55, d * 0.5 + 0.02, 0],
      [1.1, 1.55, d * 0.5 + 0.02, 0],
      [w * 0.5 + 0.02, 1.55, 0, Math.PI / 2],
      [-w * 0.5 - 0.02, 1.55, 0, Math.PI / 2]
    ];
    for (const [wx, wy, wz, ry] of winPositions) {
      const win = new THREE.Mesh(winGeo, matWindow);
      win.position.set(wx, wy, wz);
      win.rotation.y = ry;
      g.add(win);
    }

    // Little chimney with soft paper smoke puff
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.5, 0.62), matWallCream);
    chimney.position.set(1.1, h + 1.3, -0.5);
    g.add(chimney);

    if (opts.smoke) {
      for (let i = 0; i < 3; i++) {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32 + i * 0.1, 0), matMist);
        puff.position.set(1.1, h + 2.3 + i * 0.9, -0.5);
        g.add(puff);
        animated.smokePuffs.push({
          mesh: puff,
          baseY: h + 2.1,
          phase: i * 2.1 + rand() * 5
        });
      }
    }

    g.scale.setScalar(scale);
    return g;
  }

  function makeLanternPost() {
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 5), matWoodDark);
    post.position.y = 1.6;
    g.add(post);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.1, 0.1), matWoodDark);
    arm.position.set(0.38, 3.05, 0);
    g.add(arm);

    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), matLantern);
    lantern.position.set(0.75, 2.7, 0);
    g.add(lantern);
    return g;
  }

  function makePinwheelWindmill(scale = 1, bladeColor = 0xe8935c) {
    const g = new THREE.Group();
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.4, 7.6, 8), matWallCream);
    tower.position.y = 3.8;
    tower.castShadow = true;
    tower.receiveShadow = true;
    g.add(tower);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.2, 8), matRoofWarm);
    roof.position.y = 8.6;
    roof.castShadow = true;
    g.add(roof);

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.7, 0.25), matWoodDark);
    door.position.set(0, 0.85, 2.25);
    g.add(door);

    const win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.2), matWindow);
    win.position.set(0, 4.6, 1.82);
    g.add(win);

    // Origami Pinwheel Hub + 4 folded triangular-trapezoid paper blades!
    const hub = new THREE.Group();
    hub.position.set(0, 6.4, 1.78);
    const bladeMatA = mats.cardstock(bladeColor, { side: THREE.DoubleSide });
    const bladeMatB = mats.cardstock(0xf4ead4, { side: THREE.DoubleSide });

    for (let i = 0; i < 4; i++) {
      const bladeWrap = new THREE.Group();
      bladeWrap.rotation.z = (i * Math.PI) / 2;

      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(1.25, 0.45);
      shape.lineTo(4.2, 1.65);
      shape.lineTo(3.6, -0.35);
      shape.closePath();

      const bladeGeo = new THREE.ShapeGeometry(shape);
      const blade = new THREE.Mesh(bladeGeo, i % 2 === 0 ? bladeMatA : bladeMatB);
      blade.rotation.x = 0.22; // gentle origami fold pitch
      blade.castShadow = true;
      bladeWrap.add(blade);
      hub.add(bladeWrap);
    }

    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 5), matWoodDark);
    hub.add(pin);

    g.add(hub);
    animated.pinwheels.push({ hub, speed: 0.9 + rand() * 0.5 });

    g.scale.setScalar(scale);
    return g;
  }

  function makePagoda(scale = 1) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.4, 8.2), mats.cardstock(0xc5a888));
    base.position.y = 0.7;
    base.receiveShadow = true;
    g.add(base);

    const tierConfigs = [
      { y: 1.4, w: 6.2, h: 3.1, rw: 8.6, rh: 2.1 },
      { y: 5.2, w: 4.5, h: 2.5, rw: 6.6, rh: 1.9 },
      { y: 8.4, w: 3.0, h: 2.0, rw: 4.8, rh: 1.8 }
    ];

    const pagRoofMat = mats.cardstock(0xdca064);
    for (const t of tierConfigs) {
      const room = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.w), matWallCream);
      room.position.y = t.y + t.h * 0.5;
      room.castShadow = true;
      room.receiveShadow = true;
      g.add(room);

      // Warm glowing paper screen band
      const glow = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.14, t.h * 0.42, t.w + 0.14), matWindow);
      glow.position.y = t.y + t.h * 0.45;
      g.add(glow);

      const roofGeo = new THREE.ConeGeometry(t.rw * 0.72, t.rh, 4);
      roofGeo.rotateY(Math.PI / 4);
      const roof = new THREE.Mesh(roofGeo, pagRoofMat);
      roof.position.y = t.y + t.h + t.rh * 0.42;
      roof.castShadow = true;
      g.add(roof);
    }

    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.2, 5), matRoofOchre);
    finial.position.y = 13.0;
    g.add(finial);

    g.scale.setScalar(scale);
    return g;
  }

  function makeWaterfall(width, height, withMist = true) {
    const g = new THREE.Group();
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(width, height, 4, 8), matWaterfall);
    fall.position.y = -height * 0.5;
    g.add(fall);

    // Second slight folded side-layer for extra paper depth
    const fall2 = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.75, height * 0.96, 3, 6), matWaterfall);
    fall2.position.set(0.15, -height * 0.48, 0.35);
    g.add(fall2);

    if (withMist) {
      for (let i = 0; i < 5; i++) {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(width * (0.28 + rand() * 0.18), 0), matMist);
        const px = (i - 2) * (width * 0.25);
        puff.position.set(px, -height + 0.6, 0.8 + rand() * 1.2);
        g.add(puff);
        animated.mistPuffs.push({ mesh: puff, baseY: puff.position.y, phase: rand() * 6.28 });
      }
    }
    return g;
  }

  // =========================================================
  // 3. LOWLAND RIVER VALLEY: VILLAGES, WINDMILLS, BRIDGES, PAGODA
  // =========================================================
  // Arched wooden-paper bridges & floating suspension bridges
  for (const br of BRIDGES) {
    const g = new THREE.Group();
    const span = br.start.distanceTo(br.end);
    const steps = Math.max(10, Math.round(span / 2.2));
    const dir = new THREE.Vector3().subVectors(br.end, br.start);
    const yaw = Math.atan2(dir.x, dir.z);

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const p = new THREE.Vector3().lerpVectors(br.start, br.end, t);
      p.y += Math.sin(t * Math.PI) * br.arch;

      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(br.width, 0.32, span / steps + 0.22),
        i % 2 === 0 ? matWood : matWoodDark
      );
      plank.position.copy(p);
      plank.rotation.y = yaw;
      plank.castShadow = true;
      plank.receiveShadow = true;
      g.add(plank);

      if (i % 2 === 0) {
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.35, 0.22), matWoodDark);
          const offX = Math.cos(yaw) * (br.width * 0.46) * side;
          const offZ = -Math.sin(yaw) * (br.width * 0.46) * side;
          post.position.set(p.x + offX, p.y + 0.72, p.z + offZ);
          g.add(post);
        }
      }
    }
    worldGroup.add(g);
  }

  // Riverside Lowland Village Cottages
  const valleyCottages = [
    { x: 25, z: 34, rot: -0.7, scale: 1.05, smoke: true },
    { x: 35, z: 22, rot: -1.1, scale: 0.95, ochre: true },
    { x: 28, z: 12, rot: -0.4, scale: 1.0, smoke: true },
    { x: -16, z: 18, rot: 0.85, scale: 1.05, ochre: true, smoke: true },
    { x: -24, z: 6, rot: 0.4, scale: 0.92 },
    { x: 34, z: -24, rot: -1.3, scale: 1.0, smoke: true },
    { x: 43, z: -36, rot: -0.9, scale: 0.9, ochre: true },
    { x: -34, z: -48, rot: 0.65, scale: 0.96, smoke: true },
    { x: 14, z: 54, rot: -1.4, scale: 0.95, ochre: true }
  ];

  for (const c of valleyCottages) {
    const y = getTerrainHeight(c.x, c.z);
    if (y > WATER_LEVEL + 0.6) {
      const house = makeCottage(c.scale, { ochre: c.ochre, smoke: c.smoke });
      house.position.set(c.x, y - 0.25, c.z);
      house.rotation.y = c.rot;
      worldGroup.add(house);
    }
  }

  // Cozy village lantern posts + a few warm PointLights for night shimmer
  const lanternCoords = [
    [20, 28], [30, 17], [-12, 22], [30, -28], [-22, 62], [-15, 44], [84, -14]
  ];
  for (let i = 0; i < lanternCoords.length; i++) {
    const [lx, lz] = lanternCoords[i];
    const ly = getTerrainHeight(lx, lz);
    const lp = makeLanternPost();
    lp.position.set(lx, ly, lz);
    lp.rotation.y = i * 1.1;
    worldGroup.add(lp);

    // Keep actual dynamic PointLight count very small (mobile-friendly!)
    if (i < 4) {
      const pt = new THREE.PointLight(0xffb454, 0, 32, 1.5);
      pt.position.set(lx, ly + 3.4, lz);
      worldGroup.add(pt);
      animated.lanternLights.push(pt);
    }
  }

  // Pinwheel Windmill Ridge (3 turning colorful origami windmills!)
  const windmills = [
    { x: -64, z: 10, rot: 0.85, scale: 1.25, color: 0xe88b58 },
    { x: -84, z: -3, rot: 0.65, scale: 1.05, color: 0x99b87c },
    { x: -50, z: -12, rot: 1.05, scale: 0.95, color: 0xebd18e }
  ];
  for (const wm of windmills) {
    const wy = getTerrainHeight(wm.x, wm.z);
    const mesh = makePinwheelWindmill(wm.scale, wm.color);
    mesh.position.set(wm.x, wy - 0.3, wm.z);
    mesh.rotation.y = wm.rot;
    worldGroup.add(mesh);
  }

  // Eastern Cliffside Pagoda & Cascading Waterfall
  const pagodaY = getTerrainHeight(86, -24);
  const cliffPagoda = makePagoda(1.15);
  cliffPagoda.position.set(86, pagodaY - 0.2, -24);
  cliffPagoda.rotation.y = -0.6;
  worldGroup.add(cliffPagoda);

  const pagodaFall = makeWaterfall(6.5, pagodaY - WATER_LEVEL + 1.0, true);
  pagodaFall.position.set(65, pagodaY - 0.4, -22);
  pagodaFall.rotation.y = -Math.PI * 0.45;
  worldGroup.add(pagodaFall);

  // Cute wooden-paper fence & wildflowers along the starting dirt trail!
  const flowerColors = [0xf5d66b, 0xf2f0e6, 0xe88c7d, 0x99c2e8];
  const flowerMats = flowerColors.map((hex) => mats.cardstock(hex));
  for (let i = 0; i < 38; i++) {
    const z = 34 + rand() * 48;
    const baseTrailX = -26 + (74 - z) * 0.45 + Math.sin(z * 0.08) * 3.5;
    const side = rand() > 0.5 ? 1 : -1;
    const fx = baseTrailX + side * (3.8 + rand() * 7.5);
    const fy = getTerrainHeight(fx, z);
    if (fy < WATER_LEVEL + 1.2) continue;

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.7, 4), matPineMid);
    stem.position.set(fx, fy + 0.35, z);
    const bloom = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26 + rand() * 0.14, 0),
      flowerMats[i % flowerMats.length]
    );
    bloom.position.set(fx, fy + 0.78, z);
    worldGroup.add(stem, bloom);
  }

  // Peaceful little paper sailboat drifting on the lowland lake
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.8, 4), mats.cardstock(0xc58d5c));
  hull.rotation.x = Math.PI / 2;
  hull.scale.set(1.0, 1.0, 0.48);
  const sail = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.4, 3), mats.cardstock(0xf8f3e8, { side: THREE.DoubleSide }));
  sail.position.set(0, 1.9, 0.1);
  sail.scale.set(0.2, 1.0, 0.85);
  boat.add(hull, sail);
  boat.position.set(getRiverCenterX(120), WATER_LEVEL + 0.25, 120);
  worldGroup.add(boat);
  animated.boats.push({ mesh: boat, centerX: getRiverCenterX(120), centerZ: 125, radius: 14, phase: 0 });

  // =========================================================
  // 4. THE FLOATING ARCHIPELAGO
  // =========================================================
  const islandRockMat = mats.cardstock(0xa7805c);
  const islandRimMat = mats.corrugated(0xb98d62, 6, 1);
  const islandGrassMat = mats.cardstock(0x88ab63);

  for (const isl of FLOATING_ISLANDS) {
    const g = new THREE.Group();
    g.position.set(isl.x, isl.y, isl.z);

    // Inverted faceted origami mountain underside
    const underGeo = new THREE.ConeGeometry(isl.radius * 0.96, isl.thickness, 9);
    underGeo.rotateX(Math.PI);
    const under = new THREE.Mesh(underGeo, islandRockMat);
    under.position.y = -isl.thickness * 0.5 - 0.8;
    under.castShadow = true;
    under.receiveShadow = true;
    g.add(under);

    // Corrugated cardboard rim skirt
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(isl.radius, isl.radius * 0.96, 2.2, 9), islandRimMat);
    rim.position.y = -1.1;
    rim.castShadow = true;
    rim.receiveShadow = true;
    g.add(rim);

    // Layered green cardstock top cap (flat-ish walkable surface!)
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(isl.radius * 0.94, isl.radius * 1.02, 1.0, 9), islandGrassMat);
    cap.position.y = 0.2;
    cap.receiveShadow = true;
    g.add(cap);

    // Floating tiny paper crumbs suspended below the island
    for (let k = 0; k < 4; k++) {
      const crumb = new THREE.Mesh(new THREE.OctahedronGeometry(0.9 + rand() * 1.2, 0), islandRockMat);
      crumb.position.set(
        (rand() - 0.5) * isl.radius * 1.2,
        -isl.thickness - 2 - rand() * 8,
        (rand() - 0.5) * isl.radius * 1.2
      );
      g.add(crumb);
    }

    // Island Landmarks
    if (isl.hasVillage) {
      const c1 = makeCottage(0.95, { smoke: true });
      c1.position.set(-6, 0.5, -4);
      c1.rotation.y = 0.6;
      const c2 = makeCottage(0.85, { ochre: true });
      c2.position.set(7, 0.5, 5);
      c2.rotation.y = -0.8;
      const c3 = makeCottage(0.8, { smoke: true });
      c3.position.set(2, 0.5, -10);
      c3.rotation.y = 0.2;
      g.add(c1, c2, c3);
    }
    if (isl.hasWindmill) {
      const wm = makePinwheelWindmill(0.88, 0xebd182);
      wm.position.set(-10, 0.5, 7);
      wm.rotation.y = 0.7;
      g.add(wm);
    }
    if (isl.hasTower) {
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.5, 9.5, 7), matWallCream);
      tw.position.set(0, 5.0, 0);
      tw.castShadow = true;
      const tr = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.0, 7), matRoofWarm);
      tr.position.set(0, 11.1, 0);
      const tWin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 3.8), matWindow);
      tWin.position.set(0, 7.6, 0);
      g.add(tw, tr, tWin);
    }
    if (isl.hasPagoda) {
      const pg = makePagoda(1.0);
      pg.position.set(0, 0.5, 0);
      g.add(pg);
    }
    if (isl.hasCottage) {
      const hc = makeCottage(0.85, { ochre: true, smoke: true });
      hc.position.set(0, 0.5, 0);
      hc.rotation.y = 0.5;
      g.add(hc);
    }

    // Trees around island perimeter
    for (let t = 0; t < 6; t++) {
      const ang = (t / 6) * Math.PI * 2 + 0.3;
      const trDist = isl.radius * 0.72;
      const tree = t % 2 === 0 ? makePineTree(0.85) : makeCutoutLeafTree(0.75);
      tree.position.set(Math.cos(ang) * trDist, 0.5, Math.sin(ang) * trDist);
      g.add(tree);
    }

    // Hanging paper waterfall dissolving into mist!
    if (isl.hasWaterfall) {
      const wf = makeWaterfall(4.4, 34, true);
      const ang = isl.waterfallAngle ?? 0;
      wf.position.set(Math.cos(ang) * (isl.radius * 0.9), 0.2, Math.sin(ang) * (isl.radius * 0.9));
      wf.rotation.y = -ang + Math.PI / 2;
      g.add(wf);
    }

    worldGroup.add(g);
  }

  // =========================================================
  // 5. SNOW-COVERED ALPINE MOUNTAINS & GRAND ICE CASTLE
  // =========================================================
  const castleGroup = new THREE.Group();
  const castleY = getTerrainHeight(24, -205);
  castleGroup.position.set(24, castleY - 0.4, -205);

  const icePale = mats.iceCardstock(0xdaf3fc);
  const iceMid = mats.iceCardstock(0xa8dbf0);
  const iceDeep = mats.iceCardstock(0x7ac3e2);
  const iceSnow = mats.cardstock(0xf3f9fc);

  // Castle courtyard foundation terrace
  const keepBase = new THREE.Mesh(new THREE.CylinderGeometry(24, 29, 7, 8), iceMid);
  keepBase.position.y = 3.2;
  keepBase.receiveShadow = true;
  castleGroup.add(keepBase);

  // Grand central crystal-paper cathedral keep
  const mainHall = new THREE.Mesh(new THREE.BoxGeometry(16, 15, 14), icePale);
  mainHall.position.set(0, 13.5, -2);
  mainHall.castShadow = true;
  castleGroup.add(mainHall);

  // Towering central faceted origami spire
  const mainTower = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.2, 24, 6), icePale);
  mainTower.position.set(0, 26, -3);
  mainTower.castShadow = true;
  castleGroup.add(mainTower);

  const mainSpire = new THREE.Mesh(new THREE.ConeGeometry(5.0, 17, 6), iceDeep);
  mainSpire.position.set(0, 46, -3);
  mainSpire.castShadow = true;
  castleGroup.add(mainSpire);

  // Flanking spires & crystalline turrets
  const turretSpecs = [
    [-11, 18, 4, 2.8, 16, 11],
    [11, 18, 4, 2.8, 16, 11],
    [-16, 14, -7, 2.3, 13, 9],
    [16, 14, -7, 2.3, 13, 9],
    [-6, 22, -9, 2.4, 18, 12],
    [6, 22, -9, 2.4, 18, 12]
  ];
  for (const [tx, ty, tz, rad, th, sh] of turretSpecs) {
    const tCyl = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.88, rad, th, 6), iceMid);
    tCyl.position.set(tx, ty, tz);
    tCyl.castShadow = true;
    const tCone = new THREE.Mesh(new THREE.ConeGeometry(rad * 1.15, sh, 6), iceDeep);
    tCone.position.set(tx, ty + th * 0.5 + sh * 0.45, tz);
    tCone.castShadow = true;
    castleGroup.add(tCyl, tCone);
  }

  // Faceted arched ice entrance & glowing frost-blue windows
  const archGate = new THREE.Mesh(new THREE.BoxGeometry(5.2, 7.5, 2.5), iceDeep);
  archGate.position.set(0, 10.2, 5.5);
  const castleWin = new THREE.Mesh(new THREE.OctahedronGeometry(2.2, 0), matWindow);
  castleWin.position.set(0, 20.5, 5.2);
  castleWin.scale.set(0.8, 1.5, 0.3);
  castleGroup.add(archGate, castleWin);

  // Ice bridge extending from castle front + frozen cascading waterfalls
  const iceBridge = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.4, 22), iceSnow);
  iceBridge.position.set(0, 6.4, 18);
  iceBridge.rotation.x = 0.12;
  castleGroup.add(iceBridge);

  const castleFallL = makeWaterfall(5.5, 28, true);
  castleFallL.position.set(-14, 4, 16);
  const castleFallR = makeWaterfall(5.5, 28, true);
  castleFallR.position.set(14, 4, 16);
  castleGroup.add(castleFallL, castleFallR);

  worldGroup.add(castleGroup);

  // Cozy snow-roofed Alpine Village below the Ice Castle
  const alpineVillage = [
    { x: -12, z: -146, rot: 0.5 },
    { x: 6, z: -142, rot: -0.4 },
    { x: 24, z: -152, rot: -0.8 },
    { x: -30, z: -165, rot: 0.9 },
    { x: 46, z: -162, rot: -1.1 }
  ];
  for (const ac of alpineVillage) {
    const ay = getTerrainHeight(ac.x, ac.z);
    if (ay > WATER_LEVEL + 1.5) {
      const h = makeCottage(0.98, { snowy: true, smoke: true });
      h.position.set(ac.x, ay - 0.3, ac.z);
      h.rotation.y = ac.rot;
      worldGroup.add(h);
    }
  }

  // =========================================================
  // 6. SCATTERED ACCORDION PINE & CUT-PAPER LEAF FORESTS
  // =========================================================
  for (let i = 0; i < 165; i++) {
    const tx = (rand() - 0.5) * 490;
    const tz = (rand() - 0.5) * 490;
    const riverX = getRiverCenterX(tz);
    const riverW = getRiverHalfWidth(tz);

    // Keep rivers, bridges, castle courtyard, and spawn overlook clear
    if (Math.abs(tx - riverX) < riverW + 7) continue;
    if (Math.hypot(tx + 26, tz - 74) < 16) continue;
    if (Math.hypot(tx - 24, tz + 205) < 42) continue;
    if (Math.hypot(tx - 86, tz + 24) < 18) continue;

    const ty = getTerrainHeight(tx, tz);
    if (ty < WATER_LEVEL + 1.2 || ty > 72) continue;

    const alpine = getAlpineFactor(tx, tz);
    const scale = 0.85 + rand() * 0.75;
    let tree;
    if (alpine > 0.45) {
      tree = makePineTree(scale * 1.05, true);
    } else if (rand() > 0.42) {
      tree = makePineTree(scale, false);
    } else {
      tree = makeCutoutLeafTree(scale * 0.95);
    }
    tree.position.set(tx, ty - 0.2, tz);
    tree.rotation.y = rand() * Math.PI * 2;
    worldGroup.add(tree);
  }

  // =========================================================
  // 7. HANGING STRING PAPER CLOUDS, HOT AIR BALLOONS, BIRDS & THERMALS
  // =========================================================
  function makeHangingCloud(scale = 1) {
    const g = new THREE.Group();
    const puffs = [
      [0, 0, 0, 3.8],
      [-3.2, -0.6, 0.2, 2.7],
      [3.3, -0.5, -0.2, 2.8],
      [-1.4, 1.4, 0.1, 2.4],
      [1.6, 1.2, -0.1, 2.5]
    ];

    // Two intersecting thin cut-paper cloud silhouettes for authentic diorama look!
    for (const rotY of [0, Math.PI * 0.5]) {
      const layer = new THREE.Group();
      layer.rotation.y = rotY;
      for (const [cx, cy, cz, r] of puffs) {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.32, 8), matCloud);
        disc.rotation.x = Math.PI / 2;
        disc.position.set(cx, cy, cz);
        disc.castShadow = false;
        layer.add(disc);
      }
      g.add(layer);
    }

    // Two delicate vertical craft strings stretching up to the ceiling of the craft studio!
    for (const sx of [-2.4, 2.4]) {
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 160, 4), matString);
      str.position.set(sx, 81, 0);
      g.add(str);
    }

    g.scale.setScalar(scale);
    return g;
  }

  for (let i = 0; i < 18; i++) {
    const cx = (rand() - 0.5) * 460;
    const cz = (rand() - 0.5) * 460;
    const cy = 96 + rand() * 44;
    const cloud = makeHangingCloud(1.2 + rand() * 1.15);
    cloud.position.set(cx, cy, cz);
    cloud.rotation.y = rand() * Math.PI;
    worldGroup.add(cloud);
    animated.clouds.push({
      mesh: cloud,
      baseX: cx,
      baseY: cy,
      swayAmp: 0.03 + rand() * 0.03,
      phase: rand() * 6.28
    });
  }

  // Faceted Paper Hot Air Balloons
  const balloonColors = [0xe8b57c, 0xd87c65, 0x89b7c9];
  for (let i = 0; i < 3; i++) {
    const bg = new THREE.Group();
    const env = new THREE.Mesh(new THREE.IcosahedronGeometry(4.4, 1), mats.cardstock(balloonColors[i]));
    env.scale.set(1, 1.28, 1);
    const basket = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.5, 1.9), matWood);
    basket.position.y = -7.6;

    // 4 tiny suspension cords
    for (const [rx, rz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.8, 4), matWoodDark);
      rope.position.set(rx, -5.8, rz);
      bg.add(rope);
    }
    bg.add(env, basket);

    const bx = [-12, 94, -125][i];
    const by = [84, 96, 78][i];
    const bz = [-78, 18, -110][i];
    bg.position.set(bx, by, bz);
    worldGroup.add(bg);
    animated.balloons.push({ mesh: bg, cx: bx, cy: by, cz: bz, rad: 16 + i * 8, phase: i * 2.1 });
  }

  // Flocks of tiny flapping origami paper birds
  const birdMat = mats.cardstock(0xf7f2e6, { side: THREE.DoubleSide });
  for (let i = 0; i < 14; i++) {
    const bird = new THREE.Group();
    const wingGeo = new THREE.ConeGeometry(0.55, 1.35, 3);
    wingGeo.rotateZ(Math.PI / 2);
    const leftW = new THREE.Mesh(wingGeo, birdMat);
    leftW.position.x = -0.55;
    const rightW = new THREE.Mesh(wingGeo, birdMat);
    rightW.rotation.y = Math.PI;
    rightW.position.x = 0.55;
    bird.add(leftW, rightW);
    worldGroup.add(bird);

    animated.birds.push({
      mesh: bird,
      leftW,
      rightW,
      cx: (i < 7 ? -20 : 40) + (rand() - 0.5) * 35,
      cz: (i < 7 ? -35 : -120) + (rand() - 0.5) * 35,
      cy: 56 + rand() * 26,
      rad: 18 + rand() * 24,
      speed: 0.22 + rand() * 0.14,
      phase: rand() * 6.28
    });
  }

  // Visible curling paper wind-spiral Thermal Updrafts!
  const thermalMat = new THREE.MeshBasicMaterial({
    color: 0xfbf7ee,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide
  });
  for (const th of THERMALS) {
    const thGroup = new THREE.Group();
    thGroup.position.set(th.x, th.baseY, th.z);
    const rings = [];
    for (let k = 0; k < 5; k++) {
      const ribbon = new THREE.Mesh(
        new THREE.TorusGeometry(4.2 + k * 0.9, 0.18, 4, 16, Math.PI * 1.35),
        thermalMat
      );
      ribbon.rotation.x = Math.PI / 2;
      ribbon.position.y = (k / 5) * (th.topY - th.baseY);
      thGroup.add(ribbon);
      rings.push(ribbon);
    }
    worldGroup.add(thGroup);
    animated.thermals.push({ rings, height: th.topY - th.baseY, phase: rand() * 6.28 });
  }

  // =========================================================
  // WORLD ANIMATION TICK
  // =========================================================
  function update(dt, elapsed, nightFactor) {
    // Spinning origami pinwheels
    for (const pw of animated.pinwheels) {
      pw.hub.rotation.z -= dt * pw.speed;
    }

    // Gently swaying hanging string clouds
    for (const c of animated.clouds) {
      c.mesh.rotation.z = Math.sin(elapsed * 0.45 + c.phase) * c.swayAmp;
      c.mesh.position.y = c.baseY + Math.sin(elapsed * 0.35 + c.phase) * 0.9;
    }

    // Drifting paper hot air balloons
    for (const b of animated.balloons) {
      const a = elapsed * 0.06 + b.phase;
      b.mesh.position.x = b.cx + Math.cos(a) * b.rad;
      b.mesh.position.z = b.cz + Math.sin(a) * b.rad;
      b.mesh.position.y = b.cy + Math.sin(elapsed * 0.4 + b.phase) * 2.2;
      b.mesh.rotation.y = -a;
    }

    // Peaceful circling origami birds
    for (const bird of animated.birds) {
      const a = elapsed * bird.speed + bird.phase;
      bird.mesh.position.x = bird.cx + Math.cos(a) * bird.rad;
      bird.mesh.position.z = bird.cz + Math.sin(a) * bird.rad;
      bird.mesh.position.y = bird.cy + Math.sin(elapsed * 0.9 + bird.phase) * 2.4;
      bird.mesh.rotation.y = -a;
      const flap = Math.sin(elapsed * 7.5 + bird.phase) * 0.48;
      bird.leftW.rotation.z = flap;
      bird.rightW.rotation.z = -flap;
    }

    // Rising curled paper thermal spirals
    for (const th of animated.thermals) {
      for (let i = 0; i < th.rings.length; i++) {
        const r = th.rings[i];
        r.position.y += dt * 7.5;
        if (r.position.y > th.height) r.position.y -= th.height;
        r.rotation.z += dt * 1.4;
      }
    }

    // Chimney paper smoke puffs
    for (const sp of animated.smokePuffs) {
      const cycle = ((elapsed * 0.55 + sp.phase) % 3.0) / 3.0;
      sp.mesh.position.y = sp.baseY + cycle * 3.4;
      sp.mesh.scale.setScalar(0.6 + cycle * 0.85);
    }

    // Waterfall mist gentle pulse
    for (const mp of animated.mistPuffs) {
      mp.mesh.position.y = mp.baseY + Math.sin(elapsed * 2.2 + mp.phase) * 0.45;
    }

    // Sailboat peaceful drift
    for (const sb of animated.boats) {
      const a = elapsed * 0.07 + sb.phase;
      sb.mesh.position.x = sb.centerX + Math.cos(a) * sb.radius;
      sb.mesh.position.z = sb.centerZ + Math.sin(a) * sb.radius;
      sb.mesh.rotation.y = -a + Math.PI;
    }

    // Warm village lantern point lights fade up at night
    for (const pt of animated.lanternLights) {
      pt.intensity = THREE.MathUtils.lerp(0.0, 22.0, nightFactor);
    }
  }

  return { group: worldGroup, update };
}
