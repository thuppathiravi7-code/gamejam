import Phaser from 'phaser';
import { DUSK_COLORS, DUSK_CSS, DUSK_FONTS } from '../utils/theme.js';
import { getPortraitKey } from '../utils/assetLoader.js';
import { getAnimatedCharacterKey, getSpriteFlipForFacing } from '../utils/characterAnimator.js';
import { spawnStepDust } from '../utils/characterMotion.js';

export class VillagerEntity extends Phaser.GameObjects.Sprite {
  constructor(scene, villagerData, assignment, characterSlugOrKey, compactLabels = false, parentContainer = null) {
    const spriteKey = getAnimatedCharacterKey(scene, villagerData.characterSlug || characterSlugOrKey);

    super(scene, assignment.doorX, assignment.doorY, spriteKey, 0);
    this.scene = scene;
    this.worldLayer = parentContainer;
    this.villagerData = villagerData;
    this.spriteKey = spriteKey;
    this.doorX = assignment.doorX;
    this.doorY = assignment.doorY;
    this.roadX = assignment.roadX;
    this.roadY = assignment.roadY;
    this.porchX = assignment.porchX;
    this.porchY = assignment.porchY;
    this.unitIndex = assignment.unitIndex || 0;
    this.compactLabels = compactLabels;

    this.baseScale = spriteKey.startsWith('charanim_') ? 0.26 : 0.28;
    this.state = 'inside'; // 'inside' | 'coming_out' | 'outside' | 'going_inside'
    this.walkSpeed = 94;
    this.leaveDelayTimer = 1600;
    this.onArrivedCallback = null;
    this.facingLeft = this.porchX < this.doorX;
    this.stridePhase = 0;
    this.idleClock = Math.random() * 6;
    this.dustTimer = 0;

    this.setOrigin(0.5, 0.94);
    this.setScale(this.baseScale);
    this.setFlipX(getSpriteFlipForFacing(this.spriteKey, this.facingLeft));
    this.setVisible(false);
    this.setAlpha(0);
    this.setDepth(1000 + this.y);

    this.shadow = scene.add.ellipse(this.x, this.y + 1, 20, 7, 0x000000, 0.44)
      .setDepth(999 + this.y)
      .setVisible(false);

    // Roadside Doorstep Call Spot Indicator
    this.callSpotRing = scene.add.circle(this.roadX, this.roadY, 14, DUSK_COLORS.amberGlow, 0.16)
      .setStrokeStyle(1.8, DUSK_COLORS.outline, 0.88)
      .setDepth(28);

    // Warm doorway glow right at the cottage door
    this.doorGlow = scene.add.circle(this.doorX, this.doorY - 6, 8, DUSK_COLORS.amberGlow, 0.42)
      .setDepth(27);

    // Round Pin Marker Above Every Cottage: Circular Owner Picture + Name Badge!
    this.pinX = this.doorX;
    this.pinY = this.doorY - 72 - this.unitIndex * 34;

    this.tagBg = scene.add.graphics().setDepth(2900);
    const portraitKey = getPortraitKey(scene, villagerData.characterSlug || 0, 'circle');
    this.ownerPinAvatar = scene.add.image(this.pinX, this.pinY, portraitKey)
      .setDisplaySize(28, 28)
      .setDepth(2901);

    const nameStr = compactLabels ? `${villagerData.name}` : `${villagerData.name}`;
    this.label = scene.add.text(this.pinX, this.pinY + 25, nameStr, {
      fontFamily: DUSK_FONTS.body,
      fontSize: compactLabels ? '10px' : '11px',
      fontWeight: 'bold',
      color: DUSK_CSS.onPrimary
    }).setOrigin(0.5).setDepth(2902);

    this.speechText = scene.add.text(this.x, this.y - 68, '', {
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
        this.tagBg, this.ownerPinAvatar, this.label, this.speechText
      ]);
    } else {
      scene.add.existing(this);
    }

    this.drawHouseTag(false, false, false, {});
  }

  callOut(onArrived = null) {
    this.onArrivedCallback = onArrived;

    if (this.state === 'outside') {
      // Excited wave hop when re-called
      this.scene.tweens.add({
        targets: this,
        scaleY: this.baseScale * 1.12,
        duration: 140,
        yoyo: true
      });
      this.showSpeech(this.villagerData.trait?.dialogue || 'Listening!');
      if (this.onArrivedCallback) this.onArrivedCallback();
      return;
    }

    if (this.state === 'inside') {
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

      this.doorGlow.setScale(1.9).setAlpha(0.88);
      this.scene.tweens.add({
        targets: this.doorGlow,
        scaleX: 1,
        scaleY: 1,
        alpha: 0.42,
        duration: 420
      });
    } else if (this.state === 'going_inside') {
      this.setAlpha(1);
      this.setVisible(true);
      this.shadow.setVisible(true);
    }

    this.state = 'coming_out';
    this.leaveDelayTimer = 1400;
    this.showSpeech('Coming out!');
  }

  showSpeech(text) {
    const clean = text.length > 34 ? text.slice(0, 32) + '…' : text;
    this.speechText.setText(clean).setPosition(this.x, this.y - 68).setVisible(true);
    if (this.speechTimer) this.speechTimer.remove();
    this.speechTimer = this.scene.time.delayedCall(1500, () => {
      if (this.speechText) this.speechText.setVisible(false);
    });
  }

  drawHouseTag(isNearby, isInspected, isCleared, statusMeta = {}) {
    const isEliminated = Boolean(statusMeta.isEliminated || this.villagerData.isEliminated || isCleared);
    const isSafe = Boolean(statusMeta.isSafe);
    const isExit = Boolean(statusMeta.isExit);
    const isValidNext = Boolean(statusMeta.isValidNext);
    const hopNum = statusMeta.hopNumber || 0;

    let badgePrefix = '';
    if (isEliminated) badgePrefix = '✗ ';
    else if (hopNum > 0) badgePrefix = `#${hopNum} `;
    else if (isValidNext && isExit) badgePrefix = '➔★ ';
    else if (isValidNext) badgePrefix = '➔ ';
    else if (isSafe && isExit) badgePrefix = '✓★ ';
    else if (isSafe) badgePrefix = '✓ ';
    else if (isExit) badgePrefix = '★ ';

    const displayName = `${badgePrefix}${this.villagerData.name}`;
    if (this.label.text !== displayName) {
      this.label.setText(displayName);
    }

    const px = this.pinX;
    const py = this.pinY;
    const r = isNearby || hopNum > 0 || isValidNext ? 18 : 16;

    const ringCol = isEliminated
      ? 0x475569
      : hopNum > 0 || isNearby
        ? DUSK_COLORS.primaryLight
        : isValidNext
          ? 0x38bdf8
          : isSafe || isExit
            ? DUSK_COLORS.secondaryContainer
            : DUSK_COLORS.amberGlow;

    const pinFill = isEliminated
      ? DUSK_COLORS.surfaceDark
      : hopNum > 0 || isNearby
        ? DUSK_COLORS.primaryContainer
        : isValidNext
          ? 0x0c4a6e
          : isSafe
            ? DUSK_COLORS.secondary
            : isExit
              ? 0x064e3b
              : DUSK_COLORS.surfaceDark;

    const g = this.tagBg;
    g.clear();

    // Soft drop shadow beneath round pin
    g.fillStyle(0x000000, 0.38);
    g.fillCircle(px, py + 2, r + 1.5);

    // Pointed pin tail pointing directly down onto cottage door
    g.fillStyle(ringCol, isEliminated ? 0.65 : 0.96);
    g.fillTriangle(px - 7, py + r - 3, px + 7, py + r - 3, px, py + r + 10);

    // Round badge rim
    g.fillStyle(pinFill, isEliminated ? 0.68 : 0.96);
    g.fillCircle(px, py, r);
    g.lineStyle(hopNum > 0 || isNearby || isExit ? 2.4 : 1.8, ringCol, isEliminated ? 0.6 : 1);
    g.strokeCircle(px, py, r);

    // Owner Avatar size & alpha
    const avSize = (r - 2) * 2;
    this.ownerPinAvatar.setDisplaySize(avSize, avSize).setAlpha(isEliminated ? 0.4 : 1);

    // Name pill tucked neatly beneath the pin pointer tip
    const lw = Math.max(48, this.label.width + 14);
    const lh = 17;
    const ly = py + r + 17;
    this.label.setPosition(px, ly);

    g.fillStyle(pinFill, isEliminated ? 0.7 : 0.94);
    g.fillRoundedRect(px - lw / 2, ly - lh / 2, lw, lh, 8);
    g.lineStyle(1.1, ringCol, isEliminated ? 0.55 : 0.95);
    g.strokeRoundedRect(px - lw / 2, ly - lh / 2, lw, lh, 8);

    this.label.setColor(
      isEliminated ? DUSK_CSS.muted : isSafe || isExit ? DUSK_CSS.sageMint : DUSK_CSS.onPrimary
    );

    const isNext = Boolean(statusMeta.isValidNext);
    const spotFill = isEliminated
      ? DUSK_COLORS.surfaceDark
      : hopNum > 0 || isNearby
        ? DUSK_COLORS.amberGlow
        : isNext
          ? 0x38bdf8
          : isExit || isSafe
            ? DUSK_COLORS.secondary
            : DUSK_COLORS.amberGlow;
    const spotStroke = isEliminated
      ? DUSK_COLORS.outline
      : hopNum > 0 || isNearby
        ? DUSK_COLORS.primaryLight
        : isNext
          ? 0xbae6fd
          : isExit || isSafe
            ? DUSK_COLORS.secondaryContainer
            : DUSK_COLORS.outline;

    this.callSpotRing.setFillStyle(spotFill, isEliminated ? 0.08 : isNearby || hopNum > 0 ? 0.36 : isNext ? 0.34 : isExit ? 0.28 : 0.16);
    this.callSpotRing.setStrokeStyle(isNearby || hopNum > 0 || isNext || isExit ? 2.4 : 1.5, spotStroke, isEliminated ? 0.45 : 0.94);
    this.callSpotRing.setRadius(isNearby || hopNum > 0 || isNext ? 17 : 13);
    this.doorGlow.setAlpha(isEliminated ? 0.08 : isExit ? 0.62 : 0.42);
  }

  update(time, delta, player, isNearby = false, isInspected = false, isCleared = false, statusMeta = {}) {
    if (!player) return;

    const dtSec = Math.min(delta, 50) / 1000;
    this.idleClock += dtSec;
    const isEliminated = Boolean(statusMeta.isEliminated || this.villagerData.isEliminated || isCleared);
    const distToRoadSpot = Phaser.Math.Distance.Between(player.x, player.y, this.roadX, this.roadY);

    if (isEliminated) {
      this.state = 'inside';
      this.setVisible(false);
      this.setAlpha(0);
      this.shadow.setVisible(false);
      this.speechText.setVisible(false);
    } else if (this.state === 'coming_out') {
      const dx = this.porchX - this.x;
      const dy = this.porchY - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= 3) {
        this.x = this.porchX;
        this.y = this.porchY;
        this.state = 'outside';
        this.facingLeft = player.x < this.x;
        this.setFlipX(getSpriteFlipForFacing(this.spriteKey, this.facingLeft));
        this.playPose('talk');
        if (this.onArrivedCallback) {
          const cb = this.onArrivedCallback;
          this.onArrivedCallback = null;
          cb();
        }
      } else {
        const step = this.walkSpeed * dtSec;
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
        if (Math.abs(dx) > 0.1) this.facingLeft = dx < 0;
        this.setFlipX(getSpriteFlipForFacing(this.spriteKey, this.facingLeft));
        this.playPose('walk');
        this.dustTimer += delta;
        if (this.dustTimer > 220) {
          this.dustTimer = 0;
          spawnStepDust(this.scene, this.worldLayer, this.x, this.y);
        }
      }
    } else if (this.state === 'outside') {
      this.setVisible(true);
      this.setAlpha(1);
      this.shadow.setVisible(true);
      this.facingLeft = player.x < this.x;
      this.setFlipX(getSpriteFlipForFacing(this.spriteKey, this.facingLeft));
      this.playPose(isNearby || this.speechText.visible ? 'talk' : 'idle');

      if (distToRoadSpot > 135) {
        this.leaveDelayTimer -= delta;
        if (this.leaveDelayTimer <= 0) {
          this.state = 'going_inside';
          this.showSpeech('Heading inside...');
        }
      } else {
        this.leaveDelayTimer = 1600;
      }
    } else if (this.state === 'going_inside') {
      const dx = this.doorX - this.x;
      const dy = this.doorY - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= 4) {
        this.x = this.doorX;
        this.y = this.doorY;
        this.state = 'inside';
        this.setVisible(false);
        this.shadow.setVisible(false);
        this.setAlpha(0);
      } else {
        const step = (this.walkSpeed * 0.88) * dtSec;
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
        if (Math.abs(dx) > 0.1) this.facingLeft = dx < 0;
        this.setFlipX(getSpriteFlipForFacing(this.spriteKey, this.facingLeft));
        this.playPose('walk');
      }
    }

    this.drawHouseTag(isNearby, isInspected, isCleared, statusMeta);

    this.setDepth(1000 + this.y);
    this.shadow.setPosition(this.x, this.y + 1).setDepth(999 + this.y);
    if (this.speechText.visible) {
      this.speechText.setPosition(this.x, this.y - 68).setDepth(2950);
    }
  }

  playPose(poseName) {
    const key = `${this.spriteKey}_${poseName}`;
    if (this.anims && this.scene.anims.exists(key)) {
      if (!this.anims.isPlaying || this.anims.currentAnim?.key !== key) {
        this.anims.play(key);
      }
    }
  }

  destroy(fromScene) {
    if (this.speechTimer) this.speechTimer.remove();
    if (this.shadow) this.shadow.destroy();
    if (this.callSpotRing) this.callSpotRing.destroy();
    if (this.doorGlow) this.doorGlow.destroy();
    if (this.tagBg) this.tagBg.destroy();
    if (this.ownerPinAvatar) this.ownerPinAvatar.destroy();
    if (this.label) this.label.destroy();
    if (this.speechText) this.speechText.destroy();
    super.destroy(fromScene);
  }
}
