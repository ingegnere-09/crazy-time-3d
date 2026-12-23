/**
 * Interactive betting panel:
 * 8 bet boxes with stacked chip rendering, selectable chip rack (1€ - 500€),
 * mandatory quick controls (Ripeti, Raddoppia, Annulla, Pulisci, Tutti i Bonus),
 * and the hero INIZIA LA GIOCATA button.
 */
import { BET_IDS, BET_META, CHIP_VALUES, CHIP_COLORS, GAME_STATES } from '../game/constants.js';
import { formatEuro } from './hud.js';

function renderChipStackHtml(amount) {
  if (amount <= 0) return '';
  // Choose visual chip color closest to amount
  let chipVal = CHIP_VALUES[0];
  for (const v of CHIP_VALUES) {
    if (amount >= v) chipVal = v;
  }
  const c = CHIP_COLORS[chipVal];
  const layers = Math.min(4, Math.max(1, Math.ceil(Math.log10(amount + 1) * 1.4)));
  const label = amount >= 1000 ? `${(amount / 1000).toFixed(amount % 1000 === 0 ? 0 : 1)}k` : `${amount}`;

  let html = '<div class="chip-stack">';
  for (let i = 0; i < layers; i++) {
    const isTop = i === layers - 1;
    html += `
      <div class="stacked-chip" style="--bg:${c.bg}; --rim:${c.rim}; --txt:${c.text}; --offset:${i * 4}px">
        ${isTop ? `<span>${label}€</span>` : ''}
      </div>
    `;
  }
  html += '</div>';
  return html;
}

export class BettingBoardUI {
  constructor(root, state, sound, onSpinClick, fx = null, onAutoCountdownStart = null, onAutoStateChange = null) {
    this.root = root;
    this.state = state;
    this.sound = sound;
    this.onSpinClick = onSpinClick;
    this.fx = fx;
    this.onAutoCountdownStart = onAutoCountdownStart;
    this.onAutoStateChange = onAutoStateChange;
    this.autoEnabled = false;
    this.autoBets = null;
    this.autoCountdownTimer = null;
    this.autoCountdownInterval = null;
    this.autoCountdownRemaining = 5;
    this.autoCountdownStartedAt = 0;
    this.autoStarting = false;

    this._renderShell();
    this.update();
    this.state.subscribe(() => this.update());
  }

  _renderShell() {
    this.root.innerHTML = `
      <section class="betting-dock">
        <div class="bet-grid" id="bet-grid">
          ${BET_IDS.map((id) => {
            const meta = BET_META[id];
            const payoutText = meta.isBonus ? 'BONUS' : `${meta.payout}:1`;
            return `
              <button class="bet-card ${meta.isBonus ? 'bet-card-bonus' : 'bet-card-num'}"
                      data-bet-id="${id}"
                      style="--card-bg:${meta.badgeBg}; --card-color:${meta.color}; --card-txt:${meta.isBonus ? '#fff' : meta.textColor}">
                <span class="bet-payout">${payoutText}</span>
                <span class="bet-label">${meta.label}</span>
                <span class="bet-count">${meta.count} spicch${meta.count === 1 ? 'io' : 'i'}</span>
                <div class="bet-chips-slot" id="chips-${id}"></div>
              </button>
            `;
          }).join('')}
        </div>

        <div class="controls-row">
          <div class="chip-rack" id="chip-rack">
            ${CHIP_VALUES.map((val) => {
              const c = CHIP_COLORS[val];
              return `
                <button class="chip-btn" data-chip="${val}" style="--bg:${c.bg}; --rim:${c.rim}; --txt:${c.text}">
                  <span>${val}€</span>
                </button>
              `;
            }).join('')}
          </div>

          <div class="quick-actions">
            <button class="q-btn" id="btn-repeat">↻ Ripeti</button>
            <button class="q-btn" id="btn-double">×2 Raddoppia</button>
            <button class="q-btn" id="btn-undo">↩ Annulla</button>
            <button class="q-btn" id="btn-clear">🗑 Pulisci</button>
            <button class="q-btn q-btn-bonus" id="btn-all-bonus">⭐ Tutti i Bonus</button>
            <button class="q-btn auto-btn" id="btn-auto">AUTO: OFF</button>
          </div>

          <button class="spin-cta" id="btn-spin">
            <span class="spin-cta-text">INIZIA LA GIOCATA</span>
            <span class="spin-cta-sub" id="spin-sub">Gira la ruota!</span>
          </button>
        </div>
      </section>
    `;

    // Bet cards
    this.betCards = [...this.root.querySelectorAll('.bet-card')];
    this.betCards.forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.betId;
        if (this.state.placeBet(id)) {
          this.sound.playChip(1 + CHIP_VALUES.indexOf(this.state.selectedChip) * 0.06);
          btn.classList.remove('pulse-hit');
          void btn.offsetWidth;
          btn.classList.add('pulse-hit');
        }
      });
    });

    // Chip rack
    this.chipBtns = [...this.root.querySelectorAll('.chip-btn')];
    this.chipBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.chip);
        this.state.setSelectedChip(val);
        this.sound.playClick();
      });
    });

    // Quick actions
    this.btnRepeat = this.root.querySelector('#btn-repeat');
    this.btnDouble = this.root.querySelector('#btn-double');
    this.btnUndo = this.root.querySelector('#btn-undo');
    this.btnClear = this.root.querySelector('#btn-clear');
    this.btnAllBonus = this.root.querySelector('#btn-all-bonus');
    this.btnAuto = this.root.querySelector('#btn-auto');
    this.btnSpin = this.root.querySelector('#btn-spin');
    this.spinSub = this.root.querySelector('#spin-sub');

    this.btnRepeat.addEventListener('click', () => {
      if (this.state.repeatLastBet()) this.sound.playChip(1.1);
    });
    this.btnDouble.addEventListener('click', () => {
      if (this.state.doubleBets()) this.sound.playChip(1.2);
    });
    this.btnUndo.addEventListener('click', () => {
      if (this.state.undoLastBet()) this.sound.playClick();
    });
    this.btnClear.addEventListener('click', () => {
      if (this.state.clearBets()) this.sound.playClick();
    });
    this.btnAllBonus.addEventListener('click', () => {
      if (this.state.betAllBonuses()) this.sound.playChip(1.25);
    });
    this.btnAuto.addEventListener('click', () => this.toggleAuto());
    this.btnSpin.addEventListener('click', () => {
      if (this.state.phase !== GAME_STATES.BETTING) return;
      this.onSpinClick();
    });
  }

  highlightWinner(betId) {
    this.betCards.forEach((c) => {
      c.classList.toggle('winning-card', betId && c.dataset.betId === betId);
    });
  }

  toggleAuto() {
    if (this.autoEnabled) {
      this.autoEnabled = false;
      this._clearAutoCountdown();
      this._updateAutoButton();
      if (this.onAutoStateChange) this.onAutoStateChange(false);
      return;
    }

    const currentTotal = this.state.getTotalBet();
    let bets = null;
    if (currentTotal > 0) {
      bets = { ...this.state.bets };
    } else if (this.state.lastBets) {
      bets = { ...this.state.lastBets };
      this.state.lastBets = bets;
      if (!this.state.repeatLastBet()) {
        this._disableAuto('Saldo insufficiente per ripetere le puntate salvate.');
        return;
      }
    } else {
      bets = {};
    }
    this.autoBets = bets;
    this.autoEnabled = true;
    this._updateAutoButton();
    if (this.onAutoStateChange) this.onAutoStateChange(true);
    if (this.state.phase === GAME_STATES.BETTING) this._startAutoCountdown();
  }

  _clearAutoCountdown() {
    if (this.autoCountdownTimer) clearTimeout(this.autoCountdownTimer);
    if (this.autoCountdownInterval) clearInterval(this.autoCountdownInterval);
    this.autoCountdownTimer = null;
    this.autoCountdownInterval = null;
    this.autoCountdownRemaining = 5;
    this.autoCountdownStartedAt = 0;
    if (this.btnAuto) this.btnAuto.style.setProperty('--auto-progress', '0%');
    this._updateAutoButton();
  }

  _startAutoCountdown() {
    if (!this.autoEnabled || this.state.phase !== GAME_STATES.BETTING || this.autoStarting) return;
    if (this.autoCountdownTimer) return;

    const snapshot = this.autoBets || {};
    const snapshotTotal = BET_IDS.reduce((sum, id) => sum + (snapshot[id] || 0), 0);
    if (snapshotTotal > 0) {
      const currentMatchesSnapshot = BET_IDS.every(
        (id) => (this.state.bets[id] || 0) === (snapshot[id] || 0)
      );
      if (!currentMatchesSnapshot) {
        this.state.lastBets = { ...snapshot };
        if (!this.state.repeatLastBet()) {
          this._disableAuto('Saldo insufficiente per ripetere le puntate salvate.');
          return;
        }
      }
    }

    this.autoCountdownRemaining = 5;
    this.autoCountdownStartedAt = performance.now();
    if (this.onAutoCountdownStart) this.onAutoCountdownStart();
    this._updateAutoButton();
    this.autoCountdownInterval = setInterval(() => {
      if (!this.autoEnabled) return;
      const elapsed = performance.now() - this.autoCountdownStartedAt;
      const progress = Math.min(100, (elapsed / 5000) * 100);
      this.autoCountdownRemaining = Math.max(0, Math.ceil((5000 - elapsed) / 1000));
      if (this.btnAuto) this.btnAuto.style.setProperty('--auto-progress', `${progress}%`);
      this._updateAutoButton();
    }, 50);
    this.autoCountdownTimer = setTimeout(() => {
      if (this.autoCountdownInterval) clearInterval(this.autoCountdownInterval);
      this.autoCountdownInterval = null;
      this.autoCountdownTimer = null;
      this.autoCountdownRemaining = 0;
      if (this.btnAuto) this.btnAuto.style.setProperty('--auto-progress', '100%');
      if (!this.autoEnabled || this.state.phase !== GAME_STATES.BETTING) {
        this._updateAutoButton();
        return;
      }

      this.autoStarting = true;
      const snapshot = this.autoBets || {};
      if (Object.values(snapshot).some((amount) => amount > 0)) {
        const currentMatchesSnapshot = BET_IDS.every(
          (id) => (this.state.bets[id] || 0) === (snapshot[id] || 0)
        );
        if (!currentMatchesSnapshot) {
          this.state.lastBets = { ...snapshot };
          if (!this.state.repeatLastBet()) {
            this.autoStarting = false;
            this._disableAuto('Saldo insufficiente per ripetere le puntate salvate.');
            return;
          }
        }
      }
      this.onSpinClick();
      queueMicrotask(() => {
        this.autoStarting = false;
      });
    }, 5000);
  }

  _disableAuto(message) {
    this.autoEnabled = false;
    this._clearAutoCountdown();
    if (this.onAutoStateChange) this.onAutoStateChange(false);
    if (this.fx) this.fx.showNeutral('AUTOPLAY DISATTIVATO', message, 2200);
  }

  _updateAutoButton() {
    if (!this.btnAuto) return;
    this.btnAuto.classList.toggle('auto-active', this.autoEnabled);
    if (!this.autoEnabled) {
      this.btnAuto.textContent = 'AUTO: OFF';
      this.btnAuto.style.setProperty('--auto-progress', '0%');
    } else if (this.state.phase === GAME_STATES.BETTING && this.autoCountdownTimer) {
      this.btnAuto.textContent = `PROSSIMO GIRO: ${this.autoCountdownRemaining}s`;
    } else {
      this.btnAuto.textContent = 'AUTO: ON';
    }
  }

  update() {
    const canBet = this.state.phase === GAME_STATES.BETTING;
    const total = this.state.getTotalBet();

    if (this.state.phase !== GAME_STATES.BETTING) {
      if (this.autoCountdownTimer || this.autoCountdownInterval) this._clearAutoCountdown();
    } else if (this.autoEnabled && !this.autoCountdownTimer && !this.autoStarting) {
      this._startAutoCountdown();
    }
    this._updateAutoButton();

    // Update chip stacks on bet cards
    for (const id of BET_IDS) {
      const slot = this.root.querySelector(`#chips-${id}`);
      const amt = this.state.bets[id];
      if (slot) slot.innerHTML = renderChipStackHtml(amt);
    }

    this.betCards.forEach((btn) => {
      btn.disabled = !canBet;
      const amt = this.state.bets[btn.dataset.betId];
      btn.classList.toggle('has-bet', amt > 0);
    });

    // Chip selection state
    this.chipBtns.forEach((btn) => {
      const val = Number(btn.dataset.chip);
      btn.classList.toggle('selected', val === this.state.selectedChip);
      btn.disabled = !canBet;
    });

    // Quick buttons enable/disable
    const lastTotal = this.state.lastBets
      ? BET_IDS.reduce((s, id) => s + (this.state.lastBets[id] || 0), 0)
      : 0;

    this.btnRepeat.disabled = !canBet || !this.state.lastBets || this.state.balance + total < lastTotal;
    this.btnDouble.disabled = !canBet || total <= 0 || this.state.balance < total;
    this.btnUndo.disabled = !canBet || this.state.betHistory.length === 0;
    this.btnClear.disabled = !canBet || total <= 0;
    this.btnAllBonus.disabled = !canBet || this.state.balance < this.state.selectedChip * 4;

    // Spin button
    this.btnSpin.disabled = !canBet;
    this.btnSpin.classList.toggle('spinning-locked', !canBet);
    if (!canBet) {
      const labels = {
        [GAME_STATES.SPINNING]: 'RUOTA IN CORSO...',
        [GAME_STATES.TOP_SLOT_RESULT]: 'VERIFICA TOP SLOT...',
        [GAME_STATES.BONUS_INTRO]: 'BONUS ATTIVO!',
        [GAME_STATES.BONUS_ACTIVE]: 'BONUS IN CORSO...',
        [GAME_STATES.PAYOUT]: 'CALCOLO VINCITA...',
      };
      this.spinSub.textContent = labels[this.state.phase] || 'Attendere...';
    } else if (total > 0) {
      this.spinSub.textContent = `Totale: ${formatEuro(total)}`;
    } else {
      this.spinSub.textContent = 'Giro dimostrativo gratis';
    }
  }
}
