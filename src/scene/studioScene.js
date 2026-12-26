/**
 * Main Three.js game-show studio scene:
 * Fog-free crystal-clear stage, balanced ACESFilmicToneMapping, procedural metallic
 * environment reflections, focused SpotLights aimed straight at the 3D wheel & flapper,
 * crisp LED accents, Top Slot, and refined human-proportioned showman host.
 */
import * as THREE from 'three';
import { Wheel3D } from './wheel3D.js';
import { TopSlot3D } from './topSlot3D.js';
import { HostAvatar } from './hostAvatar.js';
import { BonusSets3D } from './bonusSets.js';

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function quadBezier(p0, p1, p2, t, out) {
  const u = 1 - t;
  out.set(
    u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    u * u * p0.z + 2 * u * t * p1.z + t * t * p2.z
  );
  return out;
}

function buildStudioEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x090212);

  const panelGeo = new THREE.PlaneGeometry(6, 4);
  const addSoftbox = (color, intensity, pos, rotY = 0, rotX = 0) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(panelGeo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rotX, rotY, 0);
    envScene.add(m);
  };

  addSoftbox(0xfff4d6, 1.45, [0, 8, 6], 0, Math.PI / 3);
  addSoftbox(0xffd066, 1.15, [8, 3, 5], -Math.PI / 2.6, 0);
  addSoftbox(0xff4da6, 0.9, [-8, 3, 4], Math.PI / 2.6, 0);
  addSoftbox(0xdbeafe, 1.0, [-3, 6, 8], 0.3, Math.PI / 4);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

export class StudioScene {
  constructor(container, soundEngine) {
    this.container = container;
    this.sound = soundEngine;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x08020f);
    this.scene.fog = null;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    this.cameraTargetPos = new THREE.Vector3(0, 1.0, 20);
    this.cameraLookAt = new THREE.Vector3(0, 0.5, 0);
    this.cameraTargetLookAt = new THREE.Vector3(0, 0.5, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene.environment = buildStudioEnvMap(this.renderer);
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    this.spotlights = [];
    this.sparklePoints = null;
    this.ledMeshes = [];
    this.ledMode = 'idle'; // 'idle' | 'spinning' | 'win' | 'bonus'
    this.flashTime = 0;
    this.flashDuration = 0.6;
    this.flashColor = new THREE.Color(0xffd24d);
    this.floorRingMat = null;
    this.archMats = [];
    this.bonusCinematic = false;
    this.bonusAnim = null; // { startPos, ctrlPos, endPos, startLook, ctrlLook, endLook, elapsed, duration }
    this.bonusTimers = [];
    this.clock = new THREE.Clock();

    this.bonusSets = new BonusSets3D();
    this.scene.add(this.bonusSets.group);

    this.wheel = new Wheel3D(soundEngine, maxAniso);
    this.wheel.group.position.set(-0.55, 0.25, 0);
    this.scene.add(this.wheel.group);

    this.topSlot = new TopSlot3D(soundEngine);
    this.topSlot.leftTex.anisotropy = maxAniso;
    this.topSlot.rightTex.anisotropy = maxAniso;
    this.topSlot.group.position.set(-0.55, 5.2, 0.2);
    this.topSlot.group.scale.setScalar(0.84);
    this.scene.add(this.topSlot.group);

    this.host = new HostAvatar();
    this.host.group.position.set(4.35, -3.35, 0.45);
    this.host.group.scale.setScalar(1.16);
    this.scene.add(this.host.group);

    this._buildLights();
    this._buildStudioSet();
    this._buildSparkles();

    this._fitCameraForAspect();
    this.camera.position.copy(this.cameraTargetPos);
    this.cameraLookAt.copy(this.cameraTargetLookAt);
    this.camera.lookAt(this.cameraLookAt);
    window.addEventListener('resize', this._handleResize);
  }

  _buildLights() {
    // Low controlled ambient for deep velvety blacks & vivid wheel contrast
    const ambient = new THREE.AmbientLight(0xffe8f2, 0.45);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xffe0ad, 0x160524, 0.48);
    this.scene.add(hemi);

    // Primary crisp key SpotLight aimed directly at the 3D wheel
    const wheelSpot = new THREE.SpotLight(0xfff6e3, 115, 38, Math.PI / 5.0, 0.48, 1.55);
    wheelSpot.position.set(2.2, 6.2, 13.5);
    wheelSpot.target = this.wheel.group;
    this.scene.add(wheelSpot);

    // Subtle crisp SpotLight on the flapper & upper rim pegs (no blowout on Top Slot gold)
    const flapperSpot = new THREE.SpotLight(0xfff8eb, 38, 24, Math.PI / 7.5, 0.45, 1.6);
    flapperSpot.position.set(-2.6, 5.2, 10.2);
    flapperSpot.target.position.set(-0.55, 2.8, 0.3);
    this.scene.add(flapperSpot);
    this.scene.add(flapperSpot.target);

    // Crisp host directional rim light
    const hostKey = new THREE.DirectionalLight(0xfff0d4, 0.95);
    hostKey.position.set(6.5, 5.5, 9.0);
    this.scene.add(hostKey);

    // Colored rear/side rim accents
    const rimPink = new THREE.PointLight(0xff2e8a, 14, 18, 2);
    rimPink.position.set(-7.2, 3.2, -0.8);
    this.scene.add(rimPink);

    const rimGold = new THREE.PointLight(0xffc947, 14, 18, 2);
    rimGold.position.set(7.4, 2.8, -0.8);
    this.scene.add(rimGold);
  }

  _buildStudioSet() {
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = 1024;
    bgCanvas.height = 512;
    const ctx = bgCanvas.getContext('2d');
    const g = ctx.createRadialGradient(500, 240, 40, 512, 256, 610);
    g.addColorStop(0, '#360b33');
    g.addColorStop(0.45, '#170420');
    g.addColorStop(1, '#06010b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 512);

    for (let y = 24; y < 500; y += 28) {
      for (let x = 24; x < 1010; x += 28) {
        const dist = Math.hypot(x - 512, y - 240);
        const alpha = Math.max(0.02, 0.16 - dist / 2600);
        ctx.fillStyle = (x + y) % 56 === 0
          ? `rgba(255, 208, 88, ${alpha})`
          : `rgba(255, 68, 150, ${alpha * 0.7})`;
        ctx.beginPath();
        ctx.arc(x, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const bgTex = new THREE.CanvasTexture(bgCanvas);
    bgTex.colorSpace = THREE.SRGBColorSpace;
    const backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 22),
      new THREE.MeshBasicMaterial({ map: bgTex })
    );
    backdrop.position.set(-1.5, 2.2, -6.2);
    this.scene.add(backdrop);

    const archMat = new THREE.MeshStandardMaterial({
      color: 0xffc63d,
      metalness: 0.9,
      roughness: 0.22,
      emissive: 0x211100,
      emissiveIntensity: 0.12,
    });
    const neonArchMat = new THREE.MeshStandardMaterial({
      color: 0xe64980,
      emissive: 0xc2185b,
      emissiveIntensity: 0.65,
      roughness: 0.3,
    });

    for (let i = 0; i < 3; i++) {
      const r = 6.2 + i * 1.45;
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(r, i === 1 ? 0.095 : 0.155, 16, 84, Math.PI),
        i === 1 ? neonArchMat : archMat
      );
      arch.position.set(-0.2, -2.5, -2.8 - i * 0.7);
      this.scene.add(arch);
    }
    this.archMats = [archMat, neonArchMat];

    // Curved show-set LED rails and a few colorful scenic panels.
    const ledColors = [0xffdc73, 0xffd69a, 0xff77b7];
    for (let rail = 0; rail < 3; rail++) {
      const r = 7.1 + rail * 1.2;
      for (let i = 0; i < 32; i++) {
        const a = Math.PI * (0.08 + i / 31 * 0.84);
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.055, 8, 8),
          new THREE.MeshBasicMaterial({ color: ledColors[(rail + i) % ledColors.length] })
        );
        bulb.position.set(-0.2 + Math.cos(a) * r, -2.5 + Math.sin(a) * r, -3.2 - rail * 0.58);
        bulb.userData.ledIndex = i + rail * 32;
        this.ledMeshes.push(bulb);
        this.scene.add(bulb);
      }
    }

    const panelColors = [0x8b174d, 0x5420a6, 0x8f5c13, 0x0b6b68];
    panelColors.forEach((color, i) => {
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 2.6),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.16,
          roughness: 0.48,
        })
      );
      panel.position.set(-10.2 + i * 6.8, 1.1, -5.7);
      panel.rotation.y = (i - 1.5) * -0.08;
      this.scene.add(panel);
    });

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(24, 64),
      new THREE.MeshStandardMaterial({
        color: 0x160521,
        metalness: 0.8,
        roughness: 0.16,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(-1.5, -3.56, 0);
    this.scene.add(floor);

    const floorRingMat = new THREE.MeshStandardMaterial({
      color: 0xffd24d,
      metalness: 0.9,
      roughness: 0.2,
      emissive: 0xa66400,
      emissiveIntensity: 0.45,
    });
    this.floorRingMat = floorRingMat;
    const floorRing = new THREE.Mesh(
      new THREE.TorusGeometry(6.8, 0.08, 14, 96),
      floorRingMat
    );
    floorRing.rotation.x = Math.PI / 2;
    floorRing.position.set(0, -3.53, 0);
    this.scene.add(floorRing);

    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(3.2 + i * 2.15, 0.035, 8, 96),
        new THREE.MeshStandardMaterial({
          color: i === 1 ? 0x9f2dff : i === 2 ? 0x6f1328 : 0xffd24d,
          emissive: i === 1 ? 0x4b087e : i === 2 ? 0x4d0714 : 0x8a5600,
          emissiveIntensity: 0.38,
          metalness: 0.8,
          roughness: 0.22,
        })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, -3.505 + i * 0.002, 0);
      this.scene.add(ring);
    }

    for (let i = 0; i < 12; i++) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.025, 0.012, 12.5),
        new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xffd24d : 0x70205f, transparent: true, opacity: 0.32 })
      );
      spoke.position.y = -3.49;
      spoke.rotation.y = i * Math.PI / 6;
      this.scene.add(spoke);
    }

    const beamGeo = new THREE.ConeGeometry(2.0, 16, 20, 1, true);
    beamGeo.translate(0, -8, 0);
    const beamColors = [0xffcf40, 0xff2e8a, 0x38bdf8, 0xffb300];
    const beamPositions = [
      [-6.8, 9, -4.0],
      [-2.8, 10, -4.4],
      [2.8, 10, -4.4],
      [6.8, 9, -4.0],
    ];
    beamPositions.forEach((pos, idx) => {
      const mat = new THREE.MeshBasicMaterial({
        color: beamColors[idx],
        transparent: true,
        opacity: 0.032,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const cone = new THREE.Mesh(beamGeo, mat);
      cone.position.set(pos[0], pos[1], pos[2]);
      this.scene.add(cone);
      this.spotlights.push({ mesh: cone, basePhase: idx * 1.4 });
    });
  }

  _buildSparkles() {
    const count = 95;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const c1 = new THREE.Color(0xffd24d);
    const c2 = new THREE.Color(0xff6b9d);
    const c3 = new THREE.Color(0x7dd3fc);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 20;
      positions[i * 3 + 1] = Math.random() * 11 - 2.5;
      positions[i * 3 + 2] = -2.2 - Math.random() * 3.5;

      const pick = i % 3 === 0 ? c1 : i % 3 === 1 ? c2 : c3;
      colors[i * 3] = pick.r;
      colors[i * 3 + 1] = pick.g;
      colors[i * 3 + 2] = pick.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.11,
      vertexColors: true,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.sparklePoints = new THREE.Points(geo, mat);
    this.scene.add(this.sparklePoints);
  }

  _fitCameraForAspect() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    const aspect = w / h;

    const fovRad = (42 * Math.PI) / 180;
    const tanHalf = Math.tan(fovRad / 2);

    const hudPx = w <= 600 ? 116 : 112;
    const dockPx = w <= 600 ? 315 : w <= 960 ? 295 : 185;
    const usableFrac = Math.max(0.36, (h - hudPx - dockPx) / h);
    const centerFracFromTop = (hudPx + (h - hudPx - dockPx) / 2) / h;
    const offsetAboveCenter = 0.5 - centerFracFromTop;

    const heroSpan = 9.9;
    const heroMidY = 1.22;
    const visibleHeightAtZ0 = heroSpan / usableFrac;
    const zNeeded = visibleHeightAtZ0 / (2 * tanHalf);

    const heroWidth = 10.8;
    const zWidthNeeded = heroWidth / (2 * tanHalf * aspect);

    this.baseZ = Math.max(zNeeded, zWidthNeeded, 17.5);
    this.baseX = aspect < 1.1 ? 0.15 : 0.2;
    this.baseLookY = heroMidY - offsetAboveCenter * (2 * this.baseZ * tanHalf);
    this.baseY = this.baseLookY + 0.55;

    if (this.currentMode !== 'spinFocus' && this.currentMode !== 'bonusZoom') {
      this.setCameraMode('studio');
    }
  }

  setCameraMode(mode) {
    this.currentMode = mode;
    if (mode === 'studio') {
      this.cameraTargetPos.set(this.baseX ?? 0.2, this.baseY ?? 0.9, this.baseZ ?? 21.5);
      this.cameraTargetLookAt.set(this.baseX ?? 0.2, this.baseLookY ?? 0.4, 0);
    } else if (mode === 'spinFocus') {
      this.cameraTargetPos.set(-0.35, 1.35, (this.baseZ ?? 21.5) * 0.86);
      this.cameraTargetLookAt.set(-0.35, (this.baseLookY ?? 0.4) + 0.65, 0);
    } else if (mode === 'bonusZoom') {
      this.cameraTargetPos.set(-0.55, 0.25, 5.2);
      this.cameraTargetLookAt.set(-0.55, 0.25, 0);
    } else if (mode === 'numberExitZoom') {
      this.cameraTargetPos.set(-0.55, 3.15, (this.baseZ ?? 21.5) * 0.72);
      this.cameraTargetLookAt.set(-0.55, 3.05, 0);
    }
  }

  _handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this._fitCameraForAspect();
  };

  _clearBonusTimers() {
    for (const id of this.bonusTimers) clearTimeout(id);
    this.bonusTimers = [];
  }

  /**
   * Real 3D choreography toward each physical bonus set:
   *  - CT (right): host walks to red/gold door -> door swings physically open -> camera zooms into glowing portal
   *  - CF (far left): host exits left -> camera pans smoothly left to Coin Flip zone
   *  - CH (behind-left): host walks around left side of wheel -> camera curves smoothly behind wheel to Cash Hunt
   *  - PA (behind-right): host walks around right side of wheel -> camera curves smoothly behind wheel to Pachinko
   */
  playBonusCinematic(bonusId) {
    this._clearBonusTimers();
    this.bonusCinematicId = bonusId;
    this.bonusCinematic = true;
    this.host.triggerCelebrate();

    const startPos = this.camera.position.clone();
    const startLook = this.cameraLookAt.clone();

    let ctrlPos, endPos, ctrlLook, endLook, duration;

    if (bonusId === 'CT') {
      // Right: zoom straight into the opening red/gold Crazy Time doorway
      ctrlPos = new THREE.Vector3(6.0, 0.8, 12.2);
      endPos = new THREE.Vector3(7.9, -0.4, 2.35);
      ctrlLook = new THREE.Vector3(7.8, -0.2, -0.8);
      endLook = new THREE.Vector3(8.9, -0.7, -2.5);
      duration = 2.45;

      // Host walks to threshold right away while door swings open!
      this.bonusTimers.push(
        setTimeout(() => {
          this.host.startBonusWalk(new THREE.Vector3(7.9, -3.35, -0.15), 1.45);
        }, 320),
        setTimeout(() => {
          this.bonusSets.setDoorOpen(true);
          this.triggerStudioFlash(0xffd24d, 0.85);
        }, 520)
      );
    } else if (bonusId === 'CF') {
      // Far left: smooth wide pan following host off-screen left to Coin Flip station
      ctrlPos = new THREE.Vector3(-6.2, 0.8, 15.2);
      endPos = new THREE.Vector3(-12.2, -0.15, 10.6);
      ctrlLook = new THREE.Vector3(-7.0, 0.1, 0.0);
      endLook = new THREE.Vector3(-13.2, -0.5, -0.2);
      duration = 2.4;

      this.bonusTimers.push(
        setTimeout(() => {
          this.host.startBonusPath(
            [new THREE.Vector3(-1.8, -3.35, 2.4), new THREE.Vector3(-10.8, -3.35, 1.3)],
            2.0
          );
        }, 280)
      );
    } else if (bonusId === 'CH') {
      // Behind-left: curve smoothly around the left side of the wheel to Cash Hunt
      ctrlPos = new THREE.Vector3(-9.5, 1.6, 8.8);
      endPos = new THREE.Vector3(-6.8, 1.15, 2.2);
      ctrlLook = new THREE.Vector3(-4.2, 0.5, -2.2);
      endLook = new THREE.Vector3(-5.6, 0.7, -4.7);
      duration = 2.4;

      this.bonusTimers.push(
        setTimeout(() => {
          this.host.startBonusPath(
            [new THREE.Vector3(-4.6, -3.35, 1.6), new THREE.Vector3(-6.2, -3.35, -2.4)],
            2.05
          );
        }, 280)
      );
    } else {
      // Pachinko (behind-right): curve smoothly around the right side of the wheel
      ctrlPos = new THREE.Vector3(8.8, 1.6, 8.6);
      endPos = new THREE.Vector3(6.2, 1.15, 2.2);
      ctrlLook = new THREE.Vector3(3.8, 0.5, -2.2);
      endLook = new THREE.Vector3(4.8, 0.8, -4.7);
      duration = 2.4;

      this.bonusTimers.push(
        setTimeout(() => {
          this.host.startBonusPath(
            [new THREE.Vector3(5.2, -3.35, 0.6), new THREE.Vector3(5.0, -3.35, -2.4)],
            1.95
          );
        }, 280)
      );
    }

    this.bonusAnim = {
      startPos,
      ctrlPos,
      endPos,
      startLook,
      ctrlLook,
      endLook,
      elapsed: 0,
      duration,
    };

    return new Promise((resolve) => {
      this.bonusTimers.push(
        setTimeout(() => {
          this.bonusCinematic = false;
          this.bonusAnim = null;
          this.bonusCinematicId = null;
          resolve();
        }, duration * 1000)
      );
    });
  }

  returnHostToStage() {
    this._clearBonusTimers();
    this.bonusCinematic = false;
    this.bonusAnim = null;
    this.bonusCinematicId = null;
    // Always close Crazy Time door when returning to main wheel
    this.bonusSets.setDoorOpen(false);

    const home = new THREE.Vector3(4.35, -3.35, 0.45);
    const hp = this.host.group.position;
    if (hp.x < -3.0) {
      // Returning from Coin Flip / Cash Hunt: route cleanly in front of wheel
      this.host.startBonusPath([new THREE.Vector3(-1.2, -3.35, 2.4), home], 1.75);
    } else {
      this.host.returnToWheel(home, 1.5);
    }
    this.setCameraMode('studio');
    return new Promise((resolve) => {
      this.bonusTimers.push(setTimeout(resolve, 1650));
    });
  }

  setLedMode(mode) {
    this.ledMode = mode;
  }

  triggerStudioFlash(colorHex = 0xffd24d, duration = 0.65) {
    this.flashColor.setHex(colorHex);
    this.flashDuration = duration;
    this.flashTime = duration;
  }

  start() {
    const tmpTargetPos = new THREE.Vector3();
    const tmpTargetLook = new THREE.Vector3();

    const tick = () => {
      this._rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.elapsedTime;

      tmpTargetPos.copy(this.cameraTargetPos);
      tmpTargetLook.copy(this.cameraTargetLookAt);

      if (this.bonusCinematic && this.bonusAnim) {
        this.bonusAnim.elapsed += dt;
        const u = Math.min(1, this.bonusAnim.elapsed / this.bonusAnim.duration);
        const e = easeInOutCubic(u);
        quadBezier(this.bonusAnim.startPos, this.bonusAnim.ctrlPos, this.bonusAnim.endPos, e, this.camera.position);
        quadBezier(this.bonusAnim.startLook, this.bonusAnim.ctrlLook, this.bonusAnim.endLook, e, this.cameraLookAt);
        this.camera.lookAt(this.cameraLookAt);
      } else {
        if (this.wheel.isSpinning && this.currentMode === 'spinFocus') {
          // Subtle dynamic micro-zoom toward the upper flapper on the final coasting pegs
          const p = this.wheel.getSpinProgress();
          if (p > 0.58) {
            const z = Math.min(1, (p - 0.58) / 0.42);
            const ease = z * z * (3 - 2 * z);
            tmpTargetPos.z -= ease * 2.1;
            tmpTargetPos.y += ease * 0.85;
            tmpTargetLook.y += ease * 1.15;
          }
        }

        const camLerp = Math.min(1, dt * (this.wheel.isSpinning ? 2.6 : 3.4));
        this.camera.position.lerp(tmpTargetPos, camLerp);
        this.cameraLookAt.lerp(tmpTargetLook, camLerp);
        this.camera.lookAt(this.cameraLookAt);
      }

      for (const s of this.spotlights) {
        s.mesh.rotation.z = Math.sin(elapsed * 0.45 + s.basePhase) * 0.42;
      }

      // Reactive studio LED chase (idle / spinning / win golden wave / bonus party)
      const mode = this.bonusCinematic ? 'bonus' : this.ledMode;
      const chaseSpeed = mode === 'bonus' ? 20 : mode === 'spinning' ? 14 : mode === 'win' ? 9.5 : 2.1;
      for (let i = 0; i < this.ledMeshes.length; i++) {
        const bulb = this.ledMeshes[i];
        const wave = (Math.sin(elapsed * chaseSpeed - i * 0.45) + 1) * 0.5;
        if (mode === 'win') {
          bulb.material.color.setHSL(0.12, 0.92, 0.42 + wave * 0.36);
        } else if (mode === 'bonus') {
          bulb.material.color.setHSL((elapsed * 0.35 + i * 0.03) % 1, 0.9, 0.45 + wave * 0.35);
        } else if (mode === 'spinning') {
          bulb.material.color.setHSL((0.08 + wave * 0.06) % 1, 0.85, 0.44 + wave * 0.34);
        } else {
          bulb.material.color.setHSL((0.08 + i * 0.003) % 1, 0.72, 0.42 + wave * 0.24);
        }
      }

      // Lightweight emissive flash pulse on floor ring & neon arch
      if (this.flashTime > 0) {
        this.flashTime = Math.max(0, this.flashTime - dt);
        const f = Math.sin((this.flashTime / this.flashDuration) * Math.PI);
        if (this.floorRingMat) {
          this.floorRingMat.emissive.copy(this.flashColor);
          this.floorRingMat.emissiveIntensity = 0.45 + f * 1.4;
        }
        if (this.archMats[1]) {
          this.archMats[1].emissiveIntensity = 0.65 + f * 1.1;
        }
      } else {
        if (this.floorRingMat) {
          this.floorRingMat.emissive.setHex(0xa66400);
          this.floorRingMat.emissiveIntensity = mode === 'win' ? 0.8 + Math.sin(elapsed * 8) * 0.25 : 0.45;
        }
        if (this.archMats[1]) {
          this.archMats[1].emissiveIntensity = mode === 'bonus' ? 1.15 + Math.sin(elapsed * 12) * 0.3 : 0.65;
        }
      }

      if (this.sparklePoints) {
        this.sparklePoints.rotation.y = elapsed * (this.wheel.isSpinning ? 0.06 : 0.025);
      }

      this.wheel.update(dt, elapsed);
      this.topSlot.update(dt, elapsed);
      this.bonusSets.update(dt, elapsed);

      // Drive host's attentive gaze & final-seconds suspense pose during wheel spin
      if (this.wheel.isSpinning) {
        const p = this.wheel.getSpinProgress();
        this.host.setWatchingWheel(p > 0.66);
      }

      this.host.update(dt, elapsed);

      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }

  dispose() {
    this._clearBonusTimers();
    if (this._rafId) cancelAnimationFrame(this._rafId);
    window.removeEventListener('resize', this._handleResize);
    this.renderer.dispose();
  }
}
