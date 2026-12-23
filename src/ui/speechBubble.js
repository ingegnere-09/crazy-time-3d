import { GAME_STATES } from '../game/constants.js';

const PHRASES = [
  'In bocca\nal lupo!',
  'Buona fortuna,\ncampione!',
  'Sentiamo che questo\nè il giro giusto...',
  'Che la ruota sia\ndalla tua parte!',
  'Tieni le dita\nincrociate!',
  'Pronto per un bel\nbonus?',
  'La ruota è bella\ncalda oggi!',
  'Occhi sul\nTop Slot!',
  'Oggi si sente aria\ndi Crazy Time!',
  'Fai la tua magia,\nruota!',
  'Un bel moltiplicatore\nnon guasterebbe...',
  'Dai che stavolta\nsi sbanca!',
  'Che girino le ruote\ne la fortuna!',
  'Un respiro profondo...\nsi riparte!',
  'Sento profumo\ndi Coin Flip!',
  'Cash Hunt o Pachinko?\nVediamo che esce!',
  'Non si molla mai,\navanti il prossimo!',
  "L'atmosfera in studio\nè elettrica!",
  'Chissà dove si fermerà\nil la ruota stavolta...',
  'Tutto pronto,\nsi scaldano i motori!',
];

export class HostSpeechBubble {
  constructor(root, state, isAutoActive) {
    this.root = root;
    this.state = state;
    this.isAutoActive = isAutoActive;
    this.lastPhrase = null;
    this.normalTimer = null;
    this.lastPhase = null;

    this.element = document.createElement('div');
    this.element.className = 'host-speech-bubble';
    this.element.innerHTML = '<div class="host-speech-text"></div>';
    this.root.appendChild(this.element);
    this.textElement = this.element.querySelector('.host-speech-text');

    this.state.subscribe(() => this._handleState());
    this._handleState();
  }

  showRandom() {
    if (this.state.phase !== GAME_STATES.BETTING) return;
    const choices = PHRASES.filter((phrase) => phrase !== this.lastPhrase);
    const phrase = choices[Math.floor(Math.random() * choices.length)];
    this.lastPhrase = phrase;
    this.textElement.textContent = phrase;
    this.element.classList.remove('visible');
    void this.element.offsetWidth;
    this.element.classList.add('visible');
  }

  hide() {
    this.element.classList.remove('visible');
  }

  startAutoCountdown() {
    this._clearNormalTimer();
    this.showRandom();
  }

  setAutoActive(active) {
    if (active) {
      this._clearNormalTimer();
    } else if (this.state.phase === GAME_STATES.BETTING) {
      this._scheduleNormalPhrase();
    }
  }

  _clearNormalTimer() {
    if (this.normalTimer) clearTimeout(this.normalTimer);
    this.normalTimer = null;
  }

  _scheduleNormalPhrase() {
    this._clearNormalTimer();
    if (this.state.phase !== GAME_STATES.BETTING || this.isAutoActive()) return;
    const delay = (7 + Math.random() * 2) * 1000;
    this.normalTimer = setTimeout(() => {
      if (this.state.phase === GAME_STATES.BETTING && !this.isAutoActive()) {
        this.showRandom();
        this._scheduleNormalPhrase();
      }
    }, delay);
  }

  _handleState() {
    if (this.state.phase !== GAME_STATES.BETTING) {
      this.hide();
      this._clearNormalTimer();
      this.lastPhase = this.state.phase;
      return;
    }

    if (this.lastPhase !== GAME_STATES.BETTING) this.showRandom();
    this.lastPhase = GAME_STATES.BETTING;
    if (!this.isAutoActive() && !this.normalTimer) this._scheduleNormalPhrase();
  }
}
