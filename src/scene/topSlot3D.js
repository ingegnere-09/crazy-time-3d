/**
 * 3D-framed Top Slot integrated above the main wheel with two animated canvas reels,
 * golden center alignment line, marquee bulbs, and electric hit burst effect.
 */
import * as THREE from 'three';
import { BET_IDS, BET_META, TOP_SLOT_MULTIPLIERS } from '../game/constants.js';

export class TopSlot3D {
  constructor(soundEngine) {
    this.sound = soundEngine;
    this.group = new THREE.Group();

    this.leftCanvas = document.createElement('canvas');
    this.leftCanvas.width = 256;
    this.leftCanvas.height = 256;
    this.leftCtx = this.leftCanvas.getContext('2d');
    this.leftTex = new THREE.CanvasTexture(this.leftCanvas);
    this.leftTex.colorSpace = THREE.SRGBColorSpace;

    this.rightCanvas = document.createElement('canvas');
    this.rightCanvas.width = 256;
    this.rightCanvas.height = 256;
    this.rightCtx = this.rightCanvas.getContext('2d');
    this.rightTex = new THREE.CanvasTexture(this.rightCanvas);
    this.rightTex.colorSpace = THREE.SRGBColorSpace;

    this.bulbs = [];
    this.glowMesh = null;
    this.lineMesh = null;

    // Spin state
    this.isSpinning = false;
    this.spinStart = 0;
    this.spinDuration = 0;
    this.leftPos = 0;
    this.rightPos = 0;
    this.leftStart = 0;
    this.rightStart = 0;
    this.leftTarget = 0;
    this.rightTarget = 0;
    this.lastTickLeft = 0;
    this.lastTickRight = 0;
    this.alignedGlow = false;
    this.glowTimer = 0;
    this.baseScale = 0.84;
    this.flashTimer = 0;
    this.frameBars = [];
    this.result = null;
    this.onComplete = null;

    this._build();
    this._drawLeftReel(0);
    this._drawRightReel(0);
  }

  _build() {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffc845,
      metalness: 0.88,
      roughness: 0.2,
      emissive: 0x3b2200,
      emissiveIntensity: 0.25,
    });

    const casingMat = new THREE.MeshStandardMaterial({
      color: 0x2a0b38,
      metalness: 0.5,
      roughness: 0.35,
    });

    // Main ornate cabinet body
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.45, 1.38, 0.52), casingMat);
    this.group.add(body);

    // Golden frame bars
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.14, 0.58), goldMat);
    topBar.position.y = 0.69;
    this.group.add(topBar);

    const botBar = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.14, 0.58), goldMat);
    botBar.position.y = -0.69;
    this.group.add(botBar);

    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.58), goldMat);
    leftBar.position.x = -1.75;
    this.group.add(leftBar);

    const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.58), goldMat);
    rightBar.position.x = 1.75;
    this.group.add(rightBar);

    const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.32, 0.6), goldMat);
    this.group.add(midBar);
    this.goldMat = goldMat;

    // Reel screen planes
    const reelGeo = new THREE.PlaneGeometry(1.48, 1.12);
    const leftScreen = new THREE.Mesh(
      reelGeo,
      new THREE.MeshBasicMaterial({ map: this.leftTex })
    );
    leftScreen.position.set(-0.84, 0, 0.27);
    this.group.add(leftScreen);

    const rightScreen = new THREE.Mesh(
      reelGeo,
      new THREE.MeshBasicMaterial({ map: this.rightTex })
    );
    rightScreen.position.set(0.84, 0, 0.27);
    this.group.add(rightScreen);

    // Center golden horizontal payline
    const lineGeo = new THREE.BoxGeometry(3.48, 0.055, 0.06);
    const lineMat = new THREE.MeshStandardMaterial({
      color: 0xffe066,
      emissive: 0xffd000,
      emissiveIntensity: 1.2,
    });
    this.lineMesh = new THREE.Mesh(lineGeo, lineMat);
    this.lineMesh.position.set(0, 0, 0.3);
    this.group.add(this.lineMesh);

    // Alignment glow overlay plane behind frame
    const glowGeo = new THREE.PlaneGeometry(3.9, 1.72);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.glowMesh = new THREE.Mesh(glowGeo, glowMat);
    this.glowMesh.position.z = -0.28;
    this.group.add(this.glowMesh);

    // Marquee bulbs along top & bottom
    const bulbGeo = new THREE.SphereGeometry(0.052, 8, 8);
    for (let i = 0; i < 11; i++) {
      const x = -1.55 + (i / 10) * 3.1;
      for (const y of [0.78, -0.78]) {
        const mat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: i % 2 === 0 ? 0xffd54f : 0xff3b7f,
          emissiveIntensity: 1.2,
        });
        const b = new THREE.Mesh(bulbGeo, mat);
        b.position.set(x, y, 0.3);
        this.group.add(b);
        this.bulbs.push(b);
      }
    }

    // Header badge plate "TOP SLOT"
    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 512;
    badgeCanvas.height = 96;
    const bctx = badgeCanvas.getContext('2d');
    bctx.fillStyle = '#5e0b1a';
    bctx.fillRect(0, 0, 512, 96);
    bctx.strokeStyle = '#ffd700';
    bctx.lineWidth = 10;
    bctx.strokeRect(5, 5, 502, 86);
    bctx.fillStyle = '#ffe57f';
    bctx.font = '900 50px "Montserrat", "Arial Black", sans-serif';
    bctx.textAlign = 'center';
    bctx.textBaseline = 'middle';
    bctx.fillText('TOP SLOT', 256, 51);
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 0.3),
      new THREE.MeshBasicMaterial({ map: badgeTex })
    );
    badge.position.set(0, 0.94, 0.25);
    this.group.add(badge);
  }

  _drawLeftReel(scrollPos) {
    const ctx = this.leftCtx;
    const w = 256;
    const h = 256;
    const itemH = 128;
    const count = BET_IDS.length;

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#120820');
    grad.addColorStop(0.5, '#2b1348');
    grad.addColorStop(1, '#120820');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const baseIdx = Math.floor(scrollPos);
    const frac = scrollPos - baseIdx;

    for (let k = -2; k <= 2; k++) {
      const idx = ((baseIdx + k) % count + count) % count;
      const id = BET_IDS[idx];
      const meta = BET_META[id];
      const cy = h / 2 + (k - frac) * itemH;

      // Colored pill box
      ctx.save();
      const padX = 24;
      const boxH = 98;
      ctx.fillStyle = meta.color;
      ctx.beginPath();
      ctx.roundRect(padX, cy - boxH / 2, w - padX * 2, boxH, 16);
      ctx.fill();
      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Label
      ctx.fillStyle = meta.isBonus ? '#ffffff' : meta.textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (meta.isBonus) {
        ctx.font = '900 30px "Montserrat", "Arial Black", sans-serif';
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 6;
        ctx.fillText(meta.label, w / 2, cy);
      } else {
        ctx.font = '900 68px "Montserrat", "Arial Black", sans-serif';
        ctx.fillText(meta.label, w / 2, cy + 2);
      }
      ctx.restore();
    }

    // Top/bottom depth vignette
    const vigTop = ctx.createLinearGradient(0, 0, 0, 56);
    vigTop.addColorStop(0, 'rgba(0,0,0,0.85)');
    vigTop.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = vigTop;
    ctx.fillRect(0, 0, w, 56);

    const vigBot = ctx.createLinearGradient(0, h - 56, 0, h);
    vigBot.addColorStop(0, 'rgba(0,0,0,0)');
    vigBot.addColorStop(1, 'rgba(0,0,0,0.85)');
    ctx.fillStyle = vigBot;
    ctx.fillRect(0, h - 56, w, 56);

    this.leftTex.needsUpdate = true;
  }

  _drawRightReel(scrollPos) {
    const ctx = this.rightCtx;
    const w = 256;
    const h = 256;
    const itemH = 128;
    const count = TOP_SLOT_MULTIPLIERS.length;

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0f0b1e');
    grad.addColorStop(0.5, '#3b0b2e');
    grad.addColorStop(1, '#0f0b1e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const baseIdx = Math.floor(scrollPos);
    const frac = scrollPos - baseIdx;

    for (let k = -2; k <= 2; k++) {
      const idx = ((baseIdx + k) % count + count) % count;
      const mult = TOP_SLOT_MULTIPLIERS[idx];
      const cy = h / 2 + (k - frac) * itemH;

      ctx.save();
      ctx.font = '900 84px "Montserrat", "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const mGrad = ctx.createLinearGradient(0, cy - 42, 0, cy + 42);
      if (mult >= 20) {
        mGrad.addColorStop(0, '#fff59d');
        mGrad.addColorStop(0.5, '#ff9800');
        mGrad.addColorStop(1, '#e65100');
      } else {
        mGrad.addColorStop(0, '#ffffff');
        mGrad.addColorStop(0.5, '#ffd740');
        mGrad.addColorStop(1, '#ff6d00');
      }

      ctx.strokeStyle = '#3e001f';
      ctx.lineWidth = 10;
      ctx.strokeText(`${mult}x`, w / 2, cy + 3);
      ctx.fillStyle = mGrad;
      ctx.fillText(`${mult}x`, w / 2, cy + 3);
      ctx.restore();
    }

    const vigTop = ctx.createLinearGradient(0, 0, 0, 56);
    vigTop.addColorStop(0, 'rgba(0,0,0,0.85)');
    vigTop.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = vigTop;
    ctx.fillRect(0, 0, w, 56);

    const vigBot = ctx.createLinearGradient(0, h - 56, 0, h);
    vigBot.addColorStop(0, 'rgba(0,0,0,0)');
    vigBot.addColorStop(1, 'rgba(0,0,0,0.85)');
    ctx.fillStyle = vigBot;
    ctx.fillRect(0, h - 56, w, 56);

    this.rightTex.needsUpdate = true;
  }

  spin(result, durationMs = 3400, onComplete = null) {
    this.result = result;
    this.onComplete = onComplete;
    this.isSpinning = true;
    this.alignedGlow = false;
    this.glowTimer = 0;
    this.spinStart = performance.now();
    this.spinDuration = durationMs;

    const targetLeftIdx = BET_IDS.indexOf(result.betId);
    const targetRightIdx = TOP_SLOT_MULTIPLIERS.indexOf(result.multiplier);

    this.leftStart = this.leftPos;
    this.rightStart = this.rightPos;

    // Spin forward cleanly to target index + alignment offset
    const extraLeft = 24 + (targetLeftIdx - (((Math.floor(this.leftPos) % BET_IDS.length) + BET_IDS.length) % BET_IDS.length));
    this.leftTarget = Math.floor(this.leftPos) + extraLeft + result.leftOffset;

    const extraRight = 30 + (targetRightIdx - (((Math.floor(this.rightPos) % TOP_SLOT_MULTIPLIERS.length) + TOP_SLOT_MULTIPLIERS.length) % TOP_SLOT_MULTIPLIERS.length));
    this.rightTarget = Math.floor(this.rightPos) + extraRight + result.rightOffset;

    this.lastTickLeft = Math.floor(this.leftPos);
    this.lastTickRight = Math.floor(this.rightPos);
  }

  triggerMatchFlash() {
    this.flashTimer = 0.9;
    this.alignedGlow = true;
  }

  update(dt, elapsed) {
    // Bulbs
    const speed = this.alignedGlow ? 22 : this.isSpinning ? 14 : 4;
    for (let i = 0; i < this.bulbs.length; i++) {
      const wave = Math.sin(elapsed * speed - i * 0.6);
      if (this.alignedGlow) {
        this.bulbs[i].material.emissive.setHex(i % 2 === 0 ? 0x00f5ff : 0xffd700);
        this.bulbs[i].material.emissiveIntensity = wave > 0 ? 2.4 : 0.65;
      } else {
        this.bulbs[i].material.emissive.setHex(i % 2 === 0 ? 0xffd54f : 0xff3b7f);
        this.bulbs[i].material.emissiveIntensity = wave > 0.2 ? 1.5 : 0.3;
      }
    }

    // Scale pop + golden frame flash on alignment/match
    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
      const p = this.flashTimer / 0.9;
      const pop = 1 + Math.sin(p * Math.PI) * 0.14;
      this.group.scale.setScalar(this.baseScale * pop);
      if (this.goldMat) {
        this.goldMat.emissive.setHex(0xffc83d);
        this.goldMat.emissiveIntensity = 0.25 + p * 1.45;
      }
    } else {
      const cur = this.group.scale.x;
      this.group.scale.setScalar(cur + (this.baseScale - cur) * Math.min(1, dt * 8));
      if (this.goldMat) {
        this.goldMat.emissive.setHex(0x3b2200);
        this.goldMat.emissiveIntensity += (0.25 - this.goldMat.emissiveIntensity) * Math.min(1, dt * 8);
      }
    }

    // Center line pulse when aligned
    if (this.alignedGlow) {
      this.glowTimer += dt;
      this.glowMesh.material.opacity = 0.38 + Math.sin(elapsed * 18) * 0.2;
      this.glowMesh.material.color.setHex(0xffd700);
      this.lineMesh.material.emissiveIntensity = 2.6 + Math.sin(elapsed * 22) * 0.9;
    } else {
      this.glowMesh.material.opacity = Math.max(0, this.glowMesh.material.opacity - dt * 2);
      this.lineMesh.material.emissiveIntensity = 1.0;
    }

    if (!this.isSpinning) return;

    const now = performance.now();
    const rawT = (now - this.spinStart) / this.spinDuration;
    const tLeft = Math.min(1, rawT / 0.78);
    const tRight = Math.min(1, rawT);

    const easeLeft = 1 - Math.pow(1 - tLeft, 3.2);
    const easeRight = 1 - Math.pow(1 - tRight, 3.5);

    this.leftPos = this.leftStart + (this.leftTarget - this.leftStart) * easeLeft;
    this.rightPos = this.rightStart + (this.rightTarget - this.rightStart) * easeRight;

    const tl = Math.floor(this.leftPos);
    const tr = Math.floor(this.rightPos);
    if (tl !== this.lastTickLeft || tr !== this.lastTickRight) {
      this.sound.playSlotTick();
      this.lastTickLeft = tl;
      this.lastTickRight = tr;
    }

    this._drawLeftReel(this.leftPos);
    this._drawRightReel(this.rightPos);

    if (rawT >= 1) {
      this.isSpinning = false;
      this.leftPos = this.leftTarget;
      this.rightPos = this.rightTarget;
      this._drawLeftReel(this.leftPos);
      this._drawRightReel(this.rightPos);

      if (this.result && this.result.aligned) {
        this.triggerMatchFlash();
        this.sound.playTopSlotHit();
      }
      const cb = this.onComplete;
      this.onComplete = null;
      if (cb) cb(this.result);
    }
  }
}
