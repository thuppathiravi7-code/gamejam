import Phaser from 'phaser';
import { preloadGameAssets, buildMaskedPortraitTextures, getPortraitKey } from '../utils/assetLoader.js';
import { createDuskBackdrop, drawRoundedPanel, createPolishedButton, getResponsiveMetrics, bindResponsiveResize, setupHiDpiCamera, getViewportSize } from '../utils/uiHelpers.js';
import { SoundFX } from '../utils/audioSystem.js';
import { DUSK_COLORS, DUSK_CSS, DUSK_FONTS } from '../utils/theme.js';
import { DuskHeader } from '../ui/DuskHeader.js';

export class InvestigationScene extends Phaser.Scene {
  constructor() {
    super({ key: 'InvestigationScene' });
  }

  init(data) {
    this.roundState = data;
    this.levelNumber = data.levelNumber;
    this.villagers = data.villagers;
    this.network = data.network;
    this.simulationResult = data.simulationResult;
    this.secretVillain = data.secretVillain;
    this.scoreManager = data.scoreManager;
    this.clearedIds = data.clearedIds || new Set();
    this.isResize = Boolean(data.isResize);
    this.selectedVillagerId = null;
    this.logPage = 0;
    this.villagerPage = 0;
    this.logCardsGroup = [];
    this.villagerButtonsGroup = [];
  }

  preload() {
    preloadGameAssets(this);
  }

  create() {
    const { width, height } = setupHiDpiCamera(this);

    buildMaskedPortraitTextures(this);
    createDuskBackdrop(this, 0.74);
    if (!this.isResize) {
      this.cameras.main.fadeIn(200, 18, 22, 19);
    }

    this.header = new DuskHeader(this, 'investigation', this.roundState);

    const { pad, headerBottom } = getResponsiveMetrics(width, height);
    const stripH = 44;
    const stripY = headerBottom + 6 + stripH / 2;
    this.renderComparisonStrip(width, pad, stripY, stripH);

    const contentTop = stripY + stripH / 2 + 12;
    const contentH = Math.max(360, height - pad - contentTop);

    let logsRect;
    let accuseRect;
    if (width >= 900) {
      const gap = 16;
      const accuseW = Math.round(Phaser.Math.Clamp(width * 0.36, 380, 520));
      const logsW = width - pad * 2 - accuseW - gap;
      logsRect = { x: pad, y: contentTop, w: logsW, h: contentH };
      accuseRect = { x: pad + logsW + gap, y: contentTop, w: accuseW, h: contentH };
    } else {
      const gap = 12;
      const logsH = Math.round((contentH - gap) * 0.50);
      const accH = contentH - gap - logsH;
      logsRect = { x: pad, y: contentTop, w: width - pad * 2, h: logsH };
      accuseRect = { x: pad, y: contentTop + logsH + gap, w: width - pad * 2, h: accH };
    }

    this.renderTransmissionLogs(logsRect);
    this.renderAccusationPanel(accuseRect);

    bindResponsiveResize(this, () => this.roundState);
  }

  renderComparisonStrip(width, pad, sy, stripH) {
    const stripW = width - pad * 2;
    drawRoundedPanel(this, pad, sy - stripH / 2, stripW, stripH, {
      radius: 12,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.94,
      strokeColor: DUSK_COLORS.outline,
      strokeWidth: 1,
      depth: 10
    });

    const orig = this.simulationResult ? this.simulationResult.originalMessage : 'N/A';
    const logs = (this.simulationResult && this.simulationResult.transmissionLogs) || [];
    const finalLog = logs[logs.length - 1];
    const finalMsgStr = finalLog ? finalLog.forwardedText : orig;
    const halfW = Math.floor(stripW / 2 - 28);

    this.add.text(pad + 18, sy, `ORIGINAL: "${orig}"`, {
      fontFamily: DUSK_FONTS.mono,
      fontSize: '12px',
      color: DUSK_CSS.sageMint,
      wordWrap: { width: halfW }
    }).setOrigin(0, 0.5).setDepth(12);

    this.add.text(width - pad - 18, sy, `FINAL: "${finalMsgStr}"`, {
      fontFamily: DUSK_FONTS.mono,
      fontSize: '12px',
      color: DUSK_CSS.crimsonWash,
      align: 'right',
      wordWrap: { width: halfW }
    }).setOrigin(1, 0.5).setDepth(12);
  }

  renderTransmissionLogs(rect) {
    const { x: panelX, y: panelY, w: panelW, h: panelH } = rect;

    drawRoundedPanel(this, panelX, panelY, panelW, panelH, {
      radius: 16,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.94,
      strokeColor: DUSK_COLORS.outline,
      depth: 10
    });

    this.add.text(panelX + 20, panelY + 16, 'Transmission Evidence History', {
      fontFamily: DUSK_FONTS.display,
      fontSize: panelW < 540 ? '17px' : '20px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setDepth(12);

    if (panelW >= 480) {
      this.add.text(panelX + panelW - 20, panelY + 20, 'Compare In vs Out at every hop', {
        fontFamily: DUSK_FONTS.body,
        fontSize: '11.5px',
        color: DUSK_CSS.muted
      }).setOrigin(1, 0).setDepth(12);
    }

    const logs = (this.simulationResult && this.simulationResult.transmissionLogs) || [];
    const rowStep = 86;
    const pageSize = Math.max(2, Math.floor((panelH - 110) / rowStep));
    const totalPages = Math.max(1, Math.ceil(logs.length / pageSize));

    this.logPageLabel = this.add.text(panelX + panelW / 2, panelY + panelH - 26, '', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '12.5px',
      fontWeight: 'bold',
      color: DUSK_CSS.onPrimaryContainer
    }).setOrigin(0.5).setDepth(12);

    const prevBtn = createPolishedButton(
      this, panelX + panelW / 2 - 125, panelY + panelH - 26, 92, 28,
      '◀ PREV', 'secondary',
      () => {
        if (this.logPage > 0) {
          this.logPage--;
          renderLogPage();
        }
      }
    );

    const nextBtn = createPolishedButton(
      this, panelX + panelW / 2 + 125, panelY + panelH - 26, 92, 28,
      'NEXT ▶', 'secondary',
      () => {
        if (this.logPage < totalPages - 1) {
          this.logPage++;
          renderLogPage();
        }
      }
    );

    const renderLogPage = () => {
      this.logCardsGroup.forEach(el => el.destroy());
      this.logCardsGroup = [];

      const startIdx = this.logPage * pageSize;
      const slice = logs.slice(startIdx, startIdx + pageSize);
      let startY = panelY + 52;

      slice.forEach((log) => {
        const cardBg = drawRoundedPanel(this, panelX + 16, startY, panelW - 32, 76, {
          radius: 10,
          fillColor: DUSK_COLORS.surfaceDark,
          fillAlpha: 0.95,
          strokeColor: DUSK_COLORS.outline,
          strokeWidth: 1,
          shadow: false,
          depth: 12
        });

        const stepText = this.add.text(panelX + 28, startY + 10, `Step ${log.step}`, {
          fontFamily: DUSK_FONTS.body,
          fontSize: '12px',
          fontWeight: 'bold',
          color: DUSK_CSS.primaryLight
        }).setDepth(13);

        const pathText = this.add.text(panelX + 102, startY + 10, `${log.senderName} (${log.senderId}) ➔ ${log.receiverName} (${log.receiverId})`, {
          fontFamily: DUSK_FONTS.body,
          fontSize: '12.5px',
          fontWeight: 'bold',
          color: DUSK_CSS.sageMint
        }).setDepth(13);

        const inText = this.add.text(panelX + 28, startY + 32, `In:  "${log.sentText}"`, {
          fontFamily: DUSK_FONTS.mono,
          fontSize: '11.5px',
          color: DUSK_CSS.onPrimaryContainer,
          wordWrap: { width: panelW - 60 }
        }).setDepth(13);

        const outText = this.add.text(panelX + 28, startY + 52, `Out: "${log.forwardedText}"`, {
          fontFamily: DUSK_FONTS.mono,
          fontSize: '11.5px',
          color: DUSK_CSS.onPrimary,
          wordWrap: { width: panelW - 60 }
        }).setDepth(13);

        this.logCardsGroup.push(cardBg, stepText, pathText, inText, outText);
        startY += rowStep;
      });

      this.logPageLabel.setText(`Page ${this.logPage + 1} / ${totalPages} (${logs.length} steps)`);
      prevBtn.setDisabled(this.logPage === 0);
      nextBtn.setDisabled(this.logPage >= totalPages - 1);
    };

    renderLogPage();
  }

  renderAccusationPanel(rect) {
    const { x: panelX, y: panelY, w: panelW, h: panelH } = rect;

    drawRoundedPanel(this, panelX, panelY, panelW, panelH, {
      radius: 16,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.94,
      strokeColor: DUSK_COLORS.outline,
      depth: 10
    });

    this.add.text(panelX + panelW / 2, panelY + 24, 'Accuse the Culprit', {
      fontFamily: DUSK_FONTS.display,
      fontSize: '20px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(12);

    this.add.text(panelX + panelW / 2, panelY + 48, 'Select the villager who altered the sentence:', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '11.5px',
      color: DUSK_CSS.muted,
      align: 'center'
    }).setOrigin(0.5).setDepth(12);

    const rowH = 58;
    const rowsFit = Math.max(2, Math.floor((panelH - 190) / rowH));
    const pageSize = rowsFit * 2;
    const totalPages = Math.max(1, Math.ceil(this.villagers.length / pageSize));

    const pagerY = panelY + panelH - 96;
    const vPrevBtn = createPolishedButton(
      this, panelX + panelW / 2 - 108, pagerY, 88, 26,
      '◀ PREV', 'secondary',
      () => {
        if (this.villagerPage > 0) {
          this.villagerPage--;
          renderVillagerPage();
        }
      }
    );

    const vPageLabel = this.add.text(panelX + panelW / 2, pagerY, '', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '12px',
      fontWeight: 'bold',
      color: DUSK_CSS.onPrimaryContainer
    }).setOrigin(0.5).setDepth(12);

    const vNextBtn = createPolishedButton(
      this, panelX + panelW / 2 + 108, pagerY, 88, 26,
      'NEXT ▶', 'secondary',
      () => {
        if (this.villagerPage < totalPages - 1) {
          this.villagerPage++;
          renderVillagerPage();
        }
      }
    );

    if (totalPages === 1) {
      vPrevBtn.container.setVisible(false);
      vNextBtn.container.setVisible(false);
    }

    const renderVillagerPage = () => {
      this.villagerButtonsGroup.forEach(el => el.destroy());
      this.villagerButtonsGroup = [];

      const startIdx = this.villagerPage * pageSize;
      const slice = this.villagers.slice(startIdx, startIdx + pageSize);
      const colW = (panelW - 44) / 2;
      const buttonRecords = [];

      const drawCard = (gfx, cx, cy, selected, cleared) => {
        gfx.clear();
        gfx.fillStyle(selected ? DUSK_COLORS.primaryContainer : DUSK_COLORS.surfaceDark, cleared ? 0.52 : 0.96);
        gfx.fillRoundedRect(cx - colW / 2, cy - 25, colW, 50, 10);
        gfx.lineStyle(selected ? 2 : 1, selected ? DUSK_COLORS.primaryLight : DUSK_COLORS.outline, 1);
        gfx.strokeRoundedRect(cx - colW / 2, cy - 25, colW, 50, 10);
      };

      slice.forEach((v, idx) => {
        const globalIdx = startIdx + idx;
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const bx = panelX + 18 + col * (colW + 8) + colW / 2;
        const by = panelY + 90 + row * rowH;
        const isSelected = (this.selectedVillagerId === v.id);
        const isCleared = this.clearedIds.has(v.id);

        const cardGfx = this.add.graphics().setDepth(12);
        drawCard(cardGfx, bx, by, isSelected, isCleared);

        const hit = this.add.rectangle(bx, by, colW, 50, 0x000000, 0)
          .setInteractive({ useHandCursor: true }).setDepth(14);

        const pKey = getPortraitKey(this, globalIdx, 'circle');
        const avatar = this.add.image(bx - colW / 2 + 21, by, pKey).setDepth(13);
        avatar.setDisplaySize(30, 30);

        const line1 = this.add.text(bx - colW / 2 + 42, by - 9, `${v.id}: ${v.name}`, {
          fontFamily: DUSK_FONTS.body,
          fontSize: '12px',
          fontWeight: 'bold',
          color: isCleared ? DUSK_CSS.muted : DUSK_CSS.onPrimary
        }).setOrigin(0, 0.5).setDepth(13);

        const line2 = this.add.text(bx - colW / 2 + 42, by + 9, isCleared ? '✓ Cleared' : `${v.trait.icon} ${v.trait.name}`, {
          fontFamily: DUSK_FONTS.body,
          fontSize: '10.5px',
          color: isCleared ? DUSK_CSS.sageMint : DUSK_CSS.primaryLight
        }).setOrigin(0, 0.5).setDepth(13);

        hit.on('pointerdown', () => {
          if (isCleared) return;
          SoundFX.playClick();
          buttonRecords.forEach(b => drawCard(b.gfx, b.bx, b.by, false, this.clearedIds.has(b.v.id)));
          drawCard(cardGfx, bx, by, true, false);
          this.selectedVillagerId = v.id;
          this.accuseBtn.setDisabled(false);
        });

        buttonRecords.push({ gfx: cardGfx, bx, by, v });
        this.villagerButtonsGroup.push(cardGfx, hit, avatar, line1, line2);
      });

      vPageLabel.setText(totalPages > 1 ? `Page ${this.villagerPage + 1} / ${totalPages}` : `${this.villagers.length} Villagers`);
      vPrevBtn.setDisabled(this.villagerPage === 0);
      vNextBtn.setDisabled(this.villagerPage >= totalPages - 1);
    };

    renderVillagerPage();

    const btnY = panelY + panelH - 44;
    const hintW = Math.round((panelW - 44) * 0.44);
    const accW = Math.round((panelW - 44) * 0.52);

    createPolishedButton(
      this, panelX + 18 + hintW / 2, btnY, hintW, 44,
      '💡 HINT (-50)', 'secondary',
      () => {
        this.scoreManager.useHint();
        this.header.updateStats();
        const firstCorruptedLog = this.simulationResult.transmissionLogs.find(l => l.isCorruptedAtThisStep);
        const hintMsg = firstCorruptedLog
          ? `Hint: The sentence was altered at Step ${firstCorruptedLog.step} (when forwarded to ${firstCorruptedLog.receiverId})!`
          : `Hint: Examine the early senders closely!`;

        this.showFeedbackModal('INVESTIGATION HINT', hintMsg, DUSK_COLORS.primaryLight);
      }
    );

    this.accuseBtn = createPolishedButton(
      this, panelX + panelW - 18 - accW / 2, btnY, accW, 44,
      'ACCUSE ⚖️', 'primary',
      () => {
        if (!this.selectedVillagerId) return;

        const isCorrect = (this.selectedVillagerId === this.secretVillain.id);
        const attemptResult = this.scoreManager.registerAttempt(isCorrect, this.levelNumber - 1);
        this.header.updateStats();

        if (isCorrect) {
          this.scene.start('ResultScene', {
            success: true,
            levelNumber: this.levelNumber,
            secretVillain: this.secretVillain,
            accusedId: this.selectedVillagerId,
            scoreGained: attemptResult.scoreGained,
            totalScore: this.scoreManager.totalScore,
            attemptsRemaining: this.scoreManager.attemptsRemaining
          });
        } else {
          SoundFX.playError();
          this.clearedIds.add(this.selectedVillagerId);
          this.selectedVillagerId = null;
          this.accuseBtn.setDisabled(true);
          renderVillagerPage();

          if (attemptResult.gameOver) {
            this.scene.start('ResultScene', {
              success: false,
              levelNumber: this.levelNumber,
              secretVillain: this.secretVillain,
              accusedId: this.selectedVillagerId,
              scoreGained: 0,
              totalScore: this.scoreManager.totalScore,
              attemptsRemaining: 0
            });
          } else {
            this.showFeedbackModal(
              'INCORRECT ACCUSATION',
              `That villager was NOT the true culprit! (-${attemptResult.penalty} pts)\nAttempts remaining: ${'❤️'.repeat(this.scoreManager.attemptsRemaining)}`,
              DUSK_COLORS.tertiary
            );
          }
        }
      }
    );
    this.accuseBtn.setDisabled(!this.selectedVillagerId);
  }

  showFeedbackModal(titleStr, bodyStr, headerColor = DUSK_COLORS.primaryLight) {
    const { width, height } = getViewportSize(this);
    const modalW = Math.min(480, width - 32);

    const overlay = this.add.rectangle(width / 2, height / 2, width, height, DUSK_COLORS.bgDuskTop, 0.82)
      .setInteractive().setDepth(10000);

    const bg = drawRoundedPanel(this, width / 2 - modalW / 2, height / 2 - 110, modalW, 220, {
      radius: 16,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.99,
      strokeColor: headerColor,
      strokeWidth: 2,
      depth: 10001
    });

    const title = this.add.text(width / 2, height / 2 - 60, titleStr, {
      fontFamily: DUSK_FONTS.display,
      fontSize: '20px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(10002);

    const body = this.add.text(width / 2, height / 2, bodyStr, {
      fontFamily: DUSK_FONTS.body,
      fontSize: '15px',
      color: DUSK_CSS.onPrimaryContainer,
      align: 'center',
      wordWrap: { width: modalW - 48 }
    }).setOrigin(0.5).setDepth(10002);

    const okBtn = createPolishedButton(
      this, width / 2, height / 2 + 65, 136, 38,
      'OK', 'primary',
      () => [overlay, bg, title, body, okBtn.container].forEach(el => el.destroy())
    );
    okBtn.container.setDepth(10002);
  }
}
