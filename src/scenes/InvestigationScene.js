import Phaser from 'phaser';
import { SoundFX } from '../utils/audioSystem.js';

export class InvestigationScene extends Phaser.Scene {
  constructor() {
    super({ key: 'InvestigationScene' });
  }

  init(data) {
    this.levelNumber = data.levelNumber;
    this.villagers = data.villagers;
    this.network = data.network;
    this.simulationResult = data.simulationResult;
    this.secretVillain = data.secretVillain;
    this.scoreManager = data.scoreManager;
    this.selectedVillagerId = null;
  }

  create() {
    const { width, height } = this.scale;

    // Background
    const graphics = this.add.graphics();
    graphics.fillGradientStyle(0x181825, 0x181825, 0x1e1e2e, 0x1e1e2e, 1);
    graphics.fillRect(0, 0, width, height);

    // Header Panel
    this.renderHeader(width);

    // Left Panel: Transmission Logs & Evidence
    this.renderTransmissionLogs(width, height);

    // Right Panel: Villager Inspector & Accusation UI
    this.renderAccusationPanel(width, height);
  }

  renderHeader(width) {
    const header = this.add.container(0, 0);

    const bg = this.add.rectangle(width / 2, 45, width, 90, 0x11111b, 0.95)
      .setStrokeStyle(1, 0x313244);

    const title = this.add.text(25, 18, `INVESTIGATION MODE - LEVEL ${this.levelNumber}`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '20px',
      fontWeight: 'bold',
      color: '#f9e2af'
    });

    const origMsg = this.add.text(25, 48, `ORIGINAL: "${this.simulationResult.originalMessage}"`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '13px',
      color: '#a6e3a1',
      fontWeight: 'bold'
    });

    const finalLog = this.simulationResult.transmissionLogs[this.simulationResult.transmissionLogs.length - 1];
    const finalMsgStr = finalLog ? finalLog.forwardedText : 'N/A';

    const finalMsg = this.add.text(width / 2, 48, `FINAL RECEIVED: "${finalMsgStr}"`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '13px',
      color: '#f38ba8',
      fontWeight: 'bold'
    });

    const attempts = this.add.text(width - 25, 25, `Attempts: ${'❤️'.repeat(this.scoreManager.attemptsRemaining)}`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '16px',
      color: '#f38ba8'
    }).setOrigin(1, 0);

    header.add([bg, title, origMsg, finalMsg, attempts]);
  }

  renderTransmissionLogs(width, height) {
    const panelX = 25;
    const panelY = 105;
    const panelW = 600;
    const panelH = 635;

    const bg = this.add.rectangle(panelX + panelW / 2, panelY + panelH / 2, panelW, panelH, 0x1e1e2e, 0.9)
      .setStrokeStyle(2, 0x45475a);

    const title = this.add.text(panelX + 15, panelY + 15, 'TRANSMISSION EVIDENCE HISTORY', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '16px',
      fontWeight: 'bold',
      color: '#89b4fa'
    });

    // Log list scroll/container
    const logs = this.simulationResult.transmissionLogs;
    let startY = panelY + 50;

    logs.forEach((log, idx) => {
      if (idx >= 7) return; // Display fit up to 7 rows comfortably

      const isCorrupted = log.isCorruptedAtThisStep;
      const cardBgColor = isCorrupted ? 0x2d1f3d : 0x11111b;
      const cardStrokeColor = isCorrupted ? 0xdc2626 : 0x313244;
      const cardStrokeWidth = isCorrupted ? 2 : 1;

      const cardBg = this.add.rectangle(panelX + panelW / 2, startY + 35, panelW - 30, 64, cardBgColor, 0.95)
        .setStrokeStyle(cardStrokeWidth, cardStrokeColor);

      const stepText = this.add.text(panelX + 25, startY + 12, `Step ${log.step}${isCorrupted ? ' (Corrupted!)' : ''}`, {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: '12px',
        fontWeight: 'bold',
        color: isCorrupted ? '#f38ba8' : '#cba6f7'
      });

      const pathText = this.add.text(panelX + 160, startY + 12, `${log.senderName} (${log.senderId}) ➔ ${log.receiverName} (${log.receiverId})`, {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: '13px',
        fontWeight: 'bold',
        color: '#89b4fa'
      });

      const sentText = this.add.text(panelX + 25, startY + 36, `Forwarded: "${log.forwardedText}"`, {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: '12px',
        color: isCorrupted ? '#f38ba8' : '#cdd6f4',
        fontStyle: isCorrupted ? 'bold' : 'normal'
      });

      startY += 74;
    });

    if (logs.length > 7) {
      this.add.text(panelX + panelW / 2, panelY + panelH - 25, `+ ${logs.length - 7} more steps in history...`, {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: '12px',
        color: '#a6adc8'
      }).setOrigin(0.5);
    }
  }

  renderAccusationPanel(width, height) {
    const panelX = 645;
    const panelY = 105;
    const panelW = 355;
    const panelH = 635;

    const bg = this.add.rectangle(panelX + panelW / 2, panelY + panelH / 2, panelW, panelH, 0x1e1e2e, 0.9)
      .setStrokeStyle(2, 0xf38ba8);

    const title = this.add.text(panelX + panelW / 2, panelY + 25, 'ACCUSE THE CULPRIT', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '18px',
      fontWeight: 'bold',
      color: '#f38ba8'
    }).setOrigin(0.5);

    this.add.text(panelX + panelW / 2, panelY + 50, 'Select the villager responsible for altering the sentence:', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '12px',
      color: '#a6adc8',
      align: 'center',
      wordWrap: { width: panelW - 40 }
    }).setOrigin(0.5);

    // Villager Selection Buttons
    let startY = panelY + 80;
    const buttonList = [];

    this.villagers.slice(0, 8).forEach(v => {
      const btnBg = this.add.rectangle(panelX + panelW / 2, startY + 18, panelW - 40, 34, 0x313244, 1)
        .setInteractive({ useHandCursor: true })
        .setStrokeStyle(1, 0x45475a);

      const label = this.add.text(panelX + 30, startY + 18, `${v.trait.icon} ${v.id}: ${v.name} (${v.trait.name})`, {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: '13px',
        color: '#cdd6f4'
      }).setOrigin(0, 0.5);

      btnBg.on('pointerdown', () => {
        SoundFX.playClick();
        buttonList.forEach(b => {
          b.bg.setFillStyle(0x313244);
          b.bg.setStrokeStyle(1, 0x45475a);
        });
        btnBg.setFillStyle(0x585b70);
        btnBg.setStrokeStyle(2, 0xf9e2af);
        this.selectedVillagerId = v.id;
        this.accuseBtn.setAlpha(1);
      });

      buttonList.push({ bg: btnBg, v });
      startY += 40;
    });

    // Hint Button
    const hintBtn = this.add.rectangle(panelX + 90, panelY + panelH - 80, 120, 42, 0xfab387, 1)
      .setInteractive({ useHandCursor: true });

    const hintText = this.add.text(panelX + 90, panelY + panelH - 80, '💡 HINT', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '14px',
      fontWeight: 'bold',
      color: '#11111b'
    }).setOrigin(0.5);

    hintBtn.on('pointerdown', () => {
      SoundFX.playClick();
      this.scoreManager.useHint();
      const firstCorruptedLog = this.simulationResult.transmissionLogs.find(l => l.isCorruptedAtThisStep);
      const hintMsg = firstCorruptedLog
        ? `Hint: The corruption originated at Step ${firstCorruptedLog.step}!`
        : `Hint: Examine the early senders closely!`;

      this.showFeedbackModal("INVESTIGATION HINT", hintMsg, 0xfab387);
    });

    // Accuse Button
    this.accuseBtn = this.add.rectangle(panelX + panelW - 100, panelY + panelH - 80, 150, 42, 0xf38ba8, 1)
      .setInteractive({ useHandCursor: true })
      .setAlpha(0.6);

    const accuseText = this.add.text(panelX + panelW - 100, panelY + panelH - 80, 'ACCUSE ⚖️', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '16px',
      fontWeight: 'bold',
      color: '#11111b'
    }).setOrigin(0.5);

    this.accuseBtn.on('pointerdown', () => {
      if (!this.selectedVillagerId) return;

      const isCorrect = (this.selectedVillagerId === this.secretVillain.id);
      const attemptResult = this.scoreManager.registerAttempt(isCorrect, this.levelNumber - 1);

      if (isCorrect) {
        this.scene.start('ResultScene', {
          success: true,
          levelNumber: this.levelNumber,
          secretVillain: this.secretVillain,
          accusedId: this.selectedVillagerId,
          scoreGained: attemptResult.scoreGained,
          totalScore: this.scoreManager.totalScore
        });
      } else {
        SoundFX.playError();
        if (attemptResult.gameOver) {
          this.scene.start('ResultScene', {
            success: false,
            levelNumber: this.levelNumber,
            secretVillain: this.secretVillain,
            accusedId: this.selectedVillagerId,
            scoreGained: 0,
            totalScore: this.scoreManager.totalScore
          });
        } else {
          this.showFeedbackModal(
            "INCORRECT ACCUSATION",
            `Villager ${this.selectedVillagerId} was NOT the true culprit!\nAttempts remaining: ${'❤️'.repeat(this.scoreManager.attemptsRemaining)}`,
            0xf38ba8
          );
        }
      }
    });
  }

  showFeedbackModal(titleStr, bodyStr, headerColor = 0x89b4fa) {
    const { width, height } = this.scale;
    const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.75).setDepth(10000);

    const bg = this.add.rectangle(width / 2, height / 2, 480, 220, 0x1e1e2e, 1)
      .setStrokeStyle(3, headerColor).setDepth(10001);

    const title = this.add.text(width / 2, height / 2 - 60, titleStr, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '20px',
      fontWeight: 'bold',
      color: '#cdd6f4'
    }).setOrigin(0.5).setDepth(10002);

    const body = this.add.text(width / 2, height / 2, bodyStr, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '15px',
      color: '#a6adc8',
      align: 'center',
      wordWrap: { width: 440 }
    }).setOrigin(0.5).setDepth(10002);

    const closeBtn = this.add.rectangle(width / 2, height / 2 + 65, 120, 34, headerColor, 1)
      .setInteractive({ useHandCursor: true }).setDepth(10002);

    const closeText = this.add.text(width / 2, height / 2 + 65, 'OK', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '14px',
      fontWeight: 'bold',
      color: '#11111b'
    }).setOrigin(0.5).setDepth(10003);

    closeBtn.on('pointerdown', () => {
      overlay.destroy();
      bg.destroy();
      title.destroy();
      body.destroy();
      closeBtn.destroy();
      closeText.destroy();
    });
  }
}
