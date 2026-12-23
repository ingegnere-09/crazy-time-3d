/**
 * Crazy Time Giant 64-Segment Wheel Bonus:
 * Psychedelic 64-segment wheel rendered on high-DPI canvas,
 * 3 selectable flappers (Verde, Blu, Giallo), DOUBLE/TRIPLE upgrades + re-spins!
 * Mathematical guarantee: result matches EXACTLY the segment under the chosen flapper.
 */
import {
  CRAZY_TIME_WHEEL_BASE,
  CT_SEGMENT_COLORS,
  CT_FLAPPERS,
  MAX_CRAZY_TIME_MULT,
} from '../game/constants.js';

const NUM_SEGMENTS = 64;
const SEG_ANGLE = (Math.PI * 2) / NUM_SEGMENTS;

export class CrazyTimeWheelBonus {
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

      // Clone and apply Top Slot multiplier to all numeric segments
      let segments = CRAZY_TIME_WHEEL_BASE.map((v) =>
        typeof v === 'number' ? Math.min(MAX_CRAZY_TIME_MULT, v * topSlotMult) : v
      );

      let selectedFlapperIdx = 1; // default Blue (center)
      let isSpinning = false;
      let wheelAngle = 0; // radians clockwise rotation applied to wheel canvas drawing
      let doubleChain = 0;
      let flapperKicks = [0, 0, 0];

      this.root.classList.add('active');
      this.root.innerHTML = `
        <div class="bonus-stage bonus-crazytime">
          <div class="bonus-header">
            <div class="bonus-badge ct-badge">CRAZY TIME</div>
            ${topSlotMult > 1 ? `<div class="bonus-topslot-pill">TOP SLOT ×${topSlotMult}</div>` : ''}
            ${spectator ? `<div class="spectator-pill">Modalità Spettatore</div>` : `<div class="bonus-stake-pill">Puntata: ${betAmount}€</div>`}
            ${spectator ? `<button class="btn-skip" id="ct-skip">Salta ✕</button>` : ''}
          </div>

          <div class="ct-flapper-picker" id="ct-picker">
            ${CT_FLAPPERS.map(
              (f, idx) => `
                <button class="ct-flapper-btn ${idx === selectedFlapperIdx ? 'selected' : ''}" data-idx="${idx}" style="--fcolor:${f.color}; --fdark:${f.dark}" ${spectator ? 'disabled' : ''}>
                  <span class="ct-flap-dot"></span> ${f.name.toUpperCase()}
                </button>
              `
            ).join('')}
          </div>

          <div class="ct-wheel-wrap">
            <canvas id="ct-canvas" width="660" height="660"></canvas>
          </div>

          <div class="bonus-status" id="ct-status">
            ${spectator ? 'Scelta automatica e giro in corso...' : 'Scegli un flapper (Verde, Blu o Giallo) e gira la ruota gigante!'}
          </div>

          <div class="bonus-actions">
            <button class="bonus-cta ct-cta" id="ct-spin" ${spectator ? 'disabled' : ''}>
              🎡 GIRA LA RUOTA GIGANTE
            </button>
          </div>
        </div>
      `;

      const canvas = this.root.querySelector('#ct-canvas');
      const ctx = canvas.getContext('2d');
      const statusEl = this.root.querySelector('#ct-status');
      const spinBtn = this.root.querySelector('#ct-spin');
      const skipBtn = this.root.querySelector('#ct-skip');
      const flapperBtns = [...this.root.querySelectorAll('.ct-flapper-btn')];

      if (skipBtn) {
        skipBtn.addEventListener('click', () => {
          this.sound.playClick();
          done(0);
        });
      }

      flapperBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (isSpinning || spectator) return;
          this.sound.playClick();
          selectedFlapperIdx = Number(btn.dataset.idx);
          flapperBtns.forEach((b, bi) => b.classList.toggle('selected', bi === selectedFlapperIdx));
        });
      });

      const cx = canvas.width / 2;
      const cy = canvas.height / 2 + 18;
      const R = 290;

      // Helper: which segment index is currently under a flapper at clockwise offsetDeg from 12 o'clock?
      const getSegmentUnderFlapper = (angleRad, offsetDeg) => {
        const offsetRad = (offsetDeg * Math.PI) / 180;
        const twoPi = Math.PI * 2;
        // Wheel rotates clockwise by angleRad; so canvas angle at flapper is (offsetRad - angleRad) relative to -PI/2
        const rel = (((offsetRad - angleRad) % twoPi) + twoPi) % twoPi;
        return Math.floor(rel / SEG_ANGLE) % NUM_SEGMENTS;
      };

      const drawWheel = (elapsed = 0) => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Glowing carnival outer aura
        const aura = ctx.createRadialGradient(cx, cy, R * 0.88, cx, cy, R + 32);
        aura.addColorStop(0, 'rgba(255, 215, 0, 0.5)');
        aura.addColorStop(1, 'rgba(255, 0, 128, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx, cy, R + 32, 0, Math.PI * 2);
        ctx.fill();

        // Draw spinning 64 segments
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(wheelAngle);

        for (let i = 0; i < NUM_SEGMENTS; i++) {
          const val = segments[i];
          const a0 = -Math.PI / 2 + i * SEG_ANGLE;
          const a1 = a0 + SEG_ANGLE;
          const aMid = (a0 + a1) / 2;

          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, R, a0, a1);
          ctx.closePath();

          if (val === 'DOUBLE') {
            ctx.fillStyle = '#0891b2';
          } else if (val === 'TRIPLE') {
            ctx.fillStyle = '#dc2626';
          } else {
            // Color scale based on base value
            const base = CRAZY_TIME_WHEEL_BASE[i];
            ctx.fillStyle = CT_SEGMENT_COLORS[base] || '#7c3aed';
          }
          ctx.fill();

          ctx.strokeStyle = 'rgba(255, 232, 130, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Radial label
          ctx.save();
          ctx.rotate(aMid);
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          const text = typeof val === 'number' ? `${val}x` : val;
          ctx.font =
            val === 'DOUBLE' || val === 'TRIPLE'
              ? '900 13px "Montserrat", sans-serif'
              : text.length > 4
                ? '900 12px "Montserrat", sans-serif'
                : '900 15px "Montserrat", sans-serif';
          ctx.fillStyle = val === 'DOUBLE' ? '#a5f3fc' : val === 'TRIPLE' ? '#fef08a' : '#ffffff';
          ctx.strokeStyle = 'rgba(0,0,0,0.65)';
          ctx.lineWidth = 3;
          ctx.strokeText(text, R - 16, 0);
          ctx.fillText(text, R - 16, 0);
          ctx.restore();
        }

        // Pegs around rim
        for (let i = 0; i < NUM_SEGMENTS; i++) {
          const a = -Math.PI / 2 + i * SEG_ANGLE;
          const px = Math.cos(a) * (R - 2);
          const py = Math.sin(a) * (R - 2);
          ctx.beginPath();
          ctx.arc(px, py, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = '#fffbeb';
          ctx.fill();
        }

        ctx.restore();

        // Outer golden rim & chasing bulbs
        ctx.beginPath();
        ctx.arc(cx, cy, R + 5, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffd700';
        ctx.lineWidth = 12;
        ctx.stroke();

        for (let i = 0; i < 32; i++) {
          const a = (i / 32) * Math.PI * 2;
          const bx = cx + Math.cos(a) * (R + 6);
          const by = cy + Math.sin(a) * (R + 6);
          const bright = Math.sin(elapsed * 8 - i * 0.7) > 0.2;
          ctx.beginPath();
          ctx.arc(bx, by, bright ? 4.5 : 3.2, 0, Math.PI * 2);
          ctx.fillStyle = bright ? '#fff59d' : '#ff4d94';
          ctx.fill();
        }

        // Center hub logo
        const hg = ctx.createRadialGradient(cx, cy - 10, 6, cx, cy, 56);
        hg.addColorStop(0, '#ff3545');
        hg.addColorStop(1, '#6b060e');
        ctx.beginPath();
        ctx.arc(cx, cy, 54, 0, Math.PI * 2);
        ctx.fillStyle = hg;
        ctx.fill();
        ctx.strokeStyle = '#ffd700';
        ctx.lineWidth = 6;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '900 18px "Montserrat", sans-serif';
        ctx.fillStyle = '#ffe57f';
        ctx.fillText('CRAZY', cx, cy - 10);
        ctx.fillStyle = '#ffffff';
        ctx.fillText('TIME', cx, cy + 12);

        // Draw 3 Flappers (Green, Blue, Yellow)
        CT_FLAPPERS.forEach((f, idx) => {
          const isChosen = idx === selectedFlapperIdx;
          const rad = (f.offsetDeg * Math.PI) / 180;
          const fx = cx + Math.sin(rad) * (R + 8);
          const fy = cy - Math.cos(rad) * (R + 8);

          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(rad - flapperKicks[idx]);

          if (isChosen) {
            ctx.shadowColor = f.color;
            ctx.shadowBlur = 18;
          }

          ctx.beginPath();
          ctx.moveTo(isChosen ? -15 : -11, -12);
          ctx.lineTo(isChosen ? 15 : 11, -12);
          ctx.lineTo(0, isChosen ? 38 : 28);
          ctx.closePath();
          ctx.fillStyle = f.color;
          ctx.fill();
          ctx.lineWidth = isChosen ? 3.5 : 2;
          ctx.strokeStyle = isChosen ? '#ffffff' : '#fef08a';
          ctx.stroke();

          ctx.restore();

          // Decay kick
          flapperKicks[idx] *= 0.82;
        });
      };

      const startSpin = () => {
        if (isSpinning || finished) return;
        isSpinning = true;
        spinBtn.disabled = true;
        flapperBtns.forEach((b) => (b.disabled = true));
        this.sound.playSpinStart();

        const chosenFlapper = CT_FLAPPERS[selectedFlapperIdx];
        statusEl.textContent = `Flapper ${chosenFlapper.name} attivo! In attesa del verdetto...`;

        // Spin clockwise 4-5 revolutions + random landing wedge
        const startAngle = wheelAngle;
        const targetExtra = (4 + Math.random() * 1.5) * Math.PI * 2;
        const targetAngle = startAngle + targetExtra;
        const duration = 5600;
        const startTime = performance.now();
        let lastPeg = Math.floor(startAngle / SEG_ANGLE);

        const step = (now) => {
          if (finished) return;
          const t = Math.min(1, (now - startTime) / duration);
          const eased = 1 - Math.pow(1 - t, 3.6);
          wheelAngle = startAngle + (targetAngle - startAngle) * eased;

          const peg = Math.floor(wheelAngle / SEG_ANGLE);
          if (peg !== lastPeg) {
            const speedNorm = Math.max(0.05, 1 - t);
            this.sound.playPegTick(speedNorm);
            flapperKicks = [0.38, 0.38, 0.38];
            lastPeg = peg;
          }

          drawWheel(now / 1000);

          if (t < 1) {
            this.rafId = requestAnimationFrame(step);
          } else {
            isSpinning = false;
            const hitIdx = getSegmentUnderFlapper(wheelAngle, chosenFlapper.offsetDeg);
            const result = segments[hitIdx];

            if (result === 'DOUBLE' || result === 'TRIPLE') {
              const factor = result === 'DOUBLE' ? 2 : 3;
              doubleChain++;
              this.sound.playPowerUp();
              statusEl.innerHTML = `<span class="rescue-flash">🎆 ${result}! Tutti i premi ×${factor}! Nuovo giro!</span>`;

              this.timer = setTimeout(() => {
                segments = segments.map((v) =>
                  typeof v === 'number' ? Math.min(MAX_CRAZY_TIME_MULT, v * factor) : v
                );
                // Prevent endless chains after 4 upgrades
                if (doubleChain >= 4) {
                  segments[hitIdx] = MAX_CRAZY_TIME_MULT;
                }
                drawWheel(performance.now() / 1000);
                startSpin();
              }, 1700);
            } else {
              this.sound.playWinFanfare(result >= 50);
              statusEl.innerHTML = `Il flapper <strong>${chosenFlapper.name}</strong> si ferma su <strong class="gold-text">${result}x</strong>!`;
              this.timer = setTimeout(() => done(result), spectator ? 1400 : 2200);
            }
          }
        };

        this.rafId = requestAnimationFrame(step);
      };

      spinBtn.addEventListener('click', startSpin);

      // Gentle idle bulb animation loop
      const idleLoop = (now) => {
        if (finished || isSpinning) return;
        drawWheel(now / 1000);
        this.rafId = requestAnimationFrame(idleLoop);
      };
      this.rafId = requestAnimationFrame(idleLoop);

      if (spectator) {
        selectedFlapperIdx = Math.floor(Math.random() * 3);
        flapperBtns.forEach((b, bi) => b.classList.toggle('selected', bi === selectedFlapperIdx));
        this.timer = setTimeout(startSpin, 800);
      }
    });
  }
}
