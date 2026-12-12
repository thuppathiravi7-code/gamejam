import Phaser from 'phaser';
import { generatePixelAssets } from '../utils/assetGenerator.js';
import { GameHistoryManager } from '../gameLogic/gameHistory.js';
import { SoundFX } from '../utils/audioSystem.js';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
  }

  create() {
    const { width, height } = this.scale;

    // Pre-generate procedural pixel assets
    generatePixelAssets(this);

    // Background Gradient (#1a1625 -> #2d1f3d)
    const graphics = this.add.graphics();
    graphics.fillGradientStyle(0x1a1625, 0x1a1625, 0x2d1f3d, 0x2d1f3d, 1);
    graphics.fillRect(0, 0, width, height);

    // Decorative floating particles
    for (let i = 0; i < 20; i++) {
      const x = Phaser.Math.Between(40, width - 40);
      const y = Phaser.Math.Between(40, height - 40);
      const radius = Phaser.Math.Between(8, 30);
      const circle = this.add.circle(x, y, radius, 0x7c3aed, 0.05);
      this.tweens.add({
        targets: circle,
        y: y - 40,
        alpha: 0.12,
        duration: Phaser.Math.Between(3000, 7000),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }

    // Logo Frame Box
    const logoBox = this.add.rectangle(width / 2, 140, 480, 100, 0x111827, 0.6)
      .setStrokeStyle(2, 0x7c3aed);

    // Title banner
    this.add.text(width / 2, 130, 'VILLAGER', {
      fontFamily: 'Segoe UI, Tahoma, sans-serif',
      fontSize: '64px',
      fontWeight: 'bold',
      color: '#ffcc00',
      shadow: { offsetX: 4, offsetY: 4, color: '#000000', blur: 8, fill: true }
    }).setOrigin(0.5);

    // Subtitle
    this.add.text(width / 2, 205, 'A Mystery of Corrupted Words & Logical Reasoning', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '18px',
      color: '#d4c5f9'
    }).setOrigin(0.5);

    // Player Profile Box (Real-time Name & High Score)
    const playerName = GameHistoryManager.getPlayerName();
    const highScore = GameHistoryManager.getHighScore();

    const profileBox = this.add.rectangle(width / 2, 265, 420, 50, 0x1f2937, 0.9)
      .setStrokeStyle(2, 0x3b82f6)
      .setInteractive({ useHandCursor: true });

    this.profileText = this.add.text(width / 2, 265, `🕵️ Player: ${playerName} | 🏆 High Score: ${highScore}`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '15px',
      fontWeight: 'bold',
      color: '#f59e0b'
    }).setOrigin(0.5);

    profileBox.on('pointerdown', () => {
      SoundFX.playClick();
      this.promptPlayerName();
    });

    // Start Game Button
    const playBtnBg = this.add.rectangle(width / 2, 360, 260, 60, 0x7c3aed, 1)
      .setInteractive({ useHandCursor: true })
      .setStrokeStyle(3, 0xa78bfa);

    const playBtnText = this.add.text(width / 2, 360, 'START GAME 🎮', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '22px',
      fontWeight: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5);

    playBtnBg.on('pointerover', () => {
      playBtnBg.setFillStyle(0x8b5cf6);
      this.tweens.add({ targets: [playBtnBg, playBtnText], scaleX: 1.05, scaleY: 1.05, duration: 150 });
    });

    playBtnBg.on('pointerout', () => {
      playBtnBg.setFillStyle(0x7c3aed);
      this.tweens.add({ targets: [playBtnBg, playBtnText], scaleX: 1.0, scaleY: 1.0, duration: 150 });
    });

    playBtnBg.on('pointerdown', () => {
      SoundFX.playClick();
      this.scene.start('VillageScene', { level: 1, score: 0 });
    });

    // Real-time Game History & Leaderboard Button
    const historyBtn = this.add.rectangle(width / 2, 440, 260, 50, 0x059669, 1)
      .setInteractive({ useHandCursor: true })
      .setStrokeStyle(2, 0x34d399);

    const historyText = this.add.text(width / 2, 440, '📜 GAME HISTORY', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '18px',
      fontWeight: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5);

    historyBtn.on('pointerdown', () => {
      SoundFX.playClick();
      this.showHistoryModal();
    });

    // How to Play Button
    const howToBtn = this.add.rectangle(width / 2, 515, 260, 50, 0x374151, 1)
      .setInteractive({ useHandCursor: true })
      .setStrokeStyle(2, 0x6b7280);

    this.add.text(width / 2, 515, 'HOW TO PLAY 📖', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '18px',
      color: '#e5e7eb'
    }).setOrigin(0.5);

    howToBtn.on('pointerdown', () => {
      SoundFX.playClick();
      this.showRulesModal();
    });

    // Auto prompt name if default player name
    if (playerName === 'Inspector Player') {
      this.time.delayedCall(500, () => this.promptPlayerName());
    }
  }

  promptPlayerName() {
    const current = GameHistoryManager.getPlayerName();
    const inputName = window.prompt('Enter your Investigator Name:', current);
    if (inputName !== null) {
      const savedName = GameHistoryManager.setPlayerName(inputName);
      const highScore = GameHistoryManager.getHighScore();
      this.profileText.setText(`🕵️ Player: ${savedName} | 🏆 High Score: ${highScore}`);
    }
  }

  showHistoryModal() {
    const { width, height } = this.scale;
    const history = GameHistoryManager.getGameHistory();

    const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.8).setDepth(10000);
    const modalBg = this.add.rectangle(width / 2, height / 2, 700, 500, 0x1e1b2e, 1)
      .setStrokeStyle(3, 0x3b82f6).setDepth(10001);

    const title = this.add.text(width / 2, height / 2 - 210, 'REAL-TIME GAME HISTORY & LOGS', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '22px',
      fontWeight: 'bold',
      color: '#3b82f6'
    }).setOrigin(0.5).setDepth(10002);

    const historyGroup = [overlay, modalBg, title];

    if (history.length === 0) {
      const emptyText = this.add.text(width / 2, height / 2 - 20, 'No game rounds recorded yet.\nPlay a game to save real-time history!', {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: '16px',
        color: '#94a3b8',
        align: 'center'
      }).setOrigin(0.5).setDepth(10002);
      historyGroup.push(emptyText);
    } else {
      let startY = height / 2 - 160;
      history.slice(0, 6).forEach(r => {
        const outcomeColor = r.outcome === 'VICTORY' ? '#34d399' : '#fca5a5';
        const cardBg = this.add.rectangle(width / 2, startY + 22, 640, 44, 0x0f172a, 0.9)
          .setStrokeStyle(1, 0x334155).setDepth(10002);

        const cardText = this.add.text(width / 2 - 290, startY + 22,
          `Lvl ${r.level} | ${r.playerName} | ${r.timestamp.split(',')[0]} | ${r.outcome} (+${r.scoreGained} pts) | Culprit: ${r.secretVillainId}`, {
          fontFamily: 'Segoe UI, sans-serif',
          fontSize: '13px',
          fontWeight: 'bold',
          color: outcomeColor
        }).setOrigin(0, 0.5).setDepth(10003);

        historyGroup.push(cardBg, cardText);
        startY += 52;
      });
    }

    // Close Button
    const closeBtn = this.add.rectangle(width / 2, height / 2 + 210, 140, 40, 0xef4444, 1)
      .setInteractive({ useHandCursor: true }).setDepth(10002);

    const closeText = this.add.text(width / 2, height / 2 + 210, 'CLOSE', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '16px',
      fontWeight: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5).setDepth(10003);

    closeBtn.on('pointerdown', () => {
      SoundFX.playClick();
      historyGroup.forEach(el => el.destroy());
      closeBtn.destroy();
      closeText.destroy();
    });
  }

  showRulesModal() {
    const { width, height } = this.scale;
    const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.75).setDepth(10000);
    const modalBg = this.add.rectangle(width / 2, height / 2, 650, 430, 0x1f2937, 1)
      .setStrokeStyle(3, 0xf59e0b).setDepth(10001);

    const title = this.add.text(width / 2, height / 2 - 175, 'INVESTIGATION RULES & HOW TO PLAY', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '22px',
      fontWeight: 'bold',
      color: '#f59e0b'
    }).setOrigin(0.5).setDepth(10002);

    const rulesBody = [
      "1. Walk your investigator through the village using WASD / Arrow keys or D-Pad.",
      "2. Press [E] or tap 'TALK 🗣️' near villagers to inspect their message memory.",
      "3. An original sentence enters the village from the Village Head.",
      "4. EXACTLY ONE villager is the Villain who alters a word when forwarding!",
      "5. Compare what each villager received vs forwarded to find the culprit.",
      "6. Tap 'ACCUSE VILLAIN ⚖️' on the culprit to solve the mystery!"
    ].join('\n\n');

    const rulesText = this.add.text(width / 2, height / 2 - 10, rulesBody, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '15px',
      color: '#e5e7eb',
      align: 'center',
      wordWrap: { width: 580 }
    }).setOrigin(0.5).setDepth(10002);

    const closeBtn = this.add.rectangle(width / 2, height / 2 + 165, 140, 40, 0xef4444, 1)
      .setInteractive({ useHandCursor: true }).setDepth(10002);

    const closeText = this.add.text(width / 2, height / 2 + 165, 'CLOSE', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '18px',
      fontWeight: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5).setDepth(10003);

    closeBtn.on('pointerdown', () => {
      SoundFX.playClick();
      overlay.destroy();
      modalBg.destroy();
      title.destroy();
      rulesText.destroy();
      closeBtn.destroy();
      closeText.destroy();
    });
  }
}
