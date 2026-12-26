/**
 * Overlays & GPU-friendly Particle VFX:
 * - Pooled confetti system (max 100 recycled particles, single rAF, auto-cleanup)
 * - Animated Win / Result banner with smooth rAF count-up & rotating rays on big wins
 * - Top Slot lightning strike banner + flying multiplier badge
 * - Epic Crazy Time radial-burst cinematic intro (1.65s, zero blur/jank)
 */
import { BET_META } from '../game/constants.js';
import { formatEuro } from './hud.js';

const MAX_PARTICLES = 100;
const CONFETTI_COLORS = ['#ffd700', '#ff3b7f', '#38bdf8', '#22c55e', '#c084fc', '#ffffff', '#fb923c'];

export class OverlayFX {
  constructor(bannerEl, confettiCanvas) {
    this.bannerEl = bannerEl;
    this.canvas = confettiCanvas;
    this.ctx = confettiCanvas.getContext('2d');

    // Pre-allocated particle pool (avoids GC spikes on repeated bursts)
    this.pool = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 8,
      color: '#ffd700',
      rot: 0,
      rotSpeed: 0,
      life: 0,
      decay: 0.012,
      shape: 'rect',
    }));
    this.activeCount = 0;
    this.rafId = null;
    this.countUpRafId = null;
    this.hideTimer = null;
    this.flyTimer = null;
    this.ctIntroTimer = null;

    this._resize();
    window.addEventListener('resize', () => this._resize());
  }

  _resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  /**
   * Fires up to `amount` confetti particles from the pre-allocated pool (capped at MAX_PARTICLES).
   */
  fireConfetti(amount = 80, originYFrac = 0.42) {
    const cx = this.canvas.width / 2;
    const cy = this.canvas.height * originYFrac;
    const want = Math.min(amount, MAX_PARTICLES);
    let spawned = 0;

    for (let i = 0; i < MAX_PARTICLES && spawned < want; i++) {
      const p = this.pool[i];
      if (p.active) continue;
      const angle = Math.random() * Math.PI * 2;
      const speed = 4.2 + Math.random() * 13.5;
      p.active = true;
      p.x = cx + (Math.random() - 0.5) * 140;
      p.y = cy + (Math.random() - 0.5) * 50;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 6.2;
      p.size = 6 + Math.random() * 7;
      p.color = CONFETTI_COLORS[spawned % CONFETTI_COLORS.length];
      p.rot = Math.random() * Math.PI * 2;
      p.rotSpeed = (Math.random() - 0.5) * 0.24;
      p.life = 1;
      p.decay = 0.009 + Math.random() * 0.008;
      p.shape = spawned % 3 === 0 ? 'circle' : 'rect';
      this.activeCount++;
      spawned++;
    }

    if (!this.rafId) {
      this._animateParticles();
    }
  }

  _animateParticles() {
    const ctx = this.ctx;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, this.canvas.width, h);

    let remaining = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.pool[i];
      if (!p.active) continue;

      p.vy += 0.28;
      p.vx *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.rotSpeed;
      p.life -= p.decay;

      if (p.life <= 0 || p.y > h + 40) {
        p.active = false;
        continue;
      }

      remaining++;
      ctx.save();
      ctx.globalAlpha = p.life;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
      }
      ctx.restore();
    }

    this.activeCount = remaining;
    if (remaining > 0) {
      this.rafId = requestAnimationFrame(() => this._animateParticles());
    } else {
      ctx.clearRect(0, 0, this.canvas.width, h);
      this.rafId = null;
    }
  }

  /**
   * Lightweight GPU-animated flying multiplier badge from Top Slot down toward the wheel.
   */
  flyTopSlotMultiplier(betId, mult) {
    if (this.flyTimer) clearTimeout(this.flyTimer);
    document.querySelector('.ts-fly-badge')?.remove();
    const meta = BET_META[betId];
    const badge = document.createElement('div');
    badge.className = 'ts-fly-badge';
    badge.style.setProperty('--ts-bg', meta.badgeBg);
    badge.textContent = `×${mult}`;
    document.getElementById('app')?.appendChild(badge);
    this.flyTimer = setTimeout(() => {
      badge.remove();
      this.flyTimer = null;
    }, 950);
  }

  showTopSlotToast(betId, mult, duration = 2200) {
    const meta = BET_META[betId];
    this._showBanner(
      `
        <div class="toast-topslot ts-pop-flash">
          <div class="toast-bolt">⚡ TOP SLOT ALLINEATO! ⚡</div>
          <div class="toast-ts-detail">
            <span class="ts-pill" style="background:${meta.badgeBg}; color:${meta.isBonus ? '#fff' : meta.textColor}">${meta.label}</span>
            <span class="ts-times">×${mult}</span>
          </div>
        </div>
      `,
      duration
    );
  }

  showBonusIntro(bonusId, topSlotMult = 1, spectator = false, duration = 2100) {
    const meta = BET_META[bonusId];
    this._showBanner(
      `
        <div class="toast-bonus" style="--bcolor:${meta.color}">
          <div class="toast-kicker">${spectator ? 'MODALITÀ SPETTATORE' : 'BONUS ATTIVATO!'}</div>
          <div class="toast-big-title">${meta.label}</div>
          ${topSlotMult > 1 ? `<div class="toast-sub-mult">⚡ MOLTIPLICATORE TOP SLOT ×${topSlotMult}!</div>` : ''}
        </div>
      `,
      duration
    );
  }

  /**
   * Short, high-energy GPU-friendly radial burst intro exclusively for Crazy Time.
   */
  playCrazyTimeIntro(topSlotMult = 1, durationMs = 1750) {
    return new Promise((resolve) => {
      if (this.ctIntroTimer) clearTimeout(this.ctIntroTimer);
      document.querySelector('.ct-epic-intro')?.remove();

      const el = document.createElement('div');
      el.className = 'ct-epic-intro';
      el.innerHTML = `
        <div class="ct-intro-rays"></div>
        <div class="ct-intro-ring"></div>
        <div class="ct-intro-content">
          <div class="ct-intro-kicker">✨ BONUS SPECIALE ✨</div>
          <div class="ct-intro-title">CRAZY TIME!</div>
          ${topSlotMult > 1 ? `<div class="ct-intro-mult">⚡ TOP SLOT ×${topSlotMult} ATTIVO!</div>` : ''}
        </div>
      `;
      document.getElementById('app')?.appendChild(el);
      this.fireConfetti(70, 0.5);

      this.ctIntroTimer = setTimeout(() => {
        el.remove();
        this.ctIntroTimer = null;
        resolve();
      }, durationMs);
    });
  }

  showWin(winAmount, detailText = '', isBig = false, duration = 2600) {
    if (isBig) {
      this.fireConfetti(95);
    } else if (winAmount > 0) {
      this.fireConfetti(48);
    }

    this._showBanner(
      `
        <div class="toast-win ${isBig ? 'big-win' : ''}">
          ${isBig ? '<div class="win-rays"></div>' : ''}
          <div class="toast-kicker">${isBig ? '🎉 VINCITA SPETTACOLARE!' : 'HAI VINTO!'}</div>
          <div class="toast-amount" data-count-target="${winAmount}">+0€</div>
          ${detailText ? `<div class="toast-detail">${detailText}</div>` : ''}
        </div>
      `,
      duration
    );

    const amountEl = this.bannerEl.querySelector('.toast-amount');
    if (amountEl) {
      if (this.countUpRafId) cancelAnimationFrame(this.countUpRafId);
      const started = performance.now();
      const target = Number(winAmount) || 0;
      const countMs = isBig ? 1050 : 750;
      const animate = (now) => {
        const t = Math.min(1, (now - started) / countMs);
        const eased = 1 - Math.pow(1 - t, 3);
        amountEl.textContent = '+' + formatEuro(target * eased);
        if (t < 1) {
          this.countUpRafId = requestAnimationFrame(animate);
        } else {
          amountEl.textContent = '+' + formatEuro(target);
          this.countUpRafId = null;
        }
      };
      this.countUpRafId = requestAnimationFrame(animate);
    }
  }

  showNeutral(title, subtitle = '', duration = 1800) {
    this._showBanner(
      `
        <div class="toast-neutral">
          <div class="toast-n-title">${title}</div>
          ${subtitle ? `<div class="toast-n-sub">${subtitle}</div>` : ''}
        </div>
      `,
      duration
    );
  }

  _showBanner(html, duration) {
    if (this.hideTimer) clearTimeout(this.hideTimer);
    if (this.countUpRafId) {
      cancelAnimationFrame(this.countUpRafId);
      this.countUpRafId = null;
    }
    this.bannerEl.innerHTML = html;
    this.bannerEl.classList.add('visible');
    this.hideTimer = setTimeout(() => {
      this.bannerEl.classList.remove('visible');
      this.hideTimer = null;
    }, duration);
  }

  clear() {
    if (this.hideTimer) clearTimeout(this.hideTimer);
    if (this.countUpRafId) {
      cancelAnimationFrame(this.countUpRafId);
      this.countUpRafId = null;
    }
    if (this.flyTimer) {
      clearTimeout(this.flyTimer);
      this.flyTimer = null;
    }
    if (this.ctIntroTimer) {
      clearTimeout(this.ctIntroTimer);
      this.ctIntroTimer = null;
    }
    document.querySelector('.ts-fly-badge')?.remove();
    document.querySelector('.ct-epic-intro')?.remove();
    this.bannerEl.classList.remove('visible');
    this.bannerEl.innerHTML = '';
  }
}
