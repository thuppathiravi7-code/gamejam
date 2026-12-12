import Phaser from 'phaser';
import { layoutVillagers } from '../gameLogic/villagers.js';
import { preloadGameAssets, buildMaskedPortraitTextures, getPortraitKey } from '../utils/assetLoader.js';
import { createDuskBackdrop, drawRoundedPanel, createPolishedButton, getResponsiveMetrics, bindResponsiveResize, setupHiDpiCamera } from '../utils/uiHelpers.js';
import { DUSK_COLORS, DUSK_CSS, DUSK_FONTS } from '../utils/theme.js';
import { DuskHeader } from '../ui/DuskHeader.js';

export class TransmissionScene extends Phaser.Scene {
  constructor() {
    super({ key: 'TransmissionScene' });
  }

  init(data) {
    this.roundState = data;
    this.levelNumber = data.levelNumber;
    this.villagers = data.villagers;
    this.network = data.network;
    this.simulationResult = data.simulationResult;
    this.secretVillain = data.secretVillain;
    this.scoreManager = data.scoreManager;
    this.isResize = Boolean(data.isResize);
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

    this.header = new DuskHeader(this, 'transmission', this.roundState);

    const { pad, headerBottom } = getResponsiveMetrics(width, height);
    const cardX = pad;
    const cardY = headerBottom + 6;
    const cardW = width - pad * 2;
    const cardH = Math.max(420, height - pad - cardY);

    drawRoundedPanel(this, cardX, cardY, cardW, cardH, {
      radius: 16,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.94,
      strokeColor: DUSK_COLORS.outline,
      depth: 10
    });

    this.add.text(cardX + 22, cardY + 16, 'Live Message Transmission Playback', {
      fontFamily: DUSK_FONTS.display,
      fontSize: cardW < 640 ? '18px' : '22px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setDepth(12);

    this.add.text(cardX + 22, cardY + 46, `Original Dispatch: "${this.simulationResult ? this.simulationResult.originalMessage : ''}"`, {
      fontFamily: DUSK_FONTS.mono,
      fontSize: '12.5px',
      color: DUSK_CSS.sageMint,
      wordWrap: { width: Math.max(220, cardW - 340) }
    }).setDepth(12);

    // Graph Stage Backdrop
    const stageX = cardX + 18;
    const stageY = cardY + 76;
    const stageW = cardW - 36;
    const stageH = Math.max(220, cardH - 168);

    drawRoundedPanel(this, stageX, stageY, stageW, stageH, {
      radius: 14,
      fillColor: DUSK_COLORS.surfaceDark,
      fillAlpha: 0.92,
      strokeColor: DUSK_COLORS.outline,
      strokeWidth: 1,
      shadow: false,
      depth: 12
    });

    const graphNodes = this.villagers.map(v => ({ ...v }));
    layoutVillagers(graphNodes, stageW, stageH);
    graphNodes.forEach(n => {
      n.x = Phaser.Math.Clamp(stageX + n.x, stageX + 46, stageX + stageW - 46);
      n.y = Phaser.Math.Clamp(stageY + n.y - 14, stageY + 42, stageY + stageH - 46);
    });
    this.nodeMap = new Map(graphNodes.map(n => [n.id, n]));

    this.renderNetworkLayout(graphNodes);
    this.startPlayback(width, pad, cardX, cardY, cardW, cardH);

    bindResponsiveResize(this, () => this.roundState);
  }

  renderNetworkLayout(graphNodes) {
    const edgeGraphics = this.add.graphics().setDepth(14);
    edgeGraphics.lineStyle(2.2, DUSK_COLORS.secondary, 0.72);

    this.network.edges.forEach(edge => {
      const from = this.nodeMap.get(edge.from);
      const to = this.nodeMap.get(edge.to);
      if (from && to) {
        edgeGraphics.lineBetween(from.x, from.y, to.x, to.y);
      }
    });

    graphNodes.forEach((v, idx) => {
      this.add.circle(v.x, v.y, 22, DUSK_COLORS.surface, 1)
        .setStrokeStyle(2, DUSK_COLORS.outline).setDepth(16);

      const portraitKey = getPortraitKey(this, idx, 'circle');
      const avatar = this.add.image(v.x, v.y, portraitKey).setDepth(17);
      avatar.setDisplaySize(36, 36);

      this.add.text(v.x, v.y + 30, `${v.id} ${v.name}`, {
        fontFamily: DUSK_FONTS.body,
        fontSize: '11px',
        fontWeight: 'bold',
        color: DUSK_CSS.onPrimaryContainer
      }).setOrigin(0.5).setDepth(18);
    });
  }

  startPlayback(width, pad, cardX, cardY, cardW, cardH) {
    const logs = (this.simulationResult && this.simulationResult.transmissionLogs) || [];
    const logY = cardY + cardH - 46;

    drawRoundedPanel(this, cardX + 18, logY - 32, cardW - 36, 64, {
      radius: 12,
      fillColor: DUSK_COLORS.surfaceDark,
      fillAlpha: 0.96,
      strokeColor: DUSK_COLORS.outline,
      strokeWidth: 1,
      shadow: false,
      depth: 14
    });

    const logText = this.add.text(width / 2, logY, 'Ready to transmit...', {
      fontFamily: DUSK_FONTS.mono,
      fontSize: '13.5px',
      color: DUSK_CSS.onPrimary,
      align: 'center',
      wordWrap: { width: cardW - 80 }
    }).setOrigin(0.5).setDepth(15);

    let stepTimer = null;

    const runAnimation = () => {
      if (stepTimer) stepTimer.remove();
      if (logs.length === 0) {
        logText.setText('No transmission logs recorded for this round.');
        return;
      }

      let stepIdx = 0;
      const stepDelay = Math.max(550, Math.min(1300, Math.floor(13000 / logs.length)));

      stepTimer = this.time.addEvent({
        delay: stepDelay,
        repeat: logs.length - 1,
        callback: () => {
          const log = logs[stepIdx];
          const sender = this.nodeMap.get(log.senderId);
          const receiver = this.nodeMap.get(log.receiverId);

          if (sender && receiver) {
            logText.setText(`Step ${log.step}: ${sender.name} (${sender.id}) ➔ ${receiver.name} (${receiver.id})\n"${log.forwardedText}"`);

            const envelope = this.add.text(sender.x, sender.y, '✉️', { fontSize: '22px' }).setOrigin(0.5).setDepth(50);

            this.tweens.add({
              targets: envelope,
              x: receiver.x,
              y: receiver.y,
              duration: Math.max(320, stepDelay - 180),
              ease: 'Cubic.easeOut',
              onComplete: () => {
                envelope.destroy();
                const pulseCircle = this.add.circle(receiver.x, receiver.y, 26, DUSK_COLORS.amberGlow, 0.45).setDepth(19);
                this.tweens.add({
                  targets: pulseCircle,
                  scaleX: 1.55,
                  scaleY: 1.55,
                  alpha: 0,
                  duration: 350,
                  onComplete: () => pulseCircle.destroy()
                });
              }
            });
          }

          stepIdx++;
          if (stepIdx >= logs.length) {
            logText.setText(`Transmission complete (${logs.length} dispatches). Switch to Village Map or Investigation to unmask the culprit.`);
          }
        }
      });
    };

    createPolishedButton(
      this, cardX + cardW - 246, cardY + 36, 120, 34,
      '🔄 REPLAY', 'secondary',
      () => runAnimation()
    );

    createPolishedButton(
      this, cardX + cardW - 96, cardY + 36, 148, 34,
      'INVESTIGATION ▶', 'primary',
      () => {
        if (stepTimer) stepTimer.remove();
        this.scene.start('InvestigationScene', this.roundState);
      }
    );

    runAnimation();
  }
}
