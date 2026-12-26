/**
 * Lightweight 3D physical bonus-zone sets arranged around the main Crazy Time wheel:
 *  - Right side (x=+8.9, z=-1.0): Real hinged red/gold CRAZY TIME door with LED frame,
 *    golden keyhole emblem, sign above, and glowing magical portal inside.
 *  - Far left (x=-13.2, z=0.0): COIN FLIP zone (outside initial camera frame) with
 *    red/blue neon backdrop, twin multiplier displays, and decorative pedestal coin.
 *  - Behind-left (x=-5.6, z=-4.9): CASH HUNT emerald carnival target wall.
 *  - Behind-right (x=+5.0, z=-4.9): PACHINKO magenta pegboard & bottom slots facade.
 *
 * Designed for steady 60 FPS: simple primitives, cached canvas signs, zero dynamic shadows.
 */
import * as THREE from 'three';

function createSignTexture(title, bgTop, bgBot, borderCol, textCol = '#fff8dc') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, bgTop);
  g.addColorStop(1, bgBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.font = '900 58px "Montserrat", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.strokeText(title, 256, 66);
  ctx.fillStyle = textCol;
  ctx.fillText(title, 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPortalTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const g = ctx.createRadialGradient(128, 256, 18, 128, 256, 260);
  g.addColorStop(0, '#fffde7');
  g.addColorStop(0.24, '#ffd54f');
  g.addColorStop(0.55, '#ec4899');
  g.addColorStop(0.82, '#7c3aed');
  g.addColorStop(1, '#1e0638');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);

  // Crisp radial burst rays inside portal
  ctx.save();
  ctx.translate(128, 256);
  for (let i = 0; i < 16; i++) {
    ctx.rotate((Math.PI * 2) / 16);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 250, 190, 0.35)' : 'rgba(56, 189, 248, 0.22)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-22, -300);
    ctx.lineTo(22, -300);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCashHuntWallTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, 384);
  g.addColorStop(0, '#0f7640');
  g.addColorStop(1, '#042f1a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 384);

  const colors = ['#facc15', '#f43f5e', '#38bdf8', '#fb923c', '#c084fc', '#34d399'];
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 8; c++) {
      const x = 44 + c * 60;
      const y = 44 + r * 58;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.roundRect(x - 22, y - 20, 44, 40, 8);
      ctx.fill();

      ctx.fillStyle = colors[(r * 3 + c) % colors.length];
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPachinkoWallTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, 420);
  g.addColorStop(0, '#3b0750');
  g.addColorStop(0.55, '#86198f');
  g.addColorStop(1, '#2e0642');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 420);

  // Decorative glowing peg grid
  for (let r = 0; r < 8; r++) {
    const isOdd = r % 2 === 1;
    const cols = isOdd ? 9 : 10;
    const y = 46 + r * 38;
    for (let c = 0; c < cols; c++) {
      const x = 36 + (isOdd ? c * 48 + 24 : c * 48);
      ctx.fillStyle = '#fdf4ff';
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Bottom glowing multiplier slots row
  const slotCols = ['#7e22ce', '#ec4899', '#06b6d4', '#f59e0b', '#ec4899', '#7e22ce', '#06b6d4', '#a855f7'];
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = slotCols[i];
    ctx.fillRect(28 + i * 57, 352, 52, 48);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.strokeRect(28 + i * 57, 352, 52, 48);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class BonusSets3D {
  constructor() {
    this.group = new THREE.Group();

    // Crazy Time Door state
    this.ctDoorPivot = null;
    this.ctPortalMat = null;
    this.ctDoorBulbs = [];
    this.ctDoorAngle = 0;
    this.ctDoorTarget = 0;
    this.ctPortalGlow = 0.45;
    this.ctPortalTargetGlow = 0.45;

    // Coin Flip decorative coin
    this.cfCoinMesh = null;

    this._buildCrazyTimeDoor();
    this._buildCoinFlipZone();
    this._buildCashHuntZone();
    this._buildPachinkoZone();
  }

  _buildCrazyTimeDoor() {
    const zone = new THREE.Group();
    zone.position.set(8.6, -3.56, -0.8);
    zone.rotation.y = -0.34;
    this.group.add(zone);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffc63d,
      metalness: 0.9,
      roughness: 0.2,
      emissive: 0x2a1500,
      emissiveIntensity: 0.16,
    });
    const redMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      metalness: 0.35,
      roughness: 0.32,
      emissive: 0x3b0505,
      emissiveIntensity: 0.22,
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x3b0710,
      metalness: 0.5,
      roughness: 0.35,
    });

    const doorW = 2.65;
    const doorH = 5.1;

    // Slight step / golden threshold carpet
    const step = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.16, 1.5), darkTrimMat);
    step.position.set(0, 0.08, 0.45);
    zone.add(step);

    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 2.2),
      new THREE.MeshBasicMaterial({ color: 0xb91c1c })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.015, 1.4);
    zone.add(rug);

    // Side backing wall around doorway
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x29072e,
      metalness: 0.4,
      roughness: 0.5,
    });
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.2, 0.4), wallMat);
    wallL.position.set(-doorW / 2 - 0.58, 3.1, -0.15);
    zone.add(wallL);

    const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.2, 0.4), wallMat);
    wallR.position.set(doorW / 2 + 0.58, 3.1, -0.15);
    zone.add(wallR);

    // Heavy golden doorway frame posts & lintel
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.32, doorH + 0.35, 0.48), goldMat);
    postL.position.set(-doorW / 2 - 0.16, doorH / 2 + 0.16, 0.05);
    zone.add(postL);

    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.32, doorH + 0.35, 0.48), goldMat);
    postR.position.set(doorW / 2 + 0.16, doorH / 2 + 0.16, 0.05);
    zone.add(postR);

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.72, 0.36, 0.52), goldMat);
    lintel.position.set(0, doorH + 0.28, 0.06);
    zone.add(lintel);

    // Decorative marquee sign "CRAZY TIME" above door
    const signTex = createSignTexture('CRAZY TIME', '#dc2626', '#7f1d1d', '#ffd54f', '#fff3a1');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 0.85),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    sign.position.set(0, doorH + 1.0, 0.24);
    zone.add(sign);

    // Glowing frame LED bulbs around doorway
    const bulbGeo = new THREE.SphereGeometry(0.068, 8, 8);
    for (let i = 0; i < 8; i++) {
      const y = 0.55 + (i / 7) * (doorH - 0.45);
      for (const x of [-doorW / 2 - 0.16, doorW / 2 + 0.16]) {
        const bMat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffd54f : 0xff5a96 });
        const b = new THREE.Mesh(bulbGeo, bMat);
        b.position.set(x, y, 0.32);
        zone.add(b);
        this.ctDoorBulbs.push(b);
      }
    }
    for (let i = 0; i < 7; i++) {
      const x = -doorW / 2 + (i / 6) * doorW;
      const bMat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xfff59d : 0xff4d94 });
      const b = new THREE.Mesh(bulbGeo, bMat);
      b.position.set(x, doorH + 0.28, 0.34);
      zone.add(b);
      this.ctDoorBulbs.push(b);
    }

    // Magical glowing interior portal behind door leaf
    this.ctPortalMat = new THREE.MeshBasicMaterial({
      map: createPortalTexture(),
      color: new THREE.Color(0xffffff).multiplyScalar(0.65),
    });
    const portal = new THREE.Mesh(new THREE.PlaneGeometry(doorW, doorH), this.ctPortalMat);
    portal.position.set(0, doorH / 2 + 0.12, -0.08);
    zone.add(portal);

    // HINGED 3D DOOR LEAF (pivots from right edge so it swings open outward invitingly)
    this.ctDoorPivot = new THREE.Group();
    this.ctDoorPivot.position.set(doorW / 2, 0.12, 0.12);
    zone.add(this.ctDoorPivot);

    const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.04, doorH - 0.04, 0.16), redMat);
    leaf.position.set(-doorW / 2, doorH / 2, 0);
    this.ctDoorPivot.add(leaf);

    // Ornate golden door panel frames wrapping dark recessed panels (zero Z-fighting)
    const trimTop = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.44, 1.98, 0.19), goldMat);
    trimTop.position.set(-doorW / 2, 3.65, 0);
    this.ctDoorPivot.add(trimTop);

    const panelTop = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.62, 1.78, 0.21), darkTrimMat);
    panelTop.position.set(-doorW / 2, 3.65, 0);
    this.ctDoorPivot.add(panelTop);

    const trimBot = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.44, 1.88, 0.19), goldMat);
    trimBot.position.set(-doorW / 2, 1.35, 0);
    this.ctDoorPivot.add(trimBot);

    const panelBot = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.62, 1.68, 0.21), darkTrimMat);
    panelBot.position.set(-doorW / 2, 1.35, 0);
    this.ctDoorPivot.add(panelBot);

    // Golden keyhole lock emblem & handle on left edge of door
    const lockPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 18), goldMat);
    lockPlate.rotation.x = Math.PI / 2;
    lockPlate.position.set(-doorW / 2, 2.55, 0.12);
    this.ctDoorPivot.add(lockPlate);

    const keyholeCircle = new THREE.Mesh(
      new THREE.CircleGeometry(0.08, 12),
      new THREE.MeshBasicMaterial({ color: 0x1a0308 })
    );
    keyholeCircle.position.set(-doorW / 2, 2.6, 0.165);
    this.ctDoorPivot.add(keyholeCircle);

    const keyholeSlot = new THREE.Mesh(
      new THREE.PlaneGeometry(0.065, 0.16),
      new THREE.MeshBasicMaterial({ color: 0x1a0308 })
    );
    keyholeSlot.position.set(-doorW / 2, 2.48, 0.165);
    this.ctDoorPivot.add(keyholeSlot);

    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), goldMat);
    knob.position.set(-doorW + 0.3, 2.35, 0.17);
    this.ctDoorPivot.add(knob);
  }

  _buildCoinFlipZone() {
    const zone = new THREE.Group();
    zone.position.set(-13.4, -3.56, 0.4);
    zone.rotation.y = 0.28;
    this.group.add(zone);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffc63d,
      metalness: 0.88,
      roughness: 0.22,
    });

    // Twin Red / Blue glowing backdrop wall
    const blueWall = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 5.4, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, emissive: 0x1e40af, emissiveIntensity: 0.42 })
    );
    blueWall.position.set(-1.3, 2.7, -1.2);
    zone.add(blueWall);

    const redWall = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 5.4, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.42 })
    );
    redWall.position.set(1.3, 2.7, -1.2);
    zone.add(redWall);

    // Top golden frame & marquee sign
    const signTex = createSignTexture('COIN FLIP', '#1d4ed8', '#dc2626', '#fde047');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 1.0),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    sign.position.set(0, 5.75, -0.95);
    zone.add(sign);

    // Decorative Coin Flip platform & gleaming pedestal coin
    const plat = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 2.0, 0.25, 28),
      new THREE.MeshStandardMaterial({ color: 0x1e1038, metalness: 0.7, roughness: 0.25 })
    );
    plat.position.set(0, 0.125, 0.6);
    zone.add(plat);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.35, 20), goldMat);
    ped.position.set(0, 0.9, 0.6);
    zone.add(ped);

    const coinGeo = new THREE.CylinderGeometry(0.92, 0.92, 0.16, 28);
    coinGeo.rotateX(Math.PI / 2);
    this.cfCoinMesh = new THREE.Mesh(coinGeo, [
      goldMat,
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d, emissiveIntensity: 0.3 }),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x1e3a8a, emissiveIntensity: 0.3 }),
    ]);
    this.cfCoinMesh.position.set(0, 2.55, 0.6);
    zone.add(this.cfCoinMesh);
  }

  _buildCashHuntZone() {
    const zone = new THREE.Group();
    zone.position.set(-5.6, -3.56, -4.7);
    zone.rotation.y = 0.2;
    this.group.add(zone);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffc63d,
      metalness: 0.85,
      roughness: 0.24,
    });

    // Raised emerald target gallery wall peeking behind left side of main wheel
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 4.3, 0.28),
      new THREE.MeshBasicMaterial({ map: createCashHuntWallTexture() })
    );
    wall.position.set(0, 4.15, 0);
    zone.add(wall);

    // Ornate golden frame bars
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.22, 0.36), goldMat);
    topBar.position.set(0, 6.32, 0.04);
    zone.add(topBar);

    const botBar = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.22, 0.36), goldMat);
    botBar.position.set(0, 1.98, 0.04);
    zone.add(botBar);

    const signTex = createSignTexture('CASH HUNT', '#15803d', '#052e16', '#fde047');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.7, 0.9),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    sign.position.set(0, 6.9, 0.2);
    zone.add(sign);
  }

  _buildPachinkoZone() {
    const zone = new THREE.Group();
    zone.position.set(4.8, -3.56, -4.7);
    zone.rotation.y = -0.2;
    this.group.add(zone);

    const neonMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xc026d3,
      emissiveIntensity: 0.65,
      roughness: 0.28,
    });

    // Raised magenta pegboard facade peeking behind right side of main wheel
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 4.8, 0.28),
      new THREE.MeshBasicMaterial({ map: createPachinkoWallTexture() })
    );
    wall.position.set(0, 4.4, 0);
    zone.add(wall);

    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.0, 0.36), neonMat);
    sideL.position.set(-2.68, 4.4, 0.05);
    zone.add(sideL);

    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.0, 0.36), neonMat);
    sideR.position.set(2.68, 4.4, 0.05);
    zone.add(sideR);

    const signTex = createSignTexture('PACHINKO', '#a21caf', '#4a044e', '#f9a8d4');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.7, 0.9),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    sign.position.set(0, 7.25, 0.2);
    zone.add(sign);
  }

  setDoorOpen(open) {
    this.ctDoorTarget = open ? 1.88 : 0; // swings outward smoothly revealing glowing portal
    this.ctPortalTargetGlow = open ? 1.38 : 0.62;
  }

  update(dt, elapsed) {
    // Smooth eased hinged door swing
    if (this.ctDoorPivot) {
      this.ctDoorAngle += (this.ctDoorTarget - this.ctDoorAngle) * (1 - Math.exp(-3.6 * dt));
      this.ctDoorPivot.rotation.y = this.ctDoorAngle;
    }

    // Dynamic glowing portal intensity
    if (this.ctPortalMat) {
      this.ctPortalGlow += (this.ctPortalTargetGlow - this.ctPortalGlow) * (1 - Math.exp(-4.0 * dt));
      const pulse = this.ctDoorTarget > 0.5 ? Math.sin(elapsed * 9) * 0.14 : Math.sin(elapsed * 2.4) * 0.04;
      this.ctPortalMat.color.setScalar(Math.max(0.4, this.ctPortalGlow + pulse));
    }

    // Door frame LED chase
    const doorSpeed = this.ctDoorTarget > 0.5 ? 16 : 3.2;
    for (let i = 0; i < this.ctDoorBulbs.length; i++) {
      const bright = Math.sin(elapsed * doorSpeed - i * 0.7) > 0.1;
      this.ctDoorBulbs[i].material.color.setHex(
        bright ? (this.ctDoorTarget > 0.5 ? 0xfff8b0 : 0xffd54f) : 0x991b1b
      );
    }

    // Gentle idle spin on Coin Flip decorative pedestal coin
    if (this.cfCoinMesh) {
      this.cfCoinMesh.rotation.y = elapsed * 1.45;
      this.cfCoinMesh.position.y = 2.55 + Math.sin(elapsed * 2.2) * 0.12;
    }
  }
}
