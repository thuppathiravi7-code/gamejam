import Phaser from 'phaser';
import { DUSK_CSS, DUSK_FONTS } from '../utils/theme.js';

const ANIMAL_SOUNDS = {
  animal_dog: 'Woof!',
  animal_sheep: 'Baa~',
  animal_chicken: 'Cluck!',
  animal_cat: 'Meow~',
  animal_duck: 'Quack!'
};

export class AnimalEntity extends Phaser.GameObjects.Sprite {
  constructor(scene, config, parentContainer = null) {
    const {
      key,
      mode = 'ground', // 'ground' | 'river' | 'sky'
      homeX = 0,
      homeY = 0,
      radius = 36,
      scale = 0.56,
      speed = 26,
      tMin = 0.15,
      tMax = 0.45,
      laneOffset = 0,
      waterSystem = null,
      worldBounds = null
    } = config;

    super(scene, homeX, homeY, key, 0);
    this.scene = scene;
    this.sheetKey = key;
    this.mode = mode;
    this.homeX = homeX;
    this.homeY = homeY;
    this.radius = radius;
    this.speed = speed;
    this.waterSystem = waterSystem;
    this.wb = worldBounds;

    // River swim state
    this.riverT = (tMin + tMax) * 0.5 + (Math.random() - 0.5) * 0.08;
    this.tMin = tMin;
    this.tMax = tMax;
    this.laneOffset = laneOffset;
    this.riverDir = Math.random() > 0.5 ? 1 : -1;

    // Sky flight state
    this.skyAngle = Math.random() * Math.PI * 2;

    // Ground wander state
    this.target = this.pickTarget();
    this.waitTimer = Phaser.Math.Between(400, 1800);
    this.soundCooldown = 0;

    this.setOrigin(0.5, 0.88);
    this.setScale(scale);

    if (mode === 'river' && waterSystem) {
      const pt = waterSystem.getRiverPoint(this.riverT, this.laneOffset);
      this.setPosition(pt.x, pt.y);
      this.setDepth(4);
    } else if (mode === 'sky') {
      this.setDepth(3100);
    } else {
      this.setDepth(1000 + this.y);
    }

    this.shadow = mode === 'river'
      ? null
      : scene.add.ellipse(
        this.x,
        mode === 'sky' ? this.y + 42 : this.y,
        mode === 'sky' ? 14 : 20,
        mode === 'sky' ? 5 : 7,
        0x000000,
        mode === 'sky' ? 0.18 : 0.34
      ).setDepth(mode === 'sky' ? 995 : 999 + this.y);

    this.chirpText = scene.add.text(this.x, this.y - 32, '', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '10px',
      fontWeight: 'bold',
      color: DUSK_CSS.onPrimaryContainer,
      backgroundColor: '#1B1C1E',
      padding: { x: 5, y: 2 }
    }).setOrigin(0.5).setDepth(3050).setVisible(false);
    this.chirpTimer = null;

    if (parentContainer) {
      const items = [this, this.chirpText];
      if (this.shadow) items.unshift(this.shadow);
      parentContainer.add(items);
    } else {
      scene.add.existing(this);
    }

    if (mode === 'sky' || mode === 'river') {
      this.playMoveAnim();
    }
  }

  pickTarget() {
    const ang = Math.random() * Math.PI * 2;
    const r = (0.3 + Math.random() * 0.7) * this.radius;
    return {
      x: this.homeX + Math.cos(ang) * r,
      y: this.homeY + Math.sin(ang) * r * 0.75
    };
  }

  playMoveAnim() {
    const animKey = `${this.sheetKey}_move`;
    if (this.anims && this.scene.anims.exists(animKey)) {
      if (!this.anims.isPlaying || this.anims.currentAnim?.key !== animKey) {
        this.anims.play(animKey);
      }
    }
  }

  stopMoveAnim() {
    if (this.anims && this.anims.isPlaying) {
      this.anims.stop();
    }
    if (this.texture && this.texture.has(0)) {
      this.setFrame(0);
    }
  }

  triggerChirp() {
    const soundText = ANIMAL_SOUNDS[this.sheetKey];
    if (!soundText || this.soundCooldown > 0) return;
    this.soundCooldown = 7000;
    this.chirpText.setText(soundText).setPosition(this.x, this.y - 32).setVisible(true);
    if (this.chirpTimer) this.chirpTimer.remove();
    this.chirpTimer = this.scene.time.delayedCall(1100, () => {
      if (this.chirpText) this.chirpText.setVisible(false);
    });
  }

  update(time, delta, player) {
    const dtSec = Math.min(delta, 50) / 1000;
    if (this.soundCooldown > 0) this.soundCooldown -= delta;

    if (this.mode === 'river' && this.waterSystem) {
      this.riverT += this.riverDir * this.speed * dtSec;
      if (this.riverT >= this.tMax) {
        this.riverT = this.tMax;
        this.riverDir = -1;
      } else if (this.riverT <= this.tMin) {
        this.riverT = this.tMin;
        this.riverDir = 1;
      }

      const pt = this.waterSystem.getRiverPoint(this.riverT, this.laneOffset);
      this.setPosition(pt.x, pt.y);
      this.setFlipX((pt.tx * this.riverDir) < 0);
      this.setVisible(!this.waterSystem.isUnderBridge(pt.x, pt.y));
      this.setDepth(4);
      this.playMoveAnim();
    } else if (this.mode === 'sky') {
      this.skyAngle += this.speed * dtSec;
      const rx = this.radius * 1.45;
      const ry = this.radius * 0.85;
      const nextX = this.homeX + Math.cos(this.skyAngle) * rx;
      const nextY = this.homeY + Math.sin(this.skyAngle) * ry;
      const dx = nextX - this.x;
      this.x = nextX;
      this.y = nextY;
      this.setFlipX(dx < 0);
      this.setDepth(3100);
      this.playMoveAnim();
      if (this.shadow) {
        this.shadow.setPosition(this.x, this.y + 42).setDepth(995);
      }
    } else {
      // Ground pasture/yard behavior
      if (this.waitTimer > 0) {
        this.waitTimer -= delta;
        this.stopMoveAnim();
      } else {
        const dx = this.target.x - this.x;
        const dy = this.target.y - this.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= 3) {
          this.waitTimer = Phaser.Math.Between(1200, 3400);
          this.target = this.pickTarget();
          this.stopMoveAnim();
        } else {
          const step = this.speed * dtSec;
          this.x += (dx / dist) * step;
          this.y += (dy / dist) * step;
          this.setFlipX(dx < 0);
          this.playMoveAnim();
        }
      }

      this.setDepth(1000 + this.y);
      if (this.shadow) {
        this.shadow.setPosition(this.x, this.y).setDepth(999 + this.y);
      }
    }

    if (player && this.mode !== 'sky') {
      const distPlayer = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
      if (distPlayer < 68) {
        this.triggerChirp();
      }
    }

    if (this.chirpText.visible) {
      this.chirpText.setPosition(this.x, this.y - 32).setDepth(3050);
    }
  }

  destroy(fromScene) {
    if (this.chirpTimer) this.chirpTimer.remove();
    if (this.shadow) this.shadow.destroy();
    if (this.chirpText) this.chirpText.destroy();
    super.destroy(fromScene);
  }
}
