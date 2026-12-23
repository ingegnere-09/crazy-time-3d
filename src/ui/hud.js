/**
 * Top HUD bar: Balance, Total Bet, Last Win, History strip (20 badges),
 * Mute toggle, and Reset / Ricarica 1.000€ button.
 */
import { BET_META, GAME_STATES } from '../game/constants.js';

export function formatEuro(val) {
  const num = Number(val) || 0;
  return num.toLocaleString('it-IT', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }) + '€';
}

export class HudUI {
  constructor(root, state, sound) {
    this.root = root;
    this.state = state;
    this.sound = sound;
    this._renderShell();
    this.update();
    this.state.subscribe(() => this.update());
  }

  _renderShell() {
    this.root.innerHTML = `
      <header class="hud-bar">
        <div class="hud-brand">
          <span class="brand-crazy">CRAZY</span><span class="brand-time">TIME</span>
        </div>

        <div class="hud-stats">
          <div class="stat-pill">
            <span class="stat-label">SALDO</span>
            <span class="stat-value gold-text" id="hud-balance">1.000€</span>
          </div>
          <div class="stat-pill">
            <span class="stat-label">PUNTATA</span>
            <span class="stat-value" id="hud-total-bet">0€</span>
          </div>
          <div class="stat-pill">
            <span class="stat-label">ULTIMA VINCITA</span>
            <span class="stat-value green-text" id="hud-last-win">0€</span>
          </div>
        </div>

        <div class="hud-controls">
          <button class="icon-btn" id="btn-mute" title="Audio On/Off">🔊</button>
          <button class="reset-btn" id="btn-reset" title="Ricarica 1.000€">↻ Ricarica 1.000€</button>
        </div>
      </header>

      <div class="history-bar">
        <span class="history-label">ULTIMI RISULTATI:</span>
        <div class="history-track" id="history-track"></div>
      </div>
    `;

    this.balanceEl = this.root.querySelector('#hud-balance');
    this.totalBetEl = this.root.querySelector('#hud-total-bet');
    this.lastWinEl = this.root.querySelector('#hud-last-win');
    this.historyTrackEl = this.root.querySelector('#history-track');
    this.muteBtn = this.root.querySelector('#btn-mute');
    this.resetBtn = this.root.querySelector('#btn-reset');

    this.muteBtn.addEventListener('click', () => {
      const muted = this.state.toggleMute();
      this.sound.setMuted(muted);
      if (!muted) this.sound.playClick();
    });

    this.resetBtn.addEventListener('click', () => {
      if (this.state.phase !== GAME_STATES.BETTING) return;
      this.sound.playClick();
      this.state.resetBalance(1000);
    });
  }

  update() {
    this.balanceEl.textContent = formatEuro(this.state.balance);
    const activeTotal =
      this.state.phase === GAME_STATES.BETTING
        ? this.state.getTotalBet()
        : this.state.roundTotalBet;
    this.totalBetEl.textContent = formatEuro(activeTotal);
    this.lastWinEl.textContent = formatEuro(this.state.lastWin);

    this.muteBtn.textContent = this.state.muted ? '🔇' : '🔊';
    this.resetBtn.disabled = this.state.phase !== GAME_STATES.BETTING;

    // Render history badges
    if (this.state.history.length === 0) {
      this.historyTrackEl.innerHTML = `<span class="history-empty">Nessuna estrazione ancora — piazza una puntata e gira!</span>`;
    } else {
      this.historyTrackEl.innerHTML = this.state.history
        .map((item, idx) => {
          const meta = BET_META[item.id];
          const topBadge = item.topMult > 1 ? `<span class="hist-mult">×${item.topMult}</span>` : '';
          return `
            <span class="hist-badge ${idx === 0 ? 'latest' : ''} ${meta.isBonus ? 'is-bonus' : ''}"
                  style="background:${meta.badgeBg}; color:${meta.isBonus ? '#fff' : meta.textColor}"
                  title="${meta.displayName}${item.topMult > 1 ? ` (Top Slot ×${item.topMult})` : ''}">
              ${meta.shortLabel}${topBadge}
            </span>
          `;
        })
        .join('');
    }
  }
}
