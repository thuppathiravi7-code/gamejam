import Phaser from 'phaser';
import { SoundFX } from '../utils/audioSystem.js';
import { GameHistoryManager } from '../gameLogic/gameHistory.js';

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
  }

  create() {
    const { width, height } = this.scale;

    // Real-time Game History Record
    GameHistoryManager.recordRoundResult({
      levelNumber: this.levelNumber,
      success: this.success,
      scoreGained: this.scoreGained,
      totalScore: this.totalScore,
      accusedId: this.accusedId,
      secretVillain: this.secretVillain
    });

    // Play victory or error sound
    if (this.success) {
      SoundFX.playVictory();
    } else {
      SoundFX.playError();
    }

    // Gradient background based on victory or defeat
    const graphics = this.add.graphics();
    if (this.success) {
      graphics.fillGradientStyle(0x064e3b, 0x064e3b, 0x022c22, 0x022c22, 1);
    } else {
      graphics.fillGradientStyle(0x7f1d1d, 0x7f1d1d, 0x450a0a, 0x450a0a, 1);
    }
    graphics.fillRect(0, 0, width, height);

    // Outcome Title
    const titleStr = this.success ? 'INVESTIGATION SUCCESSFUL!' : 'INVESTIGATION FAILED!';
    const titleColor = this.success ? '#34d399' : '#fca5a5';

    this.add.text(width / 2, 120, titleStr, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '38px',
      fontWeight: 'bold',
      color: titleColor
    }).setOrigin(0.5);

    // Subtitle / Badge
    const subStr = this.success
      ? `You correctly unmasked the Villain of Level ${this.levelNumber}!`
      : `The culprit escaped! Better luck next investigation.`;

    this.add.text(width / 2, 180, subStr, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '18px',
      color: '#e5e7eb'
    }).setOrigin(0.5);

    // Villain Reveal Card
    const cardBg = this.add.rectangle(width / 2, 330, 480, 200, 0x111827, 0.9)
      .setStrokeStyle(3, this.success ? 0x10b981 : 0xef4444);

    const villainHeader = this.add.text(width / 2, 260, 'TRUE VILLAIN REVEALED', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '16px',
      fontWeight: 'bold',
      color: '#fbbf24'
    }).setOrigin(0.5);

    const villainIcon = this.add.text(width / 2, 310, '😈', { fontSize: '48px' }).setOrigin(0.5);

    const villainName = this.add.text(width / 2, 370, `${this.secretVillain.id}: ${this.secretVillain.name}`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '22px',
      fontWeight: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5);

    const villainQuote = this.add.text(width / 2, 400, `"${this.secretVillain.trait.dialogue}"`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '14px',
      fontStyle: 'italic',
      color: '#9ca3af'
    }).setOrigin(0.5);

    // Score Banner
    const scoreBg = this.add.rectangle(width / 2, 480, 480, 60, 0x1f2937, 1)
      .setStrokeStyle(1, 0x374151);

    this.add.text(width / 2 - 120, 480, `Round Points: +${this.scoreGained}`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '16px',
      color: '#34d399',
      fontWeight: 'bold'
    }).setOrigin(0.5);

    this.add.text(width / 2 + 120, 480, `Total Score: ${this.totalScore}`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '16px',
      color: '#fbbf24',
      fontWeight: 'bold'
    }).setOrigin(0.5);

    // Action Buttons
    if (this.success) {
      const nextLevel = this.levelNumber + 1;
      const hasNext = nextLevel <= 10;

      const primaryBtn = this.add.rectangle(width / 2, 580, 240, 54, 0x10b981, 1)
        .setInteractive({ useHandCursor: true })
        .setStrokeStyle(2, 0x6ee7b7);

      const primaryText = this.add.text(width / 2, 580, hasNext ? 'NEXT LEVEL ➔' : 'VICTORY COMPLETE! 🎉', {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: '18px',
        fontWeight: 'bold',
        color: '#ffffff'
      }).setOrigin(0.5);

      primaryBtn.on('pointerdown', () => {
        SoundFX.playClick();
        if (hasNext) {
          this.scene.start('VillageScene', { level: nextLevel, score: this.totalScore });
        } else {
          this.scene.start('MenuScene');
        }
      });
    } else {
      const retryBtn = this.add.rectangle(width / 2 - 130, 580, 200, 54, 0xef4444, 1)
        .setInteractive({ useHandCursor: true });

      this.add.text(width / 2 - 130, 580, 'TRY AGAIN 🔄', {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: '18px',
        fontWeight: 'bold',
        color: '#ffffff'
      }).setOrigin(0.5);

      retryBtn.on('pointerdown', () => {
        SoundFX.playClick();
        this.scene.start('VillageScene', { level: this.levelNumber, score: this.totalScore });
      });
    }

    // Main Menu Button
    const menuBtnX = this.success ? width / 2 : width / 2 + 130;
    const menuBtn = this.add.rectangle(menuBtnX, this.success ? 650 : 580, 200, this.success ? 44 : 54, 0x374151, 1)
      .setInteractive({ useHandCursor: true });

    this.add.text(menuBtnX, this.success ? 650 : 580, 'MAIN MENU 🏠', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '16px',
      color: '#e5e7eb'
    }).setOrigin(0.5);

    menuBtn.on('pointerdown', () => {
      SoundFX.playClick();
      this.scene.start('MenuScene');
    });
  }
}
