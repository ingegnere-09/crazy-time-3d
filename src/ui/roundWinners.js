/**
 * Discreet live-casino style "Vincitori del round" animated feed panel.
 * Self-contained: generates 12-15 realistic winners scaled to the actual round multiplier,
 * highlights "Tu" in gold if the player won, and scrolls smoothly using pure GPU
 * CSS transform + opacity (zero rAF, zero layout thrash).
 */
import { BET_META } from '../game/constants.js';
import { formatEuro } from './hud.js';

const NAME_ROOTS = [
  'Marco', 'Giulia', 'Leo', 'Vale', 'Simo', 'Fede', 'Alex', 'Chiara', 'Nico', 'Fra',
  'Luca', 'Sara', 'Matte', 'Elena', 'Davi', 'Giusy', 'Ale', 'Marty', 'Tommy', 'Ste',
  'Lory', 'Cris', 'Gabry', 'Roby', 'Pippo', 'Miki', 'Sofy', 'Katia', 'Enry', 'Andre',
];

const PREFIXES = ['Lucky', 'Pro', 'Big', 'King', 'Crazy', 'Gold', 'Top', 'Mr', 'Super', 'Fast'];

const SUFFIXES = [
  '94', '_V', '88', 'X', '_01', 'K', 'M', '_99', '77', '07',
  '_IT', '91', '23', 'TV', '_Pro', '85', '04', '_RM', '_MI', '66',
  '97', '_B', '10', '92', '00', '_S', '98', '19', '84', '73',
];

const STAKE_POOL = [1, 2, 2, 5, 5, 5, 10, 10, 10, 15, 20, 25, 25, 50, 100];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateUsername(used) {
  for (let attempt = 0; attempt < 20; attempt++) {
    let name;
    const roll = Math.random();
    if (roll < 0.25) {
      name = pick(PREFIXES) + pick(NAME_ROOTS);
    } else if (roll < 0.65) {
      name = pick(NAME_ROOTS) + pick(SUFFIXES);
    } else {
      name = pick(NAME_ROOTS) + '_' + (Math.floor(Math.random() * 90) + 10);
    }
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
  }
  const fallback = `Player${Math.floor(100 + Math.random() * 899)}`;
  used.add(fallback);
  return fallback;
}

export class RoundWinnersPanel {
  constructor(parentEl) {
    this.parentEl = parentEl;
    this.el = document.createElement('aside');
    this.el.className = 'winners-panel';
    this.el.setAttribute('aria-label', 'Vincitori del round');

    this.el.innerHTML = `
      <div class="winners-viewport">
        <ul class="winners-track" id="winners-track"></ul>
      </div>
    `;

    parentEl.appendChild(this.el);

    this.trackEl = this.el.querySelector('#winners-track');
  }

  /**
   * Populates and animates the winners feed right when PAYOUT starts.
   */
  showForRound({ resultId, activeTopMult = 1, bonusMult = 0, playerWin = 0 }) {
    const meta = BET_META[resultId];
    if (!meta) return;

    // Effective net payout multiplier for realistic simulated amounts
    let netMult;
    if (meta.isBonus) {
      const fallbackMult =
        resultId === 'CT' ? 40 : resultId === 'CH' ? 20 : resultId === 'PA' ? 15 : 10;
      netMult = bonusMult > 0 ? bonusMult : fallbackMult * activeTopMult;
    } else {
      netMult = meta.payout * activeTopMult;
    }

    const used = new Set(['Tu']);
    const fakeCount = 10 + Math.floor(Math.random() * 6); // 10–15 fake winners
    const rows = [];

    for (let i = 0; i < fakeCount; i++) {
      // Scale stake down slightly when multiplier is massive so numbers stay believable
      let stake = pick(STAKE_POOL);
      if (netMult >= 100 && stake > 25) stake = pick([1, 2, 5, 10, 20]);
      else if (netMult >= 40 && stake > 50) stake = pick([2, 5, 10, 25]);

      const winAmount = stake * (1 + netMult);
      rows.push({
        name: generateUsername(used),
        amount: winAmount,
        isYou: false,
      });
    }

    // Highlight player as "Tu" whenever they won something in this round
    if (playerWin > 0) {
      rows.unshift({
        name: 'Tu',
        amount: playerWin,
        isYou: true,
      });
    }

    // Keep ordering lively: if player won, keep "Tu" near the top, shuffle others slightly
    const fakePart = playerWin > 0 ? rows.slice(1) : rows;
    fakePart.sort((a, b) => b.amount - a.amount);
    const ordered = playerWin > 0 ? [rows[0], ...fakePart] : fakePart;

    // Build rows (duplicated once for seamless vertical upward loop via CSS transform)
    const renderItem = (r) => `
      <li class="winner-row ${r.isYou ? 'is-you' : ''}">
        <span class="winner-name">${r.isYou ? '★ Tu' : r.name}</span>
        <span class="winner-amt">+${formatEuro(r.amount)}</span>
      </li>
    `;
    const html = ordered.map(renderItem).join('');
    this.trackEl.innerHTML = html + html;

    // Restart GPU CSS animation cleanly
    this.trackEl.classList.remove('scrolling');
    void this.trackEl.offsetWidth;
    const durationSec = Math.max(10, ordered.length * 1.15);
    this.trackEl.style.setProperty('--winners-dur', `${durationSec}s`);
    this.trackEl.classList.add('scrolling');

    this.el.classList.add('has-data', 'visible');
  }

  /**
   * Softly hides the feed when the next spin begins so the stage stays clean.
   */
  hideForSpin() {
    this.el.classList.remove('visible');
    this.trackEl.classList.remove('scrolling');
  }
}
