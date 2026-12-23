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
    this.ledMeshes = [];
    this.bonusCinematic = false;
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
      new THREE.CircleGeometry(15, 72),
      new THREE.MeshStandardMaterial({
        color: 0x160521,
        metalness: 0.8,
        roughness: 0.16,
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

  playBonusCinematic(bonusId) {
    const destinations = {
      CF: new THREE.Vector3(-6.2, -3.35, 4.8),
      PA: new THREE.Vector3(-2.8, -3.35, 5.1),
      CH: new THREE.Vector3(2.8, -3.35, 5.1),
      CT: new THREE.Vector3(6.8, -3.35, 4.8),
    };
    const target = destinations[bonusId] || destinations.CF;
    this.bonusCinematicId = bonusId;
    this.host.triggerCelebrate();
    this.bonusCinematic = true;
    this._showBonusDoor(bonusId);

    return new Promise((resolve) => {
      setTimeout(() => {
        this.host.startBonusWalk(target, 1.75);
      }, 650);
      setTimeout(() => {
        this.bonusCinematic = false;
        this.bonusCinematicId = null;
        this._removeBonusDoor();
        resolve();
      }, 2700);
    });
  }

  returnHostToStage() {
    this.host.returnToWheel(new THREE.Vector3(4.35, -3.35, 0.45), 1.7);
    return new Promise((resolve) => setTimeout(resolve, 1780));
  }

  _showBonusDoor(bonusId) {
    if (!document.getElementById('bonus-door-cinematic-style')) {
      const style = document.createElement('style');
      style.id = 'bonus-door-cinematic-style';
      style.textContent = `
        .bonus-door-cinematic { position:absolute; inset:0; z-index:55; pointer-events:none; overflow:hidden; animation:bonusDoorScene 2.7s ease forwards; }
        .bonus-door-cinematic .portal { position:absolute; bottom:12%; width:min(22vw,280px); height:min(58vh,520px); border:8px solid rgba(255,215,96,.88); border-radius:48% 48% 8% 8%; background:radial-gradient(circle at 50% 30%,rgba(255,255,230,.95),rgba(255,190,50,.72) 18%,rgba(174,35,190,.78) 58%,rgba(30,5,68,.96)); box-shadow:0 0 34px #ffcf55,0 0 90px rgba(255,73,168,.75); }
        .bonus-door-cinematic .portal.normal-left { left:8%; }
        .bonus-door-cinematic .portal.normal-mid { left:30%; }
        .bonus-door-cinematic .portal.normal-right { right:30%; }
        .bonus-door-cinematic .portal.door-right { right:7%; transform:scaleX(-1); }
        .bonus-door-cinematic .portal.opening { animation:bonusDoorOpen 2.7s ease-in-out forwards; transform-origin:left center; }
        .bonus-door-cinematic.door-mirror .portal.opening { transform-origin:right center; }
        .bonus-door-cinematic.door-mirror .portal.opening { animation-name:bonusDoorOpenMirror; }
        .bonus-door-cinematic .portal-glow { position:absolute; inset:8%; border-radius:45% 45% 5% 5%; background:rgba(255,247,210,.72); filter:blur(5px); }
        .bonus-door-cinematic .dissolve { position:absolute; inset:0; background:#fff; opacity:0; animation:bonusDoorDissolve 2.7s ease forwards; }
        @keyframes bonusDoorScene { 0%,68% { opacity:1 } 100% { opacity:0 } }
        @keyframes bonusDoorOpen { 0%,35% { transform:perspective(700px) rotateY(0) } 62% { transform:perspective(700px) rotateY(72deg) } 78%,100% { transform:perspective(700px) rotateY(82deg) scaleX(.1); opacity:.15 } }
        @keyframes bonusDoorOpenMirror { 0%,35% { transform:perspective(700px) scaleX(-1) rotateY(0) } 62% { transform:perspective(700px) scaleX(-1) rotateY(-72deg) } 78%,100% { transform:perspective(700px) scaleX(-.1) rotateY(-82deg); opacity:.15 } }
        @keyframes bonusDoorDissolve { 0%,58% { opacity:0 } 76% { opacity:.72 } 100% { opacity:1 } }
        @media (max-width:700px) { .bonus-door-cinematic .portal { width:34vw; height:48vh; } }
      `;
      document.head.appendChild(style);
    }
    const old = this.container.querySelector('.bonus-door-cinematic');
    if (old) old.remove();
    const portalClass = bonusId === 'CF'
      ? 'normal-left'
      : bonusId === 'PA'
        ? 'normal-mid'
        : bonusId === 'CH'
          ? 'normal-right'
          : 'door-right';
    const layer = document.createElement('div');
    layer.className = `bonus-door-cinematic ${bonusId === 'CT' ? 'door-mirror' : ''}`;
    layer.innerHTML = `<div class="portal ${portalClass} opening"><div class="portal-glow"></div></div><div class="dissolve"></div>`;
    this.container.appendChild(layer);
  }

  _removeBonusDoor() {
    this.container.querySelector('.bonus-door-cinematic')?.remove();
  }

  start() {
    const tick = () => {
      this._rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.elapsedTime;

      if (this.bonusCinematic) {
        const hp = this.host.group.position;
        if (this.bonusCinematicId === 'CT') {
          this.cameraTargetPos.set(hp.x - 6.2, 1.15, 10.8);
          this.cameraTargetLookAt.set(hp.x * 0.72, hp.y + 3.7, hp.z - 1.0);
        } else {
          this.cameraTargetPos.set(hp.x + 6.2, 1.15, 10.8);
          this.cameraTargetLookAt.set(hp.x * 0.72, hp.y + 3.7, hp.z - 1.0);
        }
      }
      this.camera.position.lerp(this.cameraTargetPos, Math.min(1, dt * 3.2));
      this.cameraLookAt.lerp(this.cameraTargetLookAt, Math.min(1, dt * 3.2));
      this.camera.lookAt(this.cameraLookAt);

      for (const s of this.spotlights) {
        s.mesh.rotation.z = Math.sin(elapsed * 0.45 + s.basePhase) * 0.42;
      }

      const chaseSpeed = this.wheel.isSpinning || this.bonusCinematic ? 13 : 2.2;
      this.ledMeshes.forEach((bulb, i) => {
        const pulse = (Math.sin(elapsed * chaseSpeed - i * 0.48) + 1) * 0.5;
        bulb.material.color.setHSL((0.08 + i * 0.003) % 1, 0.72, 0.48 + pulse * 0.28);
      });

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
