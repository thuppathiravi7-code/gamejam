/**
 * VILLAIN MANAGEMENT SYSTEM
 * Manages secret villain selection, accusations, and culprit elimination.
 */

import { TRAITS } from './traits.js';

export class VillainManager {
  constructor() {
    this.currentVillainId = null;
    this.eliminatedVillains = new Set();
  }

  /**
   * Assigns a new secret villain among eligible villagers
   */
  assignSecretVillain(villagers) {
    const eligible = villagers.filter(v => !this.eliminatedVillains.has(v.id));
    if (eligible.length === 0) return null;

    // Pick random eligible villager
    const chosenIndex = Math.floor(Math.random() * eligible.length);
    const villain = eligible[chosenIndex];

    // Reset all villagers' villain flag first
    villagers.forEach(v => {
      if (v.isVillain) {
        v.isVillain = false;
        v.trait = TRAITS.HONEST;
      }
    });

    villain.isVillain = true;
    villain.trait = TRAITS.VILLAIN;
    this.currentVillainId = villain.id;

    return villain;
  }

  /**
   * Verifies if accused villager ID is the true villain
   */
  verifyAccusation(accusedId) {
    return accusedId === this.currentVillainId;
  }

  /**
   * Eliminates the current villain and records elimination
   */
  eliminateCurrentVillain() {
    if (this.currentVillainId) {
      this.eliminatedVillains.add(this.currentVillainId);
    }
  }

  /**
   * Resets villain manager history
   */
  reset() {
    this.currentVillainId = null;
    this.eliminatedVillains.clear();
  }
}
