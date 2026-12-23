/**
 * Randomization helpers for Top Slot, Coin Flip, Pachinko, Cash Hunt, and wheel spins.
 */
import {
  BET_IDS,
  MAIN_WHEEL_SEGMENTS,
  TOP_SLOT_MULT_WEIGHTS,
  MAX_PACHINKO_MULT,
} from './constants.js';

export function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function weightedPick(items) {
  const total = items.reduce((acc, it) => acc + it.weight, 0);
  let r = Math.random() * total;
  for (const it of items) {
    r -= it.weight;
    if (r <= 0) return it.value;
  }
  return items[items.length - 1].value;
}

export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Picks a random winning segment index on the 54-segment main wheel.
 * Fair uniform distribution across the 54 real physical segments!
 */
export function pickMainWheelIndex() {
  return randInt(0, MAIN_WHEEL_SEGMENTS.length - 1);
}

/**
 * Generates a Top Slot spin result.
 * Aligned horizontally ~42% of the time for exciting show action, slightly tilted otherwise.
 */
export function generateTopSlotResult() {
  const betId = pickRandom(BET_IDS);
  const multiplier = weightedPick(TOP_SLOT_MULT_WEIGHTS);
  const aligned = Math.random() < 0.44;
  // Vertical misalignment offset (in reel item steps, non-zero when misaligned)
  const leftOffset = aligned ? 0 : pickRandom([-0.42, 0.42]);
  const rightOffset = aligned ? 0 : -leftOffset;
  return {
    betId,
    multiplier,
    aligned,
    leftOffset,
    rightOffset,
  };
}

/**
 * Generates Coin Flip multipliers for Red & Blue faces.
 */
export function generateCoinFlipMultipliers(topSlotMult = 1, isRescue = false) {
  const baseLowPool = [2, 3, 4, 5, 7, 10];
  const baseHighPool = [10, 15, 20, 25, 30, 40, 50, 75, 100];
  const rescuePool = [10, 15, 20, 25, 35, 50, 75, 100];

  let red, blue;
  if (isRescue) {
    red = pickRandom(rescuePool);
    blue = pickRandom(rescuePool);
    if (red === blue) blue = pickRandom(rescuePool.filter((x) => x !== red));
  } else {
    const highFirst = Math.random() < 0.5;
    red = highFirst ? pickRandom(baseHighPool) : pickRandom(baseLowPool);
    blue = highFirst ? pickRandom(baseLowPool) : pickRandom(baseHighPool);
  }

  return {
    red: red * topSlotMult,
    blue: blue * topSlotMult,
    rawRed: red,
    rawBlue: blue,
  };
}

/**
 * Generates the 16 bottom slots for Pachinko with 1-2 DOUBLE slots.
 */
export function generatePachinkoSlots(topSlotMult = 1) {
  const basePool = [2, 3, 4, 5, 7, 10, 15, 20, 25, 40, 50, 100, 200];
  const doubleCount = Math.random() < 0.45 ? 2 : 1;
  const slots = [];

  for (let i = 0; i < 16 - doubleCount; i++) {
    // Weighted toward mid/low values with occasional high spikes
    const idx = Math.floor(Math.pow(Math.random(), 1.65) * basePool.length);
    const val = Math.min(MAX_PACHINKO_MULT, basePool[idx] * topSlotMult);
    slots.push({ type: 'mult', value: val });
  }

  // Spread DOUBLE slots cleanly (not on the very edge if avoidable)
  const doublePositions = [];
  if (doubleCount === 1) {
    doublePositions.push(randInt(4, 11));
  } else {
    doublePositions.push(randInt(2, 6));
    doublePositions.push(randInt(9, 13));
  }

  for (const pos of doublePositions.sort((a, b) => a - b)) {
    slots.splice(pos, 0, { type: 'DOUBLE', value: 'DOUBLE' });
  }

  return slots.slice(0, 16);
}

/**
 * Generates 108 shuffled Cash Hunt multipliers (5x to 100x, scaled by Top Slot).
 */
export function generateCashHuntGrid(topSlotMult = 1) {
  const pool = [
    { v: 5, c: 22 },
    { v: 7, c: 16 },
    { v: 10, c: 18 },
    { v: 15, c: 14 },
    { v: 20, c: 12 },
    { v: 25, c: 10 },
    { v: 50, c: 8 },
    { v: 75, c: 5 },
    { v: 100, c: 3 },
  ];
  const list = [];
  for (const item of pool) {
    for (let i = 0; i < item.c; i++) {
      list.push(item.v * topSlotMult);
    }
  }
  return shuffle(list);
}
