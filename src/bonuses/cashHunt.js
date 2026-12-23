/**
 * Cash Hunt Interactive Bonus:
 * 12x9 carnival shooting gallery (108 symbols).
 * Flow: Reveal multipliers -> Hide behind icons & shuffle -> 10s aim & fire crosshair ->
 * Explosion + chosen reveal -> Full board reveal!
 */
import { CASH_HUNT_ICONS } from '../game/constants.js';
import { generateCashHuntGrid, pickRandom, shuffle } from '../game/rng.js';

const COLS = 12;
const ROWS = 9;
const TOTAL = COLS * ROWS; // 108

export class CashHuntBonus {
  constructor(soundEngine, overlayRoot) {
    this.sound = soundEngine;
    this.root = overlayRoot;
    this.timers = [];
  }

  _clearTimers() {
    for (const t of this.timers) clearTimeout(t);
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
  }

  start({ topSlotMult = 1, spectator = false, betAmount = 0 }) {
    return new Promise((resolve) => {
      let finished = false;
      const done = (mult) => {
        if (finished) return;
        finished = true;
        this._clearTimers();
        this.root.innerHTML = '';
        this.root.classList.remove('active');
        resolve(mult);
      };

      const multipliers = generateCashHuntGrid(topSlotMult);
      // Assign balanced playful carnival icons
      const icons = [];
      for (let i = 0; i < TOTAL; i++) {
        icons.push(CASH_HUNT_ICONS[i % CASH_HUNT_ICONS.length]);
      }
      const shuffledIcons = shuffle(icons);

      this.root.classList.add('active');
      this.root.innerHTML = `
        <div class="bonus-stage bonus-cashhunt">
          <div class="bonus-header">
            <div class="bonus-badge ch-badge">CASH HUNT</div>
            ${topSlotMult > 1 ? `<div class="bonus-topslot-pill">TOP SLOT ×${topSlotMult}</div>` : ''}
            <div class="ch-timer-pill" id="ch-timer">⏱ 10s</div>
            ${spectator ? `<div class="spectator-pill">Modalità Spettatore</div>` : `<div class="bonus-stake-pill">Puntata: ${betAmount}€</div>`}
            ${spectator ? `<button class="btn-skip" id="ch-skip">Salta ✕</button>` : ''}
          </div>

          <div class="ch-grid-wrap" id="ch-grid-wrap">
            <div class="ch-grid" id="ch-grid"></div>
            <div class="ch-reticle" id="ch-reticle">
              <div class="ch-reticle-ring"></div>
              <div class="ch-reticle-cross-h"></div>
              <div class="ch-reticle-cross-v"></div>
              <div class="ch-reticle-dot"></div>
            </div>
          </div>

          <div class="bonus-status" id="ch-status">
            Memorizza i moltiplicatori più alti!
          </div>
        </div>
      `;

      const gridWrap = this.root.querySelector('#ch-grid-wrap');
      const gridEl = this.root.querySelector('#ch-grid');
      const reticleEl = this.root.querySelector('#ch-reticle');
      const timerEl = this.root.querySelector('#ch-timer');
      const statusEl = this.root.querySelector('#ch-status');
      const skipBtn = this.root.querySelector('#ch-skip');

      if (skipBtn) {
        skipBtn.addEventListener('click', () => {
          this.sound.playClick();
          done(0);
        });
      }

      // Build 108 cells
      const cells = [];
      for (let i = 0; i < TOTAL; i++) {
        const cell = document.createElement('button');
        cell.className = 'ch-cell showing-mult';
        cell.type = 'button';
        const val = multipliers[i];
        const tier = val >= 50 * topSlotMult ? 'high' : val >= 20 * topSlotMult ? 'mid' : 'low';
        cell.dataset.index = String(i);
        cell.innerHTML = `
          <span class="ch-mult ch-${tier}">${val}x</span>
          <span class="ch-icon" style="text-shadow: 0 0 8px ${shuffledIcons[i].color}">${shuffledIcons[i].emoji}</span>
        `;
        gridEl.appendChild(cell);
        cells.push(cell);
      }

      let canShoot = false;
      let hasShot = false;
      let countdownId = null;

      // Reticle mouse tracking
      const moveReticle = (e) => {
        if (!canShoot || hasShot) return;
        const rect = gridWrap.getBoundingClientRect();
        const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
        const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
        reticleEl.style.left = `${x}px`;
        reticleEl.style.top = `${y}px`;
        reticleEl.style.opacity = '1';
      };
      gridWrap.addEventListener('pointermove', moveReticle);
      gridWrap.addEventListener('pointerleave', () => {
        if (!hasShot) reticleEl.style.opacity = '0';
      });

      const fireAtCell = (idx) => {
        if (hasShot || finished) return;
        hasShot = true;
        canShoot = false;
        if (countdownId) clearInterval(countdownId);

        const targetCell = cells[idx];
        const wonMult = multipliers[idx];

        // Move reticle to chosen cell for explosion feel
        const wrapRect = gridWrap.getBoundingClientRect();
        const cellRect = targetCell.getBoundingClientRect();
        reticleEl.style.left = `${cellRect.left - wrapRect.left + cellRect.width / 2}px`;
        reticleEl.style.top = `${cellRect.top - wrapRect.top + cellRect.height / 2}px`;
        reticleEl.style.opacity = '1';
        reticleEl.classList.add('firing');

        this.sound.playCannon();
        targetCell.classList.add('chosen-target', 'explode');
        targetCell.classList.remove('covered');
        targetCell.classList.add('showing-mult');

        statusEl.innerHTML = `💥 BOOM! Hai trovato <strong class="gold-text">${wonMult}x</strong>!`;

        // Reveal the rest of the grid swiftly after a brief dramatic beat
        const tReveal = setTimeout(() => {
          this.sound.playWinFanfare(wonMult >= 25);
          reticleEl.style.opacity = '0';
          cells.forEach((c, ci) => {
            if (ci !== idx) {
              c.classList.remove('covered');
              c.classList.add('showing-mult', 'dimmed');
            }
          });
        }, 700);
        this.timers.push(tReveal);

        const tEnd = setTimeout(() => done(wonMult), spectator ? 1850 : 2850);
        this.timers.push(tEnd);
      };

      cells.forEach((cell, idx) => {
        cell.addEventListener('click', () => {
          if (!canShoot || spectator) return;
          fireAtCell(idx);
        });
      });

      // Step 1: Show multipliers for 2s -> Cover behind icons
      const tCover = setTimeout(() => {
        this.sound.playClick();
        cells.forEach((c) => {
          c.classList.remove('showing-mult');
          c.classList.add('covered');
        });
        statusEl.textContent = '🔀 Mescolamento in corso...';

        // Step 2: Animated shuffle visual
        gridEl.classList.add('shuffling');
        const tShuffle = setTimeout(() => {
          gridEl.classList.remove('shuffling');
          // Randomize icons order visually & shuffle multipliers behind them
          const newIcons = shuffle(shuffledIcons);
          const newMults = shuffle(multipliers);
          for (let i = 0; i < TOTAL; i++) {
            multipliers[i] = newMults[i];
            const val = multipliers[i];
            const tier = val >= 50 * topSlotMult ? 'high' : val >= 20 * topSlotMult ? 'mid' : 'low';
            cells[i].innerHTML = `
              <span class="ch-mult ch-${tier}">${val}x</span>
              <span class="ch-icon" style="text-shadow: 0 0 8px ${newIcons[i].color}">${newIcons[i].emoji}</span>
            `;
          }

          // Step 3: Open fire! 10s countdown
          canShoot = true;
          gridWrap.classList.add('aim-mode');
          statusEl.textContent = spectator
            ? 'Selezione automatica del bersaglio...'
            : '🎯 Prendi la mira e clicca un simbolo per sparare!';

          let timeLeft = 10;
          timerEl.textContent = `⏱ ${timeLeft}s`;
          countdownId = setInterval(() => {
            timeLeft--;
            timerEl.textContent = `⏱ ${Math.max(0, timeLeft)}s`;
            if (timeLeft <= 3 && timeLeft > 0) {
              timerEl.classList.add('urgent');
              this.sound.playSlotTick();
            }
            if (timeLeft <= 0) {
              clearInterval(countdownId);
              if (!hasShot) {
                fireAtCell(Math.floor(Math.random() * TOTAL));
              }
            }
          }, 1000);
          this.timers.push(countdownId);

          if (spectator) {
            const tAuto = setTimeout(() => {
              fireAtCell(Math.floor(Math.random() * TOTAL));
            }, 900);
            this.timers.push(tAuto);
          }
        }, 1250);
        this.timers.push(tShuffle);
      }, 2000);
      this.timers.push(tCover);
    });
  }
}
