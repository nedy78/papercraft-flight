import * as THREE from 'three';

/**
 * Builds "The Papercraft Boy" faithfully matching Character Asset 1 & the design spec:
 * - Layered cream cardstock head with tiny brown dot eyes, curved smile, rosy blush cheeks
 * - Spiky layered brown paper hair blades
 * - Bright red folded papercraft sweatshirt (no scarf!)
 * - Baggy blue denim papercraft jeans with cuffed hems
 * - Cream-and-red papercraft sneakers
 */
export function createPapercraftBoy(mats) {
  const root = new THREE.Group();
  // Separate bankRig (Z roll around forward axis) from bodyRig (X pitch) so banking never twists yaw!
  const bankRig = new THREE.Group();
  const bodyRig = new THREE.Group();
  root.add(bankRig);
  bankRig.add(bodyRig);

  const skinMat = mats.cardstock(0xf2e2c8, { roughness: 0.88 });
  const hairMatA = mats.cardstock(0x8c5a37, { side: THREE.DoubleSide });
  const hairMatB = mats.cardstock(0x74492b, { side: THREE.DoubleSide });
  const hoodieMat = mats.cardstock(0xd6453b);
  const hoodieDark = mats.cardstock(0xb8352d);
  const jeansMat = mats.cardstock(0x477497);
  const jeansCuff = mats.cardstock(0x365b78);
  const shoeCream = mats.cardstock(0xf5ecdc);
  const shoeSole = mats.cardstock(0x8c6548);
  const eyeMat = mats.cardstock(0x4a3122);
  const cheekMat = mats.cardstock(0xe69a8d);

  // =========================================================
  // TORSO (Folded red papercraft sweatshirt + folded hood on back)
  // =========================================================
  const torso = new THREE.Group();
  torso.position.y = 1.02;
  bodyRig.add(torso);

  // Faceted trapezoidal hoodie chest
  const chestGeo = new THREE.CylinderGeometry(0.28, 0.35, 0.72, 6);
  chestGeo.scale(1.12, 1.0, 0.78);
  const chest = new THREE.Mesh(chestGeo, hoodieMat);
  chest.position.y = 0.36;
  chest.castShadow = true;
  torso.add(chest);

  // Folded front hoodie pocket seam
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.08), hoodieDark);
  pocket.position.set(0, 0.19, 0.25);
  torso.add(pocket);

  // Subtle folded sweatshirt hood resting on upper back (no scarf!)
  const hoodBack = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.22, 6), hoodieDark);
  hoodBack.position.set(0, 0.66, -0.14);
  hoodBack.rotation.x = 0.42;
  torso.add(hoodBack);

  // Neck peg
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.16, 6), skinMat);
  neck.position.y = 0.76;
  torso.add(neck);

  // =========================================================
  // HEAD & LAYERED SPIKY BROWN PAPER HAIR
  // =========================================================
  const head = new THREE.Group();
  head.position.set(0, 0.85, 0);
  torso.add(head);

  const cranium = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), skinMat);
  cranium.position.y = 0.34;
  cranium.scale.set(1.06, 0.96, 0.98);
  cranium.castShadow = true;
  head.add(cranium);

  // Cute cardstock ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 6), skinMat);
    ear.rotation.x = Math.PI / 2;
    ear.position.set(side * 0.42, 0.32, -0.02);
    head.add(ear);
  }

  // Face features (+Z is front of character)
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), eyeMat);
    eye.position.set(side * 0.145, 0.32, 0.38);
    eye.scale.set(1, 1.15, 0.55);
    head.add(eye);

    const cheek = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.025, 8), cheekMat);
    cheek.rotation.x = Math.PI / 2;
    cheek.position.set(side * 0.23, 0.22, 0.365);
    head.add(cheek);
  }

  // Gentle curved paper smile
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.062, 0.016, 4, 8, Math.PI),
    eyeMat
  );
  smile.position.set(0, 0.25, 0.39);
  smile.rotation.z = Math.PI;
  head.add(smile);

  // Layered spiky brown cut-paper hair tufts around top, bangs, and back!
  const hairGroup = new THREE.Group();
  hairGroup.position.set(0, 0.42, -0.03);
  head.add(hairGroup);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.43, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMatB
  );
  hairCap.position.y = -0.02;
  hairCap.rotation.x = -0.22;
  hairGroup.add(hairCap);

  function addHairSpike(x, y, z, rx, ry, rz, sx, sy, dark = false) {
    const spikeGeo = new THREE.ConeGeometry(0.13 * sx, 0.36 * sy, 4);
    spikeGeo.scale(1.0, 1.0, 0.42); // crisp flat cut-paper leaf blade
    const spike = new THREE.Mesh(spikeGeo, dark ? hairMatB : hairMatA);
    spike.position.set(x, y, z);
    spike.rotation.set(rx, ry, rz);
    spike.castShadow = true;
    hairGroup.add(spike);
  }

  // Crown & messy spiky layers matching Character Asset 1
  const spikes = [
    // Front bangs (framing forehead gently)
    [-0.18, 0.22, 0.34, 0.9, -0.3, 0.45, 0.9, 0.85, false],
    [0.02, 0.26, 0.36, 0.95, 0.05, -0.1, 1.0, 0.95, true],
    [0.2, 0.21, 0.33, 0.85, 0.35, -0.45, 0.9, 0.85, false],
    // Top crown spikes
    [-0.24, 0.38, 0.06, -0.15, 0.2, 0.65, 1.1, 1.15, false],
    [-0.04, 0.45, 0.05, -0.25, 0.1, 0.12, 1.15, 1.25, true],
    [0.18, 0.41, 0.04, -0.2, -0.15, -0.48, 1.1, 1.2, false],
    [0.34, 0.26, -0.02, -0.1, -0.3, -0.95, 1.0, 1.05, true],
    [-0.36, 0.26, -0.02, -0.1, 0.3, 0.95, 1.0, 1.05, true],
    // Layered back spikes (so third-person rear view looks rich & layered!)
    [-0.28, 0.24, -0.26, -0.8, 0.4, 0.6, 1.1, 1.1, false],
    [0.0, 0.3, -0.32, -0.9, 0.0, 0.0, 1.2, 1.15, false],
    [0.28, 0.24, -0.26, -0.8, -0.4, -0.6, 1.1, 1.1, true],
    [-0.24, 0.04, -0.35, -1.35, 0.3, 0.4, 1.05, 1.0, true],
    [0.0, 0.06, -0.38, -1.45, 0.0, 0.0, 1.15, 1.05, false],
    [0.24, 0.04, -0.35, -1.35, -0.3, -0.4, 1.05, 1.0, true],
    [-0.14, -0.12, -0.34, -1.75, 0.2, 0.2, 0.95, 0.9, false],
    [0.14, -0.12, -0.34, -1.75, -0.2, -0.2, 0.95, 0.9, false]
  ];
  for (const s of spikes) {
    addHairSpike(...s);
  }

  // =========================================================
  // ARMS (Spread wide like glider wings when flying!)
  // =========================================================
  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.36, 0.62, 0);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.56, 6), hoodieMat);
    sleeve.position.y = -0.26;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.09, 6), hoodieDark);
    cuff.position.y = -0.54;
    pivot.add(cuff);

    const hand = new THREE.Mesh(new THREE.IcosahedronGeometry(0.105, 0), skinMat);
    hand.position.y = -0.64;
    hand.scale.set(0.95, 1.15, 0.65);
    pivot.add(hand);

    // Wingtip anchor for curled paper wind wisps!
    const wingTip = new THREE.Object3D();
    wingTip.position.set(0, -0.7, 0);
    pivot.add(wingTip);

    torso.add(pivot);
    return { pivot, wingTip };
  }

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // =========================================================
  // LEGS & CREAM-AND-RED PAPERCRAFT SNEAKERS
  // =========================================================
  function makeLeg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.18, 1.02, 0);

    const pant = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.155, 0.66, 6), jeansMat);
    pant.position.y = -0.33;
    pant.castShadow = true;
    pivot.add(pant);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.13, 6), jeansCuff);
    cuff.position.y = -0.68;
    pivot.add(cuff);

    // Cream sneaker with red strap & cardboard sole
    const shoe = new THREE.Group();
    shoe.position.set(0, -0.84, 0.07);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.42), shoeCream);
    upper.position.y = 0.04;
    upper.castShadow = true;
    shoe.add(upper);

    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.07, 0.11), hoodieMat);
    strap.position.set(0, 0.09, 0.05);
    shoe.add(strap);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.45), shoeSole);
    sole.position.y = -0.05;
    shoe.add(sole);

    pivot.add(shoe);
    bodyRig.add(pivot);
    return pivot;
  }

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // =========================================================
  // PROCEDURAL ANIMATION STATE BLENDER (WALK ↔ GLIDE)
  // =========================================================
  let walkCycle = 0;
  let flightBlend = 0; // 0 = ground walking, 1 = full outstretched gliding

  function updateAnimation(dt, { state, groundSpeed, airSpeed, pitch, bank }) {
    const targetFlight = state === 'GLIDE' ? 1 : state === 'AIR_JUMP' ? 0.45 : 0;
    flightBlend = THREE.MathUtils.lerp(flightBlend, targetFlight, 1 - Math.exp(-9.0 * dt));

    const t = performance.now() * 0.001;

    // Ground walk stride phase
    const walkWeight = Math.min(1, groundSpeed / 6.5) * (1 - flightBlend);
    walkCycle += dt * (2.5 + groundSpeed * 1.15);

    // Smooth banking roll around forward (+Z) axis:
    // bank < 0 (turning LEFT) dips left wing (+X) down; bank > 0 (turning RIGHT) dips right wing (-X) down
    bankRig.rotation.z = THREE.MathUtils.lerp(0, bank * 0.68, flightBlend);

    // Body horizontal glide lean + intuitive nose-up (pitch > 0) / nose-down (pitch < 0)
    const flyPitchX = 1.28 - pitch * 0.85;
    bodyRig.rotation.x = THREE.MathUtils.lerp(walkWeight * 0.08, flyPitchX, flightBlend);
    bodyRig.rotation.z = 0;
    bodyRig.position.y = THREE.MathUtils.lerp(
      Math.abs(Math.sin(walkCycle)) * 0.09 * walkWeight,
      0.55 + Math.sin(t * 2.4) * 0.04,
      flightBlend
    );

    // Head looks smoothly where you're flying!
    head.rotation.x = THREE.MathUtils.lerp(
      Math.sin(t * 1.8) * 0.03,
      -0.88 + pitch * 0.35,
      flightBlend
    );
    head.rotation.y = THREE.MathUtils.lerp(0, -bank * 0.28, flightBlend);

    // Arms: relaxed swing on ground → stretched wide like glider wings in flight!
    const armSwing = Math.sin(walkCycle) * 0.62 * walkWeight;
    const wingFlutter = Math.sin(t * 4.5 + airSpeed * 0.08) * 0.045;

    leftArm.pivot.rotation.x = THREE.MathUtils.lerp(-armSwing, -0.18, flightBlend);
    rightArm.pivot.rotation.x = THREE.MathUtils.lerp(armSwing, -0.18, flightBlend);

    // Z rotation raises arms outward (left arm negative Z? Let's orient accurately!)
    // Since sleeve points along -Y: rotating leftArm (x < 0) by -PI/2 around Z points -Y toward -X (outward left)!
    // Rotating rightArm (x > 0) by +PI/2 around Z points -Y toward +X (outward right)!
    leftArm.pivot.rotation.z = THREE.MathUtils.lerp(-0.22, -1.48 - wingFlutter, flightBlend);
    rightArm.pivot.rotation.z = THREE.MathUtils.lerp(0.22, 1.48 + wingFlutter, flightBlend);

    // Legs: natural stride on ground → relaxed trailing glide posture in air!
    const legSwing = Math.sin(walkCycle) * 0.72 * walkWeight;
    const airKick = Math.sin(t * 2.8) * 0.08;
    leftLeg.rotation.x = THREE.MathUtils.lerp(legSwing, 0.22 + airKick, flightBlend);
    rightLeg.rotation.x = THREE.MathUtils.lerp(-legSwing, 0.34 - airKick, flightBlend);
    leftLeg.rotation.z = THREE.MathUtils.lerp(0, -0.09, flightBlend);
    rightLeg.rotation.z = THREE.MathUtils.lerp(0, 0.09, flightBlend);
  }

  return {
    root,
    bodyRig,
    leftWingTip: leftArm.wingTip,
    rightWingTip: rightArm.wingTip,
    updateAnimation
  };
}
