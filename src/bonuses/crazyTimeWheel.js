/**
 * Crazy Time Giant 64-Segment Wheel Bonus (Epic Show Edition):
 * - Psychedelic 64-segment wheel on fixed-size GPU-friendly canvas
 * - 3 spring-damper physical flappers (Verde, Blu, Giallo); selected pulses brightly,
 *   unselected dim smoothly
 * - Smooth GPU transform zoom-in toward the 3 flappers on final deceleration pegs
 * - DOUBLE / TRIPLE shockwave ring, background flash, giant upgrade badge & pop/flip
 *   number animation before re-spinning
 * - Finale rotating rays, count-up on multiplier + euro win, pooled confetti burst
 * - Full timer/rAF cleanup on finish or skip (AUTO-safe!)
 */
import {
  CRAZY_TIME_WHEEL_BASE,
  CT_SEGMENT_COLORS,
  CT_FLAPPERS,
  MAX_CRAZY_TIME_MULT,
} from '../game/constants.js';
import { formatEuro } from '../ui/hud.js';

const NUM_SEGMENTS = 64;
const SEG_ANGLE = (Math.PI * 2) / NUM_SEGMENTS;

export class CrazyTimeWheelBonus {
  constructor(soundEngine, overlayRoot, fx = null) {
    this.sound = soundEngine;
    this.root = overlayRoot;
    this.fx = fx;
    this.rafId = null;
    this.timers = [];
  }

  _schedule(fn, ms) {
    const id = setTimeout(() => {
      this.timers = this.timers.filter((t) => t !== id);
      fn();
    }, ms);
    this.timers.push(id);
    return id;
  }

  _clearAll() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    for (const id of this.timers) clearTimeout(id);
    this.timers = [];
  }

  start({ topSlotMult = 1, spectator = false, betAmount = 0 }) {
    return new Promise((resolve) => {
      let finished = false;
      const done = (mult) => {
        if (finished) return;
        finished = true;
        this._clearAll();
        this.root.innerHTML = '';
        this.root.classList.remove('active');
        resolve(mult);
      };

      let segments = CRAZY_TIME_WHEEL_BASE.map((v) =>
        typeof v === 'number' ? Math.min(MAX_CRAZY_TIME_MULT, v * topSlotMult) : v
      );

      let selectedFlapperIdx = 1; // Blue (center)
      let isSpinning = false;
      let wheelAngle = 0;
      let doubleChain = 0;
      let rimPulse = 0; // glows on final peg clicks
      let labelPopTimer = 0; // animates pop/flip scale on segment values after DOUBLE/TRIPLE

      // True spring-damper physics state for each of the 3 flappers
      const flapperAngles = [0, 0, 0];
      const flapperVels = [0, 0, 0];

      this.root.classList.add('active');
      this.root.innerHTML = `
        <div class="bonus-stage bonus-crazytime" id="ct-stage">
          <div class="ct-stage-flash" id="ct-flash"></div>

          <div class="bonus-header">
            <div class="bonus-badge ct-badge">CRAZY TIME</div>
            ${topSlotMult > 1 ? `<div class="bonus-topslot-pill">TOP SLOT ×${topSlotMult}</div>` : ''}
            ${spectator ? `<div class="spectator-pill">Modalità Spettatore</div>` : `<div class="bonus-stake-pill">Puntata: ${betAmount}€</div>`}
            ${spectator ? `<button class="btn-skip" id="ct-skip">Salta ✕</button>` : ''}
          </div>

          <div class="ct-flapper-picker" id="ct-picker">
            ${CT_FLAPPERS.map(
              (f, idx) => `
                <button class="ct-flapper-btn ${idx === selectedFlapperIdx ? 'selected' : 'dimmed'}" data-idx="${idx}" style="--fcolor:${f.color}; --fdark:${f.dark}" ${spectator ? 'disabled' : ''}>
                  <span class="ct-flap-dot"></span> ${f.name.toUpperCase()}
                </button>
              `
            ).join('')}
          </div>

          <div class="ct-wheel-viewport">
            <div class="ct-wheel-wrap" id="ct-wheel-wrap">
              <canvas id="ct-canvas" width="660" height="660"></canvas>
              <div class="ct-shockwave" id="ct-shockwave"></div>
            </div>
            <div class="ct-upgrade-banner" id="ct-upgrade-banner"></div>
            <div class="ct-finale-card" id="ct-finale-card">
              <div class="ct-finale-rays"></div>
              <div class="ct-finale-kicker">MOLTIPLICATORE FINALE</div>
              <div class="ct-finale-mult" id="ct-finale-mult">0x</div>
              ${!spectator ? `<div class="ct-finale-win" id="ct-finale-win">+0€</div>` : ''}
            </div>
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

      const stageEl = this.root.querySelector('#ct-stage');
      const flashEl = this.root.querySelector('#ct-flash');
      const wheelWrapEl = this.root.querySelector('#ct-wheel-wrap');
      const shockwaveEl = this.root.querySelector('#ct-shockwave');
      const upgradeBannerEl = this.root.querySelector('#ct-upgrade-banner');
      const finaleCardEl = this.root.querySelector('#ct-finale-card');
      const finaleMultEl = this.root.querySelector('#ct-finale-mult');
      const finaleWinEl = this.root.querySelector('#ct-finale-win');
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

      const updateFlapperButtons = () => {
        flapperBtns.forEach((b, bi) => {
          b.classList.toggle('selected', bi === selectedFlapperIdx);
          b.classList.toggle('dimmed', bi !== selectedFlapperIdx);
        });
      };

      flapperBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (isSpinning || spectator) return;
          this.sound.playClick();
          selectedFlapperIdx = Number(btn.dataset.idx);
          updateFlapperButtons();
        });
      });

      const cx = canvas.width / 2;
      const cy = canvas.height / 2 + 18;
      const R = 290;

      const getSegmentUnderFlapper = (angleRad, offsetDeg) => {
        const offsetRad = (offsetDeg * Math.PI) / 180;
        const twoPi = Math.PI * 2;
        const rel = (((offsetRad - angleRad) % twoPi) + twoPi) % twoPi;
        return Math.floor(rel / SEG_ANGLE) % NUM_SEGMENTS;
      };

      const stepFlappers = (dt) => {
        const k = 220;
        const damp = 12;
        for (let i = 0; i < 3; i++) {
          const acc = -k * flapperAngles[i] - damp * flapperVels[i];
          flapperVels[i] += acc * dt;
          flapperAngles[i] += flapperVels[i] * dt;
          if (flapperAngles[i] > 0.72) {
            flapperAngles[i] = 0.72;
            flapperVels[i] = 0;
          } else if (flapperAngles[i] < -0.24) {
            flapperAngles[i] = -0.24;
            flapperVels[i] = Math.abs(flapperVels[i]) * 0.25;
          }
          if (!isSpinning && Math.abs(flapperAngles[i]) < 0.002 && Math.abs(flapperVels[i]) < 0.01) {
            flapperAngles[i] = 0;
            flapperVels[i] = 0;
          }
        }
      };

      const drawWheel = (elapsed = 0, dt = 0.016) => {
        stepFlappers(dt);
        if (rimPulse > 0) rimPulse = Math.max(0, rimPulse - dt * 4.5);
        if (labelPopTimer > 0) labelPopTimer = Math.max(0, labelPopTimer - dt);

        const labelScale = labelPopTimer > 0
          ? 1 + Math.sin((labelPopTimer / 0.65) * Math.PI) * 0.55
          : 1;
        const flipScaleY = labelPopTimer > 0
          ? Math.abs(Math.cos((labelPopTimer / 0.65) * Math.PI * 2)) * 0.8 + 0.2
          : 1;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Glowing carnival outer aura (brightens on final peg clicks)
        const aura = ctx.createRadialGradient(cx, cy, R * 0.88, cx, cy, R + 34);
        aura.addColorStop(0, `rgba(255, 215, 0, ${0.42 + rimPulse * 0.42})`);
        aura.addColorStop(1, 'rgba(255, 0, 128, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx, cy, R + 34, 0, Math.PI * 2);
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
            const base = CRAZY_TIME_WHEEL_BASE[i];
            ctx.fillStyle = CT_SEGMENT_COLORS[base] || '#7c3aed';
          }
          ctx.fill();

          ctx.strokeStyle = 'rgba(255, 232, 130, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Radial label with animated pop/flip on DOUBLE/TRIPLE upgrade
          ctx.save();
          ctx.rotate(aMid);
          ctx.translate(R - 16, 0);
          if (typeof val === 'number' && labelPopTimer > 0) {
            ctx.scale(labelScale, flipScaleY * labelScale);
          }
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
          ctx.strokeStyle = 'rgba(0,0,0,0.72)';
          ctx.lineWidth = 3;
          ctx.strokeText(text, 0, 0);
          ctx.fillText(text, 0, 0);
          ctx.restore();
        }

        // Rim pegs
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
        ctx.strokeStyle = rimPulse > 0.25 ? '#fff6b0' : '#ffd700';
        ctx.lineWidth = 12 + rimPulse * 3;
        ctx.stroke();

        const bulbSpeed = isSpinning ? 15 : 6;
        for (let i = 0; i < 32; i++) {
          const a = (i / 32) * Math.PI * 2;
          const bx = cx + Math.cos(a) * (R + 6);
          const by = cy + Math.sin(a) * (R + 6);
          const bright = Math.sin(elapsed * bulbSpeed - i * 0.7) > 0.15;
          ctx.beginPath();
          ctx.arc(bx, by, bright ? 4.8 : 3.2, 0, Math.PI * 2);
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

        // 3 physical spring-animated flappers (selected glows & pulses; others dim)
        const pulseScale = 1 + Math.sin(elapsed * 9) * 0.08;
        CT_FLAPPERS.forEach((f, idx) => {
          const isChosen = idx === selectedFlapperIdx;
          const rad = (f.offsetDeg * Math.PI) / 180;
          const fx = cx + Math.sin(rad) * (R + 8);
          const fy = cy - Math.cos(rad) * (R + 8);

          ctx.save();
          ctx.globalAlpha = isChosen ? 1 : 0.42;
          ctx.translate(fx, fy);
          ctx.rotate(rad - flapperAngles[idx]);
          if (isChosen) ctx.scale(pulseScale, pulseScale);

          // Crisp ring halo behind chosen flapper (no expensive canvas shadowBlur)
          if (isChosen) {
            ctx.beginPath();
            ctx.arc(0, 8, 24, 0, Math.PI * 2);
            ctx.fillStyle = f.color + '44';
            ctx.fill();
          }

          ctx.beginPath();
          ctx.moveTo(isChosen ? -15 : -11, -12);
          ctx.lineTo(isChosen ? 15 : 11, -12);
          ctx.lineTo(0, isChosen ? 40 : 28);
          ctx.closePath();
          ctx.fillStyle = f.color;
          ctx.fill();
          ctx.lineWidth = isChosen ? 3.5 : 2;
          ctx.strokeStyle = isChosen ? '#ffffff' : '#fef08a';
          ctx.stroke();

          ctx.restore();
        });
      };

      const triggerUpgradeSpectacle = (label, factor) => {
        // Shockwave ring
        shockwaveEl.classList.remove('active');
        void shockwaveEl.offsetWidth;
        shockwaveEl.classList.add('active');

        // Background color flash
        flashEl.classList.remove('flash-active');
        void flashEl.offsetWidth;
        flashEl.classList.add('flash-active');

        // Giant central badge
        upgradeBannerEl.innerHTML = `
          <div class="ct-upg-kicker">${label}!</div>
          <div class="ct-upg-sub">TUTTI I VALORI ×${factor}!</div>
        `;
        upgradeBannerEl.classList.remove('show');
        void upgradeBannerEl.offsetWidth;
        upgradeBannerEl.classList.add('show');

        stageEl.classList.remove('shake');
        void stageEl.offsetWidth;
        stageEl.classList.add('shake');

        if (this.fx) this.fx.fireConfetti(60, 0.48);
      };

      const showFinaleCard = (finalMult) => {
        const totalWin = betAmount * (1 + finalMult);
        finaleCardEl.classList.add('show');
        if (this.fx) this.fx.fireConfetti(95, 0.44);

        const started = performance.now();
        const dur = 950;
        const countStep = (now) => {
          if (finished) return;
          const t = Math.min(1, (now - started) / dur);
          const eased = 1 - Math.pow(1 - t, 3);
          const curMult = Math.max(1, Math.round(finalMult * eased));
          finaleMultEl.textContent = `${curMult}x`;
          if (finaleWinEl) {
            finaleWinEl.textContent = `+${formatEuro(totalWin * eased)}`;
          }
          if (t < 1) {
            this.rafId = requestAnimationFrame(countStep);
          } else {
            finaleMultEl.textContent = `${finalMult}x`;
            if (finaleWinEl) finaleWinEl.textContent = `+${formatEuro(totalWin)}`;
          }
        };
        this.rafId = requestAnimationFrame(countStep);
      };

      const startSpin = () => {
        if (isSpinning || finished) return;
        isSpinning = true;
        spinBtn.disabled = true;
        flapperBtns.forEach((b) => (b.disabled = true));
        upgradeBannerEl.classList.remove('show');
        this.sound.playSpinStart();

        const chosenFlapper = CT_FLAPPERS[selectedFlapperIdx];
        statusEl.textContent = `Flapper ${chosenFlapper.name} attivo! In attesa del verdetto...`;

        const startAngle = wheelAngle;
        const targetExtra = (4.2 + Math.random() * 1.6) * Math.PI * 2;
        const targetAngle = startAngle + targetExtra;
        const duration = 5600;
        const startTime = performance.now();
        let lastFrameTime = startTime;
        let lastPeg = Math.floor(startAngle / SEG_ANGLE);

        const step = (now) => {
          if (finished) return;
          const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
          lastFrameTime = now;
          const t = Math.min(1, (now - startTime) / duration);
          const eased = 1 - Math.pow(1 - t, 3.8);
          wheelAngle = startAngle + (targetAngle - startAngle) * eased;

          // GPU transform zoom-in toward the 3 flappers during the final deceleration!
          if (t > 0.62) {
            const z = (t - 0.62) / 0.38;
            const ze = z * z * (3 - 2 * z);
            wheelWrapEl.style.transform = `translateY(${ze * 24}%) scale(${1 + ze * 0.42})`;
          } else {
            wheelWrapEl.style.transform = 'translateY(0%) scale(1)';
          }

          const peg = Math.floor(wheelAngle / SEG_ANGLE);
          if (peg !== lastPeg) {
            const speedNorm = Math.max(0.06, 1 - t);
            this.sound.playPegTick(speedNorm);
            // Physical spring kick on all 3 flappers
            for (let i = 0; i < 3; i++) {
              flapperAngles[i] = Math.min(0.68, flapperAngles[i] + 0.34 + speedNorm * 0.2);
              flapperVels[i] = Math.max(flapperVels[i], 3.8 + speedNorm * 4.5);
            }
            if (t > 0.62) rimPulse = 1.0;
            lastPeg = peg;
          }

          drawWheel(now / 1000, dt);

          if (t < 1) {
            this.rafId = requestAnimationFrame(step);
          } else {
            isSpinning = false;
            const hitIdx = getSegmentUnderFlapper(wheelAngle, chosenFlapper.offsetDeg);
            const result = segments[hitIdx];

            // Zoom smoothly back out before showing upgrade or finale
            wheelWrapEl.style.transform = 'translateY(0%) scale(1)';

            if (result === 'DOUBLE' || result === 'TRIPLE') {
              const factor = result === 'DOUBLE' ? 2 : 3;
              doubleChain++;
              this.sound.playPowerUp();
              statusEl.innerHTML = `<span class="rescue-flash">🎆 ${result}! Tutti i premi ×${factor}! Nuovo giro!</span>`;
              triggerUpgradeSpectacle(result, factor);

              // Update numbers with animated pop/flip mid-celebration
              this._schedule(() => {
                if (finished) return;
                segments = segments.map((v) =>
                  typeof v === 'number' ? Math.min(MAX_CRAZY_TIME_MULT, v * factor) : v
                );
                if (doubleChain >= 4) {
                  segments[hitIdx] = MAX_CRAZY_TIME_MULT;
                }
                labelPopTimer = 0.65;
                let popLast = performance.now();
                const popAnim = (pn) => {
                  if (finished || isSpinning || labelPopTimer <= 0) return;
                  const pdt = Math.min(0.05, (pn - popLast) / 1000);
                  popLast = pn;
                  drawWheel(pn / 1000, pdt);
                  this.rafId = requestAnimationFrame(popAnim);
                };
                this.rafId = requestAnimationFrame(popAnim);
              }, 750);

              this._schedule(() => {
                if (finished) return;
                startSpin();
              }, 1950);
            } else {
              this.sound.playWinFanfare(result >= 50);
              statusEl.innerHTML = `Il flapper <strong>${chosenFlapper.name}</strong> si ferma su <strong class="gold-text">${result}x</strong>!`;
              showFinaleCard(result);
              this._schedule(() => done(result), spectator ? 1700 : 2750);
            }
          }
        };

        this.rafId = requestAnimationFrame(step);
      };

      spinBtn.addEventListener('click', startSpin);

      // Gentle idle bulb animation loop
      let idleLast = performance.now();
      const idleLoop = (now) => {
        if (finished || isSpinning) return;
        const dt = Math.min(0.05, (now - idleLast) / 1000);
        idleLast = now;
        drawWheel(now / 1000, dt);
        this.rafId = requestAnimationFrame(idleLoop);
      };
      this.rafId = requestAnimationFrame(idleLoop);

      if (spectator) {
        selectedFlapperIdx = Math.floor(Math.random() * 3);
        updateFlapperButtons();
        this._schedule(startSpin, 800);
      }
    });
  }
}
