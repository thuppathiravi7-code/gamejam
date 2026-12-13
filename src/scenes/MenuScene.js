import Phaser from 'phaser';
import { generatePixelAssets } from '../utils/assetGenerator.js';
import { preloadGameAssets, buildMaskedPortraitTextures } from '../utils/assetLoader.js';
import { createDuskBackdrop, drawRoundedPanel, createPolishedButton, bindResponsiveResize, setupHiDpiCamera, getViewportSize } from '../utils/uiHelpers.js';
import { GameHistoryManager } from '../gameLogic/gameHistory.js';
import { LEVEL_CONFIGS, getHighestUnlockedLevel, syncUnlockedLevel } from '../gameLogic/levels.js';
import { TRANSMISSION_MODES } from '../gameLogic/transmission.js';
import { backendApi, getStoredUsername, setStoredUsername, saveLocalBestScore } from '../api/backendApi.js';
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

    const startMenuAudio = () => SoundFX.startMusic('menu');
    this.input.once('pointerdown', startMenuAudio);
    this.input.keyboard?.once('keydown', startMenuAudio);
    if (SoundFX.ctx && SoundFX.ctx.state === 'running') {
      startMenuAudio();
    }

    createDuskBackdrop(this, 0.65);
    if (!this.isResize) {
      this.cameras.main.fadeIn(260, 18, 22, 19);
    }

    if (!this.registry.get('routeModePref')) {
      this.registry.set('routeModePref', TRANSMISSION_MODES.MIN_HOPS_EXIT);
    }

    // Top Status Bar: Server DB Health (Left) & Player Session (Right)
    this.renderTopStatusBar(width);

    const blockH = Math.min(600, height - 110);
    const topY = Math.max(76, Math.round((height - blockH) / 2) + 12);
    const cardW = Math.min(620, width - 32);
    const btnW = Math.min(340, width - 48);

    // Hero Emblem Card
    drawRoundedPanel(this, width / 2 - cardW / 2, topY, cardW, 142, {
      radius: 20,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.92,
      strokeColor: DUSK_COLORS.outline,
      strokeWidth: 1.5,
      depth: 10
    });

    this.add.text(width / 2, topY + 24, '🕯️  DUSK HARBOR MYSTERY', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '12px',
      fontWeight: 'bold',
      letterSpacing: 3,
      color: DUSK_CSS.sageMint
    }).setOrigin(0.5).setDepth(12);

    this.add.text(width / 2, topY + 68, 'VILLAGER', {
      fontFamily: DUSK_FONTS.display,
      fontSize: cardW < 440 ? '46px' : '60px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight,
      shadow: { offsetX: 3, offsetY: 4, color: '#000000', blur: 8, fill: true }
    }).setOrigin(0.5).setDepth(12);

    this.add.text(width / 2, topY + 114, 'Walk the Village • Trace Dispatch Hops • Unmask Traitors', {
      fontFamily: DUSK_FONTS.body,
      fontSize: cardW < 460 ? '12px' : '14.5px',
      color: DUSK_CSS.onPrimaryContainer,
      align: 'center',
      wordWrap: { width: cardW - 36 }
    }).setOrigin(0.5).setDepth(12);

    // Profile & Best Score Pill
    const playerName = getStoredUsername();
    this.registry.set('username', playerName);
    const highScore = GameHistoryManager.getHighScore();
    const profileW = Math.min(480, width - 36);
    const profileY = topY + 174;

    drawRoundedPanel(this, width / 2 - profileW / 2, profileY - 22, profileW, 44, {
      radius: 22,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.94,
      strokeColor: DUSK_COLORS.outline,
      strokeWidth: 1.2,
      depth: 10
    });

    const profileHit = this.add.rectangle(width / 2, profileY, profileW, 44, 0x000000, 0)
      .setInteractive({ useHandCursor: true }).setDepth(13);

    this.profileText = this.add.text(width / 2, profileY, `🕵️ ${playerName}  •  🏆 Best: ${highScore} pts (Edit)`, {
      fontFamily: DUSK_FONTS.body,
      fontSize: profileW < 380 ? '11.5px' : '13.5px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(12);

    profileHit.on('pointerdown', () => {
      SoundFX.playClick();
      this.openNamePromptModal();
    });

    // Primary Action: Start or Continue Campaign
    const unlockedLv = getHighestUnlockedLevel();
    if (unlockedLv > 1) {
      const splitGap = 10;
      const contW = Math.min(240, Math.floor((cardW - 32 - splitGap) * 0.56));
      const newW = Math.min(188, Math.floor((cardW - 32 - splitGap) * 0.44));
      createPolishedButton(
        this, width / 2 - newW / 2 - splitGap / 2, topY + 244, contW, 54,
        `CONTINUE LV ${unlockedLv} ▶`, 'primary',
        () => {
          const routeMode = this.registry.get('routeModePref') || TRANSMISSION_MODES.MIN_HOPS_EXIT;
          this.scene.start('VillageScene', { level: unlockedLv, score: 0, routeMode });
        }
      );
      createPolishedButton(
        this, width / 2 + contW / 2 + splitGap / 2, topY + 244, newW, 54,
        'NEW LV 1 ↺', 'secondary',
        () => {
          const routeMode = this.registry.get('routeModePref') || TRANSMISSION_MODES.MIN_HOPS_EXIT;
          this.scene.start('VillageScene', { level: 1, score: 0, routeMode });
        }
      );
    } else {
      createPolishedButton(
        this, width / 2, topY + 244, btnW, 56,
        'START INVESTIGATION ▶', 'primary',
        () => {
          const routeMode = this.registry.get('routeModePref') || TRANSMISSION_MODES.MIN_HOPS_EXIT;
          this.scene.start('VillageScene', { level: 1, score: 0, routeMode });
        }
      );
    }

    // Route Mode Switcher (Branching Deduction vs Classic N-1 Challenge)
    const curMode = this.registry.get('routeModePref') || TRANSMISSION_MODES.MIN_HOPS_EXIT;
    const modeLabel = (m) =>
      m === TRANSMISSION_MODES.MIN_HOPS_EXIT
        ? '⚙️ Mode: Branching Deduction ★'
        : '⚙️ Mode: Classic N−1 Challenge';

    const modeBtn = createPolishedButton(
      this, width / 2, topY + 312, btnW, 44,
      modeLabel(curMode), 'secondary',
      () => {
        const prev = this.registry.get('routeModePref') || TRANSMISSION_MODES.MIN_HOPS_EXIT;
        const next = prev === TRANSMISSION_MODES.MIN_HOPS_EXIT
          ? TRANSMISSION_MODES.N_MINUS_1
          : TRANSMISSION_MODES.MIN_HOPS_EXIT;
        this.registry.set('routeModePref', next);
        modeBtn.setLabel(modeLabel(next));
        this.modeDescText.setText(
          next === TRANSMISSION_MODES.MIN_HOPS_EXIT
            ? 'Branching: Walk cottage links to Green Exits, track SAFE neighbors & 1–4 traitors.'
            : 'Classic N−1: Cover N−1 villagers skipping 1 suspect per clean run.'
        );
      }
    );

    this.modeDescText = this.add.text(
      width / 2, topY + 348,
      curMode === TRANSMISSION_MODES.MIN_HOPS_EXIT
        ? 'Branching: Walk cottage links to Green Exits, track SAFE neighbors & 1–4 traitors.'
        : 'Classic N−1: Cover N−1 villagers skipping 1 suspect per clean run.',
      {
        fontFamily: DUSK_FONTS.body,
        fontSize: '11.5px',
        color: DUSK_CSS.muted,
        align: 'center',
        wordWrap: { width: cardW - 24 }
      }
    ).setOrigin(0.5).setDepth(12);

    // Secondary Navigation Grid (2x2 Buttons)
    const halfBtnW = Math.min(182, Math.floor((width - 52) / 2));
    const colOffset = halfBtnW / 2 + 7;

    createPolishedButton(
      this, width / 2 - colOffset, topY + 398, halfBtnW, 44,
      '🗺️ CHAPTERS', 'secondary',
      () => this.showChaptersModal()
    );
    createPolishedButton(
      this, width / 2 + colOffset, topY + 398, halfBtnW, 44,
      '🏆 LEADERBOARD', 'secondary',
      () => this.showLeaderboardModal()
    );
    createPolishedButton(
      this, width / 2 - colOffset, topY + 454, halfBtnW, 44,
      '📜 HISTORY', 'secondary',
      () => this.showHistoryModal()
    );
    createPolishedButton(
      this, width / 2 + colOffset, topY + 454, halfBtnW, 44,
      '📖 HOW TO PLAY', 'secondary',
      () => this.showRulesModal()
    );

    this.add.text(width / 2, height - 24, 'Real-world dusk village exploration synced with Villager-Game leaderboard & match history.', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '11.5px',
      color: DUSK_CSS.muted,
      align: 'center',
      wordWrap: { width: width - 40 }
    }).setOrigin(0.5).setDepth(12);

    bindResponsiveResize(this, () => ({}));

    // Sync active session with backend on entry
    this.syncBackendHealthAndSession(playerName);
  }

  renderTopStatusBar(width) {
    const pad = Math.max(14, Math.min(28, width * 0.025));
    const topY = pad + 18;

    drawRoundedPanel(this, pad, topY - 18, 224, 36, {
      radius: 18,
      fillColor: DUSK_COLORS.surfaceDark,
      fillAlpha: 0.92,
      strokeColor: DUSK_COLORS.outline,
      strokeWidth: 1,
      shadow: false,
      depth: 10
    });

    this.dbStatusText = this.add.text(pad + 14, topY, '● Checking server...', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '12px',
      fontWeight: 'bold',
      color: DUSK_CSS.muted
    }).setOrigin(0, 0.5).setDepth(12);

    // Mute toggle pill in top-right status bar
    const mutePillX = width >= 600 ? width - pad - 210 : width - pad - 20;
    drawRoundedPanel(this, mutePillX - 20, topY - 18, 40, 36, {
      radius: 18, fillColor: DUSK_COLORS.surfaceDark, fillAlpha: 0.92, strokeColor: DUSK_COLORS.outline, strokeWidth: 1, shadow: false, depth: 10
    });
    const muteHit = this.add.rectangle(mutePillX, topY, 40, 36, 0x000000, 0)
      .setInteractive({ useHandCursor: true }).setDepth(13);
    const muteTxt = this.add.text(mutePillX, topY, SoundFX.isMuted() ? '🔇' : '🔊', {
      fontFamily: DUSK_FONTS.body, fontSize: '15px'
    }).setOrigin(0.5).setDepth(12);
    muteHit.on('pointerdown', () => {
      const next = SoundFX.toggleMute();
      muteTxt.setText(next ? '🔇' : '🔊');
      if (!next) SoundFX.playClick();
    });

    if (width >= 600) {
      drawRoundedPanel(this, width - pad - 180, topY - 18, 180, 36, {
        radius: 18,
        fillColor: DUSK_COLORS.surfaceDark,
        fillAlpha: 0.92,
        strokeColor: DUSK_COLORS.outline,
        strokeWidth: 1,
        shadow: false,
        depth: 10
      });
      this.serverModeText = this.add.text(width - pad - 90, topY, '🔄 Backend Sync Ready', {
        fontFamily: DUSK_FONTS.body,
        fontSize: '11.5px',
        color: DUSK_CSS.onPrimaryContainer
      }).setOrigin(0.5).setDepth(12);
    }
  }

  syncBackendHealthAndSession(playerName) {
    backendApi.getHealth()
      .then(health => {
        if (!this.scene.isActive() || !this.dbStatusText?.scene) return;
        if (health.mongoConnected) {
          this.dbStatusText.setText('● MongoDB Connected').setColor(DUSK_CSS.sageMint);
        } else {
          this.dbStatusText.setText('● Server Online (JSON DB)').setColor(DUSK_CSS.primaryLight);
        }
        return backendApi.ensureSession(playerName);
      })
      .then(session => {
        if (!session || !this.scene.isActive() || !this.profileText?.scene) return;
        const p = session.player;
        if (p && Number.isFinite(p.bestScore)) {
          saveLocalBestScore(p.bestScore);
          const best = Math.max(GameHistoryManager.getHighScore(), p.bestScore);
          this.profileText.setText(`🕵️ ${p.username}  •  🏆 Best: ${best} pts (Edit)`);
        }
        if (p && Number.isFinite(p.highestLevel)) {
          syncUnlockedLevel(p.highestLevel);
        }
      })
      .catch(() => {
        if (!this.scene.isActive() || !this.dbStatusText?.scene) return;
        this.dbStatusText.setText('● Offline Mode (Local Best)').setColor(DUSK_CSS.muted);
      });
  }

  openNamePromptModal() {
    const current = getStoredUsername();
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(18,22,19,0.82);z-index:9999;';

    const card = document.createElement('div');
    card.style.cssText = 'background:#303032;border:2px solid #897267;border-radius:16px;padding:24px;width:360px;color:#FFFFFF;font-family:"Instrument Sans",sans-serif;box-shadow:0 20px 50px rgba(0,0,0,0.65);';
    card.innerHTML = `
      <h3 style="margin:0 0 6px;font-family:Fraunces,serif;font-size:20px;color:#FFB68E;">Investigator Profile</h3>
      <p style="margin:0 0 14px;font-size:13px;color:#FFF1EB;">Synced to server leaderboard & match history (2–24 chars).</p>
      <input id="vg-player-input" type="text" maxlength="24" value="${current.replace(/"/g, '&quot;')}"
        style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid #897267;background:#1B1C1E;color:#FFFFFF;font-size:14px;box-sizing:border-box;margin-bottom:14px;" />
      <div style="display:flex;gap:10px;justify-content:flex-end;">
        <button id="vg-cancel-btn" style="padding:8px 16px;border-radius:8px;border:1px solid #897267;background:#1B1C1E;color:#F2F0F3;cursor:pointer;">Cancel</button>
        <button id="vg-save-btn" style="padding:8px 16px;border-radius:8px;border:1px solid #FFB68E;background:#B45309;color:#FFFFFF;cursor:pointer;font-weight:bold;">Save</button>
      </div>
    `;

    wrap.appendChild(card);
    document.body.appendChild(wrap);

    const stopEvt = e => e.stopPropagation();
    ['pointerdown', 'mousedown', 'mouseup', 'click', 'touchstart', 'keydown', 'keyup', 'keypress'].forEach(ev =>
      wrap.addEventListener(ev, stopEvt)
    );

    const input = card.querySelector('#vg-player-input');
    const close = () => wrap.remove();
    const commit = () => {
      const clean = String(input?.value || '').trim().slice(0, 24);
      if (clean.length >= 2) {
        setStoredUsername(clean);
        GameHistoryManager.setPlayerName(clean);
        this.registry.set('username', clean);
        const best = GameHistoryManager.getHighScore();
        if (this.profileText?.scene) {
          this.profileText.setText(`🕵️ ${clean}  •  🏆 Best: ${best} pts (Edit)`);
        }
        this.syncBackendHealthAndSession(clean);
      }
      close();
    };

    card.querySelector('#vg-cancel-btn').onclick = close;
    card.querySelector('#vg-save-btn').onclick = commit;
    input.onkeydown = e => {
      if (e.key === 'Enter') commit();
      if (e.key === 'Escape') close();
    };
    setTimeout(() => { input?.focus(); input?.select(); }, 30);
  }

  showChaptersModal() {
    const { width, height } = getViewportSize(this);
    const modalW = Math.min(840, width - 32);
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
    const rowH = Math.min(62, (modalH - 155) / 5 - 8);
    const topGridY = height / 2 - modalH / 2 + 82;
    const routeMode = this.registry.get('routeModePref') || TRANSMISSION_MODES.MIN_HOPS_EXIT;

    const unlockedLv = getHighestUnlockedLevel();
    LEVEL_CONFIGS.forEach((cfg, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = width / 2 - modalW / 2 + 24 + col * (colW + 12) + colW / 2;
      const cy = topGridY + row * (rowH + 10) + rowH / 2;
      const isCleared = cfg.level < unlockedLv;
      const isCurrent = cfg.level === unlockedLv;

      const cardG = drawRoundedPanel(this, cx - colW / 2, cy - rowH / 2, colW, rowH, {
        radius: 12,
        fillColor: isCurrent ? DUSK_COLORS.primaryContainer : DUSK_COLORS.surfaceDark,
        fillAlpha: 0.96,
        strokeColor: isCurrent ? DUSK_COLORS.primaryLight : isCleared ? DUSK_COLORS.secondary : DUSK_COLORS.outline,
        strokeWidth: isCurrent ? 2 : 1,
        shadow: false,
        depth: 10002
      });
      const hit = this.add.rectangle(cx, cy, colW, rowH, 0x000000, 0)
        .setInteractive({ useHandCursor: true }).setDepth(10003);

      const statusBadge = isCleared ? ' ✓' : isCurrent ? ' ▶' : '';
      const line1 = this.add.text(cx - colW / 2 + 14, cy - 10, `Ch. ${cfg.level}: ${cfg.name}${statusBadge}`, {
        fontFamily: DUSK_FONTS.display,
        fontSize: '14px',
        fontWeight: 'bold',
        color: isCurrent ? DUSK_CSS.onPrimary : isCleared ? DUSK_CSS.sageMint : DUSK_CSS.primaryLight
      }).setOrigin(0, 0.5).setDepth(10003);

      const meta = routeMode === TRANSMISSION_MODES.MIN_HOPS_EXIT
        ? `${cfg.villagerCount} Homes • ${cfg.minHops}+ Hops • ${cfg.targetTraitors} Traitor${cfg.targetTraitors > 1 ? 's' : ''}`
        : `${cfg.villagerCount} Homes • Classic N−1 • ${cfg.difficulty}`;

      const line2 = this.add.text(cx - colW / 2 + 14, cy + 11, meta, {
        fontFamily: DUSK_FONTS.body,
        fontSize: '11px',
        color: DUSK_CSS.onPrimaryContainer
      }).setOrigin(0, 0.5).setDepth(10003);

      hit.on('pointerdown', () => {
        SoundFX.playClick();
        closeAll();
        this.scene.start('VillageScene', { level: cfg.level, score: 0, routeMode });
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

  showLeaderboardModal() {
    const { width, height } = getViewportSize(this);
    const modalW = Math.min(760, width - 32);
    const modalH = Math.min(500, height - 32);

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

    const title = this.add.text(width / 2, height / 2 - modalH / 2 + 38, '🏆 VILLAGE LEADERBOARD', {
      fontFamily: DUSK_FONTS.display,
      fontSize: modalW < 520 ? '18px' : '23px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(10002);

    const statusTxt = this.add.text(width / 2, height / 2, 'Fetching leaderboard from server...', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '14px',
      color: DUSK_CSS.muted
    }).setOrigin(0.5).setDepth(10002);

    const group = [overlay, modalBg, title, statusTxt];
    let closed = false;

    const closeBtn = createPolishedButton(
      this, width / 2, height / 2 + modalH / 2 - 36, 150, 38,
      'CLOSE', 'primary',
      () => {
        closed = true;
        group.forEach(el => el?.scene && el.destroy());
        closeBtn.container.destroy();
      }
    );
    closeBtn.container.setDepth(10002);

    backendApi.getLeaderboard()
      .then(res => {
        if (closed || !this.scene.isActive()) return;
        statusTxt.destroy();
        const rows = res.leaderboard || [];
        if (rows.length === 0) {
          const empty = this.add.text(width / 2, height / 2 - 10, 'No runs submitted yet — complete a chapter to claim #1!', {
            fontFamily: DUSK_FONTS.body,
            fontSize: '14px',
            color: DUSK_CSS.muted
          }).setOrigin(0.5).setDepth(10002);
          group.push(empty);
          return;
        }

        const startX = width / 2 - (modalW - 68) / 2;
        let ry = height / 2 - modalH / 2 + 86;
        rows.slice(0, 7).forEach((r, idx) => {
          const rowBg = drawRoundedPanel(this, startX, ry - 18, modalW - 68, 38, {
            radius: 10,
            fillColor: DUSK_COLORS.surfaceDark,
            strokeColor: idx === 0 ? DUSK_COLORS.amberGlow : DUSK_COLORS.outline,
            strokeWidth: idx === 0 ? 1.5 : 1,
            shadow: false,
            depth: 10002
          });
          const rowTxt = this.add.text(startX + 14, ry,
            `#${idx + 1}  ${r.username}   •   ${r.bestScore} pts   •   Max Ch.${r.highestLevel}   •   Wins: ${r.gamesWon}   •   Traitors: ${r.totalVillainsCaught}`, {
              fontFamily: DUSK_FONTS.body,
              fontSize: '12.5px',
              fontWeight: idx < 3 ? 'bold' : 'normal',
              color: idx === 0 ? DUSK_CSS.primaryLight : DUSK_CSS.onPrimary,
              wordWrap: { width: modalW - 96 }
            }).setOrigin(0, 0.5).setDepth(10003);
          group.push(rowBg, rowTxt);
          ry += 44;
        });
      })
      .catch(() => {
        if (closed || !this.scene.isActive()) return;
        statusTxt.setText('Server offline. Start backend via "npm run dev:server" to view leaderboard.');
      });
  }

  showHistoryModal() {
    const { width, height } = getViewportSize(this);
    const username = getStoredUsername();
    const modalW = Math.min(760, width - 32);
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

    const title = this.add.text(width / 2, height / 2 - modalH / 2 + 38, `INVESTIGATION HISTORY (${username})`, {
      fontFamily: DUSK_FONTS.display,
      fontSize: modalW < 520 ? '18px' : '22px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(10002);

    const statusTxt = this.add.text(width / 2, height / 2, 'Loading match history...', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '14px',
      color: DUSK_CSS.muted
    }).setOrigin(0.5).setDepth(10002);

    const historyGroup = [overlay, modalBg, title, statusTxt];
    let closed = false;

    const renderRows = (rows) => {
      if (closed || !this.scene.isActive()) return;
      if (statusTxt?.scene) statusTxt.destroy();
      if (!rows || rows.length === 0) {
        const emptyText = this.add.text(width / 2, height / 2 - 10, 'No investigations recorded yet.\nSolve a chapter to log your results!', {
          fontFamily: DUSK_FONTS.body,
          fontSize: '15px',
          color: DUSK_CSS.muted,
          align: 'center'
        }).setOrigin(0.5).setDepth(10002);
        historyGroup.push(emptyText);
        return;
      }

      let startY = height / 2 - modalH / 2 + 80;
      const maxRows = Math.max(3, Math.floor((modalH - 140) / 50));
      rows.slice(0, maxRows).forEach(r => {
        const won = r.won !== undefined ? r.won : r.outcome === 'VICTORY';
        const outcomeColor = won ? DUSK_CSS.sageMint : DUSK_CSS.crimsonWash;
        const lv = r.levelReached ?? r.level;
        const pts = r.score ?? r.totalScore ?? 0;
        const mode = (r.routeMode || 'min_hops_exit') === 'n_minus_1' ? 'N−1' : 'Branching';
        const line = `Ch. ${lv} (${mode}) | ${won ? 'VICTORY' : 'DEFEAT'} | ${pts} pts | Traitors Caught: ${r.villainsCaught ?? 1} | Clean: ${r.cleanDeliveries ?? 0}`;

        const cardBg = drawRoundedPanel(this, width / 2 - (modalW - 56) / 2, startY, modalW - 56, 42, {
          radius: 10,
          fillColor: DUSK_COLORS.surfaceDark,
          strokeColor: DUSK_COLORS.outline,
          strokeWidth: 1,
          shadow: false,
          depth: 10002
        });
        const cardText = this.add.text(width / 2 - (modalW - 88) / 2, startY + 21, line, {
          fontFamily: DUSK_FONTS.body,
          fontSize: '12px',
          fontWeight: 'bold',
          color: outcomeColor,
          wordWrap: { width: modalW - 96 }
        }).setOrigin(0, 0.5).setDepth(10003);

        historyGroup.push(cardBg, cardText);
        startY += 48;
      });
    };

    const closeBtn = createPolishedButton(
      this, width / 2, height / 2 + modalH / 2 - 36, 150, 38,
      'CLOSE', 'primary',
      () => {
        closed = true;
        historyGroup.forEach(el => el?.scene && el.destroy());
        closeBtn.container.destroy();
      }
    );
    closeBtn.container.setDepth(10002);

    backendApi.getPlayerHistory(username)
      .then(res => renderRows(res.history))
      .catch(() => renderRows(GameHistoryManager.getGameHistory()));
  }

  showRulesModal() {
    const { width, height } = getViewportSize(this);
    const modalW = Math.min(680, width - 32);
    const modalH = Math.min(440, height - 32);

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

    const title = this.add.text(width / 2, height / 2 - modalH / 2 + 40, 'HOW TO PLAY — REAL-WORLD PHASE', {
      fontFamily: DUSK_FONTS.display,
      fontSize: modalW < 500 ? '17px' : '22px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(10002);

    const rulesBody = [
      '1. Walk cobblestone roads using WASD / Arrows (Shift: Sprint) & + / − to zoom the evolving 2.5D village.',
      '2. Visit cottages & press [E] / CALL OUT so villagers step out their door — inspect their Trait signature & who they suggest forwarding to.',
      '3. Build a route (Hop 1 → Hop 2 → ... → glowing Green Exit in Branching mode, or cover N−1 in Classic mode) and Dispatch!',
      '4. Clean arrivals mark everyone on that route SAFE ✓. Corrupted arrivals reveal the traitor\'s exact text mutation clue.',
      '5. Open Investigation Matrix to compare diffs, banish traitors, and sync your high score to the server Leaderboard!'
    ].join('\n\n');

    const rulesText = this.add.text(width / 2, height / 2 - 4, rulesBody, {
      fontFamily: DUSK_FONTS.body,
      fontSize: '13px',
      color: DUSK_CSS.onPrimaryContainer,
      align: 'center',
      wordWrap: { width: modalW - 56 }
    }).setOrigin(0.5).setDepth(10002);

    const closeBtn = createPolishedButton(
      this, width / 2, height / 2 + modalH / 2 - 36, 150, 38,
      'CLOSE', 'primary',
      () => [overlay, modalBg, title, rulesText, closeBtn.container].forEach(el => el.destroy())
    );
    closeBtn.container.setDepth(10002);
  }
}
