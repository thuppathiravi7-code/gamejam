/**
 * CAMPAIGN LEVEL DEFINITIONS & WINNABLE GRAPH INITIALIZER (10 LEVELS)
 * Supports Branching Deduction (min_hops_exit) and Classic N-1 Challenge (n_minus_1).
 */
import { generateVillagers, getActiveVillagers } from './villagers.js';
import { pickVillain } from './villain.js';
import { MESSAGE_SUGGESTIONS } from './message.js';
import { applyTrait } from './traits.js';
import { getRequiredHopCount, getValidStarterIds, TRANSMISSION_MODES } from './transmission.js';
import { createRng, shuffleArray } from './random.js';

export const LEVEL_CONFIGS = [
  {
    level: 1, name: 'Small Hamlet', villagerCount: 6, sends: 5, lives: 3,
    targetCleanDeliveries: 2, targetTraitors: 1, minHops: 2, suggestionsPerVillager: 2,
    mode: TRANSMISSION_MODES.MIN_HOPS_EXIT, difficulty: 'Easy',
    description: '2-hop dispatches to green exits. Track safe villagers & catch 1 traitor.'
  },
  {
    level: 2, name: 'Meadow Crossing', villagerCount: 8, sends: 5, lives: 3,
    targetCleanDeliveries: 2, targetTraitors: 1, minHops: 3, suggestionsPerVillager: 2,
    mode: TRANSMISSION_MODES.MIN_HOPS_EXIT, difficulty: 'Easy',
    description: '3-hop routes along expanding southern & eastern cobblestone avenues.'
  },
  {
    level: 3, name: 'River Mill', villagerCount: 10, sends: 6, lives: 3,
    targetCleanDeliveries: 3, targetTraitors: 2, minHops: 3, suggestionsPerVillager: 2,
    mode: TRANSMISSION_MODES.MIN_HOPS_EXIT, difficulty: 'Medium',
    description: 'Two sequential traitors lurk among the branching marketplace!'
  },
  {
    level: 4, name: 'Market Square', villagerCount: 12, sends: 6, lives: 3,
    targetCleanDeliveries: 3, targetTraitors: 2, minHops: 3, suggestionsPerVillager: 2,
    mode: TRANSMISSION_MODES.MIN_HOPS_EXIT, difficulty: 'Medium',
    description: 'Multiple crossroads demand clever safe-list elimination.'
  },
  {
    level: 5, name: 'Lantern Ward', villagerCount: 14, sends: 6, lives: 3,
    targetCleanDeliveries: 3, targetTraitors: 2, minHops: 4, suggestionsPerVillager: 3,
    mode: TRANSMISSION_MODES.MIN_HOPS_EXIT, difficulty: 'Medium-Hard',
    description: '3 forward paths per cottage and twin river bridges.'
  },
  {
    level: 6, name: 'Harbor Town', villagerCount: 16, sends: 7, lives: 3,
    targetCleanDeliveries: 3, targetTraitors: 2, minHops: 4, suggestionsPerVillager: 3,
    mode: TRANSMISSION_MODES.MIN_HOPS_EXIT, difficulty: 'Hard',
    description: 'A bustling harbor town with 4-hop cipher routes.'
  },
  {
    level: 7, name: 'Clocktower District', villagerCount: 18, sends: 7, lives: 3,
    targetCleanDeliveries: 3, targetTraitors: 3, minHops: 4, suggestionsPerVillager: 3,
    mode: TRANSMISSION_MODES.MIN_HOPS_EXIT, difficulty: 'Hard',
    description: 'Uncover 3 traitors hiding across dense residential blocks.'
  },
  {
    level: 8, name: 'High Watch', villagerCount: 20, sends: 7, lives: 3,
    targetCleanDeliveries: 3, targetTraitors: 3, minHops: 4, suggestionsPerVillager: 3,
    mode: TRANSMISSION_MODES.MIN_HOPS_EXIT, difficulty: 'Advanced',
    description: 'High-stakes deduction through 20 interconnected homes.'
  },
  {
    level: 9, name: 'Grand Borough', villagerCount: 22, sends: 8, lives: 3,
    targetCleanDeliveries: 3, targetTraitors: 3, minHops: 5, suggestionsPerVillager: 3,
    mode: TRANSMISSION_MODES.MIN_HOPS_EXIT, difficulty: 'Very Hard',
    description: '5-hop grand dispatches across the outer boulevard.'
  },
  {
    level: 10, name: 'Crown Citadel', villagerCount: 24, sends: 8, lives: 3,
    targetCleanDeliveries: 4, targetTraitors: 4, minHops: 5, suggestionsPerVillager: 3,
    mode: TRANSMISSION_MODES.MIN_HOPS_EXIT, difficulty: 'Expert',
    description: 'The ultimate mystery: 24 homes and 4 sequential traitors!'
  }
];

export const TOTAL_CAMPAIGN_LEVELS = LEVEL_CONFIGS.length;
const UNLOCKED_LEVEL_KEY = 'villager_unlocked_level';

export function getHighestUnlockedLevel() {
  try {
    if (typeof localStorage === 'undefined') return 1;
    const raw = Number(localStorage.getItem(UNLOCKED_LEVEL_KEY));
    return Number.isInteger(raw) && raw >= 1 ? raw : 1;
  } catch {
    return 1;
  }
}

export function markLevelCleared(clearedLevel = 1) {
  const nextLv = Math.max(1, (Number(clearedLevel) || 1) + 1);
  try {
    if (typeof localStorage === 'undefined') return nextLv;
    const prev = getHighestUnlockedLevel();
    const updated = Math.max(prev, nextLv);
    localStorage.setItem(UNLOCKED_LEVEL_KEY, String(updated));
    return updated;
  } catch {
    return nextLv;
  }
}

export function syncUnlockedLevel(serverHighestLevel = 1) {
  const safeServer = Math.max(1, Number(serverHighestLevel) || 1);
  const updated = Math.max(getHighestUnlockedLevel(), safeServer);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(UNLOCKED_LEVEL_KEY, String(updated));
    }
  } catch {
    // ignore storage failures
  }
  return updated;
}

export function getLevelConfig(levelNumber = 1) {
  const safeLv = Math.max(1, Number(levelNumber) || 1);
  if (safeLv <= LEVEL_CONFIGS.length) {
    return LEVEL_CONFIGS[safeLv - 1];
  }
  const extra = safeLv - LEVEL_CONFIGS.length;
  const last = LEVEL_CONFIGS[LEVEL_CONFIGS.length - 1];
  return {
    ...last,
    level: safeLv,
    name: `Endless Citadel ${safeLv}`,
    villagerCount: Math.min(36, 24 + extra * 2),
    sends: Math.min(12, 8 + Math.floor(extra / 2)),
    targetTraitors: Math.min(6, 4 + Math.floor(extra / 2)),
    minHops: Math.min(6, 5 + Math.floor(extra / 3)),
    difficulty: 'Endless'
  };
}

export function buildGateways(villagers, rng, routeMode = TRANSMISSION_MODES.MIN_HOPS_EXIT) {
  const ids = villagers.map(v => v.id);
  if (routeMode === TRANSMISSION_MODES.N_MINUS_1) {
    return { senderConnectsTo: [...ids], receiverAcceptsFrom: [...ids] };
  }
  const exitCount = Math.max(3, Math.min(ids.length, Math.round(ids.length / 3)));
  const exits = shuffleArray(ids, rng).slice(0, exitCount);
  return { senderConnectsTo: [...ids], receiverAcceptsFrom: exits };
}

export function rotateExits(villagers, currentExits = [], options = {}, rng = Math.random) {
  const active = getActiveVillagers(villagers);
  if (active.length === 0) return [];

  const desiredCount = Math.max(2, Math.min(active.length, Math.round(villagers.length / 3)));
  const currentSet = new Set(currentExits);

  const nonCurrent = shuffleArray(active.filter(v => !currentSet.has(v.id)).map(v => v.id), rng);
  const remainingCurrent = shuffleArray(active.filter(v => currentSet.has(v.id)).map(v => v.id), rng);
  const candidateExits = [...nonCurrent, ...remainingCurrent].slice(0, desiredCount);

  if (getValidStarterIds(villagers, { ...options, routeMode: TRANSMISSION_MODES.MIN_HOPS_EXIT, receiverAcceptsFrom: candidateExits }).length > 0) {
    return candidateExits;
  }
  return currentExits.filter(id => active.some(v => v.id === id));
}

export function canLevelContinue(villagers, options = {}) {
  const activeCount = getActiveVillagers(villagers).length;
  if (activeCount === 0) return false;
  if (activeCount === 1) return true;

  const routeMode = options.routeMode || TRANSMISSION_MODES.MIN_HOPS_EXIT;
  if (routeMode === TRANSMISSION_MODES.MIN_HOPS_EXIT) {
    return getValidStarterIds(villagers, options).length > 0;
  }
  return getRequiredHopCount(villagers) >= 2 && getValidStarterIds(villagers, options).length > 0;
}

export function pickCampaignMessage(rng = Math.random, previousMsg = '', villainTrait = null) {
  let pool = MESSAGE_SUGGESTIONS.filter(m => m !== previousMsg);
  if (villainTrait) {
    const reactive = pool.filter(m => applyTrait(m, villainTrait) !== m);
    if (reactive.length > 0) pool = reactive;
  }
  const src = pool.length > 0 ? pool : MESSAGE_SUGGESTIONS;
  return src[Math.floor(rng() * src.length)];
}

/**
 * Initializes a complete backend-compatible campaign round state.
 */
export function createCampaignRound(level = 1, options = {}) {
  const base = getLevelConfig(level);
  const routeMode = options.routeMode === TRANSMISSION_MODES.N_MINUS_1
    ? TRANSMISSION_MODES.N_MINUS_1
    : TRANSMISSION_MODES.MIN_HOPS_EXIT;
  const isClassic = routeMode === TRANSMISSION_MODES.N_MINUS_1;

  const targetCleanDeliveries = isClassic ? 1 : base.targetCleanDeliveries;
  const targetTraitors = isClassic ? 1 : base.targetTraitors;
  const minHops = isClassic ? Math.max(1, base.villagerCount - 1) : base.minHops;
  const suggestionsPerVillager = isClassic ? 1 : base.suggestionsPerVillager;

  const baseSeed = Number.isInteger(options.seed) ? options.seed : Date.now();
  let chosenSeed = baseSeed >>> 0;
  let villagers = [];
  let gateways = null;
  let villain = null;

  for (let attempt = 0; attempt < 25; attempt++) {
    const attemptSeed = (baseSeed + attempt * 7919) >>> 0;
    const rng = createRng(attemptSeed);

    villagers = generateVillagers(base.villagerCount, {
      seed: attemptSeed,
      suggestionsPerVillager
    });
    gateways = buildGateways(villagers, rng, routeMode);
    villain = pickVillain(villagers, { rng });

    if (
      villain &&
      canLevelContinue(villagers, {
        routeMode,
        minHops,
        receiverAcceptsFrom: gateways.receiverAcceptsFrom
      })
    ) {
      chosenSeed = attemptSeed;
      break;
    }
  }

  const msgRng = createRng(chosenSeed ^ 0x9e3779b9);
  const currentMessage = options.customSentence || pickCampaignMessage(msgRng, '', villain?.trait);

  return {
    levelNumber: base.level,
    config: { ...base, routeMode, targetCleanDeliveries, targetTraitors, minHops, suggestionsPerVillager },
    routeMode,
    minHops,
    seed: chosenSeed,
    villagers,
    senderConnectsTo: gateways.senderConnectsTo,
    receiverAcceptsFrom: gateways.receiverAcceptsFrom,
    secretVillain: villain,
    villainId: villain?.id || null,
    targetTraitors,
    traitorsRemaining: targetTraitors,
    banishedVillains: [],
    safeVillagerIds: [],
    inspectedIds: new Set(),
    clearedIds: new Set(),
    selectedVillagerId: null,
    currentMessage,
    sendsLeft: base.sends,
    maxSends: base.sends,
    lives: base.lives,
    maxLives: base.lives,
    cleanDeliveries: 0,
    targetCleanDeliveries,
    score: Number(options.startingScore) || 0,
    levelScore: 0,
    villainsCaught: 0,
    innocentsEliminated: 0,
    clueHistory: [],
    lastSimulation: null,
    status: 'playing',
    endReason: null,
    _scoreSaved: false,
    playerNormPos: { nx: 0.16, ny: 0.545 },
    worldZoom: 1.0
  };
}
