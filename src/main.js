import Phaser from 'phaser';
import { MenuScene } from './scenes/MenuScene.js';
import { VillageScene } from './scenes/VillageScene.js';
import { TransmissionScene } from './scenes/TransmissionScene.js';
import { InvestigationScene } from './scenes/InvestigationScene.js';
import { ResultScene } from './scenes/ResultScene.js';

const config = {
  type: Phaser.AUTO,
  width: 1280,
  height: 860,
  parent: 'game-container',
  backgroundColor: '#1a1625',
  render: {
    antialias: true,
    antialiasGL: true,
    roundPixels: true
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    resolution: 1
  },
  scene: [
    MenuScene,
    VillageScene,
    TransmissionScene,
    InvestigationScene,
    ResultScene
  ]
};

const game = new Phaser.Game(config);
export default game;
