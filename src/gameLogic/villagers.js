/**
 * VILLAGER DATA MODEL, GRAPH GENERATOR & ELIMINATION HELPERS
 * Combines Dusk character profiles with directed suggestion graphs.
 */
import { getAvailableTraits, getTraitObject } from './traits.js';
import { createRng, shuffleArray, dealFromPool } from './random.js';
import { VILLAGER_CHARACTER_SLUGS } from '../utils/assetLoader.js';

const VILLAGER_NAMES = [
  'Alice', 'Bob', 'Charlie', 'Diana', 'Eli', 'Fiona', 'George', 'Hannah',
  'Ian', 'Julia', 'Kevin', 'Luna', 'Milo', 'Nora', 'Oliver', 'Piper',
  'Quinn', 'Rosa', 'Sam', 'Tessa', 'Ulysses', 'Vera', 'Will', 'Xena',
  'Yusuf', 'Zoe', 'Arthur', 'Bella', 'Cyrus', 'Dora', 'Ezra', 'Flora',
  'Gideon', 'Hazel', 'Isaac', 'Jade'
];

export class Villager {
  constructor(id, name, trait, isVillain = false, avatar = 'villager_1', suggests = [], characterSlug = null) {
    this.id = id;
    this.name = name;
    this.trait = trait;
    this.isVillain = isVillain;
    this.avatar = avatar;
    this.characterSlug = characterSlug || VILLAGER_CHARACTER_SLUGS[0];
    this.suggests = [...suggests];
    this.isEliminated = false;
    this.status = 'active';
    this.receivedMessages = [];
    this.forwardedMessages = [];
    this.x = 0;
    this.y = 0;
  }

  resetMemory() {
    this.receivedMessages = [];
    this.forwardedMessages = [];
  }

  receiveMessage(senderId, text, step) {
    this.receivedMessages.push({ senderId, text, step });
  }

  forwardMessage(receiverId, text, step) {
    this.forwardedMessages.push({ receiverId, text, step });
  }
}

function buildSuggestions(ids, perVillager, rng) {
  const n = ids.length;
  const suggests = new Map(ids.map(id => [id, []]));
  if (n < 2) return suggests;

  // Hamiltonian cycle backbone ensures reachability across the village
  const order = shuffleArray(ids, rng);
  order.forEach((id, k) => {
    suggests.get(id).push(order[(k + 1) % n]);
  });

  const target = Math.min(perVillager, n - 1);
  for (const id of ids) {
    const list = suggests.get(id);
    const candidates = shuffleArray(
      ids.filter(other => other !== id && !list.includes(other)),
      rng
    );
    while (list.length < target && candidates.length > 0) {
      list.push(candidates.pop());
    }
  }
  return suggests;
}

export function generateVillagers(count, options = {}) {
  const { seed, suggestionsPerVillager = 2 } = options;
  const rng = seed === undefined ? Math.random : createRng(seed);
  const traitIds = getAvailableTraits();
  const dealtTraits = dealFromPool(traitIds, count, rng);

  // Shuffle display names and character skins per seed while keeping V01..Vnn stable house IDs
  const namesPool = dealFromPool(VILLAGER_NAMES, count, rng);
  const slugPool = dealFromPool(VILLAGER_CHARACTER_SLUGS, count, rng);
  const ids = dealtTraits.map((_, i) => `V${String(i + 1).padStart(2, '0')}`);
  const suggests = buildSuggestions(ids, Math.max(1, suggestionsPerVillager), rng);

  return dealtTraits.map((traitId, i) => {
    const id = ids[i];
    const traitObj = getTraitObject(traitId);
    const avatar = `avatar_${slugPool[i]}`;
    return new Villager(id, namesPool[i], traitObj, false, avatar, suggests.get(id), slugPool[i]);
  });
}

export function getActiveVillagers(villagers) {
  return villagers.filter(v => !v.isEliminated && v.status !== 'eliminated');
}

export function getVillagerById(villagers, id) {
  return villagers.find(v => v.id === id) || null;
}

export function eliminateVillager(villagers, id) {
  const target = getVillagerById(villagers, id);
  if (!target) return { villagers, eliminated: null };
  target.isEliminated = true;
  target.status = 'eliminated';
  return { villagers, eliminated: target };
}

export function isValidRoute(villagers, route) {
  if (!Array.isArray(route) || route.length === 0) return false;
  const byId = new Map(villagers.map(v => [v.id, v]));
  const seen = new Set();

  for (let i = 0; i < route.length; i++) {
    const v = byId.get(route[i]);
    if (!v || v.isEliminated || seen.has(v.id)) return false;
    seen.add(v.id);

    if (i > 0) {
      const prev = byId.get(route[i - 1]);
      if (!prev || !prev.suggests.includes(v.id)) return false;
    }
  }
  return true;
}

export function layoutVillagers(villagers, canvasWidth = 1024, canvasHeight = 768) {
  const count = villagers.length;
  const padding = 86;
  const areaWidth = canvasWidth - padding * 2;
  const areaHeight = canvasHeight - padding * 2;
  const centerX = canvasWidth / 2;
  const centerY = canvasHeight / 2;

  if (count <= 8) {
    const radius = Math.min(areaWidth, areaHeight) * 0.36;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      villagers[i].x = centerX + Math.cos(angle) * radius;
      villagers[i].y = centerY + Math.sin(angle) * radius;
    }
  } else {
    const cols = Math.ceil(Math.sqrt(count * 1.45));
    const rows = Math.ceil(count / cols);
    const cellW = areaWidth / Math.max(1, cols);
    const cellH = areaHeight / Math.max(1, rows);

    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const staggerX = (row % 2 === 1 ? cellW * 0.14 : -cellW * 0.14);
      villagers[i].x = padding + col * cellW + cellW / 2 + staggerX;
      villagers[i].y = padding + row * cellH + cellH / 2;
    }
  }
  return villagers;
}
