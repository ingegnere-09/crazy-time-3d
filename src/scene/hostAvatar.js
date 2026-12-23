/**
 * Refined, human-proportioned stylized 3D TV game-show presenter/avatar.
 * Sculpted anatomical silhouette (broad shoulders, tapered waist, neck, articulated
 * shoulder -> elbow -> wrist -> hand chains, expressive face & swept hair) with
 * smoothly blended animations:
 *   - idle: breathing, subtle weight shift, natural head gaze
 *   - spin: anticipation -> decisive wheel push with torso twist -> smooth recovery
 *   - watching: attentive head/gaze tracking upper flapper during spin
 *   - suspense: leaned-in anticipation in the final seconds of the wheel spin
 *   - excite: energetic Top Slot reaction
 *   - celebrate: dynamic dual-arm cheer & lively bounce on wins/bonuses
 */
import * as THREE from 'three';

function damp(current, target, speed, dt) {
  return current + (target - current) * (1 - Math.exp(-speed * dt));
}

export class HostAvatar {
  constructor() {
    this.group = new THREE.Group();
    this.animMode = 'idle';
    this.animTimer = 0;
    this.spinElapsed = 0;

    this.hipsGroup = null;
    this.spineGroup = null;
    this.neckGroup = null;
    this.headGroup = null;

    this.leftLegPivot = null;
    this.rightLegPivot = null;

    this.leftShoulderPivot = null;
    this.leftElbowPivot = null;
    this.leftWristPivot = null;

    this.rightShoulderPivot = null;
    this.rightElbowPivot = null;
    this.rightWristPivot = null;

    this._build();
  }

  _build() {
    const jacketMat = new THREE.MeshStandardMaterial({
      color: 0xa10c28,
      roughness: 0.42,
      metalness: 0.14,
    });
    const jacketTrimMat = new THREE.MeshStandardMaterial({
      color: 0x6e0619,
      roughness: 0.5,
      metalness: 0.12,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffc63d,
      metalness: 0.9,
      roughness: 0.18,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: 0x120f1e,
      roughness: 0.52,
      metalness: 0.12,
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color: 0x0b0912,
      roughness: 0.22,
      metalness: 0.35,
    });
    const shirtMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.46,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xebb992,
      roughness: 0.48,
      metalness: 0.04,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x261710,
      roughness: 0.4,
      metalness: 0.18,
    });

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.84, 0.98, 0.24, 36),
      new THREE.MeshStandardMaterial({ color: 0x1b0826, metalness: 0.72, roughness: 0.25 })
    );
    ped.position.y = 0.12;
    this.group.add(ped);

    const pedRing = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.042, 14, 42), goldMat);
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.24;
    this.group.add(pedRing);

    const baseY = 0.24;

    this.hipsGroup = new THREE.Group();
    this.hipsGroup.position.set(0, baseY + 1.24, 0);
    this.group.add(this.hipsGroup);

    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.27, 0.26, 20), pantsMat);
    this.hipsGroup.add(pelvis);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.305, 0.065, 20), shoeMat);
    belt.position.y = 0.11;
    this.hipsGroup.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.04), goldMat);
    buckle.position.set(0, 0.11, 0.295);
    this.hipsGroup.add(buckle);

    const buildLeg = (side) => {
      const legPivot = new THREE.Group();
      legPivot.position.set(side * 0.16, -0.06, 0);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.42, 8, 14), pantsMat);
      thigh.position.y = -0.28;
      legPivot.add(thigh);

      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.098, 0.44, 8, 14), pantsMat);
      shin.position.y = -0.76;
      legPivot.add(shin);

      const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.19, 8, 12), shoeMat);
      shoe.rotation.x = Math.PI / 2;
      shoe.position.set(0, -1.08, 0.09);
      shoe.scale.set(1.0, 1.0, 0.72);
      legPivot.add(shoe);

      return legPivot;
    };

    this.leftLegPivot = buildLeg(-1);
    this.rightLegPivot = buildLeg(1);
    this.hipsGroup.add(this.leftLegPivot);
    this.hipsGroup.add(this.rightLegPivot);

    // Upper body / spine
    this.spineGroup = new THREE.Group();
    this.spineGroup.position.set(0, 0.14, 0);
    this.hipsGroup.add(this.spineGroup);

    const lowerTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.48, 22), jacketMat);
    lowerTorso.position.y = 0.24;
    lowerTorso.scale.set(1.04, 1, 0.78);
    this.spineGroup.add(lowerTorso);

    const upperChest = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.56, 24), jacketMat);
    upperChest.position.y = 0.72;
    upperChest.scale.set(1.12, 1, 0.74);
    this.spineGroup.add(upperChest);

    const shoulderBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.64, 10, 16), jacketMat);
    shoulderBridge.rotation.z = Math.PI / 2;
    shoulderBridge.position.set(0, 0.96, 0);
    shoulderBridge.scale.set(0.95, 1, 0.92);
    this.spineGroup.add(shoulderBridge);

    const flare = new THREE.Mesh(
      new THREE.CylinderGeometry(0.30, 0.36, 0.22, 22, 1, false, 0.35, Math.PI * 2 - 0.7),
      jacketTrimMat
    );
    flare.position.y = -0.02;
    flare.scale.set(1.05, 1, 0.8);
    flare.rotation.y = Math.PI;
    this.spineGroup.add(flare);

    const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.54, 0.08), shirtMat);
    shirt.position.set(0, 0.72, 0.285);
    this.spineGroup.add(shirt);

    const lapelGeo = new THREE.BoxGeometry(0.095, 0.6, 0.055);
    const lapelL = new THREE.Mesh(lapelGeo, goldMat);
    lapelL.position.set(-0.155, 0.72, 0.305);
    lapelL.rotation.z = -0.24;
    lapelL.rotation.y = -0.18;
    this.spineGroup.add(lapelL);

    const lapelR = new THREE.Mesh(lapelGeo, goldMat);
    lapelR.position.set(0.155, 0.72, 0.305);
    lapelR.rotation.z = 0.24;
    lapelR.rotation.y = 0.18;
    this.spineGroup.add(lapelR);

    const pocketSq = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.02), goldMat);
    pocketSq.position.set(0.24, 0.74, 0.31);
    pocketSq.rotation.z = 0.15;
    this.spineGroup.add(pocketSq);

    for (const by of [0.34, 0.2]) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), goldMat);
      btn.position.set(0, by, 0.285);
      this.spineGroup.add(btn);
    }

    const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), goldMat);
    bowCenter.position.set(0, 0.96, 0.335);
    this.spineGroup.add(bowCenter);

    const bowWingGeo = new THREE.ConeGeometry(0.068, 0.13, 8);
    const bowL = new THREE.Mesh(bowWingGeo, goldMat);
    bowL.position.set(-0.07, 0.96, 0.33);
    bowL.rotation.z = -Math.PI / 2;
    this.spineGroup.add(bowL);

    const bowR = new THREE.Mesh(bowWingGeo, goldMat);
    bowR.position.set(0.07, 0.96, 0.33);
    bowR.rotation.z = Math.PI / 2;
    this.spineGroup.add(bowR);

    // Neck & refined sculpted head
    this.neckGroup = new THREE.Group();
    this.neckGroup.position.set(0, 1.07, 0);
    this.spineGroup.add(this.neckGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.22, 16), skinMat);
    neck.position.y = 0.08;
    this.neckGroup.add(neck);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.38, 0.01);
    this.neckGroup.add(this.headGroup);

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.265, 26, 26), skinMat);
    cranium.scale.set(0.92, 1.08, 0.96);
    cranium.position.y = 0.05;
    this.headGroup.add(cranium);

    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.195, 20, 16), skinMat);
    jaw.scale.set(0.92, 0.85, 0.9);
    jaw.position.set(0, -0.1, 0.045);
    this.headGroup.add(jaw);

    const earGeo = new THREE.SphereGeometry(0.055, 10, 10);
    const earL = new THREE.Mesh(earGeo, skinMat);
    earL.position.set(-0.245, 0.02, -0.01);
    earL.scale.set(0.55, 1.15, 0.75);
    this.headGroup.add(earL);

    const earR = new THREE.Mesh(earGeo, skinMat);
    earR.position.set(0.245, 0.02, -0.01);
    earR.scale.set(0.55, 1.15, 0.75);
    this.headGroup.add(earR);

    const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.065, 6, 8), skinMat);
    nose.position.set(0, -0.01, 0.255);
    nose.rotation.x = -0.22;
    this.headGroup.add(nose);

    const scleraMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const irisMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    for (const side of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.088, 0.055, 0.215);

      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), scleraMat);
      sclera.scale.set(1.1, 0.82, 0.65);
      eyeGroup.add(sclera);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 10), irisMat);
      iris.position.set(0, 0, 0.018);
      eyeGroup.add(iris);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), glintMat);
      glint.position.set(0.008, 0.008, 0.032);
      eyeGroup.add(glint);

      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.062, 4, 6), hairMat);
      brow.rotation.z = Math.PI / 2 - side * 0.1;
      brow.position.set(0, 0.056, 0.012);
      eyeGroup.add(brow);

      this.headGroup.add(eyeGroup);
    }

    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.072, 0.014, 8, 18, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    smile.position.set(0, -0.095, 0.22);
    smile.rotation.z = Math.PI;
    this.headGroup.add(smile);

    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    hairCap.position.set(0, 0.085, -0.02);
    hairCap.scale.set(0.95, 1.05, 1.02);
    hairCap.rotation.x = -0.28;
    this.headGroup.add(hairCap);

    const quiff = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 14), hairMat);
    quiff.position.set(0, 0.26, 0.11);
    quiff.scale.set(1.25, 0.58, 1.1);
    quiff.rotation.x = 0.22;
    this.headGroup.add(quiff);

    for (const side of [-1, 1]) {
      const sideburn = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.08), hairMat);
      sideburn.position.set(side * 0.23, 0.07, 0.06);
      this.headGroup.add(sideburn);
    }

    const buildHand = (side) => {
      const hand = new THREE.Group();
      const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.06, 6, 10), skinMat);
      palm.position.y = -0.06;
      palm.scale.set(0.9, 1.0, 0.65);
      hand.add(palm);

      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.055, 5, 8), skinMat);
      thumb.position.set(side * -0.055, -0.055, 0.025);
      thumb.rotation.z = side * 0.55;
      hand.add(thumb);
      return hand;
    };

    // LEFT ARM (spins wheel)
    this.leftShoulderPivot = new THREE.Group();
    this.leftShoulderPivot.position.set(-0.46, 0.94, 0);
    this.spineGroup.add(this.leftShoulderPivot);

    const lUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.36, 8, 14), jacketMat);
    lUpper.position.y = -0.22;
    this.leftShoulderPivot.add(lUpper);

    this.leftElbowPivot = new THREE.Group();
    this.leftElbowPivot.position.set(0, -0.46, 0);
    this.leftShoulderPivot.add(this.leftElbowPivot);

    const lFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.084, 0.34, 8, 14), jacketMat);
    lFore.position.y = -0.2;
    this.leftElbowPivot.add(lFore);

    const lCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.072, 0.055, 14), shirtMat);
    lCuff.position.y = -0.39;
    this.leftElbowPivot.add(lCuff);

    this.leftWristPivot = new THREE.Group();
    this.leftWristPivot.position.set(0, -0.43, 0);
    this.leftElbowPivot.add(this.leftWristPivot);
    this.leftWristPivot.add(buildHand(-1));

    // RIGHT ARM (holds microphone)
    this.rightShoulderPivot = new THREE.Group();
    this.rightShoulderPivot.position.set(0.46, 0.94, 0);
    this.spineGroup.add(this.rightShoulderPivot);

    const rUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.36, 8, 14), jacketMat);
    rUpper.position.y = -0.22;
    this.rightShoulderPivot.add(rUpper);

    this.rightElbowPivot = new THREE.Group();
    this.rightElbowPivot.position.set(0, -0.46, 0);
    this.rightShoulderPivot.add(this.rightElbowPivot);

    const rFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.084, 0.34, 8, 14), jacketMat);
    rFore.position.y = -0.2;
    this.rightElbowPivot.add(rFore);

    const rCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.072, 0.055, 14), shirtMat);
    rCuff.position.y = -0.39;
    this.rightElbowPivot.add(rCuff);

    this.rightWristPivot = new THREE.Group();
    this.rightWristPivot.position.set(0, -0.43, 0);
    this.rightElbowPivot.add(this.rightWristPivot);
    this.rightWristPivot.add(buildHand(1));

    const micGroup = new THREE.Group();
    micGroup.position.set(0.02, -0.07, 0.06);
    micGroup.rotation.x = 1.25;
    micGroup.rotation.z = -0.15;

    const micHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.024, 0.3, 12),
      new THREE.MeshStandardMaterial({ color: 0x1a1a24, metalness: 0.7, roughness: 0.25 })
    );
    micGroup.add(micHandle);

    const micCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.031, 0.05, 12), goldMat);
    micCollar.position.y = 0.14;
    micGroup.add(micCollar);

    const micHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xffe066, metalness: 0.94, roughness: 0.22 })
    );
    micHead.position.y = 0.2;
    micGroup.add(micHead);

    this.rightWristPivot.add(micGroup);

    // Il presentatore riposa leggermente ruotato verso il centro della ruota.
    this.defaultRotationY = -Math.PI / 6;
    this.group.rotation.y = this.defaultRotationY;
  }

  triggerSpinGesture() {
    this.animMode = 'spin';
    this.animTimer = 0;
    this.spinElapsed = 0;
  }

  finishSpinGesture() {
    if (this.animMode === 'spin') {
      this.animMode = 'idle';
      this.animTimer = 0;
    }
  }

  setWatchingWheel(isSuspense = false) {
    if (this.animMode === 'spin' || this.animMode === 'celebrate' || this.animMode === 'excite') {
      return;
    }
    this.animMode = isSuspense ? 'suspense' : 'watching';
    this.animTimer = 0.25;
  }

  triggerCelebrate() {
    if (this.animMode === 'walk') {
      this.pendingPostWalkAnimation = 'celebrate';
      this.pendingPostWalkTimer = 3.2;
      return;
    }
    this.animMode = 'celebrate';
    this.animTimer = 3.2;
  }

  triggerExcite() {
    if (this.animMode === 'walk') {
      this.pendingPostWalkAnimation = 'excite';
      this.pendingPostWalkTimer = 1.9;
      return;
    }
    this.animMode = 'excite';
    this.animTimer = 1.9;
  }

  startBonusWalk(target, duration = 1.75) {
    this.walkStart = this.group.position.clone();
    this.walkTarget = target.clone();
    const dx = target.x - this.group.position.x;
    const dz = target.z - this.group.position.z;
    this.group.rotation.y = Math.atan2(dx, dz);
    this.walkElapsed = 0;
    this.walkDuration = duration;
    this.animMode = 'walk';
    this.animTimer = 0;
  }

  returnToWheel(position, duration = 1.7) {
    this.startBonusWalk(position, duration);
  }

  update(dt, elapsed) {
    // The spin gesture owns its complete timing. Do not let the generic timer
    // switch it to idle mid-pose and create an unintended recovery spin.
    if (this.animMode !== 'spin' && this.animTimer > 0) {
      this.animTimer -= dt;
      if (this.animTimer <= 0) {
        this.animMode = 'idle';
      }
    }

    let targetHipY = 0.24 + 1.24 + Math.sin(elapsed * 2.1) * 0.02;
    let targetHipX = Math.sin(elapsed * 0.9) * 0.04;
    let targetSpineY = 0;
    let targetSpineX = Math.sin(elapsed * 2.1) * 0.02;
    let targetSpineZ = Math.sin(elapsed * 0.9) * -0.025;

    let targetHeadY = Math.sin(elapsed * 0.8) * 0.14;
    let targetHeadX = Math.sin(elapsed * 1.4) * 0.03;
    let targetHeadZ = 0;

    let lShZ = -0.14, lShX = 0.08 + Math.sin(elapsed * 1.6) * 0.04;
    let lElX = -0.22, lElZ = 0.0;
    let lWrZ = 0.0;

    let rShZ = 0.18, rShX = -0.28 + Math.sin(elapsed * 1.7) * 0.03;
    let rElX = -1.05, rElZ = -0.12;
    let rWrZ = 0.0;

    let blendSpeed = 7.5;

    if (this.animMode === 'walk') {
      blendSpeed = 11;
      this.walkElapsed += dt;
      const t = Math.min(1, this.walkElapsed / this.walkDuration);
      const smooth = t * t * (3 - 2 * t);
      this.group.position.lerpVectors(this.walkStart, this.walkTarget, smooth);
      const stride = Math.sin(elapsed * 11);
      targetHipY = 0.24 + 1.24 + Math.abs(stride) * 0.035;
      targetSpineZ = stride * 0.025;
      lShZ = -0.16 - stride * 0.38;
      rShZ = 0.18 + stride * 0.38;
      lElX = -0.35 - stride * 0.18;
      rElX = -0.35 + stride * 0.18;
      targetHeadY = -0.08;
      if (t >= 1) {
        this.group.rotation.y = this.defaultRotationY ?? -Math.PI / 6;
        if (this.pendingPostWalkAnimation) {
          this.animMode = this.pendingPostWalkAnimation;
          this.animTimer = this.pendingPostWalkTimer || 0;
          this.pendingPostWalkAnimation = null;
          this.pendingPostWalkTimer = 0;
        } else {
          this.animMode = 'idle';
        }
      }
    } else if (this.animMode === 'spin') {
      this.spinElapsed += dt;
      const p = Math.min(1, this.spinElapsed / 2.2);
      blendSpeed = 10.5;
      if (this.spinElapsed >= 2.2) this.animMode = 'idle';

      if (p < 0.22) {
        // Reach above/over the wheel.
        const k = p / 0.22;
        const s = k * k * (3 - 2 * k);
        targetSpineY = -0.10 * s;
        targetHeadY = -0.30 * s;
        lShZ = -0.14 - 1.35 * s;
        lShX = -0.85 * s;
        lElX = -0.85 + 0.25 * s;
      } else if (p < 0.42) {
        // Grip and pull the wheel back (1/24 turn), keeping the hand raised.
        const k = (p - 0.22) / 0.20;
        const s = k * k * (3 - 2 * k);
        targetSpineY = -0.10 - 0.18 * s;
        targetHeadY = -0.30 - 0.18 * s;
        lShZ = -1.49 - 0.18 * s;
        lShX = -0.85 + 0.15 * s;
        lElX = -0.60 - 0.18 * s;
      } else if (p < 0.62) {
        // Release and lower the hand as the clockwise launch begins.
        const k = (p - 0.42) / 0.20;
        const s = k * k * (3 - 2 * k);
        targetSpineY = -0.28 + 0.18 * s;
        targetHeadY = -0.48 + 0.23 * s;
        lShZ = -1.67 + 1.10 * s;
        lShX = -0.70 + 0.78 * s;
        lElX = -0.78 + 0.56 * s;
        lWrZ = 0.10 * s;
      } else {
        // Bring the hand smoothly back to its starting/rest position.
        const k = (p - 0.62) / 0.38;
        const s = k * k * (3 - 2 * k);
        targetSpineY = -0.10 * (1 - s);
        targetHeadY = -0.25 * (1 - s);
        lShZ = -0.57 + 0.43 * s;
        lShX = 0.08 * s;
        lElX = -0.22;
        lWrZ = 0.10 * (1 - s);
      }
    } else if (this.animMode === 'watching') {
      blendSpeed = 5.5;
      targetSpineY = -0.16;
      targetSpineX = 0.03;
      targetHeadY = -0.38 + Math.sin(elapsed * 2.2) * 0.04;
      targetHeadX = -0.26;
      lShZ = -0.22;
      lShX = -0.14;
      lElX = -0.45;
      rShZ = 0.24;
      rShX = -0.34;
      rElX = -1.1;
    } else if (this.animMode === 'suspense') {
      blendSpeed = 8.0;
      const tension = Math.sin(elapsed * 10) * 0.025;
      targetHipY = 0.24 + 1.24 + Math.abs(Math.sin(elapsed * 4.5)) * 0.025;
      targetSpineY = -0.24;
      targetSpineX = 0.14 + tension;
      targetHeadY = -0.42;
      targetHeadX = -0.34;
      lShZ = -0.68 + tension * 2;
      lShX = -0.48;
      lElX = -0.95;
      rShZ = 0.34;
      rShX = -0.52;
      rElX = -1.25;
    } else if (this.animMode === 'excite') {
      blendSpeed = 10.5;
      targetHipY = 0.24 + 1.24 + Math.abs(Math.sin(elapsed * 7.5)) * 0.07;
      targetSpineY = -0.12 + Math.sin(elapsed * 6) * 0.08;
      targetHeadX = -0.22;
      targetHeadY = -0.22;
      lShZ = -1.85 + Math.sin(elapsed * 11) * 0.22;
      lShX = -0.25;
      lElX = -0.35;
      rShZ = 0.72 + Math.cos(elapsed * 11) * 0.16;
      rShX = -0.65;
      rElX = -0.95;
    } else if (this.animMode === 'celebrate') {
      blendSpeed = 11.0;
      const hop = Math.abs(Math.sin(elapsed * 8.2));
      targetHipY = 0.24 + 1.24 + hop * 0.14;
      targetSpineY = Math.sin(elapsed * 4.2) * 0.16;
      targetSpineZ = Math.sin(elapsed * 6.5) * 0.07;
      targetHeadY = Math.sin(elapsed * 5.0) * 0.18;
      targetHeadX = -0.08;
      lShZ = -2.42 + Math.sin(elapsed * 10) * 0.22;
      lShX = -0.15;
      lElX = -0.32 + Math.cos(elapsed * 10) * 0.18;
      rShZ = 2.38 + Math.cos(elapsed * 10) * 0.22;
      rShX = -0.12;
      rElX = -0.35 + Math.sin(elapsed * 10) * 0.16;
    }

    this.hipsGroup.position.y = damp(this.hipsGroup.position.y, targetHipY, blendSpeed, dt);
    this.hipsGroup.position.x = damp(this.hipsGroup.position.x, targetHipX, blendSpeed, dt);

    this.spineGroup.rotation.y = damp(this.spineGroup.rotation.y, targetSpineY, blendSpeed, dt);
    this.spineGroup.rotation.x = damp(this.spineGroup.rotation.x, targetSpineX, blendSpeed, dt);
    this.spineGroup.rotation.z = damp(this.spineGroup.rotation.z, targetSpineZ, blendSpeed, dt);

    this.headGroup.rotation.y = damp(this.headGroup.rotation.y, targetHeadY, blendSpeed * 0.9, dt);
    this.headGroup.rotation.x = damp(this.headGroup.rotation.x, targetHeadX, blendSpeed * 0.9, dt);
    this.headGroup.rotation.z = damp(this.headGroup.rotation.z, targetHeadZ, blendSpeed * 0.9, dt);

    this.leftShoulderPivot.rotation.z = damp(this.leftShoulderPivot.rotation.z, lShZ, blendSpeed, dt);
    this.leftShoulderPivot.rotation.x = damp(this.leftShoulderPivot.rotation.x, lShX, blendSpeed, dt);
    this.leftElbowPivot.rotation.x = damp(this.leftElbowPivot.rotation.x, lElX, blendSpeed, dt);
    this.leftElbowPivot.rotation.z = damp(this.leftElbowPivot.rotation.z, lElZ, blendSpeed, dt);
    this.leftWristPivot.rotation.z = damp(this.leftWristPivot.rotation.z, lWrZ, blendSpeed, dt);

    this.rightShoulderPivot.rotation.z = damp(this.rightShoulderPivot.rotation.z, rShZ, blendSpeed, dt);
    this.rightShoulderPivot.rotation.x = damp(this.rightShoulderPivot.rotation.x, rShX, blendSpeed, dt);
    this.rightElbowPivot.rotation.x = damp(this.rightElbowPivot.rotation.x, rElX, blendSpeed, dt);
    this.rightElbowPivot.rotation.z = damp(this.rightElbowPivot.rotation.z, rElZ, blendSpeed, dt);
    this.rightWristPivot.rotation.z = damp(this.rightWristPivot.rotation.z, rWrZ, blendSpeed, dt);

    let legLift = this.animMode === 'celebrate' ? Math.max(0, Math.sin(elapsed * 8.2)) * 0.08 : 0;
    if (this.animMode === 'walk') {
      const stride = Math.sin(elapsed * 11);
      this.leftLegPivot.rotation.x = damp(this.leftLegPivot.rotation.x, stride * 0.62, 12, dt);
      this.rightLegPivot.rotation.x = damp(this.rightLegPivot.rotation.x, -stride * 0.62, 12, dt);
    } else {
      this.leftLegPivot.rotation.x = damp(this.leftLegPivot.rotation.x, -legLift, 10, dt);
      this.rightLegPivot.rotation.x = damp(this.rightLegPivot.rotation.x, -legLift * 0.7, 10, dt);
    }
  }
}
