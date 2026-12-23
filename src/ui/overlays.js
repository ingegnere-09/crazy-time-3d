/**
 * Overlays & Particle VFX:
 * - Golden confetti particle burst on big wins (>= 10x total bet or bonus wins)
 * - Animated Win / Result banner ("HAI VINTO +XXX€!")
 * - Top Slot lightning strike banner
 * - Bonus intro announcement banner
 */
import { BET_META } from '../game/constants.js';
import { formatEuro } from './hud.js';

export class OverlayFX {
  constructor(bannerEl, confettiCanvas) {
    this.bannerEl = bannerEl;
    this.canvas = confettiCanvas;
    this.ctx = confettiCanvas.getContext('2d');
    this.particles = [];
    this.rafId = null;
    this.hideTimer = null;

    this._resize();
    window.addEventListener('resize', () => this._resize());
  }

  _resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  fireConfetti(amount = 110) {
    const colors = ['#ffd700', '#ff3b7f', '#38bdf8', '#22c55e', '#c084fc', '#ffffff', '#fb923c'];
    const cx = this.canvas.width / 2;
    const cy = this.canvas.height * 0.42;

    for (let i = 0; i < amount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 4 + Math.random() * 14;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 140,
        y: cy + (Math.random() - 0.5) * 60,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 6,
        size: 6 + Math.random() * 8,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.25,
        life: 1,
        decay: 0.008 + Math.random() * 0.008,
        shape: i % 3 === 0 ? 'circle' : 'rect',
      });
    }

    if (!this.rafId) this._animateParticles();
  }

  _animateParticles() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.vy += 0.28; // gravity
      p.vx *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.rotSpeed;
      p.life -= p.decay;

      if (p.life <= 0 || p.y > this.canvas.height + 40) {
        this.particles.splice(i, 1);
        continue;
      }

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

    if (this.particles.length > 0) {
      this.rafId = requestAnimationFrame(() => this._animateParticles());
    } else {
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.rafId = null;
    }
  }

  showTopSlotToast(betId, mult, duration = 2200) {
    const meta = BET_META[betId];
    this._showBanner(
      `
        <div class="toast-topslot">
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

  showWin(winAmount, detailText = '', isBig = false, duration = 2600) {
    if (isBig) {
      this.fireConfetti(160);
    } else if (winAmount > 0) {
      this.fireConfetti(60);
    }

    this._showBanner(
      `
        <div class="toast-win ${isBig ? 'big-win' : ''}">
          <div class="toast-kicker">${isBig ? '🎉 VINCITA SPETTACOLARE!' : 'HAI VINTO!'}</div>
          <div class="toast-amount" data-count-target="${winAmount}">+0€</div>
          ${detailText ? `<div class="toast-detail">${detailText}</div>` : ''}
        </div>
      `,
      duration
    );
    const amountEl = this.bannerEl.querySelector('.toast-amount');
    if (amountEl) {
      const started = performance.now();
      const animate = (now) => {
        const t = Math.min(1, (now - started) / 850);
        const eased = 1 - Math.pow(1 - t, 3);
        amountEl.textContent = '+' + formatEuro(Number(winAmount) * eased);
        if (t < 1) requestAnimationFrame(animate);
        else amountEl.textContent = '+' + formatEuro(winAmount);
      };
      requestAnimationFrame(animate);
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
    this.bannerEl.innerHTML = html;
    this.bannerEl.classList.add('visible');
    this.hideTimer = setTimeout(() => {
      this.bannerEl.classList.remove('visible');
    }, duration);
  }

  clear() {
    if (this.hideTimer) clearTimeout(this.hideTimer);
    this.bannerEl.classList.remove('visible');
    this.bannerEl.innerHTML = '';
  }
}
