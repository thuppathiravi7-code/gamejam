import Phaser from 'phaser';
import { DUSK_COLORS, DUSK_CSS, DUSK_FONTS } from '../utils/theme.js';

const DIR_INDEX = { down: 0, up: 1, left: 2, right: 3 };

function getDirectionFromDelta(dx, dy) {
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx < 0 ? 'left' : 'right';
  }
  return dy < 0 ? 'up' : 'down';
}

export class VillagerEntity extends Phaser.GameObjects.Sprite {
  constructor(scene, villagerData, assignment, sheetKey, compactLabels = false, parentContainer = null) {
    super(scene, assignment.doorX, assignment.doorY, sheetKey, 0);
    this.scene = scene;
    this.villagerData = villagerData;
    this.sheetKey = sheetKey;
    this.doorX = assignment.doorX;
    this.doorY = assignment.doorY;
    this.roadX = assignment.roadX;
    this.roadY = assignment.roadY;
    this.porchX = assignment.porchX;
    this.porchY = assignment.porchY;
    this.unitIndex = assignment.unitIndex || 0;
    this.compactLabels = compactLabels;

    this.state = 'inside'; // 'inside' | 'coming_out' | 'outside' | 'going_inside'
    this.walkSpeed = 88;
    this.leaveDelayTimer = 1100;
    this.onArrivedCallback = null;
    this.facing = getDirectionFromDelta(this.porchX - this.doorX, this.porchY - this.doorY);

    // Origin at feet so characters stand naturally on thresholds and porches
    this.setOrigin(0.5, 0.88);
    this.setScale(0.54);
    this.setVisible(false);
    this.setAlpha(0);
    this.setDepth(1000 + this.y);

    this.shadow = scene.add.ellipse(this.x, this.y, 22, 8, 0x000000, 0.44)
      .setDepth(999 + this.y)
      .setVisible(false);

    // Roadside Doorstep Call Spot Indicator (strictly on the road outside the home)
    this.callSpotRing = scene.add.circle(this.roadX, this.roadY, 14, DUSK_COLORS.amberGlow, 0.16)
      .setStrokeStyle(1.8, DUSK_COLORS.outline, 0.88)
      .setDepth(28);

    // Warm doorway glow right at the cottage door
    this.doorGlow = scene.add.circle(this.doorX, this.doorY - 6, 8, DUSK_COLORS.amberGlow, 0.42)
      .setDepth(27);

    // House Nameplate Pill positioned neatly above the cottage doorway
    this.tagBg = scene.add.graphics().setDepth(2900);
    const tagOffsetY = -42 - this.unitIndex * 22;
    this.tagY = this.doorY + tagOffsetY;
    const labelStr = compactLabels ? `🏠 ${villagerData.id}` : `🏠 ${villagerData.name}`;
    this.label = scene.add.text(this.doorX, this.tagY, labelStr, {
      fontFamily: DUSK_FONTS.body,
      fontSize: compactLabels ? '10.5px' : '11.5px',
      fontWeight: 'bold',
      color: DUSK_CSS.onPrimary
    }).setOrigin(0.5).setDepth(2901);

    this.speechText = scene.add.text(this.x, this.y - 54, '', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '11px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight,
      backgroundColor: '#1B1C1E',
      padding: { x: 7, y: 3 }
    }).setOrigin(0.5).setDepth(2950).setVisible(false);
    this.speechTimer = null;

    if (parentContainer) {
      parentContainer.add([
        this.doorGlow, this.callSpotRing, this.shadow, this,
        this.tagBg, this.label, this.speechText
      ]);
    } else {
      scene.add.existing(this);
    }

    this.drawHouseTag(false, false, false);
  }

  playWalk(dir) {
    this.facing = dir;
    const animKey = `${this.sheetKey}_walk_${dir}`;
    if (this.anims && this.scene.anims.exists(animKey)) {
      if (!this.anims.isPlaying || this.anims.currentAnim?.key !== animKey) {
        this.anims.play(animKey);
      }
    }
  }

  setIdle(dir) {
    this.facing = dir;
    if (this.anims && this.anims.isPlaying) {
      this.anims.stop();
    }
    const idleFrame = (DIR_INDEX[dir] || 0) * 4;
    if (this.texture && this.texture.has(idleFrame)) {
      this.setFrame(idleFrame);
    }
  }

  callOut(onArrived = null) {
    this.onArrivedCallback = onArrived;

    if (this.state === 'outside') {
      if (this.onArrivedCallback) this.onArrivedCallback();
      return;
    }

    if (this.state === 'inside') {
      // Always emerge straight from the exact cottage door
      this.setPosition(this.doorX, this.doorY);
      this.setVisible(true);
      this.shadow.setVisible(true);
      this.setAlpha(0);
      this.scene.tweens.add({
        targets: this,
        alpha: 1,
        duration: 240,
        ease: 'Sine.easeOut'
      });

      // Doorway warm light flash when door opens
      this.doorGlow.setScale(1.8).setAlpha(0.85);
      this.scene.tweens.add({
        targets: this.doorGlow,
        scaleX: 1,
        scaleY: 1,
        alpha: 0.42,
        duration: 400
      });
    } else if (this.state === 'going_inside') {
      this.setAlpha(1);
      this.setVisible(true);
      this.shadow.setVisible(true);
    }

    this.state = 'coming_out';
    this.leaveDelayTimer = 1100;
    this.showSpeech('Coming out!');
  }

  showSpeech(text) {
    this.speechText.setText(text).setPosition(this.x, this.y - 54).setVisible(true);
    if (this.speechTimer) this.speechTimer.remove();
    this.speechTimer = this.scene.time.delayedCall(1200, () => {
      if (this.speechText) this.speechText.setVisible(false);
    });
  }

  drawHouseTag(isNearby, isInspected, isCleared) {
    const prefix = isCleared ? '✓' : isInspected ? '✓' : '🏠';
    const textStr = this.compactLabels
      ? `${prefix} ${this.villagerData.id}`
      : `${prefix} ${this.villagerData.name}`;
    if (this.label.text !== textStr) {
      this.label.setText(textStr);
    }

    const w = Math.max(52, this.label.width + 16);
    const h = 20;
    const cx = this.doorX;
    const cy = this.tagY;

    const fill = isNearby
      ? DUSK_COLORS.primaryContainer
      : isCleared
        ? DUSK_COLORS.surfaceDark
        : DUSK_COLORS.surface;

    const stroke = isNearby
      ? DUSK_COLORS.primaryLight
      : isInspected
        ? DUSK_COLORS.secondaryContainer
        : DUSK_COLORS.outline;

    this.tagBg.clear();
    this.tagBg.fillStyle(fill, 0.94);
    this.tagBg.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 9);
    this.tagBg.lineStyle(isNearby ? 1.8 : 1, stroke, 1);
    this.tagBg.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 9);

    this.label.setColor(isCleared ? DUSK_CSS.muted : isInspected ? DUSK_CSS.sageMint : DUSK_CSS.onPrimary);

    this.callSpotRing.setFillStyle(
      isNearby ? DUSK_COLORS.amberGlow : isInspected ? DUSK_COLORS.secondary : DUSK_COLORS.amberGlow,
      isNearby ? 0.36 : 0.15
    );
    this.callSpotRing.setStrokeStyle(
      isNearby ? 2.2 : 1.5,
      isNearby ? DUSK_COLORS.primaryLight : isInspected ? DUSK_COLORS.secondaryContainer : DUSK_COLORS.outline,
      0.92
    );
    this.callSpotRing.setRadius(isNearby ? 17 : 13);
  }

  update(time, delta, player, isNearby = false, isInspected = false, isCleared = false) {
    if (!player) return;

    const dtSec = Math.min(delta, 50) / 1000;
    const distToRoadSpot = Phaser.Math.Distance.Between(player.x, player.y, this.roadX, this.roadY);

    if (this.state === 'coming_out') {
      const dx = this.porchX - this.x;
      const dy = this.porchY - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= 3) {
        this.x = this.porchX;
        this.y = this.porchY;
        this.state = 'outside';
        this.setIdle(getDirectionFromDelta(player.x - this.x, player.y - this.y));
        if (this.onArrivedCallback) {
          const cb = this.onArrivedCallback;
          this.onArrivedCallback = null;
          cb();
        }
      } else {
        const step = this.walkSpeed * dtSec;
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
        this.playWalk(getDirectionFromDelta(dx, dy));
      }
    } else if (this.state === 'outside') {
      this.setIdle(getDirectionFromDelta(player.x - this.x, player.y - this.y));

      if (distToRoadSpot > 125) {
        this.leaveDelayTimer -= delta;
        if (this.leaveDelayTimer <= 0) {
          this.state = 'going_inside';
          this.showSpeech('Heading back in...');
        }
      } else {
        this.leaveDelayTimer = 1100;
      }
    } else if (this.state === 'going_inside') {
      const dx = this.doorX - this.x;
      const dy = this.doorY - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= 4) {
        this.x = this.doorX;
        this.y = this.doorY;
        this.state = 'inside';
        this.setIdle('down');
        this.setVisible(false);
        this.shadow.setVisible(false);
        this.setAlpha(0);
      } else {
        const step = (this.walkSpeed * 0.85) * dtSec;
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
        this.playWalk(getDirectionFromDelta(dx, dy));
      }
    }

    this.drawHouseTag(isNearby, isInspected, isCleared);

    this.setDepth(1000 + this.y);
    this.shadow.setPosition(this.x, this.y).setDepth(999 + this.y);
    if (this.speechText.visible) {
      this.speechText.setPosition(this.x, this.y - 54).setDepth(2950);
    }
  }

  destroy(fromScene) {
    if (this.speechTimer) this.speechTimer.remove();
    if (this.shadow) this.shadow.destroy();
    if (this.callSpotRing) this.callSpotRing.destroy();
    if (this.doorGlow) this.doorGlow.destroy();
    if (this.tagBg) this.tagBg.destroy();
    if (this.label) this.label.destroy();
    if (this.speechText) this.speechText.destroy();
    super.destroy(fromScene);
  }
}
