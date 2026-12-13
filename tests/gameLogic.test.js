import test from 'node:test';
import assert from 'node:assert/strict';
import { createCampaignRound, TOTAL_CAMPAIGN_LEVELS, syncUnlockedLevel } from '../src/gameLogic/levels.js';
import { transmitMessage, validateTransmissionRoute, TRANSMISSION_MODES } from '../src/gameLogic/transmission.js';
import { resolveDispatchOutcome } from '../src/gameLogic/dispatch.js';
import { resolveAccusation } from '../src/gameLogic/accusation.js';

function findValidRoute(roundState, { includeId = null, excludeId = null } = {}) {
  const { villagers, senderConnectsTo, receiverAcceptsFrom, minHops, routeMode } = roundState;
  const byId = new Map(villagers.map(v => [v.id, v]));
  const exitSet = new Set(receiverAcceptsFrom);
  const targetHops = routeMode === TRANSMISSION_MODES.N_MINUS_1
    ? villagers.filter(v => !v.isEliminated).length - 1
    : minHops;

  const queue = [];
  for (const startId of senderConnectsTo) {
    if (excludeId && startId === excludeId) continue;
    const v = byId.get(startId);
    if (v && !v.isEliminated) queue.push([startId]);
  }

  while (queue.length > 0) {
    const path = queue.shift();
    const lastId = path[path.length - 1];
    if (path.length >= targetHops && exitSet.has(lastId)) {
      if (!includeId || path.includes(includeId)) {
        const check = validateTransmissionRoute(villagers, path, roundState);
        if (check.valid) return path;
      }
    }
    if (path.length >= villagers.length) continue;
    const last = byId.get(lastId);
    for (const nextId of last?.suggests || []) {
      if (path.includes(nextId)) continue;
      if (excludeId && nextId === excludeId) continue;
      const nv = byId.get(nextId);
      if (nv && !nv.isEliminated) {
        queue.push([...path, nextId]);
      }
    }
  }
  return null;
}

test('createCampaignRound builds solvable rounds across all 15 campaign levels + endless', () => {
  for (let lv = 1; lv <= TOTAL_CAMPAIGN_LEVELS + 1; lv++) {
    const round = createCampaignRound(lv, { seed: 1000 + lv });
    assert.equal(round.levelNumber, lv);
    assert.ok(round.villagers.length >= 5, `Level ${lv} should have >= 5 villagers`);
    assert.ok(round.villainId, `Level ${lv} should have an active villainId`);
    assert.ok(round.sendsLeft >= 3, `Level ${lv} should have >= 3 sends`);
    assert.equal(round.lives, 3);
    const cleanRoute = findValidRoute(round, { excludeId: round.villainId });
    assert.ok(cleanRoute, `Level ${lv} must have at least one valid route avoiding villain`);
  }
});

test('transmitMessage & resolveDispatchOutcome reward clean delivery and mark route safe', () => {
  const round = createCampaignRound(1, { seed: 4242 });
  const cleanRoute = findValidRoute(round, { excludeId: round.villainId });
  assert.ok(cleanRoute, 'Expected a clean route for level 1');

  const sim = transmitMessage(round.villagers, cleanRoute, round.currentMessage, round.villainId, round);
  assert.equal(sim.corrupted, false);
  assert.equal(sim.arrivedMessage, round.currentMessage);

  const tx = {
    route: cleanRoute,
    originalMessage: round.currentMessage,
    arrivedMessage: sim.arrivedMessage,
    corrupted: sim.corrupted,
    processed: false
  };
  const outcome = resolveDispatchOutcome(round, tx);
  assert.equal(outcome.outcome, 'clean_continue');
  assert.equal(round.cleanDeliveries, 1);
  for (const id of cleanRoute) {
    assert.ok(round.safeVillagerIds.includes(id), `Villager ${id} should be marked safe`);
  }
});

test('tampered dispatch always alters message, flags outOfSends, and ends run after 3 lives', () => {
  const round = createCampaignRound(2, { seed: 7777 });
  const dirtyRoute = findValidRoute(round, { includeId: round.villainId });
  assert.ok(dirtyRoute, 'Expected a valid route passing through the villain');

  for (let hit = 1; hit <= 3; hit++) {
    round.sendsLeft = hit === 1 ? 0 : 2;
    const customMsg = 'Hold the gate';
    const sim = transmitMessage(round.villagers, dirtyRoute, customMsg, round.villainId, round);
    assert.equal(sim.corrupted, true);
    assert.notEqual(sim.arrivedMessage, customMsg, 'Villain must always alter the message');

    const res = resolveDispatchOutcome(round, {
      route: dirtyRoute,
      originalMessage: customMsg,
      arrivedMessage: sim.arrivedMessage,
      corrupted: sim.corrupted,
      processed: false
    });

    if (hit < 3) {
      assert.equal(res.outcome, 'corrupted_continue');
      assert.equal(res.livesLeft, 3 - hit);
      if (hit === 1) assert.equal(res.outOfSends, true);
    } else {
      assert.equal(res.outcome, 'lost');
      assert.equal(round.status, 'lost');
    }
  }
});

test('resolveAccusation avoids safeVillagerIds on respawn, grants +1 send, and wins on final traitor', () => {
  const round = createCampaignRound(5, { seed: 5555 });
  assert.ok(round.targetTraitors >= 2, 'Level 5 should have multiple sequential traitors');

  // Mark an innocent non-villain villager as verified safe
  const safeInnocent = round.villagers.find(v => v.id !== round.villainId && v.trait?.id !== 'honest');
  if (safeInnocent) round.safeVillagerIds = [safeInnocent.id];

  const sendsBefore = round.sendsLeft;
  const firstTraitorId = round.villainId;
  const firstRes = resolveAccusation(round, firstTraitorId);
  assert.equal(firstRes.caughtTraitor, true);
  assert.equal(firstRes.outcome, 'continue_traitor');
  assert.equal(round.sendsLeft, sendsBefore + 1, 'Catching a sequential traitor grants +1 send');
  assert.notEqual(round.villainId, firstTraitorId);
  if (safeInnocent) {
    assert.notEqual(round.villainId, safeInnocent.id, 'Respawned traitor should exclude verified safe villagers');
  }

  // Catch remaining traitor(s)
  let guard = 0;
  let finalRes = firstRes;
  while (round.status === 'playing' && guard < 10) {
    finalRes = resolveAccusation(round, round.villainId);
    guard++;
  }
  assert.equal(finalRes.outcome, 'win');
  assert.equal(round.status, 'won');
});

test('accusing an innocent villager spares them, marks them safe, and costs 1 life', () => {
  const round = createCampaignRound(1, { seed: 9191 });
  const innocent = round.villagers.find(v => v.id !== round.villainId);
  assert.ok(innocent, 'Expected an innocent villager');

  const livesBefore = round.lives;
  const res = resolveAccusation(round, innocent.id);
  assert.equal(res.caughtTraitor, false);
  assert.equal(res.outcome, 'continue_innocent');
  assert.equal(innocent.isEliminated, false, 'Innocent villager must NOT be eliminated');
  assert.equal(round.lives, livesBefore - 1, 'Player loses 1 life for accusing an innocent');
  assert.ok(round.safeVillagerIds.includes(innocent.id), 'Spared innocent should be marked safe');
});

test('syncUnlockedLevel returns at least the server highest level', () => {
  assert.equal(syncUnlockedLevel(6), 6);
  assert.equal(syncUnlockedLevel(0), 1);
});
