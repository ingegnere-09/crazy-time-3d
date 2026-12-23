/**
 * Pachinko Interactive Bonus:
 * Glowing magenta/violet vertical wall with 16 rows of staggered metallic pegs,
 * 16 bottom slots including 1-2 DOUBLE slots, real 2D bouncing puck physics,
 * synchronized "plink" sounds, selectable drop zone, and automatic DOUBLE re-drops.
 */
import { generatePachinkoSlots } from '../game/rng.js';
import { MAX_PACHINKO_MULT } from '../game/constants.js';

const NUM_ROWS = 16;
const NUM_SLOTS = 16;

export class PachinkoBonus {
  constructor(soundEngine, overlayRoot) {
    this.sound = soundEngine;
    this.root = overlayRoot;
    this.rafId = null;
    this.timer = null;
  }

  start({ topSlotMult = 1, spectator = false, betAmount = 0 }) {
    return new Promise((resolve) => {
      let finished = false;
      const done = (mult) => {
        if (finished) return;
        finished = true;
        if (this.rafId) cancelAnimationFrame(this.rafId);
        if (this.timer) clearTimeout(this.timer);
        this.root.innerHTML = '';
        this.root.classList.remove('active');
        resolve(mult);
      };

      let slots = generatePachinkoSlots(topSlotMult);
      let dropLane = 7; // 0..15
      let isDropping = false;
      let doubleCount = 0;

      this.root.classList.add('active');
      this.root.innerHTML = `
        <div class="bonus-stage bonus-pachinko">
          <div class="bonus-header">
            <div class="bonus-badge pa-badge">PACHINKO</div>
            ${topSlotMult > 1 ? `<div class="bonus-topslot-pill">TOP SLOT ×${topSlotMult}</div>` : ''}
            ${spectator ? `<div class="spectator-pill">Modalità Spettatore</div>` : `<div class="bonus-stake-pill">Puntata: ${betAmount}€</div>`}
            ${spectator ? `<button class="btn-skip" id="pa-skip">Salta ✕</button>` : ''}
          </div>

          <div class="pa-board-wrap">
            <canvas id="pa-canvas" width="900" height="580"></canvas>
          </div>

          <div class="bonus-status" id="pa-status">
            ${spectator ? 'Lancio automatico del disco...' : 'Scegli la zona di lancio in alto o premi il pulsante!'}
          </div>

          <div class="bonus-actions">
            <button class="bonus-cta pa-cta" id="pa-drop" ${spectator ? 'disabled' : ''}>
              🔮 LASCIA CADERE IL DISCO
            </button>
          </div>
        </div>
      `;

      const canvas = this.root.querySelector('#pa-canvas');
      const ctx = canvas.getContext('2d');
      const statusEl = this.root.querySelector('#pa-status');
      const dropBtn = this.root.querySelector('#pa-drop');
      const skipBtn = this.root.querySelector('#pa-skip');

      if (skipBtn) {
        skipBtn.addEventListener('click', () => {
          this.sound.playClick();
          done(0);
        });
      }

      const W = canvas.width;
      const H = canvas.height;
      const padX = 48;
      const boardW = W - padX * 2;
      const slotW = boardW / NUM_SLOTS;
      const topZoneY = 58;
      const pegStartY = 104;
      const slotTopY = 508;
      const pegSpacingY = (slotTopY - pegStartY - 18) / (NUM_ROWS - 1);
      const pegRadius = 5.5;
      const puckRadius = 11.5;

      // Build 16 staggered rows of pegs
      const pegs = [];
      for (let r = 0; r < NUM_ROWS; r++) {
        const isOdd = r % 2 === 1;
        const count = isOdd ? NUM_SLOTS : NUM_SLOTS + 1;
        const y = pegStartY + r * pegSpacingY;
        for (let c = 0; c < count; c++) {
          const x = padX + (isOdd ? (c + 0.5) * slotW : c * slotW);
          pegs.push({ x, y, flash: 0 });
        }
      }

      // Puck state
      let puck = null;
      let trail = [];
      let winnerSlotIdx = -1;
      let lastHitSound = 0;
      let stuckCheckAt = 0;
      let stuckCheckPos = null;
      let antiJamCount = 0;

      // Choose drop lane via canvas hover/click
      const updateLaneFromEvent = (e) => {
        if (isDropping || spectator) return;
        const rect = canvas.getBoundingClientRect();
        const scaleX = W / rect.width;
        const mx = (e.clientX - rect.left) * scaleX;
        const lane = Math.floor((mx - padX) / slotW);
        dropLane = Math.max(0, Math.min(NUM_SLOTS - 1, lane));
      };
      canvas.addEventListener('pointermove', updateLaneFromEvent);
      canvas.addEventListener('pointerdown', (e) => {
        if (isDropping || spectator) return;
        updateLaneFromEvent(e);
        this.sound.playClick();
      });

      const drawBoard = () => {
        // Rich glowing purple/magenta studio wall
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#2e0642');
        bg.addColorStop(0.5, '#6a0f78');
        bg.addColorStop(1, '#3b0750');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // Side neon bars
        ctx.fillStyle = '#e879f9';
        ctx.shadowColor = '#e879f9';
        ctx.shadowBlur = 14;
        ctx.fillRect(padX - 14, topZoneY, 8, slotTopY - topZoneY + 56);
        ctx.fillRect(W - padX + 6, topZoneY, 8, slotTopY - topZoneY + 56);
        ctx.shadowBlur = 0;

        // Top drop zone indicator rail
        ctx.fillStyle = 'rgba(20, 4, 34, 0.7)';
        ctx.fillRect(padX, 16, boardW, topZoneY - 18);

        for (let i = 0; i < NUM_SLOTS; i++) {
          const sx = padX + i * slotW;
          const isSelected = i === dropLane && !isDropping;
          ctx.fillStyle = isSelected ? 'rgba(250, 204, 21, 0.35)' : 'rgba(255, 255, 255, 0.04)';
          ctx.fillRect(sx + 1, 18, slotW - 2, topZoneY - 22);
          if (isSelected) {
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(sx + 2, 19, slotW - 4, topZoneY - 24);
            // Down arrow
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.moveTo(sx + slotW / 2 - 8, 28);
            ctx.lineTo(sx + slotW / 2 + 8, 28);
            ctx.lineTo(sx + slotW / 2, 42);
            ctx.closePath();
            ctx.fill();
          }
        }

        // Bottom 16 multiplier slots
        for (let i = 0; i < NUM_SLOTS; i++) {
          const sx = padX + i * slotW;
          const slot = slots[i];
          const isWin = i === winnerSlotIdx;

          if (slot.type === 'DOUBLE') {
            const dg = ctx.createLinearGradient(sx, slotTopY, sx, H - 14);
            dg.addColorStop(0, isWin ? '#fef08a' : '#06b6d4');
            dg.addColorStop(1, isWin ? '#eab308' : '#0e7490');
            ctx.fillStyle = dg;
          } else {
            const sg = ctx.createLinearGradient(sx, slotTopY, sx, H - 14);
            if (isWin) {
              sg.addColorStop(0, '#fde047');
              sg.addColorStop(1, '#f97316');
            } else if (slot.value >= 100) {
              sg.addColorStop(0, '#f59e0b');
              sg.addColorStop(1, '#9a3412');
            } else if (slot.value >= 25) {
              sg.addColorStop(0, '#ec4899');
              sg.addColorStop(1, '#831843');
            } else {
              sg.addColorStop(0, '#9333ea');
              sg.addColorStop(1, '#4c1d95');
            }
            ctx.fillStyle = sg;
          }

          ctx.fillRect(sx + 2, slotTopY, slotW - 4, H - slotTopY - 14);
          ctx.strokeStyle = isWin ? '#ffffff' : 'rgba(255, 224, 130, 0.55)';
          ctx.lineWidth = isWin ? 3.5 : 1.5;
          ctx.strokeRect(sx + 2, slotTopY, slotW - 4, H - slotTopY - 14);

          // Label text
          ctx.save();
          ctx.fillStyle = isWin ? '#1f0b2e' : '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const midX = sx + slotW / 2;
          const midY = (slotTopY + H - 14) / 2;
          if (slot.type === 'DOUBLE') {
            ctx.font = '900 12px "Montserrat", sans-serif';
            ctx.fillText('DBL', midX, midY);
          } else {
            const txt = `${slot.value}x`;
            ctx.font = txt.length > 4 ? '900 11px "Montserrat", sans-serif' : '900 15px "Montserrat", sans-serif';
            ctx.fillText(txt, midX, midY);
          }
          ctx.restore();
        }

        // Pegs with flash halo
        for (const peg of pegs) {
          if (peg.flash > 0) {
            ctx.beginPath();
            ctx.arc(peg.x, peg.y, pegRadius + 8 * peg.flash, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(254, 240, 138, ${peg.flash * 0.65})`;
            ctx.fill();
            peg.flash = Math.max(0, peg.flash - 0.08);
          }
          ctx.beginPath();
          ctx.arc(peg.x, peg.y, pegRadius, 0, Math.PI * 2);
          ctx.fillStyle = peg.flash > 0.2 ? '#fff7aa' : '#f8fafc';
          ctx.fill();
          ctx.strokeStyle = '#d946ef';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        // Glowing trail
        if (trail.length > 1) {
          for (let i = 0; i < trail.length; i++) {
            const alpha = (i / trail.length) * 0.45;
            ctx.beginPath();
            ctx.arc(trail[i].x, trail[i].y, puckRadius * (0.4 + 0.55 * (i / trail.length)), 0, Math.PI * 2);
            ctx.fillStyle = `rgba(254, 240, 138, ${alpha})`;
            ctx.fill();
          }
        }

        // Glowing falling puck
        if (puck) {
          ctx.save();
          ctx.shadowColor = '#fde047';
          ctx.shadowBlur = 18;
          const pg = ctx.createRadialGradient(puck.x - 3, puck.y - 3, 2, puck.x, puck.y, puckRadius);
          pg.addColorStop(0, '#ffffff');
          pg.addColorStop(0.55, '#fde047');
          pg.addColorStop(1, '#f59e0b');
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.arc(puck.x, puck.y, puckRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#fffbeb';
          ctx.stroke();
          ctx.restore();
        }
      };

      const launchPuck = () => {
        if (isDropping || finished) return;
        isDropping = true;
        winnerSlotIdx = -1;
        dropBtn.disabled = true;
        statusEl.textContent = doubleCount > 0
          ? '⚡ DOUBLE attivo! Il disco cade di nuovo!'
          : 'Il disco rimbalza verso il moltiplicatore...';

        const startX = padX + (dropLane + 0.5) * slotW + (Math.random() - 0.5) * 8;
        puck = {
          x: startX,
          y: topZoneY + 8,
          vx: (Math.random() - 0.5) * 55,
          vy: 45,
        };
        stuckCheckAt = 0;
        stuckCheckPos = null;
        antiJamCount = 0;
        trail = [];
        this.sound.playClick();
      };

      let lastTime = performance.now();
      const loop = (now) => {
        if (finished) return;
        const dt = Math.min(0.03, (now - lastTime) / 1000);
        lastTime = now;

        if (puck) {
          // Pegs can occasionally trap the puck in an almost-static gap. Detect
          // lack of progress periodically and apply a strong lateral/downward
          // impulse instead of allowing the bonus to stall indefinitely.
          if (!stuckCheckAt) {
            stuckCheckAt = now;
            stuckCheckPos = { x: puck.x, y: puck.y };
          } else if (now - stuckCheckAt >= 500) {
            const moved = stuckCheckPos
              ? Math.hypot(puck.x - stuckCheckPos.x, puck.y - stuckCheckPos.y)
              : Infinity;
            if (moved < 28 && puck.y < slotTopY) {
              antiJamCount++;
              const direction = puck.vx >= 0 ? 1 : -1;
              puck.vx = direction * (antiJamCount >= 2 ? 320 : 190) + (Math.random() - 0.5) * 70;
              puck.vy = Math.max(puck.vy, 260);
            } else {
              antiJamCount = 0;
            }
            stuckCheckAt = now;
            stuckCheckPos = { x: puck.x, y: puck.y };
          }

          // Sub-steps for rock-solid peg collision physics
          const subSteps = 3;
          const subDt = dt / subSteps;

          for (let s = 0; s < subSteps; s++) {
            puck.vy += 860 * subDt; // gravity
            puck.vx *= 0.996;
            puck.x += puck.vx * subDt;
            puck.y += puck.vy * subDt;

            // Side wall bounces
            if (puck.x < padX + puckRadius) {
              puck.x = padX + puckRadius;
              puck.vx = Math.abs(puck.vx) * 0.65 + 28;
            } else if (puck.x > W - padX - puckRadius) {
              puck.x = W - padX - puckRadius;
              puck.vx = -Math.abs(puck.vx) * 0.65 - 28;
            }

            // Peg collisions
            const minDist = puckRadius + pegRadius;
            for (const peg of pegs) {
              const dx = puck.x - peg.x;
              const dy = puck.y - peg.y;
              const distSq = dx * dx + dy * dy;
              if (distSq < minDist * minDist && distSq > 0.0001) {
                const dist = Math.sqrt(distSq);
                const nx = dx / dist;
                const ny = dy / dist;
                // Push outside
                puck.x = peg.x + nx * (minDist + 0.4);
                puck.y = peg.y + ny * (minDist + 0.4);

                const dot = puck.vx * nx + puck.vy * ny;
                if (dot < 0) {
                  const restitution = 0.48;
                  puck.vx = puck.vx - (1 + restitution) * dot * nx;
                  puck.vy = puck.vy - (1 + restitution) * dot * ny;
                  // Natural nudge off dead center so it never balances on top of a peg
                  puck.vx += (Math.random() - 0.5) * 65;
                  if (Math.abs(puck.vx) < 18) puck.vx += Math.random() < 0.5 ? -28 : 28;
                }

                peg.flash = 1.0;
                if (now - lastHitSound > 36) {
                  lastHitSound = now;
                  this.sound.playPlink(Math.min(1, Math.hypot(puck.vx, puck.vy) / 360));
                }
              }
            }
          }

          trail.push({ x: puck.x, y: puck.y });
          if (trail.length > 14) trail.shift();

          // Check slot landing
          if (puck.y >= slotTopY + 14) {
            const rawIdx = Math.floor((puck.x - padX) / slotW);
            winnerSlotIdx = Math.max(0, Math.min(NUM_SLOTS - 1, rawIdx));
            const landed = slots[winnerSlotIdx];
            puck = null;
            trail = [];

            if (landed.type === 'DOUBLE') {
              doubleCount++;
              this.sound.playPowerUp();
              statusEl.innerHTML = `<span class="rescue-flash">🔥 DOUBLE! Tutti i moltiplicatori raddoppiano!</span>`;
              this.timer = setTimeout(() => {
                // Double all numeric slots (cap safely at MAX_PACHINKO_MULT)
                slots = slots.map((s) =>
                  s.type === 'mult'
                    ? { ...s, value: Math.min(MAX_PACHINKO_MULT, s.value * 2) }
                    : s
                );
                // If hit cap across the board, keep one double removed after 4 doubles to avoid infinite loops
                if (doubleCount >= 4) {
                  slots[winnerSlotIdx] = { type: 'mult', value: MAX_PACHINKO_MULT };
                }
                isDropping = false;
                winnerSlotIdx = -1;
                dropLane = Math.floor(Math.random() * NUM_SLOTS);
                launchPuck();
              }, 1450);
            } else {
              this.sound.playWinFanfare(landed.value >= 25);
              statusEl.innerHTML = `Atterrato nello slot <strong class="gold-text">${landed.value}x</strong>!`;
              this.timer = setTimeout(() => done(landed.value), spectator ? 1400 : 2100);
            }
          }
        }

        drawBoard();
        this.rafId = requestAnimationFrame(loop);
      };

      dropBtn.addEventListener('click', launchPuck);
      drawBoard();
      this.rafId = requestAnimationFrame(loop);

      if (spectator) {
        dropLane = Math.floor(Math.random() * NUM_SLOTS);
        this.timer = setTimeout(launchPuck, 700);
      }
    });
  }
}
