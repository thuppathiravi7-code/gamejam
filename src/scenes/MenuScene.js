import Phaser from 'phaser';
import { generatePixelAssets } from '../utils/assetGenerator.js';
import { preloadGameAssets, buildMaskedPortraitTextures } from '../utils/assetLoader.js';
import { createDuskBackdrop, drawRoundedPanel, createPolishedButton, bindResponsiveResize, setupHiDpiCamera, getViewportSize } from '../utils/uiHelpers.js';
import { GameHistoryManager } from '../gameLogic/gameHistory.js';
import { LEVEL_CONFIGS } from '../gameLogic/levels.js';
import { SoundFX } from '../utils/audioSystem.js';
import { DUSK_COLORS, DUSK_CSS, DUSK_FONTS } from '../utils/theme.js';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
  }

  init(data = {}) {
    this.isResize = Boolean(data.isResize);
  }

  preload() {
    preloadGameAssets(this);
  }

  create() {
    const { width, height } = setupHiDpiCamera(this);

    generatePixelAssets(this);
    buildMaskedPortraitTextures(this);

    createDuskBackdrop(this, 0.65);
    if (!this.isResize) {
      this.cameras.main.fadeIn(260, 18, 22, 19);
    }

    // Center menu stack cleanly inside any screen height
    const blockH = 560;
    const topY = Math.max(24, Math.round((height - blockH) / 2));
    const cardW = Math.min(600, width - 32);
    const btnW = Math.min(320, width - 48);

    // Center Hero Emblem Card
    drawRoundedPanel(this, width / 2 - cardW / 2, topY, cardW, 152, {
      radius: 20,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.90,
      strokeColor: DUSK_COLORS.outline,
      strokeWidth: 1.5,
      depth: 10
    });

    this.add.text(width / 2, topY + 26, '🕯️  DUSK HARBOR MYSTERY', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '12px',
      fontWeight: 'bold',
      letterSpacing: 3,
      color: DUSK_CSS.sageMint
    }).setOrigin(0.5).setDepth(12);

    this.add.text(width / 2, topY + 74, 'VILLAGER', {
      fontFamily: DUSK_FONTS.display,
      fontSize: cardW < 440 ? '48px' : '64px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight,
      shadow: { offsetX: 3, offsetY: 4, color: '#000000', blur: 8, fill: true }
    }).setOrigin(0.5).setDepth(12);

    this.add.text(width / 2, topY + 124, 'A Mystery of Corrupted Words & Village Dispatch Networks', {
      fontFamily: DUSK_FONTS.body,
      fontSize: cardW < 460 ? '12px' : '15px',
      color: DUSK_CSS.onPrimaryContainer,
      align: 'center',
      wordWrap: { width: cardW - 36 }
    }).setOrigin(0.5).setDepth(12);

    // Player Profile Pill
    const playerName = GameHistoryManager.getPlayerName();
    const highScore = GameHistoryManager.getHighScore();
    const profileW = Math.min(460, width - 36);
    const profileY = topY + 196;

    drawRoundedPanel(this, width / 2 - profileW / 2, profileY - 24, profileW, 48, {
      radius: 24,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.94,
      strokeColor: DUSK_COLORS.outline,
      strokeWidth: 1.2,
      depth: 10
    });

    const profileHit = this.add.rectangle(width / 2, profileY, profileW, 48, 0x000000, 0)
      .setInteractive({ useHandCursor: true }).setDepth(13);

    this.profileText = this.add.text(width / 2, profileY, `🕵️ Investigator: ${playerName}  •  🏆 Best: ${highScore} pts`, {
      fontFamily: DUSK_FONTS.body,
      fontSize: profileW < 380 ? '12px' : '14px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(12);

    profileHit.on('pointerdown', () => {
      SoundFX.playClick();
      this.promptPlayerName();
    });

    // Primary & Secondary Menu Buttons
    createPolishedButton(
      this, width / 2, topY + 282, btnW, 60,
      'START INVESTIGATION ▶', 'primary',
      () => this.scene.start('VillageScene', { level: 1, score: 0 })
    );

    createPolishedButton(
      this, width / 2, topY + 360, btnW, 48,
      '🗺️ CHAPTERS (LEVELS 1–10)', 'secondary',
      () => this.showChaptersModal()
    );

    createPolishedButton(
      this, width / 2, topY + 422, btnW, 48,
      '📜 INVESTIGATION HISTORY', 'secondary',
      () => this.showHistoryModal()
    );

    createPolishedButton(
      this, width / 2, topY + 484, btnW, 48,
      '📖 HOW TO PLAY', 'secondary',
      () => this.showRulesModal()
    );

    this.add.text(width / 2, height - 28, 'Inspect villager pins on the Dusk Village Map, trace dispatch lines, and unmask the culprit.', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '12px',
      color: DUSK_CSS.muted,
      align: 'center',
      wordWrap: { width: width - 48 }
    }).setOrigin(0.5).setDepth(12);

    bindResponsiveResize(this, () => ({}));

    if (!this.isResize && playerName === 'Inspector Player') {
      this.time.delayedCall(450, () => this.promptPlayerName());
    }
  }

  promptPlayerName() {
    const current = GameHistoryManager.getPlayerName();
    const inputName = window.prompt('Enter your Investigator Name:', current);
    if (inputName !== null) {
      const savedName = GameHistoryManager.setPlayerName(inputName);
      const highScore = GameHistoryManager.getHighScore();
      this.profileText.setText(`🕵️ Investigator: ${savedName}  •  🏆 Best: ${highScore} pts`);
    }
  }

  showChaptersModal() {
    const { width, height } = getViewportSize(this);
    const modalW = Math.min(820, width - 32);
    const modalH = Math.min(560, height - 32);

    const overlay = this.add.rectangle(width / 2, height / 2, width, height, DUSK_COLORS.bgDuskTop, 0.84)
      .setInteractive().setDepth(10000);
    const modal = drawRoundedPanel(this, width / 2 - modalW / 2, height / 2 - modalH / 2, modalW, modalH, {
      radius: 18,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.99,
      strokeColor: DUSK_COLORS.outline,
      strokeWidth: 2,
      depth: 10001
    });

    const title = this.add.text(width / 2, height / 2 - modalH / 2 + 40, 'CHAPTER PROGRESSION (LEVELS 1–10)', {
      fontFamily: DUSK_FONTS.display,
      fontSize: modalW < 560 ? '18px' : '24px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(10002);

    const group = [overlay, modal, title];
    const closeAll = () => group.forEach(el => el.destroy());

    const colW = (modalW - 60) / 2;
    const rowH = Math.min(60, (modalH - 155) / 5 - 8);
    const topGridY = height / 2 - modalH / 2 + 82;

    LEVEL_CONFIGS.forEach((cfg, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = width / 2 - modalW / 2 + 24 + col * (colW + 12) + colW / 2;
      const cy = topGridY + row * (rowH + 10) + rowH / 2;

      const cardG = drawRoundedPanel(this, cx - colW / 2, cy - rowH / 2, colW, rowH, {
        radius: 12,
        fillColor: DUSK_COLORS.surfaceDark,
        fillAlpha: 0.96,
        strokeColor: DUSK_COLORS.outline,
        strokeWidth: 1,
        shadow: false,
        depth: 10002
      });
      const hit = this.add.rectangle(cx, cy, colW, rowH, 0x000000, 0)
        .setInteractive({ useHandCursor: true }).setDepth(10003);

      const line1 = this.add.text(cx - colW / 2 + 14, cy - 10, `Ch. ${cfg.level}: ${cfg.name}`, {
        fontFamily: DUSK_FONTS.display,
        fontSize: '14px',
        fontWeight: 'bold',
        color: DUSK_CSS.primaryLight
      }).setOrigin(0, 0.5).setDepth(10003);

      const modeLabel = cfg.mode.replace(/_/g, ' ').toUpperCase();
      const line2 = this.add.text(cx - colW / 2 + 14, cy + 11, `${cfg.villagerCount} Villagers • ${cfg.difficulty} • ${modeLabel}`, {
        fontFamily: DUSK_FONTS.body,
        fontSize: '11px',
        color: DUSK_CSS.onPrimaryContainer
      }).setOrigin(0, 0.5).setDepth(10003);

      hit.on('pointerdown', () => {
        SoundFX.playClick();
        closeAll();
        this.scene.start('VillageScene', { level: cfg.level, score: 0 });
      });

      group.push(cardG, hit, line1, line2);
    });

    const closeBtn = createPolishedButton(
      this, width / 2, height / 2 + modalH / 2 - 36, 150, 38,
      'CLOSE', 'primary',
      () => closeAll()
    );
    closeBtn.container.setDepth(10002);
    group.push(closeBtn.container);
  }

  showHistoryModal() {
    const { width, height } = getViewportSize(this);
    const history = GameHistoryManager.getGameHistory();
    const modalW = Math.min(720, width - 32);
    const modalH = Math.min(500, height - 32);

    const overlay = this.add.rectangle(width / 2, height / 2, width, height, DUSK_COLORS.bgDuskTop, 0.84)
      .setInteractive().setDepth(10000);
    const modalBg = drawRoundedPanel(this, width / 2 - modalW / 2, height / 2 - modalH / 2, modalW, modalH, {
      radius: 18,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.99,
      strokeColor: DUSK_COLORS.outline,
      strokeWidth: 2,
      depth: 10001
    });

    const title = this.add.text(width / 2, height / 2 - modalH / 2 + 38, 'INVESTIGATION HISTORY & LOGS', {
      fontFamily: DUSK_FONTS.display,
      fontSize: modalW < 520 ? '18px' : '22px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(10002);

    const historyGroup = [overlay, modalBg, title];

    if (history.length === 0) {
      const emptyText = this.add.text(width / 2, height / 2 - 10, 'No investigations recorded yet.\nSolve a chapter to log your results!', {
        fontFamily: DUSK_FONTS.body,
        fontSize: '15px',
        color: DUSK_CSS.muted,
        align: 'center'
      }).setOrigin(0.5).setDepth(10002);
      historyGroup.push(emptyText);
    } else {
      const maxRows = Math.max(3, Math.floor((modalH - 140) / 52));
      let startY = height / 2 - modalH / 2 + 80;
      history.slice(0, maxRows).forEach(r => {
        const outcomeColor = r.outcome === 'VICTORY' ? DUSK_CSS.sageMint : DUSK_CSS.crimsonWash;
        const cardBg = drawRoundedPanel(this, width / 2 - (modalW - 56) / 2, startY, modalW - 56, 44, {
          radius: 10,
          fillColor: DUSK_COLORS.surfaceDark,
          strokeColor: DUSK_COLORS.outline,
          strokeWidth: 1,
          shadow: false,
          depth: 10002
        });

        const cardText = this.add.text(width / 2 - (modalW - 88) / 2, startY + 22,
          `Ch. ${r.level} | ${r.playerName} | ${r.timestamp.split(',')[0]} | ${r.outcome} (+${r.scoreGained} pts) | Culprit: ${r.secretVillainId}`, {
            fontFamily: DUSK_FONTS.body,
            fontSize: '12.5px',
            fontWeight: 'bold',
            color: outcomeColor,
            wordWrap: { width: modalW - 96 }
          }).setOrigin(0, 0.5).setDepth(10003);

        historyGroup.push(cardBg, cardText);
        startY += 52;
      });
    }

    const closeBtn = createPolishedButton(
      this, width / 2, height / 2 + modalH / 2 - 36, 150, 38,
      'CLOSE', 'primary',
      () => {
        historyGroup.forEach(el => el.destroy());
        closeBtn.container.destroy();
      }
    );
    closeBtn.container.setDepth(10002);
  }

  showRulesModal() {
    const { width, height } = getViewportSize(this);
    const modalW = Math.min(660, width - 32);
    const modalH = Math.min(430, height - 32);

    const overlay = this.add.rectangle(width / 2, height / 2, width, height, DUSK_COLORS.bgDuskTop, 0.84)
      .setInteractive().setDepth(10000);
    const modalBg = drawRoundedPanel(this, width / 2 - modalW / 2, height / 2 - modalH / 2, modalW, modalH, {
      radius: 18,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.99,
      strokeColor: DUSK_COLORS.primaryLight,
      strokeWidth: 2,
      depth: 10001
    });

    const title = this.add.text(width / 2, height / 2 - modalH / 2 + 40, 'INVESTIGATION RULES & HOW TO PLAY', {
      fontFamily: DUSK_FONTS.display,
      fontSize: modalW < 500 ? '17px' : '22px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(10002);

    const rulesBody = [
      '1. Enter or pick an original dispatch sentence at the start of each chapter.',
      '2. Walk strictly along the village roads using WASD / Arrow Keys (Shift to Sprint) or the D-Pad.',
      '3. Stop at a villager\'s doorstep on the road and press [E] / Space (or CALL OUT) to summon them outside.',
      '4. EXACTLY ONE villager is the secret Villain who alters one word when forwarding.',
      '5. Compare Received vs Forwarded text in the Dossier or Investigation Matrix to find the culprit.',
      '6. Accuse the true culprit before your 3 attempts run out!'
    ].join('\n\n');

    const rulesText = this.add.text(width / 2, height / 2 - 8, rulesBody, {
      fontFamily: DUSK_FONTS.body,
      fontSize: '13.5px',
      color: DUSK_CSS.onPrimaryContainer,
      align: 'center',
      wordWrap: { width: modalW - 60 }
    }).setOrigin(0.5).setDepth(10002);

    const closeBtn = createPolishedButton(
      this, width / 2, height / 2 + modalH / 2 - 36, 150, 38,
      'CLOSE', 'primary',
      () => [overlay, modalBg, title, rulesText, closeBtn.container].forEach(el => el.destroy())
    );
    closeBtn.container.setDepth(10002);
  }
}
