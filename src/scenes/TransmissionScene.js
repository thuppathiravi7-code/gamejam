import Phaser from 'phaser';
import { layoutVillagers } from '../gameLogic/villagers.js';
import { resolveDispatchOutcome } from '../gameLogic/dispatch.js';
import { describeTextDiff } from '../gameLogic/traits.js';
import { preloadGameAssets, buildMaskedPortraitTextures, getPortraitKey } from '../utils/assetLoader.js';
import { createDuskBackdrop, drawRoundedPanel, createPolishedButton, getResponsiveMetrics, bindResponsiveResize, setupHiDpiCamera } from '../utils/uiHelpers.js';
import { SoundFX } from '../utils/audioSystem.js';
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
    this.dispatch = data.lastDispatch || null;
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

    const tx = this.dispatch;
    this.add.text(cardX + 22, cardY + 14, tx ? `Dispatch #${tx.sendNumber} Playback` : 'Live Message Playback', {
      fontFamily: DUSK_FONTS.display,
      fontSize: cardW < 640 ? '18px' : '22px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setDepth(12);

    this.add.text(
      cardX + 22,
      cardY + 44,
      tx ? `Original Dispatch: "${tx.originalMessage}"` : 'No dispatches sent yet — build a route on Village Map!',
      {
        fontFamily: DUSK_FONTS.mono,
        fontSize: '12.5px',
        color: DUSK_CSS.sageMint,
        wordWrap: { width: Math.max(220, cardW - 360) }
      }
    ).setDepth(12);

    // Graph Stage Backdrop
    const stageX = cardX + 18;
    const stageY = cardY + 76;
    const stageW = cardW - 36;
    const stageH = Math.max(210, cardH - 178);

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
      n.y = Phaser.Math.Clamp(stageY + n.y - 10, stageY + 42, stageY + stageH - 44);
    });
    this.nodeMap = new Map(graphNodes.map(n => [n.id, n]));

    this.renderNetworkLayout(graphNodes);
    this.startPlayback(width, cardX, cardY, cardW, cardH);

    bindResponsiveResize(this, () => this.roundState);
  }

  renderNetworkLayout(graphNodes) {
    const edgeGraphics = this.add.graphics().setDepth(14);
    const activeSet = new Set(this.dispatch?.route || []);
    const exitSet = new Set(this.roundState.receiverAcceptsFrom || []);
    const safeSet = new Set(this.roundState.safeVillagerIds || []);

    // Town suggestion links
    graphNodes.forEach(v => {
      if (v.isEliminated) return;
      (v.suggests || []).forEach(tid => {
        const to = this.nodeMap.get(tid);
        if (!to || to.isEliminated) return;
        edgeGraphics.lineStyle(1.4, DUSK_COLORS.secondary, 0.24);
        edgeGraphics.lineBetween(v.x, v.y, to.x, to.y);
      });
    });

    // Active dispatch route highlighted
    const route = this.dispatch?.route || [];
    for (let i = 0; i < route.length - 1; i++) {
      const a = this.nodeMap.get(route[i]);
      const b = this.nodeMap.get(route[i + 1]);
      if (a && b) {
        edgeGraphics.lineStyle(3.2, DUSK_COLORS.primaryLight, 0.88);
        edgeGraphics.lineBetween(a.x, a.y, b.x, b.y);
      }
    }

    graphNodes.forEach((v, idx) => {
      const inRoute = activeSet.has(v.id);
      const isExit = exitSet.has(v.id);
      const isSafe = safeSet.has(v.id);
      const stroke = v.isEliminated
        ? 0x475569
        : inRoute
          ? DUSK_COLORS.primaryLight
          : isExit || isSafe
            ? DUSK_COLORS.secondaryContainer
            : DUSK_COLORS.outline;

      this.add.circle(v.x, v.y, 21, DUSK_COLORS.surface, v.isEliminated ? 0.45 : 1)
        .setStrokeStyle(inRoute || isExit ? 2.6 : 1.6, stroke)
        .setDepth(16);

      const portraitKey = getPortraitKey(this, v.characterSlug || idx, 'circle');
      const avatar = this.add.image(v.x, v.y, portraitKey).setDepth(17);
      avatar.setDisplaySize(34, 34).setAlpha(v.isEliminated ? 0.35 : 1);

      const tag = v.isEliminated ? '✗' : isExit ? '★ ' : isSafe ? '✓ ' : '';
      this.add.text(v.x, v.y + 28, `${tag}${v.name}`, {
        fontFamily: DUSK_FONTS.body,
        fontSize: '10.5px',
        fontWeight: 'bold',
        color: v.isEliminated ? DUSK_CSS.muted : isExit || isSafe ? DUSK_CSS.sageMint : DUSK_CSS.onPrimaryContainer
      }).setOrigin(0.5).setDepth(18);
    });
  }

  startPlayback(width, cardX, cardY, cardW, cardH) {
    const tx = this.dispatch;
    const logs = tx?.transmissionLogs || [];
    const logY = cardY + cardH - 52;

    drawRoundedPanel(this, cardX + 18, logY - 36, cardW - 36, 72, {
      radius: 12,
      fillColor: DUSK_COLORS.surfaceDark,
      fillAlpha: 0.96,
      strokeColor: DUSK_COLORS.outline,
      strokeWidth: 1,
      shadow: false,
      depth: 14
    });

    const logText = this.add.text(width / 2, logY, 'Preparing courier route...', {
      fontFamily: DUSK_FONTS.mono,
      fontSize: '13px',
      color: DUSK_CSS.onPrimary,
      align: 'center',
      wordWrap: { width: cardW - 84 }
    }).setOrigin(0.5).setDepth(15);

    const finalizeDispatchOutcome = () => {
      if (!tx) {
        logText.setText('Return to Village Map to build a route and send a dispatch.');
        return;
      }

      const st = this.roundState;
      const res = resolveDispatchOutcome(st, tx);
      if (!res.alreadyProcessed) {
        if (tx.corrupted) {
          SoundFX.playError();
          this.cameras.main.shake(220, 0.005);
        } else {
          SoundFX.playVictory();
        }
        this.header.updateStats();

        if (res.outcome === 'won' || res.outcome === 'lost') {
          this.time.delayedCall(1500, () => {
            if (this.scene.isActive()) this.scene.start('ResultScene', st);
          });
        }
      }

      if (!tx.corrupted) {
        logText.setText(
          `✓ CLEAN ARRIVAL (+${tx.ptsAwarded || 0} pts): "${tx.arrivedMessage}"\nRoute villagers verified SAFE ✓ (${this.roundState.cleanDeliveries}/${this.roundState.targetCleanDeliveries} clean deliveries)`
        ).setColor(DUSK_CSS.sageMint);
      } else {
        const clueLine = describeTextDiff(tx.originalMessage, tx.arrivedMessage);
        logText.setText(
          `⚠ TAMPERED IN TRANSIT (❤️ ${st.lives}/${st.maxLives || 3} left): "${tx.arrivedMessage}"\n${clueLine}`
        ).setColor(DUSK_CSS.crimsonWash);
      }
    };

    let stepTimer = null;
    const runAnimation = () => {
      if (stepTimer) stepTimer.remove();
      if (logs.length === 0) {
        finalizeDispatchOutcome();
        return;
      }

      let idx = 0;
      const stepDelay = Math.max(460, Math.min(950, Math.floor(6500 / logs.length)));

      stepTimer = this.time.addEvent({
        delay: stepDelay,
        repeat: logs.length - 1,
        callback: () => {
          const log = logs[idx];
          const curNode = this.nodeMap.get(log.villagerId);
          const nextNode = log.toId === 'RECEIVER' ? curNode : this.nodeMap.get(log.toId);

          if (curNode) {
            logText.setText(`Hop ${log.step}/${logs.length}: ${log.villagerName} forwarding → "${log.forwardedText}"`)
              .setColor(DUSK_CSS.onPrimary);

            const targetX = nextNode ? nextNode.x : curNode.x;
            const targetY = nextNode ? nextNode.y : curNode.y;
            const env = this.add.text(curNode.x, curNode.y, '✉️', { fontSize: '22px' }).setOrigin(0.5).setDepth(50);

            this.tweens.add({
              targets: env,
              x: targetX,
              y: targetY,
              duration: Math.max(260, stepDelay - 140),
              ease: 'Cubic.easeOut',
              onComplete: () => {
                env.destroy();
                const pulse = this.add.circle(targetX, targetY, 24, DUSK_COLORS.amberGlow, 0.48).setDepth(19);
                this.tweens.add({
                  targets: pulse, scaleX: 1.55, scaleY: 1.55, alpha: 0, duration: 300,
                  onComplete: () => pulse.destroy()
                });
              }
            });
          }

          idx++;
          if (idx >= logs.length) {
            this.time.delayedCall(420, () => {
              if (this.scene.isActive()) finalizeDispatchOutcome();
            });
          }
        }
      });
    };

    createPolishedButton(
      this, cardX + cardW - 392, cardY + 34, 114, 34,
      '🔄 REPLAY', 'secondary',
      () => runAnimation()
    );

    createPolishedButton(
      this, cardX + cardW - 252, cardY + 34, 144, 34,
      '◀ VILLAGE MAP', 'secondary',
      () => {
        if (stepTimer) stepTimer.remove();
        this.scene.start('VillageScene', {
          level: this.levelNumber,
          score: this.roundState.score,
          attempts: this.roundState.lives,
          routeMode: this.roundState.routeMode,
          resumeRound: this.roundState
        });
      }
    );

    createPolishedButton(
      this, cardX + cardW - 92, cardY + 34, 156, 34,
      'CLUES & ACCUSE ▶', 'primary',
      () => {
        if (stepTimer) stepTimer.remove();
        this.scene.start('InvestigationScene', this.roundState);
      }
    );

    runAnimation();
  }
}
