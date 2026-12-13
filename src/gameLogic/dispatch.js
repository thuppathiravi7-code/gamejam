import { pickCampaignMessage, rotateExits } from './levels.js';
import { calculateCleanDeliveryScore, calculateLevelClearBonus } from './scoring.js';
import { TRANSMISSION_MODES } from './transmission.js';

/**
 * Resolves the outcome of a dispatched message once it arrives at the Village Headman.
 * - Clean delivery (excluding the Villain): awards points, marks route villagers SAFE, rotates exits.
 * - Manipulated delivery (Villain inside selected path): deducts 1 of 3 lives; 0 lives ends the run.
 */
export function resolveDispatchOutcome(roundState, tx) {
  if (!tx) return { alreadyProcessed: true, outcome: 'none' };
  if (tx.processed) return { alreadyProcessed: true, outcome: roundState.status === 'won' ? 'won' : roundState.status === 'lost' ? 'lost' : 'processed' };

  tx.processed = true;

  // Core win/success check: Engine-generated message & Headman-received message must match exactly
  const isExactMatch = tx.arrivedMessage === tx.originalMessage && !tx.corrupted;
  const villainTrait = roundState.secretVillain?.trait || null;

  if (isExactMatch) {
    const pts = calculateCleanDeliveryScore({
      level: roundState.levelNumber,
      sendsLeft: roundState.sendsLeft,
      hopCount: tx.route.length
    });
    roundState.cleanDeliveries += 1;
    roundState.score += pts;
    roundState.levelScore += pts;
    if (roundState.scoreManager) roundState.scoreManager.totalScore = roundState.score;
    tx.ptsAwarded = pts;

    if (roundState.routeMode === TRANSMISSION_MODES.MIN_HOPS_EXIT) {
      const safeSet = new Set(roundState.safeVillagerIds || []);
      tx.route.forEach(id => safeSet.add(id));
      roundState.safeVillagerIds = [...safeSet];

      if (roundState.cleanDeliveries < roundState.targetCleanDeliveries) {
        roundState.receiverAcceptsFrom = rotateExits(roundState.villagers, roundState.receiverAcceptsFrom, roundState);
      }
    }

    if (roundState.cleanDeliveries >= roundState.targetCleanDeliveries) {
      const bonus = calculateLevelClearBonus({
        level: roundState.levelNumber,
        sendsLeft: roundState.sendsLeft,
        livesLeft: roundState.lives
      });
      roundState.score += bonus;
      roundState.levelScore += bonus;
      if (roundState.scoreManager) roundState.scoreManager.totalScore = roundState.score;
      roundState.status = 'won';
      const activeVillain = roundState.villagers.find(v => v.id === roundState.villainId && !v.isEliminated);
      if (roundState.routeMode === TRANSMISSION_MODES.N_MINUS_1) {
        roundState.endReason = activeVillain
          ? `Delivered cleanly skipping traitor ${activeVillain.name} (${activeVillain.trait.name})! (+${bonus} clear bonus)`
          : `Traitor banished and message delivered safely! (+${bonus} clear bonus)`;
      } else {
        roundState.endReason = activeVillain
          ? `Delivered ${roundState.targetCleanDeliveries} clean messages while dodging ${activeVillain.name} (${activeVillain.trait.name})! (+${bonus} clear bonus)`
          : `Town cleared & all ${roundState.targetCleanDeliveries} clean dispatches delivered! (+${bonus} clear bonus)`;
      }
      return { alreadyProcessed: false, outcome: 'won', pts, bonus };
    }

    if (roundState.sendsLeft <= 0) {
      roundState.status = 'lost';
      roundState.endReason = `Out of dispatches before finishing ${roundState.targetCleanDeliveries} clean deliveries.`;
      return { alreadyProcessed: false, outcome: 'lost', pts };
    }

    roundState.currentMessage = pickCampaignMessage(Math.random, tx.originalMessage, villainTrait);
    return { alreadyProcessed: false, outcome: 'clean_continue', pts };
  }

  // Generated message and Headman received message differ -> Failed! Deduct 1 life
  roundState.lives = Math.max(0, (roundState.lives ?? 3) - 1);
  if (roundState.scoreManager) roundState.scoreManager.attemptsRemaining = roundState.lives;
  roundState.currentMessage = pickCampaignMessage(Math.random, tx.originalMessage, villainTrait);

  if (roundState.lives <= 0) {
    roundState.status = 'lost';
    roundState.endReason = `Lost all ${roundState.maxLives || 3} lives sending messages through the traitor!`;
    return { alreadyProcessed: false, outcome: 'lost', livesLeft: 0 };
  }

  return {
    alreadyProcessed: false,
    outcome: 'corrupted_continue',
    livesLeft: roundState.lives,
    outOfSends: (roundState.sendsLeft ?? 0) <= 0
  };
}
