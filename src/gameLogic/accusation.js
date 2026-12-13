import { eliminateVillager } from './villagers.js';
import { isVillain, respawnVillain } from './villain.js';
import { canLevelContinue, rotateExits } from './levels.js';
import { bridgeVillagerConnections, TRANSMISSION_MODES } from './transmission.js';
import { calculateVillainCatchScore, calculateLevelClearBonus } from './scoring.js';

/**
 * Resolves killing/banishing a suspected villager in one shared place,
 * updating route links, safe/exit sets, multi-traitor respawns, and win/loss status.
 */
export function resolveAccusation(roundState, accusedId) {
  const villagers = roundState.villagers;
  const suspect = villagers.find(v => v.id === accusedId);
  if (!suspect || suspect.isEliminated) {
    return { handled: false };
  }

  const caughtTraitor = isVillain(roundState.villainId, accusedId);

  if (caughtTraitor) {
    eliminateVillager(villagers, accusedId);
    bridgeVillagerConnections(villagers, accusedId);
    roundState.clearedIds.add(accusedId);

    if (Array.isArray(roundState.activeRoute)) {
      roundState.activeRoute = roundState.activeRoute.filter(id => id !== accusedId);
    }
    const pts = calculateVillainCatchScore({ level: roundState.levelNumber });
    roundState.score += pts;
    roundState.levelScore += pts;
    if (roundState.scoreManager) roundState.scoreManager.totalScore = roundState.score;

    roundState.villainsCaught += 1;
    roundState.traitorsRemaining = Math.max(0, roundState.traitorsRemaining - 1);
    roundState.banishedVillain = suspect;
    roundState.banishedVillains.push(suspect);

    if (roundState.traitorsRemaining === 0) {
      const bonus = calculateLevelClearBonus({
        level: roundState.levelNumber,
        sendsLeft: roundState.sendsLeft,
        livesLeft: roundState.lives
      });
      roundState.score += bonus;
      roundState.levelScore += bonus;
      if (roundState.scoreManager) roundState.scoreManager.totalScore = roundState.score;
      roundState.status = 'won';
      roundState.endReason = `Eliminated traitor ${suspect.name} (${suspect.trait.name})! (+${bonus} clear bonus)`;
      return { handled: true, outcome: 'win', caughtTraitor: true, suspect, pts, bonus };
    }

    // Prefer respawning onto a non-safe suspect; if none remain, reset safe tracking
    const safeSet = new Set(roundState.safeVillagerIds || []);
    const nonSafePool = villagers.filter(
      v => !v.isEliminated && v.trait?.id !== 'honest' && !safeSet.has(v.id)
    );
    let nextTraitor = null;
    if (nonSafePool.length > 0) {
      nextTraitor = respawnVillain(nonSafePool, suspect.trait?.id);
      villagers.forEach(v => { v.isVillain = Boolean(nextTraitor && v.id === nextTraitor.id); });
    } else {
      roundState.safeVillagerIds = [];
      nextTraitor = respawnVillain(villagers, suspect.trait?.id);
    }
    roundState.secretVillain = nextTraitor;
    roundState.villainId = nextTraitor ? nextTraitor.id : null;
    roundState.sendsLeft = (roundState.sendsLeft || 0) + 1;

    if (
      roundState.routeMode === TRANSMISSION_MODES.MIN_HOPS_EXIT &&
      roundState.receiverAcceptsFrom.includes(accusedId)
    ) {
      roundState.receiverAcceptsFrom = rotateExits(villagers, roundState.receiverAcceptsFrom, roundState);
    }

    return { handled: true, outcome: 'continue_traitor', caughtTraitor: true, suspect, pts };
  }

  // Innocent villager cannot be killed — stays in village, marked safe, but player loses 1 life
  roundState.innocentsEliminated += 1;
  roundState.lives = Math.max(0, roundState.lives - 1);
  if (roundState.scoreManager) roundState.scoreManager.attemptsRemaining = roundState.lives;

  const safeSet = new Set(roundState.safeVillagerIds || []);
  safeSet.add(accusedId);
  roundState.safeVillagerIds = [...safeSet];

  if (roundState.lives <= 0) {
    roundState.status = 'lost';
    roundState.endReason = `Lost all ${roundState.maxLives} lives accusing innocent villagers.`;
    return { handled: true, outcome: 'lose', caughtTraitor: false, suspect };
  }

  return { handled: true, outcome: 'continue_innocent', caughtTraitor: false, suspect };
}
