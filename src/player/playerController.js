import * as THREE from 'three';
import {
  WATER_LEVEL,
  THERMALS,
  getWalkableHeight,
  getRegionName
} from '../world/terrainMath.js';

/**
 * Curled translucent paper wind ribbon trail following a wingtip in flight
 */
class PaperWindRibbon {
  constructor(scene, segments = 26) {
    this.segments = segments;
    this.points = Array.from({ length: segments }, () => new THREE.Vector3());
    this.initialized = false;

    const vertCount = segments * 2;
    this.positions = new Float32Array(vertCount * 3);
    const indices = [];
    for (let i = 0; i < segments - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setIndex(indices);

    this.mat = new THREE.MeshBasicMaterial({
      color: 0xfbf8f0,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  update(worldPos, activeWeight, dt) {
    if (!this.initialized) {
      for (const p of this.points) p.copy(worldPos);
      this.initialized = true;
    }

    // Shift trail history back
    for (let i = this.segments - 1; i > 0; i--) {
      this.points[i].lerp(this.points[i - 1], Math.min(1, dt * 28));
      // Gentle papery curl drift
      this.points[i].y += Math.sin(performance.now() * 0.005 + i * 0.5) * dt * 0.25;
    }
    this.points[0].copy(worldPos);

    this.mat.opacity = THREE.MathUtils.lerp(this.mat.opacity, activeWeight * 0.48, Math.min(1, dt * 5));

    if (this.mat.opacity < 0.01) return;

    for (let i = 0; i < this.segments; i++) {
      const p = this.points[i];
      const taper = (1 - i / (this.segments - 1)) * 0.22;
      const idx = i * 6;
      this.positions[idx] = p.x;
      this.positions[idx + 1] = p.y + taper;
      this.positions[idx + 2] = p.z;
      this.positions[idx + 3] = p.x;
      this.positions[idx + 4] = p.y - taper;
      this.positions[idx + 5] = p.z;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

/**
 * Pastel paper confetti & footstep dust particles
 */
class PaperConfettiPool {
  constructor(scene, mats, count = 42) {
    this.particles = [];
    const palette = [0xf7eed8, 0xe89b72, 0x99c9df, 0xf2d179, 0xa8c682];
    const geo = new THREE.PlaneGeometry(0.24, 0.16);

    for (let i = 0; i < count; i++) {
      const mat = mats.cardstock(palette[i % palette.length], { side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(),
        spin: new THREE.Vector3(),
        life: 0,
        maxLife: 1
      });
    }
    this.cursor = 0;
  }

  spawn(pos, vel, maxLife = 1.6) {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.particles.length;
    p.mesh.position.copy(pos);
    p.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    p.mesh.scale.setScalar(0.8 + Math.random() * 0.6);
    p.mesh.visible = true;
    p.vel.copy(vel);
    p.spin.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
    p.life = maxLife;
    p.maxLife = maxLife;
  }

  update(dt) {
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= dt * 1.4; // gentle paper flutter descent
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.spin.x * dt;
      p.mesh.rotation.y += p.spin.y * dt;
      p.mesh.rotation.z += p.spin.z * dt;
      const frac = Math.min(1, p.life / (p.maxLife * 0.35));
      p.mesh.scale.setScalar(frac);
    }
  }
}

export class PlayerController {
  constructor(scene, camera, boy, mats, onRegionChange, onStateChange) {
    this.camera = camera;
    this.boy = boy;
    this.onRegionChange = onRegionChange;
    this.onStateChange = onStateChange;

    // Spawn on the scenic dirt path overlooking the sunlit Lowland River Valley!
    const startX = -26;
    const startZ = 74;
    const startY = getWalkableHeight(startX, startZ, 16);

    this.position = new THREE.Vector3(startX, startY, startZ);
    this.velocity = new THREE.Vector3();

    // Character faces +Z locally; yaw = PI faces -Z (North toward Valley, Floating Archipelago & Ice Castle!)
    this.yaw = Math.PI - 0.28;
    this.pitch = 0.0;
    this.bank = 0.0;
    this.turnRate = 0.0;
    this.speedMultiplier = 1.0; // Default 1x = half of original speed (cozy cruise)
    this.airSpeed = 11.5;

    // State: 'WALK' | 'AIR_JUMP' | 'GLIDE'
    this.state = 'WALK';
    this.airTime = 0;
    this.flyHoldTimer = 0;

    // Third-person smooth tracking camera state
    this.camYaw = this.yaw;
    this.camPitch = 0.22;
    this.manualLookCooldown = 0;
    this.camPos = new THREE.Vector3(startX - 4, startY + 6, startZ + 11);
    this.camTarget = new THREE.Vector3(startX, startY + 2, startZ - 6);

    // Visual wind wisps & paper confetti
    this.leftRibbon = new PaperWindRibbon(scene, 24);
    this.rightRibbon = new PaperWindRibbon(scene, 24);
    this.confetti = new PaperConfettiPool(scene, mats, 48);
    this.confettiTimer = 0;
    this.tmpTipL = new THREE.Vector3();
    this.tmpTipR = new THREE.Vector3();

    this.currentRegion = '';
    this.regionCheckTimer = 0;

    this.boy.root.position.copy(this.position);
    this.boy.root.rotation.y = this.yaw;
  }

  setState(next) {
    if (this.state === next) return;
    this.state = next;
    if (this.onStateChange) this.onStateChange(next);
  }

  setSpeedMultiplier(mult) {
    this.speedMultiplier = mult;
  }

  update(dt, input, audio) {
    // 1. Apply manual camera orbit input (mouse drag or right-side touch drag)
    if (Math.abs(input.lookX) > 0.0001 || Math.abs(input.lookY) > 0.0001) {
      this.camYaw -= input.lookX;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + input.lookY, -0.38, 1.05);
      this.manualLookCooldown = 1.1;
    } else if (this.manualLookCooldown > 0) {
      this.manualLookCooldown = Math.max(0, this.manualLookCooldown - dt);
    }

    // Frame-rate independent smooth damp helper
    const damp = (cur, target, lambda) =>
      THREE.MathUtils.lerp(cur, target, 1 - Math.exp(-lambda * dt));

    const groundY = getWalkableHeight(this.position.x, this.position.z, this.position.y);
    const heightAboveGround = this.position.y - groundY;

    // 2. Check if inside any rising Thermal Updraft column
    let thermalLift = 0;
    for (const th of THERMALS) {
      const dist = Math.hypot(this.position.x - th.x, this.position.z - th.z);
      if (dist < th.radius && this.position.y >= th.baseY - 4 && this.position.y <= th.topY) {
        const edgeFade = 1 - THREE.MathUtils.smoothstep(dist, th.radius * 0.35, th.radius);
        thermalLift = Math.max(thermalLift, th.lift * edgeFade);
      }
    }

    // 3. State Machine: WALK ↔ AIR_JUMP ↔ GLIDE
    if (this.state === 'WALK') {
      this.airTime = 0;
      this.bank = THREE.MathUtils.lerp(this.bank, 0, dt * 8);
      this.pitch = THREE.MathUtils.lerp(this.pitch, 0, dt * 8);

      // Camera-relative ground movement
      const moveLen = Math.hypot(input.moveX, input.moveY);
      const forwardX = Math.sin(this.camYaw);
      const forwardZ = Math.cos(this.camYaw);
      const rightX = -Math.cos(this.camYaw);
      const rightZ = Math.sin(this.camYaw);

      const wishX = forwardX * input.moveY + rightX * input.moveX;
      const wishZ = forwardZ * input.moveY + rightZ * input.moveX;

      const maxWalkSpeed = 10.5;
      if (moveLen > 0.05) {
        const targetVx = wishX * maxWalkSpeed;
        const targetVz = wishZ * maxWalkSpeed;
        this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, targetVx, Math.min(1, dt * 9));
        this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, targetVz, Math.min(1, dt * 9));

        // Smoothly rotate boy toward walking direction
        const targetYaw = Math.atan2(wishX, wishZ);
        let diff = targetYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * Math.min(1, dt * 10);
      } else {
        this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, 0, Math.min(1, dt * 10));
        this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, 0, Math.min(1, dt * 10));
      }

      this.position.x += this.velocity.x * dt;
      this.position.z += this.velocity.z * dt;

      // Stay gently above water surface (or automatically skim-launch into cozy glide over water!)
      const nextGroundY = getWalkableHeight(this.position.x, this.position.z, this.position.y);
      if (nextGroundY < WATER_LEVEL - 0.15) {
        // Effortlessly lift off into flight when stepping out over deep paper water!
        this.launchIntoGlide(audio);
      } else if (this.position.y - nextGroundY > 3.0) {
        // Stepping off a cliff or floating island naturally glides!
        this.launchIntoGlide(audio);
      } else {
        this.position.y = THREE.MathUtils.lerp(this.position.y, nextGroundY, Math.min(1, dt * 18));
        this.velocity.y = 0;
      }

      // Tiny paper confetti/dust specks when strolling
      const gSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      if (gSpeed > 2.2) {
        this.confettiTimer -= dt;
        if (this.confettiTimer <= 0) {
          this.confettiTimer = 0.24;
          this.confetti.spawn(
            new THREE.Vector3(
              this.position.x + (Math.random() - 0.5) * 0.4,
              this.position.y + 0.15,
              this.position.z + (Math.random() - 0.5) * 0.4
            ),
            new THREE.Vector3((Math.random() - 0.5) * 1.2, 1.1 + Math.random() * 0.7, (Math.random() - 0.5) * 1.2),
            0.9
          );
        }
      }

      // Jump / Launch into Flight!
      if (input.flyJustPressed) {
        this.velocity.y = 11.2;
        this.airTime = 0;
        this.flyHoldTimer = 0;
        this.setState('AIR_JUMP');
        if (audio) audio.playPaperRustle(0.9);
      }
    } else if (this.state === 'AIR_JUMP') {
      this.airTime += dt;
      this.velocity.y -= 20.0 * dt;
      this.position.addScaledVector(this.velocity, dt);

      // Tap Fly again in mid-air OR hold Fly briefly to seamlessly spread arms & glide!
      if (input.flyHeld) this.flyHoldTimer += dt;
      if ((input.flyJustPressed && this.airTime > 0.08) || this.flyHoldTimer > 0.22 || (this.velocity.y < 1.5 && heightAboveGround > 3.5)) {
        this.launchIntoGlide(audio);
      } else if (this.position.y <= groundY && this.velocity.y <= 0) {
        this.position.y = Math.max(groundY, WATER_LEVEL + 0.2);
        this.velocity.y = 0;
        this.setState('WALK');
      }
    } else if (this.state === 'GLIDE') {
      this.airTime += dt;

      // Intuitive, responsive direct flight navigation:
      // W / Up Arrow (moveY > 0) = Climb UP
      // S / Down Arrow (moveY < 0) = Dive DOWN
      // A / Left Arrow (moveX < 0) = Turn & Bank LEFT
      // D / Right Arrow (moveX > 0) = Turn & Bank RIGHT
      const targetPitch = THREE.MathUtils.clamp(input.moveY * 0.68, -0.72, 0.72);
      this.pitch = damp(this.pitch, targetPitch, 9.5);

      const targetBank = THREE.MathUtils.clamp(input.moveX, -1.0, 1.0);
      this.bank = damp(this.bank, targetBank, 11.0);

      // Crisp, smooth yaw turning (responsive left/right direction changes!)
      const targetTurnRate = -this.bank * 2.55;
      this.turnRate = damp(this.turnRate, targetTurnRate, 13.0);
      this.yaw += this.turnRate * dt;

      // Smooth gliding airspeed: default 1x is half original speed (~11.5), scalable 0.5x–3x
      const mult = this.speedMultiplier;
      const baseCruise = (input.flyHeld ? 15.5 : 11.5) * mult;
      const slopeBoost = -Math.sin(this.pitch) * 3.8 * mult;
      const desiredSpeed = THREE.MathUtils.clamp(baseCruise + slopeBoost, 4.5, 54.0);
      this.airSpeed = damp(this.airSpeed, desiredSpeed, 4.5);

      // Gentle buoyant lift when holding Space/Fly + natural Thermal Updrafts
      const breezeLift = input.flyHeld ? 3.8 * Math.max(0.75, Math.sqrt(mult)) : 0.0;
      // Nearly level effortless cruising when W/S are released (zero awkward sinking!)
      const gentleSink = Math.abs(input.moveY) < 0.05 ? -0.14 : 0.0;

      const horizSpeed = Math.cos(this.pitch) * this.airSpeed;
      const vertSpeed = Math.sin(this.pitch) * this.airSpeed + gentleSink + breezeLift + thermalLift;

      // Smooth velocity vector for silky-fluid motion through turns & pitch transitions
      const targetVx = Math.sin(this.yaw) * horizSpeed;
      const targetVy = vertSpeed;
      const targetVz = Math.cos(this.yaw) * horizSpeed;

      this.velocity.x = damp(this.velocity.x, targetVx, 11.0);
      this.velocity.y = damp(this.velocity.y, targetVy, 9.5);
      this.velocity.z = damp(this.velocity.z, targetVz, 11.0);

      this.position.addScaledVector(this.velocity, dt);

      // Soft sky ceiling (never hits a hard wall)
      if (this.position.y > 168) {
        this.position.y = damp(this.position.y, 168, 8.0);
        if (this.pitch > 0) this.pitch = damp(this.pitch, 0, 8.0);
      }

      // Camera glides smoothly right behind your flight direction so steering always feels natural!
      if (this.manualLookCooldown <= 0) {
        let camDiff = this.yaw - this.camYaw;
        while (camDiff > Math.PI) camDiff -= Math.PI * 2;
        while (camDiff < -Math.PI) camDiff += Math.PI * 2;
        this.camYaw += camDiff * (1 - Math.exp(-7.2 * dt));

        // Gently tilt camera vertical angle to follow climbs & dives
        const desiredCamPitch = THREE.MathUtils.clamp(0.18 - this.pitch * 0.38, -0.22, 0.55);
        this.camPitch = damp(this.camPitch, desiredCamPitch, 4.5);
      }

      // Trailing pastel paper confetti while flying (extra joyful in thermals!)
      this.confettiTimer -= dt;
      if (this.confettiTimer <= 0) {
        this.confettiTimer = thermalLift > 1 ? 0.07 : 0.16;
        this.confetti.spawn(
          new THREE.Vector3(
            this.position.x + (Math.random() - 0.5) * 1.1,
            this.position.y + 0.4 + (Math.random() - 0.5) * 0.5,
            this.position.z + (Math.random() - 0.5) * 1.1
          ),
          new THREE.Vector3(
            -this.velocity.x * 0.12 + (Math.random() - 0.5) * 2.0,
            (thermalLift > 1 ? 3.5 : 0.4) + Math.random() * 1.2,
            -this.velocity.z * 0.12 + (Math.random() - 0.5) * 2.0
          ),
          1.7
        );
      }

      // Smooth touchdown onto terrain, bridge, or floating island!
      const landY = getWalkableHeight(this.position.x, this.position.z, this.position.y);
      if (landY < WATER_LEVEL) {
        // Skim serenely just above the crinkled blue paper water!
        if (this.position.y < WATER_LEVEL + 1.35) {
          this.position.y = WATER_LEVEL + 1.35;
          if (this.pitch < 0.05) this.pitch = damp(this.pitch, 0.08, 8.0);
        }
      } else if (this.position.y <= landY + 0.22 && this.airTime > 0.35 && input.moveY <= 0.1 && !input.flyHeld) {
        // Tactile gentle landing back into walking!
        this.position.y = landY;
        this.velocity.multiplyScalar(0.35);
        this.velocity.y = 0;
        this.turnRate = 0;
        this.setState('WALK');
        if (audio) audio.playPaperRustle(0.65);

        // Soft burst of landing paper confetti
        for (let k = 0; k < 5; k++) {
          this.confetti.spawn(
            new THREE.Vector3(this.position.x, landY + 0.25, this.position.z),
            new THREE.Vector3((Math.random() - 0.5) * 4, 2.2 + Math.random() * 1.5, (Math.random() - 0.5) * 4),
            1.1
          );
        }
      }
    }

    // Soft world-edge gentle turn-back breeze so player stays inside the rich 3-biome diorama
    const bound = 325;
    if (Math.abs(this.position.x) > bound || Math.abs(this.position.z) > bound) {
      this.position.x = THREE.MathUtils.clamp(this.position.x, -bound, bound);
      this.position.z = THREE.MathUtils.clamp(this.position.z, -bound, bound);
      if (this.state === 'GLIDE') {
        const toCenter = Math.atan2(-this.position.x, -this.position.z);
        let diff = toCenter - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * dt * 2.5;
      }
    }

    // 4. Sync Papercraft Boy mesh & procedural animation
    this.boy.root.position.copy(this.position);
    this.boy.root.rotation.y = this.yaw;
    this.boy.updateAnimation(dt, {
      state: this.state,
      groundSpeed: Math.hypot(this.velocity.x, this.velocity.z),
      airSpeed: this.airSpeed,
      pitch: this.pitch,
      bank: this.bank
    });

    // 5. Update curled paper wingtip wind ribbons & confetti
    this.boy.root.updateMatrixWorld(true);
    this.boy.leftWingTip.getWorldPosition(this.tmpTipL);
    this.boy.rightWingTip.getWorldPosition(this.tmpTipR);
    const ribbonWeight = this.state === 'GLIDE' ? THREE.MathUtils.clamp((this.airSpeed - 3.5) / 14, 0.25, 1) : 0;
    this.leftRibbon.update(this.tmpTipL, ribbonWeight, dt);
    this.rightRibbon.update(this.tmpTipR, ribbonWeight, dt);
    this.confetti.update(dt);

    // 6. Silky-smooth low-latency Third-Person Tracking Camera (frame-rate independent!)
    const isGliding = this.state === 'GLIDE';
    const camDist = isGliding ? 8.8 + Math.min(3.5, Math.max(0, this.airSpeed - 10) * 0.11) : 7.8;
    const camHeight = isGliding ? 2.6 : 3.5;

    const desiredCamPos = new THREE.Vector3(
      this.position.x - Math.sin(this.camYaw) * Math.cos(this.camPitch) * camDist,
      this.position.y + camHeight + Math.sin(this.camPitch) * camDist * 0.72,
      this.position.z - Math.cos(this.camYaw) * Math.cos(this.camPitch) * camDist
    );

    // Prevent camera from dipping below terrain
    const camGround = getWalkableHeight(desiredCamPos.x, desiredCamPos.z, desiredCamPos.y);
    if (desiredCamPos.y < camGround + 1.4) {
      desiredCamPos.y = camGround + 1.4;
    }

    const posAlpha = 1 - Math.exp(-(isGliding ? 14.0 : 11.0) * dt);
    const tgtAlpha = 1 - Math.exp(-(isGliding ? 18.0 : 14.0) * dt);

    this.camPos.lerp(desiredCamPos, posAlpha);
    const lookAhead = isGliding ? 5.0 : 2.2;
    const desiredTarget = new THREE.Vector3(
      this.position.x + Math.sin(this.yaw) * lookAhead,
      this.position.y + 1.65 + (isGliding ? Math.sin(this.pitch) * 2.2 : 0),
      this.position.z + Math.cos(this.yaw) * lookAhead
    );
    this.camTarget.lerp(desiredTarget, tgtAlpha);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    // 7. Update subtle region whisper & ambient breeze intensity
    this.regionCheckTimer -= dt;
    if (this.regionCheckTimer <= 0) {
      this.regionCheckTimer = 0.6;
      const reg = getRegionName(this.position.x, this.position.y, this.position.z);
      if (reg !== this.currentRegion) {
        this.currentRegion = reg;
        if (this.onRegionChange) this.onRegionChange(reg);
      }
    }

    if (audio) {
      audio.updateWind(isGliding ? this.airSpeed : 4.0, isGliding);
    }
  }

  launchIntoGlide(audio) {
    this.setState('GLIDE');
    this.airTime = 0;
    this.turnRate = 0;
    this.manualLookCooldown = 0;
    this.airSpeed = Math.max(11.5 * this.speedMultiplier, Math.hypot(this.velocity.x, this.velocity.z));
    this.pitch = 0.14;
    this.velocity.set(
      Math.sin(this.yaw) * this.airSpeed,
      Math.max(this.velocity.y, 4.0),
      Math.cos(this.yaw) * this.airSpeed
    );
    this.position.y += 0.5;
    if (audio) audio.playPaperRustle(1.1);
  }
}
