import Phaser from 'phaser';
import { preloadGameAssets, buildMaskedPortraitTextures, getPortraitKey } from '../utils/assetLoader.js';
import { createDuskBackdrop, drawRoundedPanel, createPolishedButton, bindResponsiveResize, setupHiDpiCamera } from '../utils/uiHelpers.js';
import { SoundFX } from '../utils/audioSystem.js';
import { GameHistoryManager } from '../gameLogic/gameHistory.js';
import { TRAITS } from '../gameLogic/traits.js';
import { DUSK_COLORS, DUSK_CSS, DUSK_FONTS } from '../utils/theme.js';

export class ResultScene extends Phaser.Scene {
  constructor() {
    super({ key: 'ResultScene' });
  }

  init(data) {
    this.success = data.success;
    this.levelNumber = data.levelNumber;
    this.secretVillain = data.secretVillain;
    this.accusedId = data.accusedId;
    this.scoreGained = data.scoreGained || 0;
    this.totalScore = data.totalScore || 0;
    this.attemptsRemaining = data.attemptsRemaining !== undefined ? data.attemptsRemaining : 0;
    this.isResize = Boolean(data.isResize);
  }

  preload() {
    preloadGameAssets(this);
  }

  create() {
    const { width, height } = setupHiDpiCamera(this);

    buildMaskedPortraitTextures(this);
    createDuskBackdrop(this, 0.78);
    if (!this.isResize) {
      this.cameras.main.fadeIn(260, 18, 22, 19);

      GameHistoryManager.recordRoundResult({
        levelNumber: this.levelNumber,
        success: this.success,
        scoreGained: this.scoreGained,
        totalScore: this.totalScore,
        attemptsRemaining: this.attemptsRemaining,
        accusedId: this.accusedId,
        secretVillain: this.secretVillain
      });

      if (this.success) {
        SoundFX.playVictory();
      } else {
        SoundFX.playError();
      }
    }

    const accentColor = this.success ? DUSK_COLORS.secondary : DUSK_COLORS.tertiary;
    const titleStr = this.success ? 'INVESTIGATION SOLVED' : 'INVESTIGATION FAILED';
    const titleColor = this.success ? DUSK_CSS.sageMint : DUSK_CSS.crimsonWash;

    // Center vertically across any viewport height
    const blockH = 600;
    const topY = Math.max(24, Math.round((height - blockH) / 2));
    const cardW = Math.min(560, width - 32);

    this.add.text(width / 2, topY + 26, titleStr, {
      fontFamily: DUSK_FONTS.display,
      fontSize: cardW < 420 ? '28px' : '42px',
      fontWeight: 'bold',
      color: titleColor
    }).setOrigin(0.5).setDepth(12);

    const subStr = this.success
      ? `You unmasked the culprit behind Chapter ${this.levelNumber}!`
      : `The culprit slipped into the dusk fog! Review and try again.`;

    this.add.text(width / 2, topY + 74, subStr, {
      fontFamily: DUSK_FONTS.body,
      fontSize: '15px',
      color: DUSK_CSS.onPrimaryContainer,
      align: 'center',
      wordWrap: { width: cardW }
    }).setOrigin(0.5).setDepth(12);

    // Villain Reveal Card
    drawRoundedPanel(this, width / 2 - cardW / 2, topY + 114, cardW, 236, {
      radius: 18,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.96,
      strokeColor: accentColor,
      strokeWidth: 2,
      depth: 10
    });

    this.add.text(width / 2, topY + 142, 'TRUE CULPRIT REVEALED', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '12px',
      fontWeight: 'bold',
      letterSpacing: 2,
      color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(12);

    const parsedNum = parseInt(String(this.secretVillain.id).replace(/\D/g, ''), 10);
    const villainIdx = Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum - 1 : 0;
    const portraitKey = getPortraitKey(this, villainIdx, 'card');

    drawRoundedPanel(this, width / 2 - 48, topY + 164, 96, 96, {
      radius: 14,
      fillColor: DUSK_COLORS.surfaceDark,
      strokeColor: accentColor,
      strokeWidth: 2,
      shadow: false,
      depth: 12
    });
    const portrait = this.add.image(width / 2, topY + 212, portraitKey).setDepth(13);
    portrait.setDisplaySize(88, 88);

    this.add.text(width / 2, topY + 282, `${this.secretVillain.id}: ${this.secretVillain.name}`, {
      fontFamily: DUSK_FONTS.display,
      fontSize: '23px',
      fontWeight: 'bold',
      color: DUSK_CSS.onPrimary
    }).setOrigin(0.5).setDepth(12);

    this.add.text(width / 2, topY + 310, `Disguised as: ${this.secretVillain.trait.icon} ${this.secretVillain.trait.name}`, {
      fontFamily: DUSK_FONTS.body,
      fontSize: '13px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(12);

    this.add.text(width / 2, topY + 334, `"${TRAITS.VILLAIN.dialogue}"`, {
      fontFamily: DUSK_FONTS.mono,
      fontSize: '12.5px',
      color: DUSK_CSS.muted,
      wordWrap: { width: cardW - 40 }
    }).setOrigin(0.5).setDepth(12);

    // Score Banner
    drawRoundedPanel(this, width / 2 - cardW / 2, topY + 370, cardW, 60, {
      radius: 14,
      fillColor: DUSK_COLORS.surfaceDark,
      fillAlpha: 0.96,
      strokeColor: DUSK_COLORS.outline,
      strokeWidth: 1,
      depth: 10
    });

    this.add.text(width / 2 - cardW * 0.24, topY + 400, `Round Points: +${this.scoreGained}`, {
      fontFamily: DUSK_FONTS.body,
      fontSize: '15px',
      color: DUSK_CSS.sageMint,
      fontWeight: 'bold'
    }).setOrigin(0.5).setDepth(12);

    this.add.text(width / 2 + cardW * 0.24, topY + 400, `Total Score: ${this.totalScore}`, {
      fontFamily: DUSK_FONTS.body,
      fontSize: '15px',
      color: DUSK_CSS.primaryLight,
      fontWeight: 'bold'
    }).setOrigin(0.5).setDepth(12);

    // Action Buttons
    if (this.success) {
      const nextLevel = this.levelNumber + 1;
      const hasNext = nextLevel <= 10;

      createPolishedButton(
        this, width / 2, topY + 490, Math.min(280, cardW), 54,
        hasNext ? 'NEXT CHAPTER ➔' : 'CAMPAIGN COMPLETE 🎉', 'primary',
        () => {
          if (hasNext) {
            this.scene.start('VillageScene', { level: nextLevel, score: this.totalScore });
          } else {
            this.scene.start('MenuScene');
          }
        }
      );

      createPolishedButton(
        this, width / 2, topY + 560, 220, 44,
        'MAIN MENU 🏠', 'secondary',
        () => this.scene.start('MenuScene')
      );
    } else {
      const btnW = Math.min(220, Math.floor((cardW - 20) / 2));
      createPolishedButton(
        this, width / 2 - btnW / 2 - 8, topY + 496, btnW, 54,
        'TRY AGAIN 🔄', 'primary',
        () => this.scene.start('VillageScene', { level: this.levelNumber, score: this.totalScore })
      );

      createPolishedButton(
        this, width / 2 + btnW / 2 + 8, topY + 496, btnW, 54,
        'MAIN MENU 🏠', 'secondary',
        () => this.scene.start('MenuScene')
      );
    }

    bindResponsiveResize(this, () => ({
      success: this.success,
      levelNumber: this.levelNumber,
      secretVillain: this.secretVillain,
      accusedId: this.accusedId,
      scoreGained: this.scoreGained,
      totalScore: this.totalScore,
      attemptsRemaining: this.attemptsRemaining
    }));
  }
}
