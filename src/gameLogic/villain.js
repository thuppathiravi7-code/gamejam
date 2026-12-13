import { getRandomTrait } from './traits.js';
import { createRng, shuffleArray } from './random.js';

export function getEligibleVillains(villagers, previousTraitId = null) {
  const activeNonHonest = villagers.filter(
    v => !v.isEliminated && v.status !== 'eliminated' && v.trait?.id !== 'honest'
  );
  if (activeNonHonest.length === 0) return [];

  if (typeof previousTraitId === 'string' && previousTraitId.length > 0) {
    const diff = activeNonHonest.filter(v => v.trait?.id !== previousTraitId);
    if (diff.length > 0) return diff;
  }
  return activeNonHonest;
}

export function pickVillain(villagers, options = {}) {
  const { seed, rng, previousTrait = null } = options;
  const candidates = getEligibleVillains(villagers, previousTrait);
  if (candidates.length === 0) return null;

  const generator = seed !== undefined ? createRng(seed) : rng || Math.random;
  const [chosen] = shuffleArray(candidates, generator);
  villagers.forEach(v => { v.isVillain = v.id === chosen.id; });
  return chosen;
}

export function respawnVillain(villagers, previousTraitId = null, options = {}) {
  return pickVillain(villagers, { ...options, previousTrait: previousTraitId });
}

export function isVillain(villainId, villagerId) {
  return Boolean(villainId && villagerId && villainId === villagerId);
}

export class VillainManager {
  constructor() {
    this.currentVillainId = null;
    this.eliminatedVillains = new Set();
  }

  assignSecretVillain(villagers, previousTraitId = null, options = {}) {
    const chosen = pickVillain(villagers, { ...options, previousTrait: previousTraitId });
    if (!chosen) return null;
    villagers.forEach(v => {
      v.isVillain = v.id === chosen.id;
      if (!v.trait || v.trait.id === 'villain') {
        v.trait = getRandomTrait(['villain', 'honest']);
      }
    });
    this.currentVillainId = chosen.id;
    return chosen;
  }

  verifyAccusation(accusedId) {
    return accusedId === this.currentVillainId;
  }

  eliminateCurrentVillain() {
    if (this.currentVillainId) {
      this.eliminatedVillains.add(this.currentVillainId);
    }
  }

  reset() {
    this.currentVillainId = null;
    this.eliminatedVillains.clear();
  }
}
