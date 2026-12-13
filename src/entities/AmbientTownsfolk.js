import Phaser from 'phaser';
import { getAnimatedCharacterKey, getSpriteFlipForFacing } from '../utils/characterAnimator.js';
import { spawnStepDust } from '../utils/characterMotion.js';

/**
 * Ambient townsfolk using articulated animated spritesheets from public/ who walk
 * with real striding legs between village districts and perform lively work.
 */
export class AmbientTownsfolk extends Phaser.GameObjects.Sprite {
  constructor(scene, config, parentContainer = null) {
    const {
      characterSlug = 'boy_working',
      waypoints = [],
      speed = 42,
      scale = 0.25,
      workDuration = 2100
    } = config;

    const spriteKey = getAnimatedCharacterKey(scene, characterSlug);

    const startPt = waypoints[0] || { x: 200, y: 200, workIcon: '🌾' };
    super(scene, startPt.x, startPt.y, spriteKey, 0);

    this.scene = scene;
    this.worldLayer = parentContainer;
    this.spriteKey = spriteKey;
    this.waypoints = waypoints;
    this.speed = speed;
    this.baseScale = scale;
    this.workDuration = workDuration;

    this.wpIndex = waypoints.length > 1 ? 1 : 0;
    this.state = 'walking';
    this.workTimer = 0;
    this.stridePhase = Math.random() * 6;
    this.workBobPhase = Math.random() * Math.PI * 2;
    this.dustTimer = 0;
    this.facingLeft = false;

    this.setOrigin(0.5, 0.94);
    this.setScale(this.baseScale);
    this.setAlpha(0.95);
    this.setDepth(1000 + this.y);

    this.shadow = scene.add.ellipse(this.x, this.y + 1, 19, 6, 0x000000, 0.36)
      .setDepth(999 + this.y);

    this.workBadge = scene.add.text(this.x, this.y - 62, startPt.workIcon || '🌾', {
      fontSize: '12px'
    }).setOrigin(0.5).setDepth(1060 + startPt.y).setVisible(false);

    if (parentContainer) {
      parentContainer.add([this.shadow, this, this.workBadge]);
    } else {
      scene.add.existing(this);
    }

    if (this.anims && scene.anims.exists(`${this.spriteKey}_walk`)) {
      this.anims.play(`${this.spriteKey}_walk`);
    }
  }

  playPose(poseName, timeScale = 1) {
    const key = `${this.spriteKey}_${poseName}`;
    if (this.anims && this.scene.anims.exists(key)) {
      this.anims.timeScale = timeScale;
      if (!this.anims.isPlaying || this.anims.currentAnim?.key !== key) {
        this.anims.play(key);
      }
    }
  }

  update(_time, delta) {
    if (!this.waypoints || this.waypoints.length === 0) return;
    const dtSec = Math.min(delta, 50) / 1000;

    if (this.state === 'working') {
      this.workTimer -= delta;
      this.workBobPhase += delta * 0.009;
      this.setFlipX(getSpriteFlipForFacing(this.spriteKey, this.facingLeft));
      this.setRotation(0);
      this.playPose('talk', 1.0);
      this.workBadge.setPosition(this.x, this.y - 62 + Math.sin(this.workBobPhase) * 3);

      if (this.workTimer <= 0) {
        this.workBadge.setVisible(false);
        this.wpIndex = (this.wpIndex + 1) % this.waypoints.length;
        this.state = 'walking';
      }
    } else {
      const target = this.waypoints[this.wpIndex];
      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= 4) {
        this.x = target.x;
        this.y = target.y;
        if (target.workIcon) {
          this.workBadge.setText(target.workIcon).setPosition(this.x, this.y - 62).setVisible(true);
        }
        this.workTimer = this.workDuration + Phaser.Math.Between(-400, 600);
        this.state = 'working';
      } else {
        const step = this.speed * dtSec;
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
        if (Math.abs(dx) > 0.1) this.facingLeft = dx < 0;
        this.setFlipX(getSpriteFlipForFacing(this.spriteKey, this.facingLeft));
        this.setRotation(0);
        this.playPose('walk', 0.92);
        this.stridePhase += dtSec * 12;
        if (this.shadow) {
          const pulse = Math.abs(Math.sin(this.stridePhase));
          this.shadow.setScale(1 - pulse * 0.16, 1 - pulse * 0.10);
        }

        this.dustTimer += delta;
        if (this.dustTimer > 380) {
          this.dustTimer = 0;
          spawnStepDust(this.scene, this.worldLayer, this.x, this.y);
        }
      }
    }

    this.setDepth(1000 + this.y);
    this.shadow.setPosition(this.x, this.y + 1).setDepth(999 + this.y);
    this.workBadge.setDepth(1060 + this.y);
  }

  destroy(fromScene) {
    if (this.shadow) this.shadow.destroy();
    if (this.workBadge) this.workBadge.destroy();
    super.destroy(fromScene);
  }
}
