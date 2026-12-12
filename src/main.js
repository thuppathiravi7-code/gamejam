import Phaser from 'phaser';
import { MenuScene } from './scenes/MenuScene.js';
import { VillageScene } from './scenes/VillageScene.js';
import { TransmissionScene } from './scenes/TransmissionScene.js';
import { InvestigationScene } from './scenes/InvestigationScene.js';
import { ResultScene } from './scenes/ResultScene.js';

export function getDevicePixelRatio() {
  return Math.min(Math.max(window.devicePixelRatio || 1, 1), 2.5);
}

// Supersample all Phaser Text objects globally for crisp HiDPI typography
const origFactoryText = Phaser.GameObjects.GameObjectFactory.prototype.text;
Phaser.GameObjects.GameObjectFactory.prototype.text = function (x, y, text, style) {
  const hiResStyle = Object.assign({ resolution: Math.max(2, getDevicePixelRatio()) }, style || {});
  return origFactoryText.call(this, x, y, text, hiResStyle);
};

const dpr = getDevicePixelRatio();

const config = {
  type: Phaser.AUTO,
  width: Math.round(window.innerWidth * dpr),
  height: Math.round(window.innerHeight * dpr),
  parent: 'game-container',
  backgroundColor: '#121613',
  render: {
    antialias: true,
    antialiasGL: true,
    pixelArt: false,
    roundPixels: false,
    mipmapFilter: 'LINEAR_MIPMAP_LINEAR'
  },
  scale: {
    mode: Phaser.Scale.NONE,
    zoom: 1 / dpr,
    autoCenter: Phaser.Scale.NO_CENTER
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

// Keep native HiDPI physical pixel backing synced on window/DPI resizes
let resizeTimer = null;
window.addEventListener('resize', () => {
  if (resizeTimer) clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const nextDpr = getDevicePixelRatio();
    const targetW = Math.round(window.innerWidth * nextDpr);
    const targetH = Math.round(window.innerHeight * nextDpr);
    game.scale.setZoom(1 / nextDpr);
    game.scale.resize(targetW, targetH);
  }, 100);
});

export default game;
