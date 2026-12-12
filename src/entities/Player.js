import Phaser from 'phaser';
import { SoundFX } from '../utils/audioSystem.js';

export class Player extends Phaser.GameObjects.Sprite {
  constructor(scene, x, y, textureKey = 'player_hero') {
    super(scene, x, y, textureKey);
    this.scene = scene;
    scene.add.existing(this);

    if (scene.physics) {
      scene.physics.add.existing(this);
      this.body.setCollideWorldBounds(true);
      this.body.setSize(24, 24);
      this.body.setOffset(6, 20);
    }

    this.speed = 220;
    this.setScale(1.2);
    this.setDepth(this.y);
    this.facing = 'down';

    this.stepTimer = 0;
  }

  /**
   * Updates player position with strict world boundary clamping
   */
  move(vx, vy, delta = 16) {
    const { width, height } = this.scene.scale;

    const stepDist = (this.speed * 0.016);
    const targetX = this.x + vx * stepDist;
    const targetY = this.y + vy * stepDist;

    // Strict Road-Only Constraint
    if (this.scene.roadSystem) {
      const clamped = this.scene.roadSystem.clampToRoad(targetX, targetY);
      this.x = clamped.x;
      this.y = clamped.y;
    } else {
      this.x = targetX;
      this.y = targetY;
    }

    // Border Clamping
    this.x = Phaser.Math.Clamp(this.x, 40, width - 40);
    this.y = Phaser.Math.Clamp(this.y, 100, height - 80);

    let dir = this.facing;
    if (vx < 0) dir = 'left';
    else if (vx > 0) dir = 'right';
    else if (vy < 0) dir = 'up';
    else if (vy > 0) dir = 'down';

    if (dir !== this.facing) {
      this.facing = dir;
      const key = `player_hero_${dir}`;
      if (this.scene.textures.exists(key)) {
        this.setTexture(key);
      }
    }

    // Footstep audio
    this.stepTimer += delta;
    if (this.stepTimer > 280) {
      this.stepTimer = 0;
      SoundFX.playStep();
    }

    // Dynamic 2.5D Depth Sorting
    this.setDepth(this.y);
  }

  stop() {
    if (this.body) {
      this.body.setVelocity(0, 0);
    }
  }
}
