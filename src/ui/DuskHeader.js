import Phaser from 'phaser';
import { DUSK_COLORS, DUSK_CSS, DUSK_FONTS } from '../utils/theme.js';
import { drawRoundedPanel, createPolishedButton, getResponsiveMetrics, getViewportSize } from '../utils/uiHelpers.js';
import { getLevelConfig, LEVEL_CONFIGS } from '../gameLogic/levels.js';
import { SoundFX } from '../utils/audioSystem.js';

/**
 * Responsive floating Dusk Game HUD & screen navigation header.
 * Spans the full viewport width cleanly on desktop, laptop, tablet, and narrow screens.
 */
export class DuskHeader extends Phaser.GameObjects.Container {
  constructor(scene, activeTab, roundState) {
    super(scene, 0, 0);
    this.scene = scene;
    this.activeTab = activeTab;
    this.roundState = roundState;
    scene.add.existing(this);
    this.setDepth(8000);

    const { width, height } = getViewportSize(scene);
    const { pad, isCompactWidth } = getResponsiveMetrics(width, height);
    const levelCfg = getLevelConfig(roundState.levelNumber);

    const addPill = (cx, cy, w, h, fill, stroke, radius = 12) => {
      const g = scene.add.graphics();
      g.fillStyle(0x000000, 0.28);
      g.fillRoundedRect(cx - w / 2, cy - h / 2 + 2, w, h, radius);
      g.fillStyle(fill, 0.78);
      g.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, radius);
      g.lineStyle(1, stroke, 0.85);
      g.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, radius);
      this.add(g);
      return g;
    };

    const topY = pad + 20;

    // 1. Left: VILLAGER Menu Pill + Level Badge
    const brandW = isCompactWidth ? 118 : 138;
    const brandX = pad + brandW / 2;
    addPill(brandX, topY, brandW, 40, DUSK_COLORS.surface, DUSK_COLORS.outline);
    const brandHit = scene.add.rectangle(brandX, topY, brandW, 40, 0x000000, 0)
      .setInteractive({ useHandCursor: true });
    const brandText = scene.add.text(brandX, topY, '🕯️ VILLAGER', {
      fontFamily: DUSK_FONTS.display,
      fontSize: isCompactWidth ? '14px' : '16px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setOrigin(0.5);

    brandHit.on('pointerdown', () => {
      SoundFX.playClick();
      this.scene.scene.start('MenuScene');
    });

    this.add([brandHit, brandText]);

    let leftEdge = pad + brandW + 8;
    const showFullLevel = width >= 1180;
    const showShortLevel = width >= 1000 || isCompactWidth;
    if (showShortLevel) {
      const levelW = showFullLevel ? 204 : 108;
      const levelX = leftEdge + levelW / 2;
      const modeTag = roundState.routeMode === 'n_minus_1' ? 'N−1' : 'BRANCH';
      const levelStr = showFullLevel
        ? `LV ${levelCfg.level} • ${levelCfg.name.toUpperCase()} (${modeTag})`
        : `CH.${levelCfg.level} (${levelCfg.villagerCount})`;
      addPill(levelX, topY, levelW, 40, DUSK_COLORS.surface, DUSK_COLORS.outline);
      const levelText = scene.add.text(levelX, topY, levelStr, {
        fontFamily: DUSK_FONTS.body,
        fontSize: '11px',
        fontWeight: 'bold',
        color: DUSK_CSS.onPrimaryContainer
      }).setOrigin(0.5);
      this.add(levelText);
      leftEdge += levelW + 8;
    }

    // 2. Right: Score & Attempts Badges
    const attW = isCompactWidth ? 104 : 130;
    const attX = width - pad - attW / 2;
    addPill(attX, topY, attW, 40, DUSK_COLORS.errorContainer, DUSK_COLORS.tertiary);
    this.attemptsLabel = scene.add.text(attX, topY, '', {
      fontFamily: DUSK_FONTS.body,
      fontSize: isCompactWidth ? '11px' : '12px',
      fontWeight: 'bold',
      color: DUSK_CSS.onErrorContainer
    }).setOrigin(0.5);

    const scoreW = isCompactWidth ? 92 : 118;
    const scoreX = width - pad - attW - 8 - scoreW / 2;
    addPill(scoreX, topY, scoreW, 40, DUSK_COLORS.surface, DUSK_COLORS.outline);
    this.scoreLabel = scene.add.text(scoreX, topY, '', {
      fontFamily: DUSK_FONTS.body,
      fontSize: isCompactWidth ? '11px' : '12px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setOrigin(0.5);

    this.add([this.scoreLabel, this.attemptsLabel]);

    // Compact Mute/Unmute Toggle Pill
    const muteW = 36;
    const muteX = width - pad - attW - 8 - scoreW - 8 - muteW / 2;
    addPill(muteX, topY, muteW, 40, DUSK_COLORS.surface, DUSK_COLORS.outline);
    const muteHit = scene.add.rectangle(muteX, topY, muteW, 40, 0x000000, 0)
      .setInteractive({ useHandCursor: true });
    const muteText = scene.add.text(muteX, topY, SoundFX.isMuted() ? '🔇' : '🔊', {
      fontFamily: DUSK_FONTS.body, fontSize: '15px'
    }).setOrigin(0.5);
    muteHit.on('pointerdown', () => {
      const next = SoundFX.toggleMute();
      muteText.setText(next ? '🔇' : '🔊');
      if (!next) SoundFX.playClick();
    });
    this.add([muteHit, muteText]);

    const rightEdge = width - pad - attW - 8 - scoreW - 8 - muteW - 8;

    // 3. Center Navigation Tabs (Single Row on >=940px, Second Row on Compact Widths)
    const navY = isCompactWidth ? topY + 46 : topY;
    const navW = isCompactWidth
      ? Math.min(460, width - pad * 2)
      : Math.min(468, Math.max(360, rightEdge - leftEdge - 16));
    const navCenterX = isCompactWidth ? width / 2 : (leftEdge + rightEdge) / 2;

    addPill(navCenterX, navY, navW, isCompactWidth ? 38 : 44, DUSK_COLORS.surface, DUSK_COLORS.outline, 14);

    const tabDefs = [
      { id: 'village', label: isCompactWidth ? 'Map' : 'Village Map', weight: 1.05 },
      { id: 'transmission', label: isCompactWidth ? 'Flow' : 'Transmissions', weight: 1.15 },
      { id: 'investigation', label: isCompactWidth ? 'Evidence' : 'Investigation', weight: 1.1 },
      { id: 'chapters', label: 'Chapters', weight: 0.9 }
    ];
    const totalWeight = tabDefs.reduce((s, t) => s + t.weight, 0);
    const innerPad = 6;
    const usableW = navW - innerPad * 2;
    let curX = navCenterX - usableW / 2;

    tabDefs.forEach(tab => {
      const tw = (tab.weight / totalWeight) * usableW - 4;
      const tx = curX + tw / 2 + 2;
      curX += (tab.weight / totalWeight) * usableW;

      const isActive = (tab.id === activeTab);
      const tabH = isCompactWidth ? 30 : 34;
      const tabGfx = scene.add.graphics();
      const drawTab = (fillCol, alpha, strokeCol) => {
        tabGfx.clear();
        if (alpha > 0) {
          tabGfx.fillStyle(fillCol, alpha);
          tabGfx.fillRoundedRect(tx - tw / 2, navY - tabH / 2, tw, tabH, 10);
        }
        if (strokeCol) {
          tabGfx.lineStyle(1.5, strokeCol, 1);
          tabGfx.strokeRoundedRect(tx - tw / 2, navY - tabH / 2, tw, tabH, 10);
        }
      };

      drawTab(
        isActive ? DUSK_COLORS.primaryContainer : DUSK_COLORS.surfaceDark,
        isActive ? 1 : 0,
        isActive ? DUSK_COLORS.primaryLight : null
      );

      const hit = scene.add.rectangle(tx, navY, tw, tabH, 0x000000, 0)
        .setInteractive({ useHandCursor: true });

      const tabText = scene.add.text(tx, navY, tab.label, {
        fontFamily: DUSK_FONTS.body,
        fontSize: navW < 410 ? '11px' : '12px',
        fontWeight: 'bold',
        color: isActive ? DUSK_CSS.onPrimary : DUSK_CSS.onPrimaryContainer
      }).setOrigin(0.5);

      if (!isActive) {
        hit.on('pointerover', () => drawTab(DUSK_COLORS.surfaceDark, 0.95, DUSK_COLORS.outline));
        hit.on('pointerout', () => drawTab(DUSK_COLORS.surfaceDark, 0, null));
      }

      hit.on('pointerdown', () => {
        if (isActive) return;
        SoundFX.playClick();
        if (tab.id === 'chapters') {
          this.openChaptersModal();
        } else {
          this.navigateToTab(tab.id);
        }
      });

      this.add([tabGfx, hit, tabText]);
    });

    this.updateStats();
  }

  updateStats() {
    const sm = this.roundState.scoreManager;
    const score = this.roundState.score !== undefined ? this.roundState.score : (sm ? sm.totalScore : 0);
    const lives = this.roundState.lives !== undefined ? Math.max(0, this.roundState.lives) : (sm ? Math.max(0, sm.attemptsRemaining) : 3);
    const maxLives = this.roundState.maxLives || 3;
    const sends = this.roundState.sendsLeft !== undefined ? Math.max(0, this.roundState.sendsLeft) : null;
    this.scoreLabel.setText(`🏆 ${score} pts`);
    this.attemptsLabel.setText(sends !== null ? `❤ ${lives}/${maxLives} • ✉ ${sends}` : `⚠ ${lives}/${maxLives} Tries`);
  }

  navigateToTab(tabId) {
    if (tabId === 'village') {
      this.scene.scene.start('VillageScene', {
        level: this.roundState.levelNumber,
        score: this.roundState.score ?? (this.roundState.scoreManager?.totalScore || 0),
        attempts: this.roundState.lives ?? (this.roundState.scoreManager?.attemptsRemaining ?? 3),
        routeMode: this.roundState.routeMode,
        resumeRound: this.roundState
      });
    } else if (tabId === 'transmission') {
      this.scene.scene.start('TransmissionScene', this.roundState);
    } else if (tabId === 'investigation') {
      this.scene.scene.start('InvestigationScene', this.roundState);
    }
  }

  openChaptersModal() {
    const { width, height } = getViewportSize(this.scene);
    const modalW = Math.min(820, width - 32);
    const modalH = Math.min(560, height - 32);

    const overlay = this.scene.add.rectangle(width / 2, height / 2, width, height, DUSK_COLORS.bgDuskTop, 0.84)
      .setInteractive().setDepth(10000);
    const modal = drawRoundedPanel(this.scene, width / 2 - modalW / 2, height / 2 - modalH / 2, modalW, modalH, {
      radius: 18,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.99,
      strokeColor: DUSK_COLORS.outline,
      strokeWidth: 2,
      depth: 10001
    });

    const title = this.scene.add.text(width / 2, height / 2 - modalH / 2 + 40, 'CHAPTER PROGRESSION (LEVELS 1–10)', {
      fontFamily: DUSK_FONTS.display,
      fontSize: modalW < 560 ? '18px' : '24px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(10002);

    const subtitle = this.scene.add.text(width / 2, height / 2 - modalH / 2 + 70, 'Select any chapter to begin a fresh investigation there.', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '12px',
      color: DUSK_CSS.onPrimaryContainer
    }).setOrigin(0.5).setDepth(10002);

    const group = [overlay, modal, title, subtitle];
    const closeAll = () => group.forEach(el => el.destroy());

    const colW = (modalW - 60) / 2;
    const rowH = Math.min(60, (modalH - 180) / 5 - 8);
    const topGridY = height / 2 - modalH / 2 + 105;

    LEVEL_CONFIGS.forEach((cfg, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = width / 2 - modalW / 2 + 24 + col * (colW + 12) + colW / 2;
      const cy = topGridY + row * (rowH + 10) + rowH / 2;
      const isCurrent = (cfg.level === this.roundState.levelNumber);

      const cardG = drawRoundedPanel(this.scene, cx - colW / 2, cy - rowH / 2, colW, rowH, {
        radius: 12,
        fillColor: isCurrent ? DUSK_COLORS.primaryContainer : DUSK_COLORS.surfaceDark,
        fillAlpha: 0.96,
        strokeColor: isCurrent ? DUSK_COLORS.primaryLight : DUSK_COLORS.outline,
        strokeWidth: isCurrent ? 2 : 1,
        shadow: false,
        depth: 10002
      });
      const hit = this.scene.add.rectangle(cx, cy, colW, rowH, 0x000000, 0)
        .setInteractive({ useHandCursor: true }).setDepth(10003);

      const line1 = this.scene.add.text(cx - colW / 2 + 14, cy - 10, `Ch. ${cfg.level}: ${cfg.name}`, {
        fontFamily: DUSK_FONTS.display,
        fontSize: '14px',
        fontWeight: 'bold',
        color: isCurrent ? DUSK_CSS.onPrimary : DUSK_CSS.primaryLight
      }).setOrigin(0, 0.5).setDepth(10003);

      const modeLabel = (this.roundState.routeMode || cfg.mode).replace(/_/g, ' ').toUpperCase();
      const line2 = this.addTextLine(cx - colW / 2 + 14, cy + 11, `${cfg.villagerCount} Villagers • ${cfg.difficulty} • ${modeLabel}`);

      hit.on('pointerdown', () => {
        SoundFX.playClick();
        closeAll();
        this.scene.scene.start('VillageScene', {
          level: cfg.level,
          score: this.roundState.score ?? (this.roundState.scoreManager ? this.roundState.scoreManager.totalScore : 0),
          routeMode: this.roundState.routeMode
        });
      });

      group.push(cardG, hit, line1, line2);
    });

    const closeBtn = createPolishedButton(
      this.scene, width / 2, height / 2 + modalH / 2 - 36, 150, 38,
      'CLOSE', 'primary',
      () => closeAll()
    );
    closeBtn.container.setDepth(10002);
    group.push(closeBtn.container);
  }

  addTextLine(x, y, text) {
    return this.scene.add.text(x, y, text, {
      fontFamily: DUSK_FONTS.body,
      fontSize: '11px',
      color: DUSK_CSS.onPrimaryContainer
    }).setOrigin(0, 0.5).setDepth(10003);
  }
}
