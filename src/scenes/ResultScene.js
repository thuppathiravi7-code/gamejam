import Phaser from 'phaser';
import { preloadGameAssets, buildMaskedPortraitTextures, getPortraitKey } from '../utils/assetLoader.js';
import { buildAnimatedCharacterSheets, getAnimatedCharacterKey, getSpriteFlipForFacing } from '../utils/characterAnimator.js';
import { createDuskBackdrop, drawRoundedPanel, createPolishedButton, bindResponsiveResize, setupHiDpiCamera } from '../utils/uiHelpers.js';
import { SoundFX } from '../utils/audioSystem.js';
import { GameHistoryManager } from '../gameLogic/gameHistory.js';
import { TOTAL_CAMPAIGN_LEVELS, getLevelConfig, markLevelCleared } from '../gameLogic/levels.js';
import { calculateAccuracy } from '../gameLogic/scoring.js';
import { TRAITS } from '../gameLogic/traits.js';
import { backendApi, getStoredUsername, saveLocalBestScore } from '../api/backendApi.js';
import { DUSK_COLORS, DUSK_CSS, DUSK_FONTS } from '../utils/theme.js';

export class ResultScene extends Phaser.Scene {
  constructor() {
    super({ key: 'ResultScene' });
  }

  init(data = {}) {
    this.roundState = data;
    this.success = data.status === 'won' || Boolean(data.success);
    this.levelNumber = data.levelNumber || 1;
    this.levelConfig = data.config || getLevelConfig(this.levelNumber);
    this.villagers = data.villagers || [];
    this.villainId = data.villainId || null;
    this.banishedVillain = data.banishedVillain || data.banishedVillains?.[data.banishedVillains.length - 1] || null;
    this.secretVillain = data.secretVillain || this.banishedVillain || null;
    this.totalScore = data.score ?? data.totalScore ?? 0;
    this.levelScore = data.levelScore || 0;
    this.villainsCaught = data.villainsCaught || 0;
    this.innocentsEliminated = data.innocentsEliminated || 0;
    this.cleanDeliveries = data.cleanDeliveries || 0;
    this.targetCleanDeliveries = data.targetCleanDeliveries || this.levelConfig.targetCleanDeliveries || 2;
    this.routeMode = data.routeMode || 'min_hops_exit';
    this.endReason = data.endReason || '';
    this.isResize = Boolean(data.isResize);
  }

  preload() {
    preloadGameAssets(this);
  }

  create() {
    const { width, height } = setupHiDpiCamera(this);

    buildMaskedPortraitTextures(this);
    buildAnimatedCharacterSheets(this);
    createDuskBackdrop(this, 0.78);
    if (!this.isResize) {
      this.cameras.main.fadeIn(260, 18, 22, 19);
      if (this.success) SoundFX.playVictory();
      else SoundFX.playError();
    }

    if (this.success) {
      markLevelCleared(this.levelNumber);
      // Celebratory floating dusk/mint particles matching ref_repo
      for (let i = 0; i < 22; i++) {
        const px = Phaser.Math.Between(60, Math.max(120, width - 60));
        const py = Phaser.Math.Between(-40, height * 0.4);
        const col = i % 3 === 0 ? DUSK_COLORS.secondaryContainer : i % 2 === 0 ? DUSK_COLORS.amberGlow : DUSK_COLORS.primaryLight;
        const dot = this.add.circle(px, py, Phaser.Math.Between(2, 4), col, 0.75).setDepth(5);
        this.tweens.add({
          targets: dot,
          y: height + 20,
          x: px + Phaser.Math.Between(-50, 50),
          alpha: 0,
          duration: Phaser.Math.Between(2400, 4200),
          repeat: -1,
          delay: Phaser.Math.Between(0, 1800)
        });
      }
    }

    const accentColor = this.success ? DUSK_COLORS.secondary : DUSK_COLORS.tertiary;
    const badgeStr = this.success
      ? this.levelNumber >= TOTAL_CAMPAIGN_LEVELS
        ? 'CAMPAIGN VICTORY!'
        : `LEVEL ${this.levelNumber} CLEARED`
      : 'MISSION FAILED';
    const titleStr = this.success ? (this.levelConfig.name || `Level ${this.levelNumber}`) : 'The Town Fell Silent';
    const badgeColor = this.success ? DUSK_CSS.sageMint : DUSK_CSS.crimsonWash;

    const cardW = Math.min(720, width - 32);
    const cardH = Math.min(580, height - 32);
    const cardX = width / 2 - cardW / 2;
    const topY = Math.max(16, Math.round((height - cardH) / 2));

    drawRoundedPanel(this, cardX, topY, cardW, cardH, {
      radius: 20,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.94,
      strokeColor: accentColor,
      strokeWidth: 2,
      depth: 10
    });

    // Flanking animated Courier Hero & Village Headman on wide displays
    if (this.success && width >= 1040) {
      const heroKey = getAnimatedCharacterKey(this, 'hero');
      const hmKey = getAnimatedCharacterKey(this, 'village_head');
      const heroSp = this.add.sprite(cardX - 72, topY + cardH * 0.68, heroKey, 0)
        .setOrigin(0.5, 0.94)
        .setScale(heroKey.startsWith('charanim_') ? 0.44 : 0.48)
        .setFlipX(getSpriteFlipForFacing(heroKey, false))
        .setDepth(12);
      const hmSp = this.add.sprite(cardX + cardW + 72, topY + cardH * 0.68, hmKey, 0)
        .setOrigin(0.5, 0.94)
        .setScale(hmKey.startsWith('charanim_') ? 0.46 : 0.50)
        .setFlipX(getSpriteFlipForFacing(hmKey, true))
        .setDepth(12);
      if (this.anims.exists(`${heroKey}_talk`)) heroSp.anims.play(`${heroKey}_talk`);
      if (this.anims.exists(`${hmKey}_talk`)) hmSp.anims.play(`${hmKey}_talk`);
    }

    this.add.text(width / 2, topY + 28, badgeStr, {
      fontFamily: DUSK_FONTS.body,
      fontSize: '12.5px',
      fontWeight: 'bold',
      letterSpacing: 3,
      color: badgeColor
    }).setOrigin(0.5).setDepth(12);

    this.add.text(width / 2, topY + 62, titleStr, {
      fontFamily: DUSK_FONTS.display,
      fontSize: cardW < 460 ? '26px' : '36px',
      fontWeight: 'bold',
      color: DUSK_CSS.onPrimary
    }).setOrigin(0.5).setDepth(12);

    this.add.text(
      width / 2,
      topY + 100,
      this.endReason || (this.success ? `Chapter ${this.levelNumber} complete!` : 'The conspirator slipped away into the fog.'),
      {
        fontFamily: DUSK_FONTS.body,
        fontSize: '13.5px',
        color: DUSK_CSS.onPrimaryContainer,
        align: 'center',
        wordWrap: { width: cardW - 56 }
      }
    ).setOrigin(0.5).setDepth(12);

    // Culprit / Traitor Reveal Banner (matches ref_repo: Skipped / Dodged / Banished / Active)
    const activeHidden = this.villainId
      ? this.villagers.find(v => v.id === this.villainId && !v.isEliminated)
      : null;
    const shownVillain = activeHidden || (this.success ? this.banishedVillain : null) || this.secretVillain;
    const isBanishedWin = !activeHidden && this.success && Boolean(this.banishedVillain);
    const skippedWin = Boolean(activeHidden) && this.success && this.routeMode === 'n_minus_1';
    const dodgedWin = Boolean(activeHidden) && this.success && this.routeMode === 'min_hops_exit';
    const emeraldBanner = skippedWin || isBanishedWin || dodgedWin;

    const culpritBoxY = topY + 132;
    const culpritBoxH = 114;
    const innerW = cardW - 48;

    drawRoundedPanel(this, width / 2 - innerW / 2, culpritBoxY, innerW, culpritBoxH, {
      radius: 14,
      fillColor: emeraldBanner ? 0x06291e : 0x260f16,
      fillAlpha: 0.94,
      strokeColor: emeraldBanner ? DUSK_COLORS.secondary : DUSK_COLORS.tertiary,
      strokeWidth: 1.5,
      shadow: false,
      depth: 11
    });

    if (shownVillain) {
      const parsedNum = parseInt(String(shownVillain.id || '1').replace(/\D/g, ''), 10);
      const vIdx = Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum - 1 : 0;
      const portraitKey = getPortraitKey(this, shownVillain.characterSlug || vIdx, 'card');

      const pX = width / 2 - innerW / 2 + 52;
      const pY = culpritBoxY + culpritBoxH / 2;
      const portrait = this.add.image(pX, pY, portraitKey).setDisplaySize(68, 68).setDepth(13);
      if (this.textures.exists('avatar_villain')) {
        this.add.image(pX + 26, pY + 24, 'avatar_villain').setDisplaySize(26, 26).setDepth(14);
      }

      const roleHeadline = skippedWin
        ? `Skipped Villain Revealed: ${shownVillain.name}`
        : dodgedWin
          ? `Dodged Traitor: ${shownVillain.name}`
          : isBanishedWin
            ? `Banished Traitor: ${shownVillain.name}`
            : `Active Traitor: ${shownVillain.name}`;
      const traitLine = shownVillain.trait
        ? `${shownVillain.trait.icon} ${shownVillain.trait.name} — ${shownVillain.trait.possibleBehaviour}`
        : 'Conspiracy Exposed';

      const textLeft = pX + 50;
      const textWrap = Math.max(160, innerW - 120);
      this.add.text(textLeft, pY - 22, roleHeadline, {
        fontFamily: DUSK_FONTS.display,
        fontSize: cardW < 500 ? '15px' : '18px',
        fontWeight: 'bold',
        color: emeraldBanner ? DUSK_CSS.sageMint : DUSK_CSS.crimsonWash,
        wordWrap: { width: textWrap }
      }).setOrigin(0, 0.5).setDepth(13);

      this.add.text(textLeft, pY + 4, traitLine, {
        fontFamily: DUSK_FONTS.body,
        fontSize: '11.5px',
        fontWeight: 'bold',
        color: DUSK_CSS.primaryLight,
        wordWrap: { width: textWrap }
      }).setOrigin(0, 0.5).setDepth(13);

      this.add.text(textLeft, pY + 30, `"${TRAITS.VILLAIN.dialogue}"`, {
        fontFamily: DUSK_FONTS.mono,
        fontSize: '11px',
        color: DUSK_CSS.muted,
        wordWrap: { width: textWrap }
      }).setOrigin(0, 0.5).setDepth(13);
    }

    // 4-Box Animated Metrics Grid (matches ref_repo)
    const accuracy = calculateAccuracy({
      villainsCaught: this.villainsCaught,
      innocentsEliminated: this.innocentsEliminated
    });
    const statBoxes = [
      { label: 'Total Score', value: this.totalScore, animateScore: true, color: DUSK_CSS.primaryLight },
      { label: 'Clean Messages', value: `${this.cleanDeliveries}/${this.targetCleanDeliveries}`, color: DUSK_CSS.sageMint },
      { label: 'Traitors Caught', value: `${this.villainsCaught}`, color: DUSK_CSS.onPrimaryContainer },
      { label: 'Accuracy', value: `${accuracy}%`, color: DUSK_CSS.onPrimary }
    ];

    const gridY = culpritBoxY + culpritBoxH + 18;
    const gap = 10;
    const boxW = Math.floor((innerW - gap * 3) / 4);
    const boxH = 78;
    let curX = width / 2 - innerW / 2;

    statBoxes.forEach(box => {
      drawRoundedPanel(this, curX, gridY, boxW, boxH, {
        radius: 12,
        fillColor: DUSK_COLORS.surfaceDark,
        fillAlpha: 0.96,
        strokeColor: DUSK_COLORS.outline,
        strokeWidth: 1,
        shadow: false,
        depth: 11
      });

      const cx = curX + boxW / 2;
      this.add.text(cx, gridY + 22, box.label.toUpperCase(), {
        fontFamily: DUSK_FONTS.body,
        fontSize: cardW < 520 ? '9px' : '10.5px',
        fontWeight: 'bold',
        color: DUSK_CSS.muted
      }).setOrigin(0.5).setDepth(12);

      const valText = this.add.text(cx, gridY + 50, box.animateScore ? '0' : String(box.value), {
        fontFamily: DUSK_FONTS.display,
        fontSize: cardW < 520 ? '18px' : '22px',
        fontWeight: 'bold',
        color: box.color
      }).setOrigin(0.5).setDepth(12);

      if (box.animateScore && this.totalScore > 0) {
        const counter = { val: 0 };
        this.tweens.add({
          targets: counter,
          val: this.totalScore,
          duration: 750,
          ease: 'Cubic.easeOut',
          onUpdate: () => valText.setText(String(Math.round(counter.val)))
        });
      }

      curX += boxW + gap;
    });

    // Backend Save Status
    const statusY = gridY + boxH + 22;
    const saveStatus = this.add.text(width / 2, statusY, 'Syncing score with server leaderboard...', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '12px',
      fontWeight: 'bold',
      color: DUSK_CSS.muted
    }).setOrigin(0.5).setDepth(12);

    const username = this.registry.get('username') || getStoredUsername();
    saveLocalBestScore(this.totalScore);

    if (!this.roundState._scoreSaved) {
      this.roundState._scoreSaved = true;

      GameHistoryManager.recordRoundResult({
        username,
        levelNumber: this.levelNumber,
        routeMode: this.routeMode,
        success: this.success,
        scoreGained: this.levelScore,
        totalScore: this.totalScore,
        villainsCaught: this.villainsCaught,
        cleanDeliveries: this.cleanDeliveries,
        endReason: this.endReason,
        secretVillain: shownVillain
      });

      backendApi.submitScore({
        username,
        routeMode: this.routeMode,
        levelReached: this.levelNumber,
        score: this.totalScore,
        villainsCaught: this.villainsCaught,
        innocentsEliminated: this.innocentsEliminated,
        cleanDeliveries: this.cleanDeliveries,
        won: this.success,
        endReason: this.endReason
      }).then(res => {
        if (!this.scene.isActive() || !saveStatus?.scene) return;
        const msg = res.mongoConnected
          ? `✓ Saved to MongoDB Leaderboard (${username})`
          : `✓ Saved to Server Leaderboard (${username})`;
        saveStatus.setText(msg).setColor(DUSK_CSS.sageMint);
      }).catch(() => {
        if (!this.scene.isActive() || !saveStatus?.scene) return;
        saveStatus.setText('Saved locally (run server via "npm run dev:server" to sync leaderboard)')
          .setColor(DUSK_CSS.muted);
      });
    } else {
      saveStatus.setText('✓ Score recorded').setColor(DUSK_CSS.sageMint);
    }

    // Progression Action Buttons (matches ref_repo Next Level / Retry / Restart / Menu)
    const btnRowY = topY + cardH - 82;
    const halfBtnW = Math.min(250, Math.floor((innerW - 14) / 2));

    if (this.success) {
      createPolishedButton(
        this,
        width / 2 - halfBtnW / 2 - 7,
        btnRowY,
        halfBtnW,
        46,
        `NEXT: LEVEL ${this.levelNumber + 1} ▶`,
        'primary',
        () => {
          this.scene.start('VillageScene', {
            level: this.levelNumber + 1,
            score: this.totalScore,
            routeMode: this.routeMode
          });
        }
      );

      createPolishedButton(
        this,
        width / 2 + halfBtnW / 2 + 7,
        btnRowY,
        halfBtnW,
        46,
        'MAIN MENU',
        'secondary',
        () => this.scene.start('MenuScene')
      );
    } else {
      createPolishedButton(
        this,
        width / 2 - halfBtnW / 2 - 7,
        btnRowY,
        halfBtnW,
        46,
        `RETRY LEVEL ${this.levelNumber} ↺`,
        'primary',
        () => {
          this.scene.start('VillageScene', {
            level: this.levelNumber,
            score: Math.max(0, this.totalScore - this.levelScore),
            routeMode: this.routeMode
          });
        }
      );

      createPolishedButton(
        this,
        width / 2 + halfBtnW / 2 + 7,
        btnRowY,
        halfBtnW,
        46,
        'RESTART CAMPAIGN',
        'secondary',
        () => {
          this.scene.start('VillageScene', {
            level: 1,
            score: 0,
            routeMode: this.routeMode
          });
        }
      );

      createPolishedButton(
        this,
        width / 2,
        topY + cardH - 28,
        Math.min(210, innerW),
        34,
        'RETURN TO MENU',
        'secondary',
        () => this.scene.start('MenuScene')
      );
    }

    bindResponsiveResize(this, () => ({ ...this.roundState, isResize: true }));
  }
}
