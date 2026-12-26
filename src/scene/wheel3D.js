/**
 * 3D 54-segment Crazy Time main wheel with ultra-crisp canvas texture,
 * max anisotropy, metallic gold frame, 54 physical pegs, central hub,
 * and true peg-contact spring-damper top flapper physics.
 */
import * as THREE from 'three';
import { MAIN_WHEEL_SEGMENTS, BET_META } from '../game/constants.js';

const NUM_SEGMENTS = MAIN_WHEEL_SEGMENTS.length; // 54
const SEG_ANGLE = (Math.PI * 2) / NUM_SEGMENTS;
const WHEEL_RADIUS = 3.6;

function createWheelTexture(maxAnisotropy = 8) {
  const size = 2048;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.486;
  const innerR = size * 0.14;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#120519';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < NUM_SEGMENTS; i++) {
    const id = MAIN_WHEEL_SEGMENTS[i];
    const meta = BET_META[id];

    const a0 = -Math.PI / 2 + i * SEG_ANGLE;
    const a1 = a0 + SEG_ANGLE;
    const aMid = (a0 + a1) / 2;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, outerR, a0, a1);
    ctx.closePath();

    if (id === 'CF') {
      ctx.save();
      ctx.clip();
      const gradB = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
      gradB.addColorStop(0, '#1438a6');
      gradB.addColorStop(0.6, '#2563eb');
      gradB.addColorStop(1, '#3b82f6');
      ctx.fillStyle = gradB;
      ctx.fillRect(0, 0, size, size);

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, outerR, aMid, a1);
      ctx.closePath();
      const gradR = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
      gradR.addColorStop(0, '#801313');
      gradR.addColorStop(0.6, '#dc2626');
      gradR.addColorStop(1, '#ef4444');
      ctx.fillStyle = gradR;
      ctx.fill();
      ctx.restore();
    } else {
      const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
      grad.addColorStop(0, meta.colorDark);
      grad.addColorStop(0.5, meta.color);
      grad.addColorStop(1, meta.color);
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // Crisp metallic divider lines
    ctx.strokeStyle = '#c89b2c';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Crisp inner gold arc trim
    ctx.beginPath();
    ctx.arc(cx, cy, outerR * 0.962, a0, a1);
    ctx.strokeStyle = 'rgba(255, 240, 185, 0.72)';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Subtle dark groove near hub for crisp contrast
    ctx.beginPath();
    ctx.arc(cx, cy, outerR * 0.30, a0, a1);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.translate(cx, cy);
    ctx.rotate(aMid);

    if (!meta.isBonus) {
      ctx.fillStyle = meta.textColor;
      ctx.font = '900 108px "Montserrat", "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.save();
      ctx.translate(outerR * 0.78, 0);
      ctx.rotate(Math.PI / 2);
      ctx.shadowBlur = 0;
      ctx.lineWidth = 4;
      ctx.strokeStyle = id === '10' ? 'rgba(20, 0, 50, 0.5)' : 'rgba(255, 255, 255, 0.28)';
      ctx.strokeText(meta.label, 0, 0);
      ctx.fillText(meta.label, 0, 0);
      ctx.restore();

      ctx.beginPath();
      ctx.arc(outerR * 0.56, 0, 11, 0, Math.PI * 2);
      ctx.fillStyle = meta.accent;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.stroke();
    } else {
      const text =
        id === 'CT'
          ? 'CRAZY TIME'
          : id === 'CH'
            ? 'CASH HUNT'
            : id === 'PA'
              ? 'PACHINKO'
              : 'COIN FLIP';

      ctx.font = '900 44px "Montserrat", "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = meta.textColor;
      ctx.shadowBlur = 0;
      ctx.strokeStyle = id === 'CT' ? '#ffd700' : 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 7;

      const chars = text.replace(' ', '').split('');
      const startR = outerR * 0.89;
      const endR = outerR * 0.34;
      const step = (startR - endR) / Math.max(1, chars.length - 1);

      chars.forEach((ch, idx) => {
        const rr = startR - idx * step;
        ctx.save();
        ctx.translate(rr, 0);
        ctx.rotate(Math.PI / 2);
        ctx.strokeText(ch, 0, 0);
        ctx.fillText(ch, 0, 0);
        ctx.restore();
      });

      if (id === 'CT') {
        ctx.save();
        ctx.translate(outerR * 0.94, 0);
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.arc(0, 0, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6b0a12';
        ctx.beginPath();
        ctx.arc(0, -4, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-3.8, -2, 7.6, 14);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffd24d';
  ctx.lineWidth = 18;
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createHubTexture(maxAnisotropy = 8) {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(cx, cy - 60, 20, cx, cy, 480);
  grad.addColorStop(0, '#f02030');
  grad.addColorStop(0.6, '#a30b18');
  grad.addColorStop(1, '#4a0309');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 18; i++) {
    ctx.rotate((Math.PI * 2) / 18);
    ctx.fillStyle = 'rgba(255, 215, 70, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-32, -520);
    ctx.lineTo(32, -520);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, 448, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffd24d';
  ctx.lineWidth = 42;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 396, 0, Math.PI * 2);
  ctx.strokeStyle = '#fff0b2';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 10;

  ctx.font = '900 172px "Montserrat", "Arial Black", sans-serif';
  ctx.fillStyle = '#ffe052';
  ctx.strokeStyle = '#3d0308';
  ctx.lineWidth = 20;
  ctx.strokeText('CRAZY', cx, cy - 86);
  ctx.fillText('CRAZY', cx, cy - 86);

  ctx.font = '900 190px "Montserrat", "Arial Black", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.strokeText('TIME', cx, cy + 96);
  ctx.fillText('TIME', cx, cy + 96);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export class Wheel3D {
  constructor(soundEngine, maxAnisotropy = 8) {
    this.sound = soundEngine;
    this.maxAnisotropy = maxAnisotropy;
    this.group = new THREE.Group();
    this.spinGroup = new THREE.Group();
    this.group.add(this.spinGroup);

    this.ledMeshes = [];
    this.flapperPivot = null;

    // Realistic peg-contact flapper state
    this.flapperAngle = 0;
    this.flapperVel = 0;
    this.pegInContactIdx = null;
    this.lastTickPegIdx = null;

    // Spin animation state
    this.isSpinning = false;
    this.spinStartTime = 0;
    this.spinDuration = 0;
    this.spinStartRot = 0;
    this.spinTargetRot = 0;
    this.spinProgress = 0;
    this.angularSpeed = 0;
    this.onSpinComplete = null;
    this.prevRot = 0;
    this.bonusGlowTime = 0;
    this.winWaveTime = 0;
    this.frameFlashTime = 0;
    this.goldMat = null;

    this._build();
  }

  _build() {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffc63d,
      metalness: 0.92,
      roughness: 0.18,
      emissive: 0x261400,
      emissiveIntensity: 0.12,
    });
    this.goldMat = goldMat;

    const chromePegMat = new THREE.MeshStandardMaterial({
      color: 0xfff6d6,
      metalness: 0.98,
      roughness: 0.08,
      emissive: 0x2e1f00,
      emissiveIntensity: 0.08,
    });

    const darkFrameMat = new THREE.MeshStandardMaterial({
      color: 0x1a0724,
      metalness: 0.65,
      roughness: 0.32,
    });

    // Main wheel face (crisp enamel finish, zero milky glare or Z-fighting)
    const faceTex = createWheelTexture(this.maxAnisotropy);
    const faceGeo = new THREE.CircleGeometry(WHEEL_RADIUS, 108);
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.48,
      metalness: 0.04,
      envMapIntensity: 0.45,
    });
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.position.z = 0.09;
    faceMesh.receiveShadow = true;
    this.spinGroup.add(faceMesh);

    const bodyGeo = new THREE.CylinderGeometry(WHEEL_RADIUS + 0.05, WHEEL_RADIUS + 0.05, 0.4, 72);
    bodyGeo.rotateX(Math.PI / 2);
    const bodyMesh = new THREE.Mesh(bodyGeo, darkFrameMat);
    bodyMesh.position.z = -0.16; // Front face at +0.04, cleanly behind faceMesh at +0.09
    this.spinGroup.add(bodyMesh);

    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_RADIUS * 0.155, 0.068, 18, 54), goldMat);
    innerRing.position.z = 0.13;
    this.spinGroup.add(innerRing);

    // 54 gleaming metallic pegs at segment boundaries
    const pegGeo = new THREE.CylinderGeometry(0.044, 0.055, 0.28, 14);
    pegGeo.rotateX(Math.PI / 2);
    const pegCapGeo = new THREE.SphereGeometry(0.06, 12, 12);
    const pegRadius = WHEEL_RADIUS * 0.955;

    for (let i = 0; i < NUM_SEGMENTS; i++) {
      const angle = i * SEG_ANGLE;
      const px = Math.sin(angle) * pegRadius;
      const py = Math.cos(angle) * pegRadius;

      const peg = new THREE.Mesh(pegGeo, chromePegMat);
      peg.position.set(px, py, 0.18);
      this.spinGroup.add(peg);

      const cap = new THREE.Mesh(pegCapGeo, chromePegMat);
      cap.position.set(px, py, 0.32);
      this.spinGroup.add(cap);
    }

    // Center raised logo hub (fixed upright while wheel spins)
    const hubTex = createHubTexture(this.maxAnisotropy);
    const hubGeo = new THREE.CylinderGeometry(0.86, 0.92, 0.28, 54);
    hubGeo.rotateX(Math.PI / 2);
    const hubFrontMat = new THREE.MeshStandardMaterial({
      map: hubTex,
      roughness: 0.28,
      metalness: 0.16,
    });
    const hubMesh = new THREE.Mesh(hubGeo, [goldMat, hubFrontMat, goldMat]);
    hubMesh.position.z = 0.2;
    hubMesh.rotation.z = Math.PI / 2;
    this.group.add(hubMesh);

    const hubRim = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.085, 18, 54), goldMat);
    hubRim.position.z = 0.22;
    this.group.add(hubRim);

    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_RADIUS + 0.2, 0.21, 22, 108), goldMat);
    outerRim.position.z = 0.03;
    this.group.add(outerRim);

    const backRim = new THREE.Mesh(
      new THREE.TorusGeometry(WHEEL_RADIUS + 0.43, 0.095, 16, 108),
      new THREE.MeshStandardMaterial({
        color: 0xd81b60,
        emissive: 0xb0104a,
        emissiveIntensity: 0.35,
        roughness: 0.35,
        metalness: 0.4,
      })
    );
    backRim.position.z = -0.14;
    this.group.add(backRim);

    // Crisp outer LED bulbs (controlled brightness so numbers stay sharp)
    const bulbGeo = new THREE.SphereGeometry(0.068, 10, 10);
    const bulbRadius = WHEEL_RADIUS + 0.22;
    for (let i = 0; i < 54; i++) {
      const a = (i / 54) * Math.PI * 2;
      const mat = new THREE.MeshStandardMaterial({
        color: 0xfff8dc,
        emissive: i % 2 === 0 ? 0xffc83d : 0xff4f8f,
        emissiveIntensity: 0.9,
        roughness: 0.18,
      });
      const bulb = new THREE.Mesh(bulbGeo, mat);
      bulb.position.set(Math.sin(a) * bulbRadius, Math.cos(a) * bulbRadius, 0.24);
      this.group.add(bulb);
      this.ledMeshes.push(bulb);
    }

    const legGeo = new THREE.CylinderGeometry(0.24, 0.36, 2.2, 18);
    const leftLeg = new THREE.Mesh(legGeo, goldMat);
    leftLeg.position.set(-1.55, -WHEEL_RADIUS - 0.55, -0.35);
    leftLeg.rotation.z = -0.35;
    this.group.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeo, goldMat);
    rightLeg.position.set(1.55, -WHEEL_RADIUS - 0.55, -0.35);
    rightLeg.rotation.z = 0.35;
    this.group.add(rightLeg);

    // Sturdy Top Flapper Mount at 12 o'clock (raised for realistic peg-tip contact)
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.44, 0.46), goldMat);
    mount.position.set(0, WHEEL_RADIUS + 0.48, 0.34);
    this.group.add(mount);

    // Hinged Red/Gold Flapper Blade with crisp tapered silhouette
    this.flapperPivot = new THREE.Group();
    this.flapperPivot.position.set(0, WHEEL_RADIUS + 0.36, 0.43);
    this.group.add(this.flapperPivot);

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.145, 0.09);
    bladeShape.lineTo(0.145, 0.09);
    bladeShape.lineTo(0.055, -0.44);
    bladeShape.lineTo(0, -0.64);
    bladeShape.lineTo(-0.055, -0.44);
    bladeShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.085,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.018,
      bevelSegments: 2,
    });
    bladeGeo.translate(0, 0, -0.0425);

    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xe6192c,
      metalness: 0.45,
      roughness: 0.2,
      emissive: 0x3b0005,
      emissiveIntensity: 0.15,
    });
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    this.flapperPivot.add(blade);

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.46, 0.135), goldMat);
    spine.position.set(0, -0.2, 0);
    this.flapperPivot.add(spine);

    const rivetGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.17, 18);
    rivetGeo.rotateX(Math.PI / 2);
    const rivet = new THREE.Mesh(rivetGeo, goldMat);
    rivet.position.set(0, 0, 0.01);
    this.flapperPivot.add(rivet);
  }

  /**
   * Spins the wheel smoothly clockwise to land EXACTLY on `targetIndex` (0..53).
   */
  spinToIndex(targetIndex, durationMs = 6600, onComplete = null) {
    // Keep jitter comfortably inside segment so final flapper rests clearly between both pegs
    const jitter = (Math.random() - 0.5) * SEG_ANGLE * 0.36;
    const centerAngle = (targetIndex + 0.5) * SEG_ANGLE + jitter;
    const fullSpins = 5 + Math.floor(Math.random() * 2);

    const currentRot = this.spinGroup.rotation.z;
    const twoPi = Math.PI * 2;
    const normCurrent = ((currentRot % twoPi) + twoPi) % twoPi;
    let deltaToAlign = normCurrent - centerAngle;
    while (deltaToAlign < 0) deltaToAlign += twoPi;

    this.spinStartRot = currentRot;
    this.spinTargetRot = currentRot - (fullSpins * twoPi + deltaToAlign);
    // Opposite-direction recoil: the wheel is grabbed and pulled back 1/24
    // turn before the clockwise launch.
    this.spinRecoilRot = currentRot + twoPi / 24;
    this.spinRecoilDuration = 495;
    this.spinLaunchDelay = 500;
    this.spinStartTime = performance.now();
    this.spinDuration = this.spinRecoilDuration + this.spinLaunchDelay + durationMs;
    this.spinProgress = 0;
    this.angularSpeed = 0;
    this.onSpinComplete = onComplete;
    this.isSpinning = true;
    this.prevRot = currentRot;
    this.pegInContactIdx = null;
    this.lastTickPegIdx = null;
  }

  getSpinProgress() {
    return this.isSpinning ? this.spinProgress : 0;
  }

  triggerBonusGlow() {
    this.bonusGlowTime = 3.2;
  }

  triggerWinWave() {
    this.winWaveTime = 2.8;
    this.frameFlashTime = 0.85;
  }

  triggerFrameFlash() {
    this.frameFlashTime = 0.85;
  }

  /**
   * Heavy-wheel deceleration curve: crisp launch, long dramatic coasting tail
   * where individual pegs click loudly and bend the flapper deeply.
   */
  _easeOutWheel(t) {
    if (t >= 1) return 1;
    // One continuous curve with zero velocity at both ends. Piecewise easing
    // segments can introduce a small perceived "kick" or second launch.
    // A seventh-power tail keeps a long, physical deceleration at the finish.
    return 1 - Math.pow(1 - t, 7);
  }

  /**
   * Sub-stepped physical peg-vs-flapper spring-damper solver.
   * Tracks exact angular position of the nearest peg relative to 12 o'clock:
   * - As the peg pushes through [contactStart .. contactRelease], the blade bends progressively.
   * - The instant the peg clears contactRelease, the blade snaps back with elastic rebound
   *   and fires the tick sound in exact sync with the peg passing!
   */
  _stepFlapperPhysics(rot, subDt, speedNorm) {
    const contactStart = -0.018;
    const contactRelease = 0.032;
    const maxDeflect = 0.74; // ~42° deep bend

    const nearestPeg = Math.round(rot / SEG_ANGLE);
    const phi = nearestPeg * SEG_ANGLE - rot;
    const inContact = this.isSpinning && phi >= contactStart && phi <= contactRelease;

    const k = 265;
    const damp = 13.5;

    if (inContact) {
      const sweep = (phi - contactStart) / (contactRelease - contactStart);
      const targetAngle = Math.min(maxDeflect, (0.14 + sweep * 0.58) * (0.85 + 0.15 * speedNorm));

      if (this.flapperAngle < targetAngle) {
        const prevAngle = this.flapperAngle;
        this.flapperAngle += (targetAngle - this.flapperAngle) * Math.min(1, subDt * 68);
        this.flapperVel = Math.max(0, (this.flapperAngle - prevAngle) / Math.max(subDt, 0.0001));
      } else {
        const acc = -k * this.flapperAngle - damp * this.flapperVel;
        this.flapperVel += acc * subDt;
        this.flapperAngle += this.flapperVel * subDt;
      }

      this.pegInContactIdx = nearestPeg;
    } else {
      if (this.pegInContactIdx !== null && this.pegInContactIdx !== this.lastTickPegIdx) {
        this.lastTickPegIdx = this.pegInContactIdx;
        this.flapperVel = Math.min(this.flapperVel, -2.8 - speedNorm * 3.5);
        this.sound.playPegTick(speedNorm);
        this.pegInContactIdx = null;
      }

      const acc = -k * this.flapperAngle - damp * this.flapperVel;
      this.flapperVel += acc * subDt;
      this.flapperAngle += this.flapperVel * subDt;

      if (this.flapperAngle < -0.26) {
        this.flapperAngle = -0.26;
        this.flapperVel = Math.abs(this.flapperVel) * 0.25;
      }
    }

    if (this.flapperAngle > 0.85) {
      this.flapperAngle = 0.85;
      this.flapperVel = 0;
    }

    if (!this.isSpinning && Math.abs(this.flapperAngle) < 0.0018 && Math.abs(this.flapperVel) < 0.008) {
      this.flapperAngle = 0;
      this.flapperVel = 0;
    }
  }

  update(dt, elapsed) {
    const isParty = this.bonusGlowTime > 0;
    const isWin = this.winWaveTime > 0;
    if (this.bonusGlowTime > 0) this.bonusGlowTime = Math.max(0, this.bonusGlowTime - dt);
    if (this.winWaveTime > 0) this.winWaveTime = Math.max(0, this.winWaveTime - dt);

    if (this.frameFlashTime > 0 && this.goldMat) {
      this.frameFlashTime = Math.max(0, this.frameFlashTime - dt);
      const p = this.frameFlashTime / 0.85;
      this.goldMat.emissive.setHex(0xffc933);
      this.goldMat.emissiveIntensity = 0.12 + Math.sin(p * Math.PI) * 1.15;
    } else if (this.goldMat) {
      this.goldMat.emissive.setHex(0x261400);
      this.goldMat.emissiveIntensity = 0.12;
    }

    const chaseSpeed = isParty ? 22 : isWin ? 10.5 : this.isSpinning ? 16 : 3.4;
    const phase = elapsed * chaseSpeed;

    for (let i = 0; i < this.ledMeshes.length; i++) {
      const bulb = this.ledMeshes[i];
      const wave = Math.sin(phase - i * 0.55);
      const bright = wave > 0.25;
      if (isParty) {
        bulb.material.emissive.setHex(i % 2 === 0 ? 0xffd700 : 0xff1e70);
        bulb.material.emissiveIntensity = bright ? 2.1 : 0.35;
      } else if (isWin) {
        // Pulsing golden wave on wins
        bulb.material.emissive.setHex(0xffd24d);
        bulb.material.emissiveIntensity = 0.35 + ((wave + 1) * 0.5) * 1.65;
      } else {
        bulb.material.emissive.setHex(i % 2 === 0 ? 0xffd24d : 0xff5a96);
        bulb.material.emissiveIntensity = bright ? (this.isSpinning ? 1.55 : 1.1) : 0.18;
      }
    }

    const subSteps = this.isSpinning ? 8 : 2;
    const subDt = dt / subSteps;

    if (this.isSpinning) {
      const now = performance.now();
      const prevTime = now - dt * 1000;

      for (let s = 1; s <= subSteps; s++) {
        const sampleTime = prevTime + (s / subSteps) * dt * 1000;
        const elapsedSpinMs = Math.max(0, sampleTime - this.spinStartTime);
        const t = Math.min(1, elapsedSpinMs / this.spinDuration);
        this.spinProgress = t;
        let nextRot;
        if (elapsedSpinMs < this.spinRecoilDuration) {
          const recoilT = elapsedSpinMs / this.spinRecoilDuration;
          const recoilEase = recoilT * recoilT * (3 - 2 * recoilT);
          nextRot = this.spinStartRot + (this.spinRecoilRot - this.spinStartRot) * recoilEase;
        } else if (elapsedSpinMs < this.spinRecoilDuration + this.spinLaunchDelay) {
          nextRot = this.spinRecoilRot;
        } else {
          const launchElapsed = elapsedSpinMs - this.spinRecoilDuration - this.spinLaunchDelay;
          const launchT = Math.min(1, launchElapsed / (this.spinDuration - this.spinRecoilDuration - this.spinLaunchDelay));
          const eased = this._easeOutWheel(launchT);
          nextRot = this.spinRecoilRot + (this.spinTargetRot - this.spinRecoilRot) * eased;
        }
        const stepSpeed = Math.abs(nextRot - this.prevRot) / Math.max(subDt, 0.0001);
        this.angularSpeed = stepSpeed;
        const speedNorm = Math.min(1, stepSpeed / 14);

        this.spinGroup.rotation.z = nextRot;
        this._stepFlapperPhysics(nextRot, subDt, speedNorm);
        this.prevRot = nextRot;
      }

      if (this.spinProgress >= 1) {
        this.isSpinning = false;
        this.spinProgress = 0;
        this.angularSpeed = 0;
        this.pegInContactIdx = null;
        this.spinGroup.rotation.z = this.spinTargetRot;
        // Stop the flapper spring simulation immediately at the final wheel
        // position: continuing it after isSpinning=false creates a visible
        // extra snap/rebound once the wheel has already stopped.
        this.flapperAngle = 0;
        this.flapperVel = 0;
        const cb = this.onSpinComplete;
        this.onSpinComplete = null;
        if (cb) cb();
      }
    }

    if (this.flapperPivot) {
      // The downward top indicator/arrow is deflected toward the right.
      this.flapperPivot.rotation.z = this.flapperAngle;
    }
  }
}
