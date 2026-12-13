import Phaser from 'phaser';
import { resolveAccusation } from '../gameLogic/accusation.js';
import { TRANSMISSION_MODES } from '../gameLogic/transmission.js';
import { describeTextDiff } from '../gameLogic/traits.js';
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
    this.isResize = Boolean(data.isResize);
    this.selectedVillagerId = null;
    this.clueIndex = 0;
    this.villagerPage = 0;
    this.filterMode = 'clue'; // 'clue' | 'all'
    this.suspectGroup = [];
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
      const accuseW = Math.round(Phaser.Math.Clamp(width * 0.39, 400, 540));
      const logsW = width - pad * 2 - accuseW - gap;
      logsRect = { x: pad, y: contentTop, w: logsW, h: contentH };
      accuseRect = { x: pad + logsW + gap, y: contentTop, w: accuseW, h: contentH };
    } else {
      const gap = 12;
      const logsH = Math.round((contentH - gap) * 0.48);
      const accH = contentH - gap - logsH;
      logsRect = { x: pad, y: contentTop, w: width - pad * 2, h: logsH };
      accuseRect = { x: pad, y: contentTop + logsH + gap, w: width - pad * 2, h: accH };
    }

    this.renderClueLogPanel(logsRect);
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

    const latestClue = this.roundState.clueHistory?.[0];
    const orig = latestClue ? latestClue.originalMessage : this.roundState.currentMessage;
    const recv = latestClue ? latestClue.receivedMessage : '(Dispatch a route first)';
    const halfW = Math.floor(stripW / 2 - 28);

    this.add.text(pad + 18, sy, `LATEST SENT: "${orig}"`, {
      fontFamily: DUSK_FONTS.mono,
      fontSize: '12px',
      color: DUSK_CSS.sageMint,
      wordWrap: { width: halfW }
    }).setOrigin(0, 0.5).setDepth(12);

    this.add.text(width - pad - 18, sy, `ARRIVED: "${recv}"`, {
      fontFamily: DUSK_FONTS.mono,
      fontSize: '12px',
      color: latestClue?.corrupted ? DUSK_CSS.crimsonWash : DUSK_CSS.onPrimaryContainer,
      align: 'right',
      wordWrap: { width: halfW }
    }).setOrigin(1, 0.5).setDepth(12);
  }

  renderClueLogPanel(rect) {
    const { x: px, y: py, w: pw, h: ph } = rect;
    const clues = this.roundState.clueHistory || [];

    drawRoundedPanel(this, px, py, pw, ph, {
      radius: 16,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.94,
      strokeColor: DUSK_COLORS.outline,
      depth: 10
    });

    this.add.text(px + 20, py + 16, `Dispatch Clue Log (${clues.length})`, {
      fontFamily: DUSK_FONTS.display,
      fontSize: pw < 540 ? '17px' : '21px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setDepth(12);

    this.clueContentGroup = [];
    const renderClue = () => {
      this.clueContentGroup.forEach(el => el.destroy());
      this.clueContentGroup = [];

      const clue = clues[this.clueIndex];
      if (!clue) {
        const empty = this.add.text(px + pw / 2, py + ph / 2, 'No dispatches sent yet.\nWalk to houses on the Village Map and dispatch a route!', {
          fontFamily: DUSK_FONTS.body, fontSize: '14px', color: DUSK_CSS.muted, align: 'center', wordWrap: { width: pw - 48 }
        }).setOrigin(0.5).setDepth(12);
        this.clueContentGroup.push(empty);
        return;
      }

      const statusCol = clue.corrupted ? DUSK_CSS.crimsonWash : DUSK_CSS.sageMint;
      const head = this.add.text(px + 20, py + 54, `Send #${clue.sendNumber}  •  ${clue.corrupted ? '⚠ CORRUPTED BY TRAITOR' : '✓ CLEAN ARRIVAL'}`, {
        fontFamily: DUSK_FONTS.body, fontSize: '15px', fontWeight: 'bold', color: statusCol
      }).setDepth(12);

      const routeLine = this.add.text(px + 20, py + 82, `Route (${clue.route.length}): ${clue.routeNames.join(' → ')}`, {
        fontFamily: DUSK_FONTS.body, fontSize: '12px', color: DUSK_CSS.onPrimaryContainer, wordWrap: { width: pw - 40 }
      }).setDepth(12);

      const boxW = pw - 40;
      const box1Y = py + 124;
      const b1 = drawRoundedPanel(this, px + 20, box1Y, boxW, 76, {
        radius: 10, fillColor: DUSK_COLORS.surfaceDark, strokeColor: DUSK_COLORS.outline, strokeWidth: 1, shadow: false, depth: 11
      });
      const b1Cap = this.add.text(px + 32, box1Y + 10, 'ORIGINAL MESSAGE', {
        fontFamily: DUSK_FONTS.body, fontSize: '10.5px', fontWeight: 'bold', color: DUSK_CSS.primaryLight
      }).setDepth(12);
      const b1Txt = this.add.text(px + 32, box1Y + 28, `"${clue.originalMessage}"`, {
        fontFamily: DUSK_FONTS.mono, fontSize: '13.5px', color: DUSK_CSS.sageMint, wordWrap: { width: boxW - 24 }
      }).setDepth(12);

      const box2Y = box1Y + 90;
      const b2 = drawRoundedPanel(this, px + 20, box2Y, boxW, 92, {
        radius: 10,
        fillColor: DUSK_COLORS.surfaceDark,
        strokeColor: clue.corrupted ? DUSK_COLORS.tertiary : DUSK_COLORS.secondary,
        strokeWidth: 1.5,
        shadow: false,
        depth: 11
      });
      const b2Cap = this.add.text(px + 32, box2Y + 10, 'RECEIVED AT DESTINATION', {
        fontFamily: DUSK_FONTS.body, fontSize: '10.5px', fontWeight: 'bold', color: statusCol
      }).setDepth(12);
      const b2Txt = this.add.text(px + 32, box2Y + 28, `"${clue.receivedMessage}"`, {
        fontFamily: DUSK_FONTS.mono, fontSize: '13.5px', color: statusCol, wordWrap: { width: boxW - 24 }
      }).setDepth(12);

      const diffHint = clue.corrupted
        ? describeTextDiff(clue.originalMessage, clue.receivedMessage)
        : this.roundState.routeMode === TRANSMISSION_MODES.N_MINUS_1
          ? `Clean! Everyone on route is honest — check skipped suspect(s): ${(clue.skippedNames || []).join(', ')}`
          : 'Clean! All villagers on this route are now marked SAFE ✓.';

      const hintBoxY = box2Y + 104;
      const hBg = drawRoundedPanel(this, px + 20, hintBoxY, boxW, 56, {
        radius: 10, fillColor: DUSK_COLORS.surfaceDark, strokeColor: DUSK_COLORS.primaryLight, strokeWidth: 1, shadow: false, depth: 11
      });
      const hTxt = this.add.text(px + pw / 2, hintBoxY + 28, diffHint, {
        fontFamily: DUSK_FONTS.body,
        fontSize: '12.5px',
        fontWeight: 'bold',
        color: clue.corrupted ? DUSK_CSS.primaryLight : DUSK_CSS.sageMint,
        align: 'center',
        wordWrap: { width: boxW - 24 }
      }).setOrigin(0.5).setDepth(12);

      this.clueContentGroup.push(head, routeLine, b1, b1Cap, b1Txt, b2, b2Cap, b2Txt, hBg, hTxt);
    };

    const btnY = py + ph - 34;
    if (clues.length > 1) {
      createPolishedButton(this, px + pw / 2 - 96, btnY, 130, 32, '◀ NEWER CLUE', 'secondary', () => {
        if (this.clueIndex > 0) {
          this.clueIndex--;
          renderClue();
          if (this.refreshSuspectsList) this.refreshSuspectsList();
        }
      });
      createPolishedButton(this, px + pw / 2 + 96, btnY, 130, 32, 'OLDER CLUE ▶', 'secondary', () => {
        if (this.clueIndex < clues.length - 1) {
          this.clueIndex++;
          renderClue();
          if (this.refreshSuspectsList) this.refreshSuspectsList();
        }
      });
    }

    renderClue();
  }

  renderAccusationPanel(rect) {
    const { x: px, y: py, w: pw, h: ph } = rect;

    drawRoundedPanel(this, px, py, pw, ph, {
      radius: 16,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.94,
      strokeColor: DUSK_COLORS.outline,
      depth: 10
    });

    this.add.text(px + 20, py + 16, `Banish Traitor (${this.roundState.traitorsRemaining} Left)`, {
      fontFamily: DUSK_FONTS.display,
      fontSize: '19px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setDepth(12);

    const toggleBtn = createPolishedButton(
      this, px + pw - 94, py + 24, 152, 28,
      this.filterMode === 'clue' ? 'Filter: Route/Clue' : 'Filter: All Active',
      'secondary',
      () => {
        this.filterMode = this.filterMode === 'clue' ? 'all' : 'clue';
        toggleBtn.setLabel(this.filterMode === 'clue' ? 'Filter: Route/Clue' : 'Filter: All Active');
        this.villagerPage = 0;
        renderSuspectPage();
      }
    );

    const listTop = py + 52;
    const footerSpace = 112;
    const rowH = 58;
    const pageSize = Math.max(3, Math.floor((ph - 52 - footerSpace) / rowH));

    const pagerY = py + ph - 82;
    const prevBtn = createPolishedButton(this, px + pw / 2 - 102, pagerY, 82, 26, '◀ PREV', 'secondary', () => {
      if (this.villagerPage > 0) { this.villagerPage--; renderSuspectPage(); }
    });
    const pageLbl = this.add.text(px + pw / 2, pagerY, '', {
      fontFamily: DUSK_FONTS.body, fontSize: '11.5px', fontWeight: 'bold', color: DUSK_CSS.onPrimaryContainer
    }).setOrigin(0.5).setDepth(12);
    const nextBtn = createPolishedButton(this, px + pw / 2 + 102, pagerY, 82, 26, 'NEXT ▶', 'secondary', () => {
      this.villagerPage++; renderSuspectPage();
    });

    const renderSuspectPage = () => {
      this.suspectGroup.forEach(el => el.destroy());
      this.suspectGroup = [];

      const active = this.villagers.filter(v => !v.isEliminated);
      const activeClue = this.roundState.clueHistory?.[this.clueIndex];
      const safeSet = new Set(this.roundState.safeVillagerIds || []);

      let candidates = active;
      if (this.filterMode === 'clue' && activeClue) {
        if (!activeClue.corrupted && this.roundState.routeMode === TRANSMISSION_MODES.N_MINUS_1 && activeClue.skippedVillagerIds?.length > 0) {
          const skipSet = new Set(activeClue.skippedVillagerIds);
          const skipped = active.filter(v => skipSet.has(v.id));
          if (skipped.length > 0) candidates = skipped;
        } else {
          const rSet = new Set(activeClue.route);
          const onRoute = active.filter(v => rSet.has(v.id) && !safeSet.has(v.id));
          if (onRoute.length > 0) candidates = onRoute;
        }
      }

      const totalPages = Math.max(1, Math.ceil(candidates.length / pageSize));
      this.villagerPage = Math.max(0, Math.min(this.villagerPage, totalPages - 1));
      const slice = candidates.slice(this.villagerPage * pageSize, (this.villagerPage + 1) * pageSize);

      pageLbl.setText(`Page ${this.villagerPage + 1}/${totalPages} (${candidates.length})`);
      prevBtn.setDisabled(this.villagerPage === 0);
      nextBtn.setDisabled(this.villagerPage >= totalPages - 1);

      let cy = listTop + 26;
      const cardW = pw - 36;
      const cards = [];

      const drawRow = (g, yCenter, selected, isSafe) => {
        g.clear();
        g.fillStyle(selected ? DUSK_COLORS.primaryContainer : DUSK_COLORS.surfaceDark, isSafe ? 0.65 : 0.96);
        g.fillRoundedRect(px + 18, yCenter - 25, cardW, 50, 10);
        g.lineStyle(selected ? 2 : 1, selected ? DUSK_COLORS.primaryLight : isSafe ? DUSK_COLORS.secondary : DUSK_COLORS.outline, 1);
        g.strokeRoundedRect(px + 18, yCenter - 25, cardW, 50, 10);
      };

      slice.forEach(v => {
        const g = this.add.graphics().setDepth(12);
        const isSafe = safeSet.has(v.id);
        drawRow(g, cy, this.selectedVillagerId === v.id, isSafe);

        const hit = this.add.rectangle(px + pw / 2, cy, cardW, 50, 0x000000, 0)
          .setInteractive({ useHandCursor: true }).setDepth(14);

        const vIdx = this.villagers.findIndex(item => item.id === v.id);
        const av = this.add.image(px + 42, cy, getPortraitKey(this, v.characterSlug || Math.max(0, vIdx), 'circle')).setDepth(13);
        av.setDisplaySize(34, 34);

        const badge = isSafe ? ' ✓ SAFE' : '';
        const t1 = this.add.text(px + 68, cy - 10, `${v.name} (${v.id})${badge}`, {
          fontFamily: DUSK_FONTS.body, fontSize: '12.5px', fontWeight: 'bold',
          color: isSafe ? DUSK_CSS.sageMint : DUSK_CSS.onPrimary
        }).setOrigin(0, 0.5).setDepth(13);

        const t2 = this.add.text(px + 68, cy + 10, `${v.trait.icon} ${v.trait.name} — ${v.trait.possibleBehaviour}`, {
          fontFamily: DUSK_FONTS.body, fontSize: '10px', color: DUSK_CSS.primaryLight, wordWrap: { width: cardW - 60 }
        }).setOrigin(0, 0.5).setDepth(13);

        hit.on('pointerdown', () => {
          SoundFX.playClick();
          this.selectedVillagerId = v.id;
          cards.forEach(c => drawRow(c.g, c.cy, c.v.id === v.id, safeSet.has(c.v.id)));
          this.accuseBtn.setDisabled(false);
        });

        cards.push({ g, cy, v });
        this.suspectGroup.push(g, hit, av, t1, t2);
        cy += rowH;
      });
    };

    this.refreshSuspectsList = renderSuspectPage;

    const btnY = py + ph - 34;
    const backW = Math.round((pw - 44) * 0.40);
    const accW = Math.round((pw - 44) * 0.56);

    createPolishedButton(this, px + 18 + backW / 2, btnY, backW, 40, '◀ MAP', 'secondary', () => {
      this.scene.start('VillageScene', {
        level: this.levelNumber,
        score: this.roundState.score,
        attempts: this.roundState.lives,
        routeMode: this.roundState.routeMode,
        resumeRound: this.roundState
      });
    });

    this.accuseBtn = createPolishedButton(this, px + pw - 18 - accW / 2, btnY, accW, 40, '⚖️ BANISH SUSPECT', 'primary', () => {
      if (!this.selectedVillagerId) return;
      this.handleBanish(this.selectedVillagerId, renderSuspectPage);
    });
    this.accuseBtn.setDisabled(true);

    renderSuspectPage();
  }

  handleBanish(accusedId, onRefreshList) {
    const st = this.roundState;
    const res = resolveAccusation(st, accusedId);
    if (!res.handled) return;

    this.selectedVillagerId = null;
    this.accuseBtn.setDisabled(true);
    this.header.updateStats();

    if (res.outcome === 'win') {
      SoundFX.playVictory();
      this.scene.start('ResultScene', st);
      return;
    }

    if (res.outcome === 'lose') {
      SoundFX.playError();
      this.scene.start('ResultScene', st);
      return;
    }

    onRefreshList();
    if (res.caughtTraitor) {
      SoundFX.playVictory();
      this.showFeedbackModal(
        'TRAITOR BANISHED!',
        `${res.suspect.name} was a traitor! (+${res.pts} pts)\nAnother conspirator remains (${st.traitorsRemaining} left)! Return to Village Map for the next dispatch.`,
        DUSK_COLORS.secondary
      );
    } else {
      SoundFX.playError();
      this.showFeedbackModal(
        'INNOCENT BANISHED',
        `${res.suspect.name} (${res.suspect.trait.name}) was innocent!\nLives remaining: ${'❤️'.repeat(st.lives)}`,
        DUSK_COLORS.tertiary
      );
    }
  }

  showFeedbackModal(titleStr, bodyStr, headerColor = DUSK_COLORS.primaryLight) {
    const { width, height } = getViewportSize(this);
    const modalW = Math.min(480, width - 32);

    const overlay = this.add.rectangle(width / 2, height / 2, width, height, DUSK_COLORS.bgDuskTop, 0.82)
      .setInteractive().setDepth(10000);
    const bg = drawRoundedPanel(this, width / 2 - modalW / 2, height / 2 - 110, modalW, 220, {
      radius: 16, fillColor: DUSK_COLORS.surface, fillAlpha: 0.99, strokeColor: headerColor, strokeWidth: 2, depth: 10001
    });
    const title = this.add.text(width / 2, height / 2 - 60, titleStr, {
      fontFamily: DUSK_FONTS.display, fontSize: '20px', fontWeight: 'bold', color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(10002);
    const body = this.add.text(width / 2, height / 2, bodyStr, {
      fontFamily: DUSK_FONTS.body, fontSize: '14.5px', color: DUSK_CSS.onPrimaryContainer, align: 'center', wordWrap: { width: modalW - 48 }
    }).setOrigin(0.5).setDepth(10002);

    const okBtn = createPolishedButton(this, width / 2, height / 2 + 66, 136, 38, 'OK', 'primary', () => {
      [overlay, bg, title, body, okBtn.container].forEach(el => el.destroy());
    });
    okBtn.container.setDepth(10002);
  }
}
