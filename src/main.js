/**
 * Crazy Time 3D — Main entry point & strict game-flow orchestrator.
 * Manages state transitions:
 * BETTING -> SPINNING -> TOP_SLOT_RESULT -> (BONUS_INTRO -> BONUS_ACTIVE) -> PAYOUT -> BETTING
 */
import './styles/main.css';
import './styles/bonuses.css';

import { MAIN_WHEEL_SEGMENTS, BET_META, GAME_STATES } from './game/constants.js';
import { GameState } from './game/state.js';
import { pickMainWheelIndex, generateTopSlotResult } from './game/rng.js';
import { SoundEngine } from './audio/soundEngine.js';
import { StudioScene } from './scene/studioScene.js';
import { HudUI } from './ui/hud.js';
import { BettingBoardUI } from './ui/bettingBoard.js';
import { OverlayFX } from './ui/overlays.js';
import { HostSpeechBubble } from './ui/speechBubble.js';
import { RoundWinnersPanel } from './ui/roundWinners.js';
import { CoinFlipBonus } from './bonuses/coinFlip.js';
import { PachinkoBonus } from './bonuses/pachinko.js';
import { CashHuntBonus } from './bonuses/cashHunt.js';
import { CrazyTimeWheelBonus } from './bonuses/crazyTimeWheel.js';

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const state = new GameState();
const sound = new SoundEngine();
sound.setMuted(state.muted);

// Mount 3D Studio
const studioEl = document.getElementById('studio-viewport');
const studio = new StudioScene(studioEl, sound);
studio.start();

// Mount UI & VFX
const hud = new HudUI(document.getElementById('hud-root'), state, sound);
const fx = new OverlayFX(
  document.getElementById('round-toast'),
  document.getElementById('confetti-canvas')
);
const winnersPanel = new RoundWinnersPanel(document.getElementById('app'));
const bonusOverlay = document.getElementById('bonus-overlay');

const bonuses = {
  CF: new CoinFlipBonus(sound, bonusOverlay),
  PA: new PachinkoBonus(sound, bonusOverlay),
  CH: new CashHuntBonus(sound, bonusOverlay),
  CT: new CrazyTimeWheelBonus(sound, bonusOverlay, fx),
};

let bettingBoard;
let hostSpeechBubble;
hostSpeechBubble = new HostSpeechBubble(document.getElementById('app'), state, () => Boolean(bettingBoard?.autoEnabled));

bettingBoard = new BettingBoardUI(
  document.getElementById('betting-root'),
  state,
  sound,
  handleStartRound,
  fx,
  () => hostSpeechBubble?.startAutoCountdown(),
  (active) => hostSpeechBubble?.setAutoActive(active)
);

// Unlock Web Audio on first user interaction
window.addEventListener('pointerdown', () => sound.unlock(), { once: true });

let isRoundRunning = false;

async function handleStartRound() {
  if (isRoundRunning || state.phase !== GAME_STATES.BETTING) return;
  isRoundRunning = true;

  try {
    sound.unlock();
    bettingBoard.highlightWinner(null);
    winnersPanel.hideForSpin();
    fx.clear();

    // Lock bets & prepare spin
    state.lockBetsForSpin();
    state.setPhase(GAME_STATES.SPINNING);
    sound.playSpinStart();

    // Camera subtle focus + Host launch gesture
    studio.setLedMode('spinning');
    studio.setCameraMode('spinFocus');
    studio.host.triggerSpinGesture();
    // Anticipate the presenter slightly before the wheel and top slot launch.
    await wait(300);

    // Pick fair outcomes
    const targetIdx = pickMainWheelIndex();
    const resultId = MAIN_WHEEL_SEGMENTS[targetIdx];
    const topSlotResult = generateTopSlotResult();

    state.currentSpinIndex = targetIdx;
    state.currentResultId = resultId;
    state.currentTopSlot = topSlotResult;

    // Spin Top Slot (3.5s) and Main 3D Wheel (6.6s) simultaneously!
    const topSlotDone = new Promise((resolve) => {
      studio.topSlot.spin(topSlotResult, 3500, (res) => {
        if (res.aligned) {
          studio.triggerStudioFlash(0xffd24d, 0.55);
          studio.wheel.triggerFrameFlash();
          fx.showTopSlotToast(res.betId, res.multiplier, 2100);
          fx.flyTopSlotMultiplier(res.betId, res.multiplier);
          studio.host.triggerExcite();
        }
        resolve(res);
      });
    });

    const wheelDone = new Promise((resolve) => {
      studio.wheel.spinToIndex(targetIdx, 6600, () => resolve());
    });
    const exitZoomTimer = setTimeout(() => {
      if (state.phase === GAME_STATES.SPINNING) studio.setCameraMode('numberExitZoom');
    }, 5200);

    await Promise.all([topSlotDone, wheelDone]);
    clearTimeout(exitZoomTimer);

    // Phase: TOP_SLOT_RESULT check
    state.setPhase(GAME_STATES.TOP_SLOT_RESULT);
    const meta = BET_META[resultId];
    const topMatched = topSlotResult.aligned && topSlotResult.betId === resultId;
    const activeTopMult = topMatched ? topSlotResult.multiplier : 1;
    state.activeTopMult = activeTopMult;

    state.recordOutcome(resultId, activeTopMult);
    bettingBoard.highlightWinner(resultId);

    if (topMatched) {
      sound.playTopSlotHit();
      studio.topSlot.triggerMatchFlash();
      studio.wheel.triggerFrameFlash();
      studio.triggerStudioFlash(0x00f5ff, 0.7);
      fx.flyTopSlotMultiplier(resultId, activeTopMult);
      fx.fireConfetti(70);
      fx.showTopSlotToast(resultId, activeTopMult, 1700);
      await wait(1600);
    } else {
      await wait(650);
    }

    const stakeOnWinner = state.bets[resultId] || 0;
    const totalRoundBet = state.roundTotalBet;

    if (meta.isBonus) {
      // Bonus round!
      const spectator = stakeOnWinner <= 0;
      state.setPhase(GAME_STATES.BONUS_INTRO);
      studio.setLedMode('bonus');
      studio.wheel.triggerBonusGlow();
      studio.triggerStudioFlash(resultId === 'CT' ? 0xff2e55 : 0xffd24d, 0.9);
      sound.playBonusTrigger();
      if (resultId === 'CT') {
        fx.showBonusIntro(resultId, activeTopMult, spectator, 1800);
        // Let the host walk to the 3D red/gold door and watch it swing physically open!
        await studio.playBonusCinematic(resultId);
        // Then hit the energetic radial-burst CRAZY TIME! title right as we enter the portal!
        await fx.playCrazyTimeIntro(activeTopMult, 1450);
      } else {
        fx.showBonusIntro(resultId, activeTopMult, spectator, 2100);
        await studio.playBonusCinematic(resultId);
      }
      studio.setCameraMode('bonusZoom');

      // Launch dedicated interactive bonus window
      state.setPhase(GAME_STATES.BONUS_ACTIVE);
      const bonusHandler = bonuses[resultId];
      const finalBonusMult = await bonusHandler.start({
        topSlotMult: activeTopMult,
        spectator,
        betAmount: stakeOnWinner,
      });

      // Return to studio camera
      await studio.returnHostToStage();
      studio.setCameraMode('studio');
      state.setPhase(GAME_STATES.PAYOUT);

      if (!spectator && finalBonusMult > 0) {
        // Stake returned + net bonus payout (stake * finalBonusMult)
        const totalWin = stakeOnWinner * (1 + finalBonusMult);
        const isBig = totalRoundBet > 0 && totalWin >= totalRoundBet * 10;
        state.awardWin(totalWin);
        winnersPanel.showForRound({
          resultId,
          activeTopMult,
          bonusMult: finalBonusMult,
          playerWin: totalWin,
        });
        studio.setLedMode('win');
        studio.wheel.triggerWinWave();
        studio.triggerStudioFlash(0xffd24d, 0.85);
        studio.host.triggerCelebrate();
        sound.playWinFanfare(isBig);
        fx.showWin(
          totalWin,
          `${meta.displayName} ${finalBonusMult}x (Puntata ${stakeOnWinner}€ + vincita ${stakeOnWinner * finalBonusMult}€)`,
          isBig,
          3000
        );
        await wait(2900);
      } else if (spectator) {
        winnersPanel.showForRound({
          resultId,
          activeTopMult,
          bonusMult: finalBonusMult,
          playerWin: 0,
        });
        studio.setLedMode('idle');
        fx.showNeutral(
          `${meta.displayName} terminato`,
          'Non avevi puntato su questo bonus.',
          1800
        );
        await wait(1750);
      } else {
        winnersPanel.showForRound({
          resultId,
          activeTopMult,
          bonusMult: finalBonusMult,
          playerWin: 0,
        });
        studio.setLedMode('idle');
        await wait(800);
      }
    } else {
      // Standard number segment payout
      state.setPhase(GAME_STATES.PAYOUT);
      studio.setCameraMode('studio');

      if (stakeOnWinner > 0) {
        const netFactor = meta.payout * activeTopMult;
        const totalWin = stakeOnWinner * (1 + netFactor);
        const isBig = totalRoundBet > 0 && totalWin >= totalRoundBet * 10;
        state.awardWin(totalWin);
        winnersPanel.showForRound({
          resultId,
          activeTopMult,
          playerWin: totalWin,
        });
        studio.setLedMode('win');
        studio.wheel.triggerWinWave();
        studio.triggerStudioFlash(0xffd24d, isBig ? 0.85 : 0.55);
        if (isBig) studio.host.triggerCelebrate();
        else studio.host.triggerExcite();
        sound.playWinFanfare(isBig);
        const multNote = activeTopMult > 1 ? ` × Top Slot ${activeTopMult}x` : '';
        fx.showWin(
          totalWin,
          `${meta.displayName}${multNote} → paga ${netFactor}:1`,
          isBig,
          2500
        );
        await wait(2450);
      } else if (totalRoundBet > 0) {
        winnersPanel.showForRound({ resultId, activeTopMult, playerWin: 0 });
        studio.setLedMode('idle');
        fx.showNeutral(
          `È uscito ${meta.displayName}`,
          'Nessuna vincita questo giro. Ritenta!',
          1800
        );
        await wait(1750);
      } else {
        winnersPanel.showForRound({ resultId, activeTopMult, playerWin: 0 });
        studio.setLedMode('idle');
        fx.showNeutral(
          `Risultato: ${meta.displayName}`,
          'Piazza le fiches per giocare al prossimo giro!',
          1700
        );
        await wait(1650);
      }
    }
  } catch (err) {
    console.error('Errore durante il round:', err);
  } finally {
    bettingBoard.highlightWinner(null);
    studio.bonusSets?.setDoorOpen(false);
    studio.setLedMode('idle');
    studio.setCameraMode('studio');
    state.resetForNextRound();
    isRoundRunning = false;
  }
}

// Keep unused hud reference clean
void hud;
