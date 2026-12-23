/**
 * Exact Crazy Time mathematical definitions, wheel orders, colors, and payout tables.
 */

export const INITIAL_BALANCE = 1000;
export const STORAGE_KEY = 'crazy_time_3d_state_v1';

export const CHIP_VALUES = [1, 5, 10, 25, 50, 100, 500];

export const BET_IDS = ['1', '2', '5', '10', 'CF', 'CH', 'PA', 'CT'];
export const BONUS_IDS = ['CF', 'CH', 'PA', 'CT'];

export const BET_META = {
  '1': {
    id: '1',
    label: '1',
    shortLabel: '1',
    displayName: 'Numero 1',
    isBonus: false,
    payout: 1, // 1:1 net (stake returned -> 2x total)
    count: 21,
    color: '#5ec2f2',
    colorDark: '#2c8cc4',
    accent: '#ccefff',
    textColor: '#0e283b',
    badgeBg: 'linear-gradient(135deg, #74d1ff, #3698d4)',
  },
  '2': {
    id: '2',
    label: '2',
    shortLabel: '2',
    displayName: 'Numero 2',
    isBonus: false,
    payout: 2, // 2:1 net (stake returned -> 3x total)
    count: 13,
    color: '#f5cc3b',
    colorDark: '#c99708',
    accent: '#fff3ba',
    textColor: '#3a2900',
    badgeBg: 'linear-gradient(135deg, #ffe164, #d99f08)',
  },
  '5': {
    id: '5',
    label: '5',
    shortLabel: '5',
    displayName: 'Numero 5',
    isBonus: false,
    payout: 5, // 5:1 net (stake returned -> 6x total)
    count: 7,
    color: '#ea67a6',
    colorDark: '#b33474',
    accent: '#ffd0e6',
    textColor: '#3c0b24',
    badgeBg: 'linear-gradient(135deg, #ff85c0, #c4377c)',
  },
  '10': {
    id: '10',
    label: '10',
    shortLabel: '10',
    displayName: 'Numero 10',
    isBonus: false,
    payout: 10, // 10:1 net (stake returned -> 11x total)
    count: 4,
    color: '#8856e8',
    colorDark: '#5525b0',
    accent: '#e0d1ff',
    textColor: '#ffffff',
    badgeBg: 'linear-gradient(135deg, #a678ff, #5b28bd)',
  },
  CF: {
    id: 'CF',
    label: 'COIN FLIP',
    shortLabel: 'CF',
    displayName: 'Coin Flip',
    isBonus: true,
    payout: 0,
    count: 4,
    color: '#2563eb',
    colorSecondary: '#dc2626',
    colorDark: '#172554',
    accent: '#fde047',
    textColor: '#ffffff',
    badgeBg: 'linear-gradient(135deg, #2563eb 0%, #2563eb 48%, #dc2626 52%, #dc2626 100%)',
  },
  CH: {
    id: 'CH',
    label: 'CASH HUNT',
    shortLabel: 'CH',
    displayName: 'Cash Hunt',
    isBonus: true,
    payout: 0,
    count: 2,
    color: '#1f9d55',
    colorDark: '#0f5c31',
    accent: '#fbbf24',
    textColor: '#fef9c3',
    badgeBg: 'linear-gradient(135deg, #34d399, #15803d)',
  },
  PA: {
    id: 'PA',
    label: 'PACHINKO',
    shortLabel: 'PA',
    displayName: 'Pachinko',
    isBonus: true,
    payout: 0,
    count: 2,
    color: '#c026d3',
    colorDark: '#701a75',
    accent: '#f9a8d4',
    textColor: '#ffffff',
    badgeBg: 'linear-gradient(135deg, #e879f9, #86198f)',
  },
  CT: {
    id: 'CT',
    label: 'CRAZY TIME',
    shortLabel: 'CT',
    displayName: 'Crazy Time',
    isBonus: true,
    payout: 0,
    count: 1,
    color: '#dc1c2a',
    colorDark: '#7f0e16',
    accent: '#ffd700',
    textColor: '#fff3b0',
    badgeBg: 'linear-gradient(135deg, #ff3847, #991019)',
  },
};

/**
 * Exact 54-segment main wheel order (uniform, alternating, zero adjacent duplicates).
 * Counts: 1(21), 2(13), 5(7), 10(4), CF(4), CH(2), PA(2), CT(1) = 54.
 */
export const MAIN_WHEEL_SEGMENTS = [
  'CT', '1', '2', '5', '1', '2',
  'CF', '1', '2', '1', '10', '1',
  'CH', '2', '1', '5', '1', '2',
  'CF', '1', '10', '1', '2', '1',
  'PA', '5', '1', '2', '1', '5',
  'CF', '1', '2', '1', '10', '2',
  'CH', '1', '5', '1', '2', '1',
  'CF', '2', '1', '5', '1', '2',
  'PA', '1', '10', '2', '5', '1',
];

// Sanity verification during development
(function validateMainWheel() {
  if (MAIN_WHEEL_SEGMENTS.length !== 54) {
    throw new Error(`Main wheel must have 54 segments, got ${MAIN_WHEEL_SEGMENTS.length}`);
  }
  const counts = {};
  for (const seg of MAIN_WHEEL_SEGMENTS) {
    counts[seg] = (counts[seg] || 0) + 1;
  }
  for (const id of BET_IDS) {
    if (counts[id] !== BET_META[id].count) {
      throw new Error(`Segment ${id}: expected ${BET_META[id].count}, got ${counts[id]}`);
    }
  }
})();

export const TOP_SLOT_MULTIPLIERS = [2, 3, 4, 5, 7, 10, 15, 20, 25, 50];

// Weighted multiplier probabilities so lower multipliers appear more realistically
export const TOP_SLOT_MULT_WEIGHTS = [
  { value: 2, weight: 28 },
  { value: 3, weight: 20 },
  { value: 4, weight: 15 },
  { value: 5, weight: 13 },
  { value: 7, weight: 8 },
  { value: 10, weight: 7 },
  { value: 15, weight: 4 },
  { value: 20, weight: 2.5 },
  { value: 25, weight: 1.5 },
  { value: 50, weight: 1 },
];

export const CHIP_COLORS = {
  1: { bg: '#e5e7eb', rim: '#64748b', text: '#0f172a' },
  5: { bg: '#ef4444', rim: '#991b1b', text: '#ffffff' },
  10: { bg: '#3b82f6', rim: '#1e3a8a', text: '#ffffff' },
  25: { bg: '#10b981', rim: '#065f46', text: '#ffffff' },
  50: { bg: '#f59e0b', rim: '#92400e', text: '#1f2937' },
  100: { bg: '#1e1b4b', rim: '#facc15', text: '#fde047' },
  500: { bg: '#9333ea', rim: '#fde047', text: '#ffffff' },
};

export const MAX_HISTORY = 20;

export const MAX_PACHINKO_MULT = 10000;
export const MAX_CRAZY_TIME_MULT = 20000;

/**
 * 64-segment Crazy Time Bonus Wheel.
 * Balanced psychedelic sequence with DOUBLE and TRIPLE wedges.
 */
export const CRAZY_TIME_WHEEL_BASE = (() => {
  // 64 entries total: 10(12), 15(11), 20(11), 25(9), 50(7), 100(4), 200(1), DOUBLE(7), TRIPLE(2)
  const raw = [
    200, 15, 25, 10, 'DOUBLE', 20, 50, 15,
    10, 25, 100, 20, 15, 10, 'DOUBLE', 25,
    50, 15, 20, 10, 25, 'TRIPLE', 15, 10,
    50, 20, 100, 15, 'DOUBLE', 10, 25, 20,
    50, 10, 15, 'DOUBLE', 25, 20, 10, 100,
    15, 20, 'DOUBLE', 25, 10, 50, 15, 20,
    10, 'TRIPLE', 25, 15, 20, 'DOUBLE', 50, 10,
    100, 20, 15, 25, 10, 50, 'DOUBLE', 20,
  ];
  return raw;
})();

export const CT_SEGMENT_COLORS = {
  10: '#22c55e',
  15: '#3b82f6',
  20: '#a855f7',
  25: '#ec4899',
  50: '#f97316',
  100: '#eab308',
  200: '#ef4444',
  DOUBLE: '#06b6d4',
  TRIPLE: '#dc2626',
};

export const CT_FLAPPERS = [
  { id: 'green', name: 'Verde', color: '#22c55e', dark: '#14532d', offsetDeg: -22 },
  { id: 'blue', name: 'Blu', color: '#3b82f6', dark: '#1e3a8a', offsetDeg: 0 },
  { id: 'yellow', name: 'Giallo', color: '#facc15', dark: '#854d0e', offsetDeg: 22 },
];

export const CASH_HUNT_ICONS = [
  { id: 'star', emoji: '⭐', color: '#facc15' },
  { id: 'gift', emoji: '🎁', color: '#f43f5e' },
  { id: 'hat', emoji: '🎩', color: '#a855f7' },
  { id: 'duck', emoji: '🦆', color: '#fbbf24' },
  { id: 'bell', emoji: '🔔', color: '#fb923c' },
  { id: 'rabbit', emoji: '🐰', color: '#e2e8f0' },
  { id: 'cupcake', emoji: '🧁', color: '#f472b6' },
  { id: 'cactus', emoji: '🌵', color: '#34d399' },
  { id: 'rocket', emoji: '🚀', color: '#38bdf8' },
];

export const GAME_STATES = {
  BETTING: 'BETTING',
  SPINNING: 'SPINNING',
  TOP_SLOT_RESULT: 'TOP_SLOT_RESULT',
  BONUS_INTRO: 'BONUS_INTRO',
  BONUS_ACTIVE: 'BONUS_ACTIVE',
  PAYOUT: 'PAYOUT',
};
