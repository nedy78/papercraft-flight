import * as THREE from 'three';

/**
 * Tactile craft-studio lighting + smooth Day ↔ Night sky dome,
 * punched-out glowing paper stars, and luminous paper crescent moon.
 */
export class DayNightCycle {
  constructor(scene) {
    this.scene = scene;
    this.nightFactor = 0; // 0 = Golden-Hour Day, 1 = Starry Papercraft Night
    this.targetNight = 0;

    // 1. Hemisphere Craft-Studio Ambient Light
    this.hemiLight = new THREE.HemisphereLight(0xfef7e8, 0x8ea67c, 1.05);
    scene.add(this.hemiLight);

    // 2. Main Directional Sun / Moon Light (soft shadows follow the player!)
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    this.sunLight.position.set(85, 110, 65);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 320;
    const d = 95;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0007;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Subtle warm craft bounce fill light
    this.fillLight = new THREE.DirectionalLight(0xd9e8f5, 0.35);
    this.fillLight.position.set(-60, 45, -70);
    scene.add(this.fillLight);

    // 3. Gradient Paper Sky Dome Shader
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(0x9bcce0) },
      uHorizonColor: { value: new THREE.Color(0xf6ecd6) },
      uBottomColor: { value: new THREE.Color(0xdbe8df) }
    };

    const skyGeo = new THREE.SphereGeometry(520, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uBottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 col = h >= 0.0
            ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.58))
            : mix(uHorizonColor, uBottomColor, clamp(-h * 3.0, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    scene.add(this.skyMesh);

    // 4. Punched-Out Glowing Paper Stars (fade in cleanly at Night!)
    const starCount = 420;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44; // upper hemisphere
      const r = 460;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xfff5d1,
      size: 4.5,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    this.stars = new THREE.Points(starGeo, this.starMat);
    scene.add(this.stars);

    // 5. Luminous Cut-Paper Crescent Moon (hanging peacefully over the northern sky!)
    const moonShape = new THREE.Shape();
    moonShape.absarc(0, 0, 18, 0.25 * Math.PI, 1.75 * Math.PI, false);
    moonShape.absarc(7.5, 2.5, 14.5, 1.62 * Math.PI, 0.36 * Math.PI, true);
    const moonGeo = new THREE.ShapeGeometry(moonShape, 18);
    this.moonMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.moon = new THREE.Mesh(moonGeo, this.moonMat);
    this.moon.position.set(78, 175, -360);
    this.moon.rotation.z = -0.35;
    scene.add(this.moon);

    // 6. Soft Matching Craft Fog
    this.fog = new THREE.FogExp2(0xe6ece6, 0.0021);
    scene.fog = this.fog;

    // Color palettes for smooth interpolation
    this.colors = {
      dayTop: new THREE.Color(0x9acde0),
      nightTop: new THREE.Color(0x0b1630),
      dayHorizon: new THREE.Color(0xf6ebd3),
      nightHorizon: new THREE.Color(0x1f355c),
      dayFog: new THREE.Color(0xe6ece4),
      nightFog: new THREE.Color(0x182b4d),
      daySun: new THREE.Color(0xfff0d4),
      nightMoon: new THREE.Color(0x88b4eb),
      dayHemiSky: new THREE.Color(0xfef7e8),
      nightHemiSky: new THREE.Color(0x3a588a),
      dayHemiGround: new THREE.Color(0x8ca47a),
      nightHemiGround: new THREE.Color(0x1b2436)
    };
  }

  toggle() {
    this.targetNight = this.targetNight < 0.5 ? 1 : 0;
    return this.targetNight > 0.5;
  }

  isNight() {
    return this.targetNight > 0.5;
  }

  update(dt, playerPos) {
    // Smooth, meditative 2.5-second transition between Golden Hour and Starry Night
    this.nightFactor = THREE.MathUtils.lerp(this.nightFactor, this.targetNight, Math.min(1, dt * 1.4));
    const n = this.nightFactor;

    // Sky & Fog blend
    this.skyUniforms.uTopColor.value.copy(this.colors.dayTop).lerp(this.colors.nightTop, n);
    this.skyUniforms.uHorizonColor.value.copy(this.colors.dayHorizon).lerp(this.colors.nightHorizon, n);
    this.skyUniforms.uBottomColor.value.copy(this.colors.dayFog).lerp(this.colors.nightFog, n);
    this.fog.color.copy(this.colors.dayFog).lerp(this.colors.nightFog, n);
    this.fog.density = THREE.MathUtils.lerp(0.0019, 0.0024, n);

    // Stars & Crescent Moon fade
    this.starMat.opacity = THREE.MathUtils.smoothstep(n, 0.25, 0.95) * 0.92;
    this.moonMat.opacity = THREE.MathUtils.smoothstep(n, 0.2, 0.9);
    this.moon.position.y = THREE.MathUtils.lerp(130, 178, n);

    // Directional Sun / Moon light shifts smoothly and follows player for crisp shadows
    this.sunLight.color.copy(this.colors.daySun).lerp(this.colors.nightMoon, n);
    this.sunLight.intensity = THREE.MathUtils.lerp(1.85, 0.72, n);

    const sunOffX = THREE.MathUtils.lerp(85, 55, n);
    const sunOffY = THREE.MathUtils.lerp(105, 118, n);
    const sunOffZ = THREE.MathUtils.lerp(65, -85, n);
    this.sunLight.position.set(playerPos.x + sunOffX, playerPos.y + sunOffY, playerPos.z + sunOffZ);
    this.sunLight.target.position.copy(playerPos);
    this.sunLight.target.updateMatrixWorld();

    // Hemisphere ambient light
    this.hemiLight.color.copy(this.colors.dayHemiSky).lerp(this.colors.nightHemiSky, n);
    this.hemiLight.groundColor.copy(this.colors.dayHemiGround).lerp(this.colors.nightHemiGround, n);
    this.hemiLight.intensity = THREE.MathUtils.lerp(1.05, 0.58, n);

    // Keep sky dome centered on camera/player
    this.skyMesh.position.copy(playerPos);
    this.stars.position.copy(playerPos);

    return this.nightFactor;
  }
}
