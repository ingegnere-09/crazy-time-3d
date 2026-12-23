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
    this.clock = new THREE.Clock();

    this.wheel = new Wheel3D(soundEngine, maxAniso);
    this.wheel.group.position.set(-0.55, 0.25, 0);
    this.scene.add(this.wheel.group);

    this.topSlot = new TopSlot3D(soundEngine);
    this.topSlot.leftTex.anisotropy = maxAniso;
    this.topSlot.rightTex.anisotropy = maxAniso;
    this.topSlot.group.position.set(-0.55, 5.05, 0.2);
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
      new THREE.PlaneGeometry(38, 20),
      new THREE.MeshBasicMaterial({ map: bgTex })
    );
    backdrop.position.set(0, 2.2, -6.2);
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

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(15, 72),
      new THREE.MeshStandardMaterial({
        color: 0x160521,
        metalness: 0.8,
        roughness: 0.18,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -3.56;
    this.scene.add(floor);

    const floorRing = new THREE.Mesh(
      new THREE.TorusGeometry(6.8, 0.08, 14, 96),
      new THREE.MeshStandardMaterial({
        color: 0xffd24d,
        metalness: 0.9,
        roughness: 0.2,
        emissive: 0xa66400,
        emissiveIntensity: 0.45,
      })
    );
    floorRing.rotation.x = Math.PI / 2;
    floorRing.position.set(0, -3.53, 0);
    this.scene.add(floorRing);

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

  start() {
    const tick = () => {
      this._rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.elapsedTime;

      this.camera.position.lerp(this.cameraTargetPos, Math.min(1, dt * 3.2));
      this.cameraLookAt.lerp(this.cameraTargetLookAt, Math.min(1, dt * 3.2));
      this.camera.lookAt(this.cameraLookAt);

      for (const s of this.spotlights) {
        s.mesh.rotation.z = Math.sin(elapsed * 0.45 + s.basePhase) * 0.42;
      }

      if (this.sparklePoints) {
        this.sparklePoints.rotation.y = elapsed * 0.025;
      }

      this.wheel.update(dt, elapsed);
      this.topSlot.update(dt, elapsed);

      // Drive host's attentive gaze & final-seconds suspense pose during wheel spin
      if (this.wheel.isSpinning) {
        const p = this.wheel.getSpinProgress();
        this.host.setWatchingWheel(p > 0.68);
      }

      this.host.update(dt, elapsed);

      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }

  dispose() {
    if (this._rafId) cancelAnimationFrame(this._rafId);
    window.removeEventListener('resize', this._handleResize);
    this.renderer.dispose();
  }
}
