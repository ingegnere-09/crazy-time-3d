/**
 * Coin Flip Interactive Bonus:
 * 3D metallic dual-faced coin (Red / Blue), glowing multiplier boards,
 * dramatic flip physics & Rescue Flip mechanic.
 */
import { generateCoinFlipMultipliers } from '../game/rng.js';

export class CoinFlipBonus {
  constructor(soundEngine, overlayRoot) {
    this.sound = soundEngine;
    this.root = overlayRoot;
    this.active = false;
    this.cleanupTimer = null;
  }

  start({ topSlotMult = 1, spectator = false, betAmount = 0 }) {
    return new Promise((resolve) => {
      this.active = true;
      let finished = false;
      const done = (multiplier) => {
        if (finished) return;
        finished = true;
        this.active = false;
        if (this.cleanupTimer) clearTimeout(this.cleanupTimer);
        this.root.innerHTML = '';
        this.root.classList.remove('active');
        resolve(multiplier);
      };

      let mults = generateCoinFlipMultipliers(topSlotMult, false);
      let isRescueDone = false;

      this.root.classList.add('active');
      this.root.innerHTML = `
        <div class="bonus-stage bonus-coinflip">
          <div class="bonus-header">
            <div class="bonus-badge cf-badge">COIN FLIP</div>
            ${topSlotMult > 1 ? `<div class="bonus-topslot-pill">TOP SLOT ×${topSlotMult}</div>` : ''}
            ${spectator ? `<div class="spectator-pill">Modalità Spettatore</div>` : `<div class="bonus-stake-pill">Puntata: ${betAmount}€</div>`}
            ${spectator ? `<button class="btn-skip" id="cf-skip">Salta ✕</button>` : ''}
          </div>

          <div class="cf-arena">
            <div class="cf-board cf-board-blue">
              <div class="cf-board-label">BLU</div>
              <div class="cf-board-value" id="cf-val-blue">${mults.blue}x</div>
            </div>

            <div class="cf-coin-wrap">
              <div class="cf-coin-platform">
                <div class="cf-coin" id="cf-coin">
                  <div class="cf-face cf-face-red">
                    <span class="cf-face-ring"></span>
                    <span class="cf-face-text" id="cf-coin-red">${mults.red}x</span>
                  </div>
                  <div class="cf-face cf-face-blue">
                    <span class="cf-face-ring"></span>
                    <span class="cf-face-text" id="cf-coin-blue">${mults.blue}x</span>
                  </div>
                </div>
              </div>
              <div class="cf-shadow" id="cf-shadow"></div>
            </div>

            <div class="cf-board cf-board-red">
              <div class="cf-board-label">ROSSO</div>
              <div class="cf-board-value" id="cf-val-red">${mults.red}x</div>
            </div>
          </div>

          <div class="bonus-status" id="cf-status">
            ${spectator ? 'Lancio automatico in corso...' : 'Premi il pulsante per lanciare la moneta!'}
          </div>

          <div class="bonus-actions">
            <button class="bonus-cta cf-cta" id="cf-launch" ${spectator ? 'disabled' : ''}>
              🪙 LANCIA LA MONETA
            </button>
          </div>
        </div>
      `;

      const coinEl = this.root.querySelector('#cf-coin');
      const shadowEl = this.root.querySelector('#cf-shadow');
      const statusEl = this.root.querySelector('#cf-status');
      const launchBtn = this.root.querySelector('#cf-launch');
      const skipBtn = this.root.querySelector('#cf-skip');
      const valRedEl = this.root.querySelector('#cf-val-red');
      const valBlueEl = this.root.querySelector('#cf-val-blue');
      const coinRedEl = this.root.querySelector('#cf-coin-red');
      const coinBlueEl = this.root.querySelector('#cf-coin-blue');

      if (skipBtn) {
        skipBtn.addEventListener('click', () => {
          this.sound.playClick();
          done(0);
        });
      }

      const updateDisplays = () => {
        valRedEl.textContent = `${mults.red}x`;
        valBlueEl.textContent = `${mults.blue}x`;
        coinRedEl.textContent = `${mults.red}x`;
        coinBlueEl.textContent = `${mults.blue}x`;
      };

      const performFlip = (rescue = false) => {
        launchBtn.disabled = true;
        this.sound.playCoinLaunch();
        statusEl.textContent = rescue
          ? '⚡ RESCUE FLIP! Secondo lancio potenziato!'
          : 'La moneta è in aria...';

        const winner = Math.random() < 0.5 ? 'red' : 'blue';
        const winMult = winner === 'red' ? mults.red : mults.blue;
        const winRaw = winner === 'red' ? mults.rawRed : mults.rawBlue;

        // Animation: lift + rapid X flips ending exactly on red (0deg) or blue (180deg)
        const baseTurns = 7; // 7 full 360 rotations
        const finalAngle = baseTurns * 360 + (winner === 'red' ? 0 : 180);

        const duration = 2600;
        const startTime = performance.now();
        let heartbeatPlayed = false;

        coinEl.style.transition = 'none';
        shadowEl.style.transition = 'none';

        const step = (now) => {
          if (finished) return;
          const t = Math.min(1, (now - startTime) / duration);
          const eased = 1 - Math.pow(1 - t, 3.0);

          // Parabolic height arc
          const height = Math.sin(t * Math.PI) * 185;
          const scale = 1 + Math.sin(t * Math.PI) * 0.28;
          const rotX = eased * finalAngle;
          const wobbleZ = Math.sin(t * Math.PI * 5) * (1 - t) * 14;

          coinEl.style.transform = `translateY(${-height}px) scale(${scale}) rotateX(${rotX}deg) rotateZ(${wobbleZ}deg)`;
          shadowEl.style.transform = `scale(${Math.max(0.45, 1 - Math.sin(t * Math.PI) * 0.55)})`;
          shadowEl.style.opacity = `${Math.max(0.25, 0.75 - Math.sin(t * Math.PI) * 0.45)}`;

          if (t > 0.65 && !heartbeatPlayed) {
            heartbeatPlayed = true;
            this.sound.playHeartbeat();
          }

          if (t < 1) {
            requestAnimationFrame(step);
          } else {
            // Landed!
            coinEl.style.transform = `translateY(0px) scale(1) rotateX(${winner === 'red' ? 0 : 180}deg)`;
            shadowEl.style.transform = 'scale(1)';
            shadowEl.style.opacity = '0.75';

            const winBoard = this.root.querySelector(winner === 'red' ? '.cf-board-red' : '.cf-board-blue');
            winBoard.classList.add('winner-glow');

            // Check Rescue Flip eligibility
            if (!isRescueDone && winRaw <= 7 && Math.random() < 0.34) {
              isRescueDone = true;
              this.sound.playPowerUp();
              statusEl.innerHTML = `<span class="rescue-flash">⚡ RESCUE FLIP ATTIVATO! Moltiplicatori potenziati!</span>`;
              this.cleanupTimer = setTimeout(() => {
                winBoard.classList.remove('winner-glow');
                mults = generateCoinFlipMultipliers(topSlotMult, true);
                updateDisplays();
                valRedEl.classList.add('pop-in');
                valBlueEl.classList.add('pop-in');
                this.cleanupTimer = setTimeout(() => {
                  valRedEl.classList.remove('pop-in');
                  valBlueEl.classList.remove('pop-in');
                  performFlip(true);
                }, 900);
              }, 1150);
              return;
            }

            this.sound.playWinFanfare(winMult >= 25);
            statusEl.innerHTML = `È uscito <strong style="color:${winner === 'red' ? '#ff6b6b' : '#60a5fa'}">${winner === 'red' ? 'ROSSO' : 'BLU'}</strong>! Moltiplicatore finale: <strong class="gold-text">${winMult}x</strong>`;

            this.cleanupTimer = setTimeout(() => done(winMult), spectator ? 1400 : 2100);
          }
        };

        requestAnimationFrame(step);
      };

      launchBtn.addEventListener('click', () => performFlip(false));

      if (spectator) {
        this.cleanupTimer = setTimeout(() => performFlip(false), 750);
      }
    });
  }
}
