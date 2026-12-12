/**
 * VILLAGER DATA MODEL & DYNAMIC GENERATOR
 */

import { TRAIT_LIST, TRAITS } from './traits.js';

const VILLAGER_NAMES = [
  "Alice", "Bob", "Charlie", "Diana", "Eli", "Fiona", "George", "Hannah",
  "Ian", "Julia", "Kevin", "Luna", "Milo", "Nora", "Oliver", "Piper",
  "Quinn", "Rosa", "Sam", "Tessa", "Ulysses", "Vera", "Will", "Xena",
  "Yusuf", "Zoe", "Arthur", "Bella", "Cyrus", "Dora", "Ezra", "Flora",
  "Gideon", "Hazel", "Isaac", "Jade"
];

const VILLAGER_AVATARS = [
  'villager_1', 'villager_2', 'villager_3', 'villager_4',
  'villager_5', 'villager_6', 'villager_7', 'villager_8'
];

export class Villager {
  constructor(id, name, trait, isVillain = false, avatar = 'villager_1') {
    this.id = id;
    this.name = name;
    this.trait = trait; // Trait object from TRAITS
    this.isVillain = isVillain;
    this.avatar = avatar;
    this.receivedMessages = [];  // Array of { senderId, text, step }
    this.forwardedMessages = []; // Array of { receiverId, text, step }
    this.x = 0;
    this.y = 0;
    this.status = 'active'; // 'active', 'eliminated', 'suspect'
  }

  /**
   * Resets memory for a new transmission round
   */
  resetMemory() {
    this.receivedMessages = [];
    this.forwardedMessages = [];
  }

  /**
   * Record a received message
   */
  receiveMessage(senderId, text, step) {
    this.receivedMessages.push({ senderId, text, step });
  }

  /**
   * Record a forwarded message
   */
  forwardMessage(receiverId, text, step) {
    this.forwardedMessages.push({ receiverId, text, step });
  }

  /**
   * Get the primary received message for display
   */
  getPrimaryReceivedMessage() {
    return this.receivedMessages.length > 0 ? this.receivedMessages[0].text : null;
  }

  /**
   * Get the primary forwarded message for display
   */
  getPrimaryForwardedMessage() {
    return this.forwardedMessages.length > 0 ? this.forwardedMessages[0].text : null;
  }
}

/**
 * Generate a list of villagers for a level
 * @param {number} count Number of villagers to generate
 * @param {number} villainIndex Index of the villain (if null, picked randomly)
 */
export function generateVillagers(count, villainIndex = null) {
  const villagers = [];
  const namesPool = [...VILLAGER_NAMES];
  const traitsPool = [...TRAIT_LIST];

  // Pick villain index if not provided
  const chosenVillainIdx = villainIndex !== null ? villainIndex : Math.floor(Math.random() * count);

  for (let i = 0; i < count; i++) {
    const id = `V${String(i + 1).padStart(2, '0')}`;

    // Pick name without replacement if possible
    const nameIdx = i % namesPool.length;
    const name = namesPool[nameIdx];

    // Pick trait (reserve TRAITS.VILLAIN for villain or assign traits dynamically)
    const isVillain = (i === chosenVillainIdx);
    let trait;

    if (isVillain) {
      trait = TRAITS.VILLAIN;
    } else {
      // Pick non-villain trait
      const availableTraits = traitsPool.filter(t => t.id !== 'villain');
      trait = availableTraits[i % availableTraits.length];
    }

    const avatar = VILLAGER_AVATARS[i % VILLAGER_AVATARS.length];
    const villager = new Villager(id, name, trait, isVillain, avatar);
    villagers.push(villager);
  }

  return villagers;
}

/**
 * Position villagers in a pleasing layout grid / circle for Phaser display
 */
export function layoutVillagers(villagers, canvasWidth = 1024, canvasHeight = 768) {
  const count = villagers.length;
  const padding = 100;
  const areaWidth = canvasWidth - padding * 2;
  const areaHeight = canvasHeight - padding * 2;
  const centerX = canvasWidth / 2;
  const centerY = canvasHeight / 2 + 30;

  if (count <= 7) {
    // Circle layout for small count
    const radius = Math.min(areaWidth, areaHeight) * 0.35;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      villagers[i].x = centerX + Math.cos(angle) * radius;
      villagers[i].y = centerY + Math.sin(angle) * radius;
    }
  } else {
    // Multi-row grid layout for larger count
    const cols = Math.ceil(Math.sqrt(count * 1.3));
    const rows = Math.ceil(count / cols);
    const spacingX = areaWidth / (cols + 1);
    const spacingY = areaHeight / (rows + 1);

    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      villagers[i].x = padding + spacingX * (col + 1);
      villagers[i].y = padding + 40 + spacingY * (row + 1);
    }
  }

  return villagers;
}
