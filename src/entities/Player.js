import Phaser from 'phaser';
import { SoundFX } from '../utils/audioSystem.js';
import { DUSK_COLORS } from '../utils/theme.js';
import { getCharacterSpriteKey } from '../utils/assetLoader.js';
import { getAnimatedCharacterKey, getSpriteFlipForFacing } from '../utils/characterAnimator.js';
import { spawnStepDust } from '../utils/characterMotion.js';

export class Player extends Phaser.GameObjects.Sprite {
  constructor(scene, x, y, textureKey = 'char_hero', parentContainer = null) {
    const resolvedKey = getAnimatedCharacterKey(scene, 'hero');
    super(scene, x, y, resolvedKey, 0);

    this.scene = scene;
    this.worldLayer = parentContainer;
    this.sheetKey = resolvedKey;
    this.baseScale = resolvedKey.startsWith('charanim_') ? 0.28 : 0.30;

    this.speed = 235;
    this.sprintSpeed = 345;

    this.setOrigin(0.5, 0.94);
    this.setScale(this.baseScale);
    this.setDepth(1000 + this.y);
    this.facing = 'right';
    this.facingLeft = false;
    this.setFlipX(getSpriteFlipForFacing(this.sheetKey, this.facingLeft));
    this.stepTimer = 0;
    this.stridePhase = 0;
    this.idleClock = 0;

    this.lanternAura = scene.add.circle(x, y - 20, 34, DUSK_COLORS.amberGlow, 0.16)
      .setDepth(998 + this.y);
    this.shadow = scene.add.ellipse(x, y, 22, 7, 0x000000, 0.44)
      .setDepth(999 + this.y);

    if (parentContainer) {
      parentContainer.add([this.lanternAura, this.shadow, this]);
    } else {
      scene.add.existing(this);
    }

    const idleAnim = `${this.sheetKey}_idle`;
    if (this.anims && scene.anims.exists(idleAnim)) {
      this.anims.play(idleAnim);
    }
  }

  move(vx, vy, delta = 16, bounds = null, isSprinting = false) {
    const dtSec = Math.min(delta, 50) / 1000;
    this.idleClock += dtSec;

    const activeSpeed = isSprinting ? this.sprintSpeed : this.speed;
    const stepDist = activeSpeed * dtSec;
    let nextX = this.x + vx * stepDist;
    let nextY = this.y + vy * stepDist;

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
      this.stop(delta);
      return;
    }

    if (Math.abs(movedX) > 0.08) {
      this.facingLeft = movedX < 0;
      this.facing = this.facingLeft ? 'left' : 'right';
    }
    this.setFlipX(getSpriteFlipForFacing(this.sheetKey, this.facingLeft));
    this.setOrigin(0.5, 0.94);
    this.setScale(this.baseScale);
    this.setRotation(0);

    const walkAnim = `${this.sheetKey}_walk`;
    if (this.anims && this.scene.anims.exists(walkAnim)) {
      this.anims.timeScale = isSprinting ? 1.48 : 1.05;
      if (!this.anims.isPlaying || this.anims.currentAnim?.key !== walkAnim) {
        this.anims.play(walkAnim);
      }
    }

    this.stridePhase += dtSec * (isSprinting ? 19 : 14);
    if (this.shadow) {
      const pulse = Math.abs(Math.sin(this.stridePhase));
      this.shadow.setScale(1 - pulse * 0.18, 1 - pulse * 0.12);
      this.shadow.setAlpha(0.44 - pulse * 0.12);
    }

    this.stepTimer += delta;
    if (this.stepTimer > (isSprinting ? 190 : 270)) {
      this.stepTimer = 0;
      SoundFX.playStep(isSprinting);
      spawnStepDust(this.scene, this.worldLayer, this.x, this.y);
    }

    this.syncAttachments();
  }

  stop(delta = 16) {
    this.idleClock += Math.min(delta, 50) / 1000;
    this.setFlipX(getSpriteFlipForFacing(this.sheetKey, this.facingLeft));
    this.setOrigin(0.5, 0.94);
    this.setScale(this.baseScale);
    this.setRotation(0);

    const idleAnim = `${this.sheetKey}_idle`;
    if (this.anims && this.scene.anims.exists(idleAnim)) {
      this.anims.timeScale = 1.0;
      if (!this.anims.isPlaying || this.anims.currentAnim?.key !== idleAnim) {
        this.anims.play(idleAnim);
      }
    }
    if (this.shadow) {
      this.shadow.setScale(1, 1);
      this.shadow.setAlpha(0.44);
    }
    this.syncAttachments();
  }

  syncAttachments() {
    this.setDepth(1000 + this.y);
    if (this.shadow) this.shadow.setPosition(this.x, this.y + 1).setDepth(999 + this.y);
    if (this.lanternAura) this.lanternAura.setPosition(this.x, this.y - 18).setDepth(998 + this.y);
  }

  destroy(fromScene) {
    if (this.shadow) this.shadow.destroy();
    if (this.lanternAura) this.lanternAura.destroy();
    super.destroy(fromScene);
  }
}
