import Phaser from 'phaser';
import { SoundFX } from '../utils/audioSystem.js';
import { DUSK_COLORS } from '../utils/theme.js';

const DIR_INDEX = { down: 0, up: 1, left: 2, right: 3 };

export class Player extends Phaser.GameObjects.Sprite {
  constructor(scene, x, y, textureKey = 'player_hero_sheet', parentContainer = null) {
    const sheetKey = scene.textures.exists(textureKey) ? textureKey : 'player_hero_down';
    super(scene, x, y, sheetKey, 0);
    this.scene = scene;
    this.sheetKey = sheetKey;
    this.baseScale = 0.56;

    this.speed = 230;
    this.sprintSpeed = 340;

    // Origin at the exact bottom of the boots so feet stay strictly on the road
    this.setOrigin(0.5, 0.88);
    this.setScale(this.baseScale);
    this.setDepth(1000 + this.y);
    this.facing = 'down';
    this.stepTimer = 0;

    this.lanternAura = scene.add.circle(x, y - 16, 36, DUSK_COLORS.amberGlow, 0.16)
      .setDepth(998 + this.y);
    this.shadow = scene.add.ellipse(x, y, 24, 9, 0x000000, 0.44)
      .setDepth(999 + this.y);

    if (parentContainer) {
      parentContainer.add([this.lanternAura, this.shadow, this]);
    } else {
      scene.add.existing(this);
    }
  }

  move(vx, vy, delta = 16, bounds = null, isSprinting = false) {
    const activeSpeed = isSprinting ? this.sprintSpeed : this.speed;
    const stepDist = (activeSpeed * Math.min(delta, 50)) / 1000;
    let nextX = this.x + vx * stepDist;
    let nextY = this.y + vy * stepDist;

    // Enforce strict road-only movement constraint on feet
    if (this.scene.roadSystem) {
      const clamped = this.scene.roadSystem.clampToRoad(nextX, nextY);
      nextX = clamped.x;
      nextY = clamped.y;
    }

    if (bounds) {
      nextX = Phaser.Math.Clamp(nextX, bounds.x + 22, bounds.x + bounds.w - 22);
      nextY = Phaser.Math.Clamp(nextY, bounds.y + 30, bounds.y + bounds.h - 14);
    }

    const movedX = nextX - this.x;
    const movedY = nextY - this.y;
    const movedDist = Math.hypot(movedX, movedY);
    this.x = nextX;
    this.y = nextY;

    if (movedDist < 0.15) {
      this.stop();
      return;
    }

    // Face actual movement direction along the road
    let dir = this.facing;
    if (Math.abs(movedX) >= Math.abs(movedY)) {
      dir = movedX < 0 ? 'left' : 'right';
    } else {
      dir = movedY < 0 ? 'up' : 'down';
    }
    this.facing = dir;

    const animKey = `${this.sheetKey}_walk_${dir}`;
    if (this.anims && this.scene.anims.exists(animKey)) {
      this.anims.timeScale = isSprinting ? 1.45 : 1.0;
      if (!this.anims.isPlaying || this.anims.currentAnim?.key !== animKey) {
        this.anims.play(animKey);
      }
    }

    this.stepTimer += delta;
    if (this.stepTimer > (isSprinting ? 210 : 290)) {
      this.stepTimer = 0;
      SoundFX.playStep();
    }

    this.syncAttachments();
  }

  stop() {
    if (this.anims && this.anims.isPlaying) {
      this.anims.stop();
    }
    const idleFrame = (DIR_INDEX[this.facing] || 0) * 4;
    if (this.texture && this.texture.has(idleFrame)) {
      this.setFrame(idleFrame);
    }
    this.syncAttachments();
  }

  syncAttachments() {
    this.setDepth(1000 + this.y);
    if (this.shadow) {
      this.shadow.setPosition(this.x, this.y).setDepth(999 + this.y);
    }
    if (this.lanternAura) {
      this.lanternAura.setPosition(this.x, this.y - 16).setDepth(998 + this.y);
    }
  }

  destroy(fromScene) {
    if (this.shadow) this.shadow.destroy();
    if (this.lanternAura) this.lanternAura.destroy();
    super.destroy(fromScene);
  }
}
