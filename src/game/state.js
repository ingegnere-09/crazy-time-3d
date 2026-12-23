/**
 * Game state machine, bankroll persistence, bet management, and history.
 */
import {
  INITIAL_BALANCE,
  STORAGE_KEY,
  BET_IDS,
  BONUS_IDS,
  GAME_STATES,
  MAX_HISTORY,
} from './constants.js';

export class GameState {
  constructor() {
    this.phase = GAME_STATES.BETTING;
    this.balance = INITIAL_BALANCE;
    this.selectedChip = 10;
    this.bets = this._emptyBets();
    this.lastBets = null;
    this.betHistory = []; // Undo stack of { betId, amount }
    this.lastWin = 0;
    this.history = []; // Last 20 wheel outcomes: { id, topMult }
    this.muted = false;
    this.listeners = new Set();

    // Round context
    this.currentSpinIndex = null;
    this.currentResultId = null;
    this.currentTopSlot = null;
    this.activeTopMult = 1; // >1 only when top slot aligns AND matches result
    this.roundTotalBet = 0;

    this._load();
  }

  _emptyBets() {
    const obj = {};
    for (const id of BET_IDS) obj[id] = 0;
    return obj;
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (typeof data.balance === 'number' && Number.isFinite(data.balance) && data.balance >= 0) {
        this.balance = Math.round(data.balance * 100) / 100;
      }
      if (Array.isArray(data.history)) {
        this.history = data.history.slice(0, MAX_HISTORY);
      }
      if (data.lastBets && typeof data.lastBets === 'object') {
        const clean = this._emptyBets();
        let hasAny = false;
        for (const id of BET_IDS) {
          const val = Number(data.lastBets[id] || 0);
          if (val > 0) {
            clean[id] = val;
            hasAny = true;
          }
        }
        this.lastBets = hasAny ? clean : null;
      }
      if (typeof data.muted === 'boolean') {
        this.muted = data.muted;
      }
    } catch {
      // Ignore storage errors
    }
  }

  save() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          balance: this.balance,
          history: this.history.slice(0, MAX_HISTORY),
          lastBets: this.lastBets,
          muted: this.muted,
        })
      );
    } catch {
      // Ignore quota errors
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) fn(this);
  }

  setPhase(phase) {
    this.phase = phase;
    this.emit();
  }

  setSelectedChip(value) {
    this.selectedChip = value;
    this.emit();
  }

  toggleMute() {
    this.muted = !this.muted;
    this.save();
    this.emit();
    return this.muted;
  }

  getTotalBet() {
    let sum = 0;
    for (const id of BET_IDS) sum += this.bets[id];
    return sum;
  }

  canBet() {
    return this.phase === GAME_STATES.BETTING;
  }

  placeBet(betId, amount = this.selectedChip) {
    if (!this.canBet()) return false;
    if (!BET_IDS.includes(betId)) return false;
    if (amount <= 0 || this.balance < amount) return false;
    this.balance -= amount;
    this.bets[betId] += amount;
    this.betHistory.push({ betId, amount });
    this.save();
    this.emit();
    return true;
  }

  undoLastBet() {
    if (!this.canBet()) return false;
    if (this.betHistory.length === 0) return false;
    const last = this.betHistory.pop();
    if (last.type === 'batch') {
      for (const item of last.items) {
        this.bets[item.betId] = Math.max(0, this.bets[item.betId] - item.amount);
        this.balance += item.amount;
      }
    } else {
      this.bets[last.betId] = Math.max(0, this.bets[last.betId] - last.amount);
      this.balance += last.amount;
    }
    this.save();
    this.emit();
    return true;
  }

  clearBets() {
    if (!this.canBet()) return false;
    const total = this.getTotalBet();
    if (total === 0) return false;
    this.balance += total;
    this.bets = this._emptyBets();
    this.betHistory = [];
    this.save();
    this.emit();
    return true;
  }

  repeatLastBet() {
    if (!this.canBet() || !this.lastBets) return false;
    // Refund current bets first if any? Wait: add lastBets or replace cleanly.
    const currentTotal = this.getTotalBet();
    const lastTotal = BET_IDS.reduce((s, id) => s + (this.lastBets[id] || 0), 0);
    if (lastTotal <= 0) return false;
    if (this.balance + currentTotal < lastTotal) return false;

    this.balance += currentTotal;
    this.bets = this._emptyBets();
    const batch = [];
    for (const id of BET_IDS) {
      const amt = this.lastBets[id] || 0;
      if (amt > 0) {
        this.bets[id] = amt;
        this.balance -= amt;
        batch.push({ betId: id, amount: amt });
      }
    }
    this.betHistory = [{ type: 'batch', items: batch }];
    this.save();
    this.emit();
    return true;
  }

  doubleBets() {
    if (!this.canBet()) return false;
    const currentTotal = this.getTotalBet();
    if (currentTotal <= 0 || this.balance < currentTotal) return false;
    const batch = [];
    for (const id of BET_IDS) {
      const amt = this.bets[id];
      if (amt > 0) {
        this.bets[id] += amt;
        this.balance -= amt;
        batch.push({ betId: id, amount: amt });
      }
    }
    this.betHistory.push({ type: 'batch', items: batch });
    this.save();
    this.emit();
    return true;
  }

  betAllBonuses() {
    if (!this.canBet()) return false;
    const needed = this.selectedChip * BONUS_IDS.length;
    if (this.balance < needed) return false;
    const batch = [];
    for (const id of BONUS_IDS) {
      this.bets[id] += this.selectedChip;
      this.balance -= this.selectedChip;
      batch.push({ betId: id, amount: this.selectedChip });
    }
    this.betHistory.push({ type: 'batch', items: batch });
    this.save();
    this.emit();
    return true;
  }

  lockBetsForSpin() {
    const total = this.getTotalBet();
    this.roundTotalBet = total;
    if (total > 0) {
      this.lastBets = { ...this.bets };
    }
    this.betHistory = [];
    this.lastWin = 0;
    this.save();
    this.emit();
  }

  recordOutcome(resultId, topMult = 1) {
    this.history.unshift({ id: resultId, topMult });
    if (this.history.length > MAX_HISTORY) {
      this.history.length = MAX_HISTORY;
    }
    this.save();
    this.emit();
  }

  awardWin(amount) {
    const clean = Math.round(amount * 100) / 100;
    this.balance += clean;
    this.lastWin = clean;
    this.save();
    this.emit();
  }

  resetForNextRound() {
    this.bets = this._emptyBets();
    this.betHistory = [];
    this.currentSpinIndex = null;
    this.currentResultId = null;
    this.currentTopSlot = null;
    this.activeTopMult = 1;
    this.roundTotalBet = 0;
    this.phase = GAME_STATES.BETTING;
    this.save();
    this.emit();
  }

  resetBalance(amount = INITIAL_BALANCE) {
    if (this.phase !== GAME_STATES.BETTING) return false;
    this.balance = amount;
    this.bets = this._emptyBets();
    this.betHistory = [];
    this.lastWin = 0;
    this.save();
    this.emit();
    return true;
  }
}
