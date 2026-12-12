/**
 * LEVEL CONFIGURATION SYSTEM
 * Configures population, topology mode, difficulty parameters across 10 levels.
 */

import { TRANSMISSION_MODES } from './transmission.js';

export const LEVEL_CONFIGS = [
  {
    level: 1,
    name: "Small Village",
    villagerCount: 5,
    difficulty: "Easy",
    mode: TRANSMISSION_MODES.ONE_TO_ONE,
    description: "A simple linear chain. Trace the message from person to person."
  },
  {
    level: 2,
    name: "Growing Community",
    villagerCount: 7,
    difficulty: "Easy",
    mode: TRANSMISSION_MODES.ONE_TO_ONE,
    description: "A slightly longer chain of villagers."
  },
  {
    level: 3,
    name: "Branching Paths",
    villagerCount: 10,
    difficulty: "Medium",
    mode: TRANSMISSION_MODES.ONE_TO_MANY,
    description: "The message splits into multiple branches!"
  },
  {
    level: 4,
    name: "Crossroads",
    villagerCount: 12,
    difficulty: "Medium",
    mode: TRANSMISSION_MODES.ONE_TO_MANY,
    description: "Multiple villagers forward to separate groups."
  },
  {
    level: 5,
    name: "Busy Marketplace",
    villagerCount: 15,
    difficulty: "Medium-Hard",
    mode: TRANSMISSION_MODES.ONE_TO_MANY,
    description: "A larger town with wide message distribution."
  },
  {
    level: 6,
    name: "The Grand Square",
    villagerCount: 20,
    difficulty: "Hard",
    mode: TRANSMISSION_MODES.ONE_TO_MANY,
    description: "20 villagers receiving and passing word quickly."
  },
  {
    level: 7,
    name: "Tangled Web",
    villagerCount: 22,
    difficulty: "Hard",
    mode: TRANSMISSION_MODES.NETWORK,
    description: "Network transmission with cross-links!"
  },
  {
    level: 8,
    name: "Whispering Town",
    villagerCount: 25,
    difficulty: "Advanced",
    mode: TRANSMISSION_MODES.NETWORK,
    description: "Complex network connections make investigation tricky."
  },
  {
    level: 9,
    name: "Labyrinth of Rumors",
    villagerCount: 30,
    difficulty: "Very Hard",
    mode: TRANSMISSION_MODES.NETWORK,
    description: "30 villagers interconnected in a web of rumors."
  },
  {
    level: 10,
    name: "Metropolis Mystery",
    villagerCount: 35,
    difficulty: "Expert",
    mode: TRANSMISSION_MODES.NETWORK,
    description: "The ultimate challenge. 35 villagers and complex network paths!"
  }
];

export function getLevelConfig(levelNumber) {
  const idx = Math.max(0, Math.min(levelNumber - 1, LEVEL_CONFIGS.length - 1));
  return LEVEL_CONFIGS[idx];
}
