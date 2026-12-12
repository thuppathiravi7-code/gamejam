import Phaser from 'phaser';
import { generatePixelAssets } from '../utils/assetGenerator.js';
import { preloadGameAssets, buildMaskedPortraitTextures, getPortraitKey, fitImageCover } from '../utils/assetLoader.js';
import { createDuskBackdrop, drawRoundedPanel, createPolishedButton, getResponsiveMetrics, bindResponsiveResize, setupHiDpiCamera, getViewportSize } from '../utils/uiHelpers.js';
import { getLevelConfig } from '../gameLogic/levels.js';
import { generateVillagers } from '../gameLogic/villagers.js';
import { createCustomMessage, MESSAGE_SUGGESTIONS } from '../gameLogic/message.js';
import { CommunicationNetwork } from '../gameLogic/transmission.js';
import { VillainManager } from '../gameLogic/villain.js';
import { ScoreManager } from '../gameLogic/scoring.js';
import { Player } from '../entities/Player.js';
import { VillagerEntity } from '../entities/Villager.js';
import { MovementSystem } from '../systems/MovementSystem.js';
import { RoadSystem } from '../systems/RoadSystem.js';
import { SoundFX } from '../utils/audioSystem.js';
import { DUSK_COLORS, DUSK_CSS, DUSK_FONTS } from '../utils/theme.js';
import { DuskHeader } from '../ui/DuskHeader.js';

export class VillageScene extends Phaser.Scene {
  constructor() {
    super({ key: 'VillageScene' });
  }

  init(data) {
    this.levelNumber = data.level || 1;
    this.score = data.score || 0;
    this.attempts = data.attempts !== undefined ? data.attempts : 3;
    this.userSentenceText = data.customSentence || null;
    this.resumeRound = data.resumeRound || null;
    this.isResize = Boolean(data.isResize);
    this.isModalOpen = false;
    this.nearbyEntity = null;
    this.villagerEntities = [];
    this.camX = 0;
    this.camY = 0;
  }

  preload() {
    preloadGameAssets(this);
  }

  create() {
    const { width, height } = setupHiDpiCamera(this);
    this.levelConfig = getLevelConfig(this.levelNumber);

    generatePixelAssets(this);
    buildMaskedPortraitTextures(this);

    createDuskBackdrop(this, 0.72);
    if (!this.isResize) {
      this.cameras.main.fadeIn(220, 18, 22, 19);
    }

    if (this.resumeRound) {
      this.villagers = this.resumeRound.villagers;
      this.network = this.resumeRound.network;
      this.simulationResult = this.resumeRound.simulationResult;
      this.secretVillain = this.resumeRound.secretVillain;
      this.scoreManager = this.resumeRound.scoreManager;
      this.villainManager = this.resumeRound.villainManager || new VillainManager();
      this.villainManager.currentVillainId = this.secretVillain.id;
      this.userSentenceText = this.resumeRound.userSentenceText || (this.simulationResult ? this.simulationResult.originalMessage : null);
      this.inspectedIds = this.resumeRound.inspectedIds || new Set();
      this.clearedIds = this.resumeRound.clearedIds || new Set();
      this.selectedVillagerId = this.resumeRound.selectedVillagerId || null;
      this.playerNormPos = this.resumeRound.playerNormPos || { nx: 0.14, ny: 0.65 };
    } else {
      this.villainManager = new VillainManager();
      this.scoreManager = new ScoreManager(3);
      this.scoreManager.totalScore = this.score;
      this.scoreManager.attemptsRemaining = this.attempts;
      this.scoreManager.startRound();

      this.villagers = generateVillagers(this.levelConfig.villagerCount);
      this.secretVillain = this.villainManager.assignSecretVillain(this.villagers);

      this.network = new CommunicationNetwork();
      this.network.buildTopology(this.villagers, this.levelConfig.mode);

      this.inspectedIds = new Set();
      this.clearedIds = new Set();
      this.selectedVillagerId = null;
      this.playerNormPos = { nx: 0.14, ny: 0.65 };
    }

    this.roundState = {
      levelNumber: this.levelNumber,
      villagers: this.villagers,
      network: this.network,
      simulationResult: this.simulationResult,
      secretVillain: this.secretVillain,
      scoreManager: this.scoreManager,
      villainManager: this.villainManager,
      userSentenceText: this.userSentenceText,
      inspectedIds: this.inspectedIds,
      clearedIds: this.clearedIds,
      selectedVillagerId: this.selectedVillagerId,
      playerNormPos: this.playerNormPos
    };

    this.header = new DuskHeader(this, 'village', this.roundState);

    const { pad, headerBottom } = getResponsiveMetrics(width, height);
    const footerH = 46;
    const footerY = height - pad - footerH / 2;
    const contentTop = headerBottom + 6;
    const contentBottom = footerY - footerH / 2 - 10;
    const contentH = Math.max(420, contentBottom - contentTop);

    let mapRect;
    let dossierRect;

    if (width >= 880) {
      const gap = 16;
      const dossierW = Math.round(Phaser.Math.Clamp(width * 0.30, 340, 470));
      const mapW = width - pad * 2 - dossierW - gap;
      mapRect = { x: pad, y: contentTop, w: mapW, h: contentH };
      dossierRect = { x: pad + mapW + gap, y: contentTop, w: dossierW, h: contentH };
    } else {
      const gap = 10;
      const mapH = Math.round((contentH - gap) * 0.50);
      const dosH = contentH - gap - mapH;
      mapRect = { x: pad, y: contentTop, w: width - pad * 2, h: mapH };
      dossierRect = { x: pad, y: contentTop + mapH + gap, w: width - pad * 2, h: dosH };
    }

    this.renderMapCard(mapRect);
    this.spawnWalkableCharacters();
    this.renderMinimap();
    this.renderMapControlsOverlay();
    this.renderDossierCard(dossierRect);
    this.renderFooter(width, height, pad, footerY, footerH);

    bindResponsiveResize(this, () => {
      this.saveNormalizedPlayerPos();
      return {
        level: this.levelNumber,
        score: this.scoreManager.totalScore,
        attempts: this.scoreManager.attemptsRemaining,
        resumeRound: this.roundState
      };
    });

    if (this.simulationResult) {
      this.refreshMapAndDossier();
    } else if (!this.userSentenceText) {
      this.promptCustomSentenceModal(width, height);
    } else {
      this.runTransmission(this.userSentenceText);
      this.refreshMapAndDossier();
    }
  }

  renderMapCard(rect) {
    const { x: cardX, y: cardY, w: cardW, h: cardH } = rect;
    const showHeaderPills = cardW >= 620;

    drawRoundedPanel(this, cardX, cardY, cardW, cardH, {
      radius: 16,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.94,
      strokeColor: DUSK_COLORS.outline,
      depth: 10
    });

    this.add.text(cardX + 18, cardY + 12, `${this.levelConfig.name} Village`, {
      fontFamily: DUSK_FONTS.display,
      fontSize: cardW < 560 ? '18px' : '21px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setDepth(12);

    this.add.text(cardX + 18, cardY + 38, 'Walk along the road to each home and press [E] to call villagers out.', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '11.5px',
      color: DUSK_CSS.onPrimaryContainer,
      wordWrap: { width: showHeaderPills ? cardW - 300 : cardW - 36 }
    }).setDepth(12);

    if (showHeaderPills) {
      const drawPill = (px, py, pw, fillCol, strokeCol, dotCol, textStr, textCol) => {
        const g = this.add.graphics().setDepth(12);
        g.fillStyle(fillCol, 1);
        g.fillRoundedRect(px - pw / 2, py - 12, pw, 24, 12);
        g.lineStyle(1, strokeCol, 1);
        g.strokeRoundedRect(px - pw / 2, py - 12, pw, 24, 12);
        g.fillStyle(dotCol, 1);
        g.fillCircle(px - pw / 2 + 13, py, 4);
        this.add.text(px + 6, py, textStr, {
          fontFamily: DUSK_FONTS.body,
          fontSize: '10.5px',
          fontWeight: 'bold',
          color: textCol
        }).setOrigin(0.5).setDepth(13);
      };

      drawPill(cardX + cardW - 210, cardY + 26, 122, DUSK_COLORS.secondaryContainer, DUSK_COLORS.secondary, DUSK_COLORS.secondary, 'Visited Home', DUSK_CSS.onSecondaryContainer);
      drawPill(cardX + cardW - 78, cardY + 26, 122, DUSK_COLORS.primaryContainer, DUSK_COLORS.primaryLight, DUSK_COLORS.primaryLight, 'In Range [E]', DUSK_CSS.onPrimary);
    }

    const topOffset = 62;
    const bottomOffset = 30;
    this.mapBounds = {
      x: cardX + 14,
      y: cardY + topOffset,
      w: cardW - 28,
      h: Math.max(180, cardH - topOffset - bottomOffset)
    };
    const mb = this.mapBounds;

    // Zoomed-In 2D World Dimensions (~1.8x larger than map viewport, matching 16:9 terrain)
    const worldW = Math.max(1420, Math.round(mb.w * 1.8));
    const worldH = Math.max(Math.round(mb.h * 1.48), Math.round(worldW * (9 / 16)));
    this.worldBounds = { x: 0, y: 0, w: worldW, h: worldH };

    this.buildZoomedWorldContainer(mb, this.worldBounds);

    const borderG = this.add.graphics().setDepth(2000);
    borderG.lineStyle(1.5, DUSK_COLORS.outline, 1);
    borderG.strokeRoundedRect(mb.x, mb.y, mb.w, mb.h, 12);

    this.roadSystem = new RoadSystem(this.worldBounds);
    this.roadGraphics = this.add.graphics().setDepth(17);
    this.roadSystem.drawRoadOverlay(this.roadGraphics);

    this.edgeGraphics = this.add.graphics().setDepth(20);
    this.packetContainer = this.add.container(0, 0).setDepth(24);
    this.worldContainer.add([this.roadGraphics, this.edgeGraphics, this.packetContainer]);

    this.computeHousePositions();

    const modeLabel = this.levelConfig.mode.replace(/_/g, ' ').toUpperCase();
    this.add.text(cardX + 18, cardY + cardH - 16, `${modeLabel}  •  ${this.villagers.length} HOMES  •  WASD/Arrows: Walk Road  •  Shift: Sprint  •  [E]/Space: Call Out`, {
      fontFamily: DUSK_FONTS.body,
      fontSize: '11px',
      color: DUSK_CSS.muted
    }).setOrigin(0, 0.5).setDepth(12);
  }

  buildZoomedWorldContainer(mb, wb) {
    this.worldContainer = this.add.container(mb.x, mb.y).setDepth(14);

    // Mask zoomed 2D world cleanly inside the rounded map viewport
    const maskShape = this.make.graphics({ add: false });
    maskShape.fillStyle(0xffffff);
    maskShape.fillRoundedRect(mb.x, mb.y, mb.w, mb.h, 12);
    this.worldContainer.setMask(maskShape.createGeometryMask());

    if (this.textures.exists('village_map_terrain')) {
      const mapImg = this.add.image(wb.w / 2, wb.h / 2, 'village_map_terrain').setDepth(1);
      fitImageCover(mapImg, wb.w, wb.h);
      this.worldContainer.add(mapImg);
    } else {
      this.worldContainer.add(this.add.rectangle(wb.w / 2, wb.h / 2, wb.w, wb.h, DUSK_COLORS.surfaceDark).setDepth(1));
    }

    const duskWash = this.add.rectangle(wb.w / 2, wb.h / 2, wb.w, wb.h, DUSK_COLORS.bgDuskTop, 0.14).setDepth(2);
    this.worldContainer.add(duskWash);

    // Warm animated street lantern glows across the zoomed village
    const lanternSpots = [
      [0.15, 0.65], [0.42, 0.39], [0.54, 0.39], [0.46, 0.59], [0.60, 0.50], [0.79, 0.32]
    ];
    lanternSpots.forEach(([lx, ly], idx) => {
      const glow = this.add.circle(lx * wb.w, ly * wb.h, 30, DUSK_COLORS.amberGlow, 0.18).setDepth(5);
      this.worldContainer.add(glow);
      this.tweens.add({
        targets: glow,
        scaleX: 1.25,
        scaleY: 1.25,
        alpha: 0.32,
        duration: 1400 + idx * 240,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    });

    // Viewport click handler (converts screen pointer -> zoomed world coordinates)
    const mapHit = this.add.rectangle(mb.x + mb.w / 2, mb.y + mb.h / 2, mb.w, mb.h, 0x000000, 0)
      .setInteractive().setDepth(12);
    mapHit.on('pointerdown', (pointer) => {
      if (this.isModalOpen) return;
      const wx = pointer.worldX - this.worldContainer.x;
      const wy = pointer.worldY - this.worldContainer.y;

      for (const ve of this.villagerEntities) {
        const hitDoor = Phaser.Math.Distance.Between(wx, wy, ve.doorX, ve.doorY) < 42;
        const hitRoad = Phaser.Math.Distance.Between(wx, wy, ve.roadX, ve.roadY) < 34;
        if (hitDoor || hitRoad) {
          const distToPlayer = Phaser.Math.Distance.Between(this.player.x, this.player.y, ve.roadX, ve.roadY);
          if (distToPlayer < 72) {
            this.callAndInspectVillager(ve);
          } else {
            this.pingHouseBeacon(ve.villagerData);
            this.showMapToast(`Follow the road to ${ve.villagerData.name}'s doorstep (watch the corner map!) and press [E].`);
          }
          return;
        }
      }
    });
  }

  computeHousePositions() {
    this.houseAssignments = this.villagers.map((v, i) => {
      const assign = this.roadSystem.getHouseAssignment(i);
      v.x = assign.doorX;
      v.y = assign.doorY;
      v.roadX = assign.roadX;
      v.roadY = assign.roadY;
      return assign;
    });
  }

  spawnWalkableCharacters() {
    const mb = this.mapBounds;
    const wb = this.worldBounds;
    const compactLabels = this.villagers.length > 14;

    // Spawn Villagers inside their homes inside the zoomed world container
    this.villagerEntities = this.villagers.map((v, idx) => {
      const sheetKey = `npc_sheet_${(idx % 8) + 1}`;
      return new VillagerEntity(this, v, this.houseAssignments[idx], sheetKey, compactLabels, this.worldContainer);
    });

    // Spawn Investigator Player strictly on the road
    const rawStartX = this.playerNormPos.nx * wb.w;
    const rawStartY = this.playerNormPos.ny * wb.h;
    const roadStart = this.roadSystem.clampToRoad(rawStartX, rawStartY, 0);
    const startX = Phaser.Math.Clamp(roadStart.x, 28, wb.w - 28);
    const startY = Phaser.Math.Clamp(roadStart.y, 34, wb.h - 24);

    this.player = new Player(this, startX, startY, 'player_hero_sheet', this.worldContainer);
    this.movementSystem = new MovementSystem(this, this.player);

    // Initialize follow camera directly centered on player
    this.camX = Phaser.Math.Clamp(this.player.x - mb.w / 2, 0, Math.max(0, wb.w - mb.w));
    this.camY = Phaser.Math.Clamp(this.player.y - mb.h / 2, 0, Math.max(0, wb.h - mb.h));
    this.worldContainer.setPosition(mb.x - this.camX, mb.y - this.camY);

    // Floating proximity [E] prompt inside zoomed world container
    const promptGfx = this.add.graphics().setDepth(3200);
    const promptText = this.add.text(0, 0, '', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '12px',
      fontWeight: 'bold',
      color: DUSK_CSS.onPrimary
    }).setOrigin(0.5).setDepth(3201);
    this.worldContainer.add([promptGfx, promptText]);

    this.talkPrompt = {
      setVisible: (vis) => {
        promptGfx.setVisible(vis);
        promptText.setVisible(vis);
      },
      updateAt: (px, py, label) => {
        promptText.setText(label).setPosition(px, py - 66);
        const w = promptText.width + 20;
        const h = 25;
        promptGfx.clear();
        promptGfx.fillStyle(DUSK_COLORS.primaryContainer, 0.96);
        promptGfx.fillRoundedRect(px - w / 2, py - 66 - h / 2, w, h, 10);
        promptGfx.lineStyle(1.5, DUSK_COLORS.primaryLight, 1);
        promptGfx.strokeRoundedRect(px - w / 2, py - 66 - h / 2, w, h, 10);
      }
    };
    this.talkPrompt.setVisible(false);

    // Toast banner at bottom-center of map viewport
    this.mapToastBg = this.add.graphics().setDepth(2150).setVisible(false);
    this.mapToastText = this.add.text(mb.x + mb.w / 2, mb.y + mb.h - 28, '', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '12px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(2151).setVisible(false);
    this.toastTimer = null;
  }

  /**
   * Whole-Map Minimap in the Top-Right corner of the Map Viewport
   * Shows all house dots, live zoomed viewport frame, and live investigator marker.
   */
  renderMinimap() {
    const mb = this.mapBounds;
    const miniW = Math.round(Phaser.Math.Clamp(mb.w * 0.25, 148, 214));
    const miniH = Math.round(miniW * (this.worldBounds.h / this.worldBounds.w));
    const padInset = 12;
    const mx = mb.x + mb.w - miniW - padInset;
    const my = mb.y + padInset;

    this.minimapRect = { x: mx, y: my, w: miniW, h: miniH };

    // Minimap Frame
    drawRoundedPanel(this, mx - 4, my - 4, miniW + 8, miniH + 8, {
      radius: 12,
      fillColor: DUSK_COLORS.surfaceDark,
      fillAlpha: 0.96,
      strokeColor: DUSK_COLORS.outline,
      strokeWidth: 1.5,
      depth: 2040
    });

    // Miniature Full Village Terrain
    if (this.textures.exists('village_map_terrain')) {
      const miniImg = this.add.image(mx + miniW / 2, my + miniH / 2, 'village_map_terrain').setDepth(2042);
      miniImg.setDisplaySize(miniW, miniH);
      const maskG = this.make.graphics({ add: false });
      maskG.fillStyle(0xffffff);
      maskG.fillRoundedRect(mx, my, miniW, miniH, 8);
      miniImg.setMask(maskG.createGeometryMask());
    }

    // Minimap Label Badge
    const lblG = this.add.graphics().setDepth(2045);
    lblG.fillStyle(DUSK_COLORS.surfaceDark, 0.88);
    lblG.fillRoundedRect(mx + 6, my + 6, 86, 17, 6);
    this.add.text(mx + 12, my + 14.5, '🗺️ FULL MAP', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '9.5px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setOrigin(0, 0.5).setDepth(2046);

    // Dynamic layers: House dots, Camera Viewport box, Live Player Marker
    this.minimapDynamicGfx = this.add.graphics().setDepth(2047);
    this.minimapPlayerDot = this.add.circle(mx, my, 4.5, DUSK_COLORS.amberGlow, 1)
      .setStrokeStyle(1.8, DUSK_COLORS.white, 1)
      .setDepth(2049);

    this.updateMinimap();
  }

  updateMinimap() {
    if (!this.minimapDynamicGfx || !this.player) return;
    const { x: mx, y: my, w: miniW, h: miniH } = this.minimapRect;
    const wb = this.worldBounds;
    const mb = this.mapBounds;
    const scaleX = miniW / wb.w;
    const scaleY = miniH / wb.h;

    const g = this.minimapDynamicGfx;
    g.clear();

    // 1. All Village Homes (unvisited amber vs visited teal)
    this.villagers.forEach(v => {
      const hx = mx + v.x * scaleX;
      const hy = my + v.y * scaleY;
      const isInspected = this.inspectedIds.has(v.id);
      const isSelected = (this.selectedVillagerId === v.id);

      g.fillStyle(isSelected ? DUSK_COLORS.primaryLight : isInspected ? DUSK_COLORS.secondaryContainer : DUSK_COLORS.primaryContainer, 0.95);
      g.fillCircle(hx, hy, isSelected ? 3.5 : 2.6);
      g.lineStyle(1, 0x121613, 0.9);
      g.strokeCircle(hx, hy, isSelected ? 3.5 : 2.6);
    });

    // 2. Live Camera Viewport Box
    const vx = mx + this.camX * scaleX;
    const vy = my + this.camY * scaleY;
    const vw = Math.min(miniW, mb.w * scaleX);
    const vh = Math.min(miniH, mb.h * scaleY);
    g.lineStyle(1.4, 0xfff1eb, 0.72);
    g.strokeRect(vx, vy, vw, vh);

    // 3. Live Player Marker
    this.minimapPlayerDot.setPosition(
      mx + this.player.x * scaleX,
      my + this.player.y * scaleY
    );
  }

  renderMapControlsOverlay() {
    const mb = this.mapBounds;

    // Subtle Touch / Mouse D-Pad (Bottom-Left of Map)
    const padX = mb.x + 54;
    const padY = mb.y + mb.h - 54;
    const padOuter = this.add.circle(padX, padY, 34, DUSK_COLORS.surfaceDark, 0.65)
      .setStrokeStyle(1.5, DUSK_COLORS.outline, 0.8)
      .setInteractive().setDepth(2050);
    this.add.circle(padX, padY, 12, DUSK_COLORS.surface, 0.85).setDepth(2051);
    this.add.text(padX, padY - 22, '▲', { fontSize: '9px', color: DUSK_CSS.muted }).setOrigin(0.5).setDepth(2051);
    this.add.text(padX, padY + 22, '▼', { fontSize: '9px', color: DUSK_CSS.muted }).setOrigin(0.5).setDepth(2051);
    this.add.text(padX - 22, padY, '◀', { fontSize: '9px', color: DUSK_CSS.muted }).setOrigin(0.5).setDepth(2051);
    this.add.text(padX + 22, padY, '▶', { fontSize: '9px', color: DUSK_CSS.muted }).setOrigin(0.5).setDepth(2051);

    const handlePad = (pointer) => {
      if (!pointer.isDown || this.isModalOpen) return;
      const dx = pointer.worldX - padX;
      const dy = pointer.worldY - padY;
      const len = Math.hypot(dx, dy);
      if (len > 4) {
        this.movementSystem.setJoystickVector(dx / len, dy / len);
      }
    };
    padOuter.on('pointerdown', handlePad);
    padOuter.on('pointermove', handlePad);
    padOuter.on('pointerup', () => this.movementSystem.setJoystickVector(0, 0));
    padOuter.on('pointerout', () => this.movementSystem.setJoystickVector(0, 0));

    // Proximity Call Action Button (Bottom-Right of Map)
    const actX = mb.x + mb.w - 68;
    const actY = mb.y + mb.h - 40;
    this.mapInspectBtn = createPolishedButton(
      this, actX, actY, 114, 36,
      '📣 CALL OUT', 'primary',
      () => {
        if (!this.isModalOpen && this.nearbyEntity) {
          this.callAndInspectVillager(this.nearbyEntity);
        }
      }
    );
    this.mapInspectBtn.container.setDepth(2050);
    this.mapInspectBtn.setDisabled(true);
  }

  showMapToast(msg) {
    const mb = this.mapBounds;
    const ty = mb.y + mb.h - 28;
    this.mapToastText.setText(msg).setPosition(mb.x + mb.w / 2, ty).setVisible(true);
    const tw = Math.min(mb.w - 260, this.mapToastText.width + 28);
    this.mapToastBg.clear();
    this.mapToastBg.fillStyle(DUSK_COLORS.surfaceDark, 0.94);
    this.mapToastBg.fillRoundedRect(mb.x + mb.w / 2 - tw / 2, ty - 14, tw, 28, 10);
    this.mapToastBg.lineStyle(1, DUSK_COLORS.primaryLight, 0.9);
    this.mapToastBg.strokeRoundedRect(mb.x + mb.w / 2 - tw / 2, ty - 14, tw, 28, 10);
    this.mapToastBg.setVisible(true);

    if (this.toastTimer) this.toastTimer.remove();
    this.toastTimer = this.time.delayedCall(2400, () => {
      if (this.mapToastBg) this.mapToastBg.setVisible(false);
      if (this.mapToastText) this.mapToastText.setVisible(false);
    });
  }

  saveNormalizedPlayerPos() {
    if (!this.player || !this.worldBounds) return;
    const wb = this.worldBounds;
    this.playerNormPos = {
      nx: Phaser.Math.Clamp(this.player.x / Math.max(1, wb.w), 0.03, 0.97),
      ny: Phaser.Math.Clamp(this.player.y / Math.max(1, wb.h), 0.04, 0.96)
    };
    this.roundState.playerNormPos = this.playerNormPos;
  }

  update(time, delta) {
    if (!this.player || !this.movementSystem) return;

    const mb = this.mapBounds;
    const wb = this.worldBounds;

    // Determine closest villager doorstep call spot along the zoomed road
    let closestEntity = null;
    let minDistance = 72;

    this.villagerEntities.forEach(ve => {
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, ve.roadX, ve.roadY);
      if (dist < minDistance) {
        minDistance = dist;
        closestEntity = ve;
      }
    });

    this.nearbyEntity = closestEntity;

    this.villagerEntities.forEach(ve => {
      const id = ve.villagerData.id;
      const isNear = Boolean(closestEntity && closestEntity === ve);
      ve.update(time, delta, this.player, isNear, this.inspectedIds.has(id), this.clearedIds.has(id));
    });

    if (this.isModalOpen) {
      this.player.stop();
      this.talkPrompt.setVisible(false);
      this.mapInspectBtn.setDisabled(true);
      this.worldContainer.sort('depth');
      return;
    }

    // Move player strictly along the road network inside zoomed world bounds
    this.movementSystem.update(delta, wb);
    this.saveNormalizedPlayerPos();

    // Smoothly follow investigator with the zoomed-in 2D map viewport
    const targetCamX = Phaser.Math.Clamp(this.player.x - mb.w / 2, 0, Math.max(0, wb.w - mb.w));
    const targetCamY = Phaser.Math.Clamp(this.player.y - mb.h / 2, 0, Math.max(0, wb.h - mb.h));
    const followLerp = 1 - Math.exp(-9 * Math.min(delta, 50) / 1000);
    this.camX += (targetCamX - this.camX) * followLerp;
    this.camY += (targetCamY - this.camY) * followLerp;
    this.worldContainer.setPosition(mb.x - this.camX, mb.y - this.camY);

    // 2.5D Y-depth sorting inside zoomed world
    this.worldContainer.sort('depth');

    // Update whole-map corner minimap
    this.updateMinimap();

    if (closestEntity) {
      const vName = closestEntity.villagerData.name;
      this.talkPrompt.setVisible(true);

      if (closestEntity.state === 'coming_out') {
        this.talkPrompt.updateAt(this.player.x, this.player.y, `${vName} is coming out...`);
        this.mapInspectBtn.setLabel('⏳ COMING...');
        this.mapInspectBtn.setDisabled(true);
      } else if (closestEntity.state === 'outside') {
        this.talkPrompt.updateAt(this.player.x, this.player.y, `[E] QUESTION ${vName.toUpperCase()}`);
        this.mapInspectBtn.setLabel('💬 QUESTION');
        this.mapInspectBtn.setDisabled(false);
      } else {
        this.talkPrompt.updateAt(this.player.x, this.player.y, `[E] CALL ${vName.toUpperCase()} OUT`);
        this.mapInspectBtn.setLabel('📣 CALL OUT');
        this.mapInspectBtn.setDisabled(false);
      }

      if (this.movementSystem.isInteractJustPressed()) {
        this.callAndInspectVillager(closestEntity);
      }
    } else {
      this.talkPrompt.setVisible(false);
      this.mapInspectBtn.setLabel('📣 CALL OUT');
      this.mapInspectBtn.setDisabled(true);
    }
  }

  callAndInspectVillager(villagerEntity) {
    if (!villagerEntity) return;
    SoundFX.playTalk();
    villagerEntity.callOut(() => {
      this.inspectVillager(villagerEntity.villagerData);
    });
  }

  inspectVillager(villager) {
    SoundFX.playTalk();
    this.selectedVillagerId = villager.id;
    this.inspectedIds.add(villager.id);
    this.roundState.selectedVillagerId = villager.id;
    this.refreshMapAndDossier();
  }

  renderDossierCard(rect) {
    const { x: dx, y: dy, w: dw, h: dh } = rect;
    const compactD = dh < 610;

    drawRoundedPanel(this, dx, dy, dw, dh, {
      radius: 16,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.96,
      strokeColor: DUSK_COLORS.outline,
      depth: 10
    });

    const avSize = compactD ? 62 : 78;
    const avBox = avSize + 6;
    drawRoundedPanel(this, dx + 18, dy + 16, avBox, avBox, {
      radius: 14,
      fillColor: DUSK_COLORS.surfaceDark,
      strokeColor: DUSK_COLORS.primaryLight,
      strokeWidth: 1.5,
      shadow: false,
      highlight: false,
      depth: 12
    });
    this.dossierAvatarSize = avSize;
    this.dossierAvatar = this.add.image(dx + 18 + avBox / 2, dy + 16 + avBox / 2, 'npc_human_1').setDepth(13);

    const textStartX = dx + 18 + avBox + 14;
    this.dossierBadgePos = { x: textStartX, y: dy + 17 };
    this.dossierBadgeGfx = this.add.graphics().setDepth(12);
    this.dossierBadgeText = this.add.text(textStartX + 70, dy + 28, '', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '10.5px',
      fontWeight: 'bold',
      color: DUSK_CSS.onSecondaryContainer
    }).setOrigin(0.5).setDepth(13);

    this.dossierName = this.add.text(textStartX, dy + (compactD ? 44 : 48), '', {
      fontFamily: DUSK_FONTS.display,
      fontSize: compactD ? '19px' : '22px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setDepth(13);

    this.dossierRole = this.add.text(textStartX, dy + (compactD ? 69 : 76), '', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '11.5px',
      fontWeight: 'bold',
      color: DUSK_CSS.onPrimaryContainer
    }).setDepth(13);

    const btnAreaH = compactD ? 98 : 122;
    const midTop = dy + (compactD ? 94 : 114);
    const midBottom = dy + dh - btnAreaH - 8;
    const midH = Math.max(200, midBottom - midTop);

    const traitH = Math.round(Phaser.Math.Clamp(midH * 0.22, 68, 96));
    const memH = Math.round(Phaser.Math.Clamp(midH * 0.36, 114, 152));
    const connTop = midTop + traitH + 10 + memH + 10;
    const connAvailH = Math.max(40, midBottom - connTop);

    drawRoundedPanel(this, dx + 18, midTop, dw - 36, traitH, {
      radius: 12,
      fillColor: DUSK_COLORS.surfaceDark,
      fillAlpha: 0.92,
      strokeColor: DUSK_COLORS.outline,
      strokeWidth: 1,
      shadow: false,
      depth: 12
    });
    this.add.text(dx + 30, midTop + 10, 'Personality & Behaviour', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '11.5px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setDepth(13);
    this.dossierTrait = this.add.text(dx + 30, midTop + 28, '', {
      fontFamily: DUSK_FONTS.body,
      fontSize: compactD ? '11px' : '12px',
      color: DUSK_CSS.onPrimaryContainer,
      wordWrap: { width: dw - 60 }
    }).setDepth(13);

    const memTop = midTop + traitH + 10;
    drawRoundedPanel(this, dx + 18, memTop, dw - 36, memH, {
      radius: 12,
      fillColor: DUSK_COLORS.surfaceDark,
      fillAlpha: 0.96,
      strokeColor: DUSK_COLORS.outline,
      strokeWidth: 1,
      shadow: false,
      depth: 12
    });
    this.dossierRecHeader = this.add.text(dx + 30, memTop + 10, '📥 Received Message', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '11px',
      fontWeight: 'bold',
      color: DUSK_CSS.sageMint
    }).setDepth(13);
    this.dossierRecBody = this.add.text(dx + 30, memTop + 27, '', {
      fontFamily: DUSK_FONTS.mono,
      fontSize: compactD ? '11.5px' : '12.5px',
      color: DUSK_CSS.onPrimary,
      wordWrap: { width: dw - 60 }
    }).setDepth(13);

    const fwdY = memTop + Math.round(memH * 0.52);
    this.dossierFwdHeader = this.add.text(dx + 30, fwdY, '📤 Forwarded Message', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '11px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setDepth(13);
    this.dossierFwdBody = this.add.text(dx + 30, fwdY + 17, '', {
      fontFamily: DUSK_FONTS.mono,
      fontSize: compactD ? '11.5px' : '12.5px',
      color: DUSK_CSS.onPrimary,
      wordWrap: { width: dw - 60 }
    }).setDepth(13);

    this.add.text(dx + 20, connTop, 'Active Connections (visited notes / locate house)', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '11.5px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setDepth(13);

    const maxConnRows = Math.max(1, Math.min(4, Math.floor((connAvailH - 22) / 38)));
    this.connectionRowsGroup = [];
    this.dossierCoords = { dx, dy, dw, dh, connListY: connTop + 36, maxConnRows };

    const divY = dy + dh - btnAreaH;
    const divG = this.add.graphics().setDepth(12);
    divG.lineStyle(1, DUSK_COLORS.outline, 0.55);
    divG.lineBetween(dx + 20, divY, dx + dw - 20, divY);

    const accuseH = compactD ? 40 : 46;
    const invH = compactD ? 34 : 40;
    const accuseY = divY + 10 + accuseH / 2;
    const invY = accuseY + accuseH / 2 + 8 + invH / 2;

    this.accuseButton = createPolishedButton(
      this, dx + dw / 2, accuseY, dw - 36, accuseH,
      '⚖️ ACCUSE THIS VILLAGER', 'primary',
      () => {
        if (!this.isModalOpen && this.selectedVillagerId && !this.clearedIds.has(this.selectedVillagerId)) {
          this.verifyAccusation(this.selectedVillagerId);
        }
      }
    );

    createPolishedButton(
      this, dx + dw / 2, invY, dw - 36, invH,
      '📜 OPEN INVESTIGATION MATRIX', 'secondary',
      () => {
        if (!this.isModalOpen) this.goToInvestigationScene();
      }
    );
  }

  renderFooter(width, height, pad, fy, footerH) {
    drawRoundedPanel(this, pad, fy - footerH / 2, width - pad * 2, footerH, {
      radius: 14,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.94,
      strokeColor: DUSK_COLORS.outline,
      depth: 10
    });

    this.footerSummary = this.add.text(pad + 18, fy, '', {
      fontFamily: DUSK_FONTS.body,
      fontSize: width < 900 ? '11px' : '12px',
      fontWeight: 'bold',
      color: DUSK_CSS.onPrimaryContainer
    }).setOrigin(0, 0.5).setDepth(12);

    const showProceed = width >= 760;
    const btnX = showProceed ? width - pad - 252 : width - pad - 88;

    createPolishedButton(
      this, btnX, fy, 148, 32,
      '✏️ Change Sentence', 'secondary',
      () => {
        if (!this.isModalOpen) this.promptCustomSentenceModal(width, height);
      }
    );

    if (showProceed) {
      const proceedBtn = this.add.text(width - pad - 18, fy, 'Proceed to Investigation →', {
        fontFamily: DUSK_FONTS.body,
        fontSize: '12.5px',
        fontWeight: 'bold',
        color: DUSK_CSS.primaryLight
      }).setOrigin(1, 0.5).setDepth(12).setInteractive({ useHandCursor: true });

      proceedBtn.on('pointerdown', () => {
        if (this.isModalOpen) return;
        SoundFX.playClick();
        this.goToInvestigationScene();
      });
    }
  }

  refreshMapAndDossier() {
    this.drawNetworkEdges();
    this.spawnRouteSparks();
    this.updateDossier();
    this.updateMinimap();

    const { width } = getViewportSize(this);
    const orig = this.simulationResult ? this.simulationResult.originalMessage : '...';
    const maxOrigChars = width < 960 ? 22 : width < 1200 ? 34 : 56;
    const shortOrig = orig.length > maxOrigChars ? orig.slice(0, maxOrigChars - 1) + '…' : orig;
    const logsCount = this.simulationResult ? this.simulationResult.transmissionLogs.length : 0;

    this.footerSummary.setText(
      `Original: "${shortOrig}"  •  Hops: ${logsCount}  •  Visited: ${this.inspectedIds.size}/${this.villagers.length}`
    );
    this.header.updateStats();
  }

  drawNetworkEdges() {
    this.edgeGraphics.clear();
    const villagerMap = new Map(this.villagers.map(v => [v.id, v]));

    const drawEdge = (from, to, isHighlighted) => {
      const color = isHighlighted ? DUSK_COLORS.primaryLight : DUSK_COLORS.secondary;
      const alpha = isHighlighted ? 0.85 : 0.36;
      const width = isHighlighted ? 3.2 : 2;

      this.edgeGraphics.lineStyle(width, color, alpha);
      this.edgeGraphics.lineBetween(from.x, from.y, to.x, to.y);

      const mx = (from.x + to.x) / 2;
      const my = (from.y + to.y) / 2;
      const angle = Math.atan2(to.y - from.y, to.x - from.x);
      const size = isHighlighted ? 8 : 6;

      this.edgeGraphics.fillStyle(color, alpha);
      this.edgeGraphics.fillTriangle(
        mx + Math.cos(angle) * size,
        my + Math.sin(angle) * size,
        mx + Math.cos(angle + 2.45) * size,
        my + Math.sin(angle + 2.45) * size,
        mx + Math.cos(angle - 2.45) * size,
        my + Math.sin(angle - 2.45) * size
      );
    };

    const highlighted = [];
    this.network.edges.forEach(edge => {
      const from = villagerMap.get(edge.from);
      const to = villagerMap.get(edge.to);
      if (!from || !to) return;
      if (this.selectedVillagerId && (edge.from === this.selectedVillagerId || edge.to === this.selectedVillagerId)) {
        highlighted.push([from, to]);
      } else {
        drawEdge(from, to, false);
      }
    });

    highlighted.forEach(([from, to]) => drawEdge(from, to, true));
  }

  spawnRouteSparks() {
    this.packetContainer.removeAll(true);
    const villagerMap = new Map(this.villagers.map(v => [v.id, v]));

    this.network.edges.slice(0, 16).forEach((edge, idx) => {
      const from = villagerMap.get(edge.from);
      const to = villagerMap.get(edge.to);
      if (!from || !to) return;

      const isHighlighted = (this.selectedVillagerId && (edge.from === this.selectedVillagerId || edge.to === this.selectedVillagerId));
      const spark = this.add.circle(from.x, from.y, isHighlighted ? 4.5 : 3, isHighlighted ? DUSK_COLORS.primaryLight : DUSK_COLORS.secondaryContainer, 0.85);
      this.packetContainer.add(spark);

      this.tweens.add({
        targets: spark,
        x: to.x,
        y: to.y,
        duration: 1900 + (idx % 4) * 260,
        delay: (idx * 180) % 1200,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    });
  }

  pingHouseBeacon(targetVillager) {
    const px = targetVillager.roadX || targetVillager.x;
    const py = targetVillager.roadY || targetVillager.y;
    const ring = this.add.circle(px, py, 20, DUSK_COLORS.amberGlow, 0.25)
      .setStrokeStyle(2.5, DUSK_COLORS.primaryLight, 1)
      .setDepth(29);
    this.worldContainer.add(ring);
    this.tweens.add({
      targets: ring,
      scaleX: 2.3,
      scaleY: 2.3,
      alpha: 0,
      duration: 900,
      repeat: 2,
      onComplete: () => ring.destroy()
    });

    // Also ping on the corner minimap so the player sees which side of the village to walk to!
    if (this.minimapRect) {
      const { x: mx, y: my, w: miniW, h: miniH } = this.minimapRect;
      const hx = mx + targetVillager.x * (miniW / this.worldBounds.w);
      const hy = my + targetVillager.y * (miniH / this.worldBounds.h);
      const miniPing = this.add.circle(hx, hy, 5, DUSK_COLORS.amberGlow, 0.35)
        .setStrokeStyle(1.5, DUSK_COLORS.primaryLight, 1)
        .setDepth(2048);
      this.tweens.add({
        targets: miniPing,
        scaleX: 2.6,
        scaleY: 2.6,
        alpha: 0,
        duration: 900,
        repeat: 2,
        onComplete: () => miniPing.destroy()
      });
    }
  }

  updateDossier() {
    const { x: bx, y: by } = this.dossierBadgePos;
    const { dx, dw, connListY, maxConnRows } = this.dossierCoords;

    this.connectionRowsGroup.forEach(el => el.destroy());
    this.connectionRowsGroup = [];

    if (!this.selectedVillagerId) {
      this.dossierAvatar.setTexture('player_hero_down');
      this.dossierAvatar.setDisplaySize(this.dossierAvatarSize * 0.75, this.dossierAvatarSize);

      this.dossierBadgeGfx.clear();
      this.dossierBadgeGfx.fillStyle(DUSK_COLORS.primaryContainer, 1);
      this.dossierBadgeGfx.fillRoundedRect(bx, by, 140, 22, 11);
      this.dossierBadgeGfx.lineStyle(1, DUSK_COLORS.primaryLight, 1);
      this.dossierBadgeGfx.strokeRoundedRect(bx, by, 140, 22, 11);
      this.dossierBadgeText.setPosition(bx + 70, by + 11).setText('On Patrol').setColor(DUSK_CSS.onPrimary);

      this.dossierName.setText('Investigator');
      this.dossierRole.setText(`Chapter ${this.levelNumber} • ${this.levelConfig.name}`);
      this.dossierTrait.setText('Follow the village roads to a villager\'s home and press [E] or tap CALL OUT to summon them to the door.');
      this.dossierRecHeader.setText('📥 Investigation Progress');
      this.dossierRecBody.setText(`0 of ${this.villagers.length} homes visited yet.`);
      this.dossierFwdHeader.setText('🧭 Controls & Minimap');
      this.dossierFwdBody.setText('WASD / Arrows: Walk Road\nCheck corner map to orient!');

      const tipTxt = this.add.text(dx + 24, connListY, 'Start at any cottage along the road to gather testimony.', {
        fontFamily: DUSK_FONTS.body,
        fontSize: '12px',
        color: DUSK_CSS.muted,
        wordWrap: { width: dw - 48 }
      }).setDepth(13);
      this.connectionRowsGroup.push(tipTxt);

      this.accuseButton.setDisabled(true);
      this.accuseButton.setLabel('WALK NEAR VILLAGER TO ACCUSE');
      return;
    }

    const idx = this.villagers.findIndex(v => v.id === this.selectedVillagerId);
    const safeIdx = idx >= 0 ? idx : 0;
    const v = this.villagers[safeIdx];
    if (!v) return;

    const cardPortraitKey = getPortraitKey(this, safeIdx, 'card');
    this.dossierAvatar.setTexture(cardPortraitKey);
    this.dossierAvatar.setDisplaySize(this.dossierAvatarSize, this.dossierAvatarSize);

    this.dossierName.setText(`${v.name} (${v.id})`);
    this.dossierRole.setText(`${v.trait.icon} ${v.trait.name} • ${v.receivedMessages.length > 0 ? 'Step #' + v.receivedMessages[0].step : 'Unreached'}`);
    this.dossierTrait.setText(`${v.trait.description} "${v.trait.dialogue}"`);

    const isOrigin = v.receivedMessages[0]?.senderId === 'SYSTEM';
    const isEnd = v.forwardedMessages.length === 0;
    const isCleared = this.clearedIds.has(v.id);

    let badgeFill = DUSK_COLORS.secondaryContainer;
    let badgeStroke = DUSK_COLORS.secondary;
    let badgeLabel = 'Active Relay';
    let badgeTextCol = DUSK_CSS.onSecondaryContainer;

    if (isCleared) {
      badgeLabel = 'Cleared Innocent';
    } else if (isOrigin) {
      badgeFill = DUSK_COLORS.primaryContainer;
      badgeStroke = DUSK_COLORS.primaryLight;
      badgeLabel = 'Origin Carrier';
      badgeTextCol = DUSK_CSS.onPrimary;
    } else if (isEnd) {
      badgeFill = DUSK_COLORS.surfaceDark;
      badgeStroke = DUSK_COLORS.outline;
      badgeLabel = 'End of Line';
      badgeTextCol = DUSK_CSS.muted;
    }

    this.dossierBadgeGfx.clear();
    this.dossierBadgeGfx.fillStyle(badgeFill, 1);
    this.dossierBadgeGfx.fillRoundedRect(bx, by, 140, 22, 11);
    this.dossierBadgeGfx.lineStyle(1, badgeStroke, 1);
    this.dossierBadgeGfx.strokeRoundedRect(bx, by, 140, 22, 11);
    this.dossierBadgeText.setPosition(bx + 70, by + 11).setText(badgeLabel).setColor(badgeTextCol);

    const hasReceived = v.receivedMessages.length > 0;
    const hasForwarded = v.forwardedMessages.length > 0;
    const senderTag = hasReceived ? v.receivedMessages[0].senderId : 'None';
    this.dossierRecHeader.setText(`📥 Received (from ${senderTag})`);
    this.dossierRecBody.setText(hasReceived ? `"${v.getPrimaryReceivedMessage()}"` : '(Did not receive message)');
    this.dossierFwdHeader.setText('📤 Forwarded Message');
    this.dossierFwdBody.setText(hasForwarded ? `"${v.getPrimaryForwardedMessage()}"` : '(End of transmission line)');

    const villagerMap = new Map(this.villagers.map(item => [item.id, item]));
    const connections = [];

    v.receivedMessages.forEach(m => {
      if (m.senderId !== 'SYSTEM') {
        const sender = villagerMap.get(m.senderId);
        connections.push({
          targetId: m.senderId,
          label: `${sender ? sender.name : m.senderId} → ${v.name}`,
          tag: this.inspectedIds.has(m.senderId) ? '✓ Notes' : '📍 Locate'
        });
      }
    });
    v.forwardedMessages.forEach(m => {
      const rec = villagerMap.get(m.receiverId);
      connections.push({
        targetId: m.receiverId,
        label: `${v.name} → ${rec ? rec.name : m.receiverId}`,
        tag: this.inspectedIds.has(m.receiverId) ? '✓ Notes' : '📍 Locate'
      });
    });

    let rowY = connListY;
    if (connections.length === 0) {
      const emptyTxt = this.add.text(dx + 24, rowY, 'No villager-to-villager hops recorded.', {
        fontFamily: DUSK_FONTS.body,
        fontSize: '12px',
        color: DUSK_CSS.muted
      }).setDepth(13);
      this.connectionRowsGroup.push(emptyTxt);
    } else {
      connections.slice(0, maxConnRows).forEach(conn => {
        const visited = this.inspectedIds.has(conn.targetId);
        const rowG = drawRoundedPanel(this, dx + 18, rowY - 16, dw - 36, 32, {
          radius: 10,
          fillColor: DUSK_COLORS.surfaceDark,
          fillAlpha: 0.92,
          strokeColor: DUSK_COLORS.outline,
          strokeWidth: 1,
          shadow: false,
          highlight: false,
          depth: 12
        });
        const hit = this.add.rectangle(dx + dw / 2, rowY, dw - 36, 32, 0x000000, 0)
          .setInteractive({ useHandCursor: true }).setDepth(13);
        const rowLabel = this.add.text(dx + 30, rowY, conn.label, {
          fontFamily: DUSK_FONTS.body,
          fontSize: '12px',
          fontWeight: 'bold',
          color: DUSK_CSS.onPrimary
        }).setOrigin(0, 0.5).setDepth(13);
        const rowTag = this.add.text(dx + dw - 30, rowY, conn.tag, {
          fontFamily: DUSK_FONTS.body,
          fontSize: '11px',
          fontWeight: 'bold',
          color: visited ? DUSK_CSS.sageMint : DUSK_CSS.primaryLight
        }).setOrigin(1, 0.5).setDepth(13);

        hit.on('pointerdown', () => {
          if (this.isModalOpen) return;
          SoundFX.playClick();
          const target = villagerMap.get(conn.targetId);
          if (this.inspectedIds.has(conn.targetId)) {
            this.selectedVillagerId = conn.targetId;
            this.roundState.selectedVillagerId = conn.targetId;
            this.refreshMapAndDossier();
          } else if (target) {
            this.pingHouseBeacon(target);
            this.showMapToast(`Follow the road to ${target.name}'s pinged home on the corner map!`);
          }
        });

        this.connectionRowsGroup.push(rowG, hit, rowLabel, rowTag);
        rowY += 38;
      });
    }

    if (isCleared) {
      this.accuseButton.setDisabled(true);
      this.accuseButton.setLabel('✓ ALREADY CLEARED');
    } else {
      this.accuseButton.setDisabled(false);
      this.accuseButton.setLabel(`⚖️ ACCUSE ${v.name.toUpperCase()}`);
    }
  }

  promptCustomSentenceModal(width, height) {
    this.isModalOpen = true;
    const modalW = Math.min(660, width - 32);
    const modalH = Math.min(450, height - 32);

    const overlay = this.add.rectangle(width / 2, height / 2, width, height, DUSK_COLORS.bgDuskTop, 0.84)
      .setInteractive().setDepth(10000);
    const modalPanel = drawRoundedPanel(this, width / 2 - modalW / 2, height / 2 - modalH / 2, modalW, modalH, {
      radius: 18,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.99,
      strokeColor: DUSK_COLORS.primaryLight,
      strokeWidth: 2,
      depth: 10001
    });

    const topY = height / 2 - modalH / 2;
    const title = this.add.text(width / 2, topY + 42, 'CREATE ORIGINAL DISPATCH', {
      fontFamily: DUSK_FONTS.display,
      fontSize: modalW < 500 ? '19px' : '24px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(10002);

    const desc = this.add.text(width / 2, topY + 78, 'Choose or write the secret sentence entering the village.\nOne hidden culprit will tamper with a word while forwarding it.', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '12.5px',
      color: DUSK_CSS.onPrimaryContainer,
      align: 'center',
      wordWrap: { width: modalW - 48 }
    }).setOrigin(0.5).setDepth(10002);

    let selectedSentence = this.userSentenceText || MESSAGE_SUGGESTIONS[0];
    const innerW = modalW - 64;

    const selectedBox = drawRoundedPanel(this, width / 2 - innerW / 2, topY + 112, innerW, 46, {
      radius: 10,
      fillColor: DUSK_COLORS.surfaceDark,
      strokeColor: DUSK_COLORS.secondary,
      strokeWidth: 1.5,
      shadow: false,
      depth: 10002
    });

    const selectedDisplay = this.add.text(width / 2, topY + 135, `"${selectedSentence}"`, {
      fontFamily: DUSK_FONTS.mono,
      fontSize: '14px',
      color: DUSK_CSS.sageMint,
      wordWrap: { width: innerW - 24 }
    }).setOrigin(0.5).setDepth(10003);

    const typeBtnObj = createPolishedButton(
      this, width / 2, topY + 190, Math.min(260, innerW), 38,
      '✏️ TYPE CUSTOM SENTENCE', 'secondary',
      () => {
        const input = window.prompt('Type your custom original sentence:', selectedSentence);
        if (input && input.trim()) {
          selectedSentence = input.trim();
          selectedDisplay.setText(`"${selectedSentence}"`);
        }
      }
    );
    typeBtnObj.container.setDepth(10002);

    const presetHeader = this.add.text(width / 2, topY + 234, 'OR PICK A QUICK DISPATCH:', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '11px',
      fontWeight: 'bold',
      color: DUSK_CSS.muted
    }).setOrigin(0.5).setDepth(10002);

    const modalGroup = [overlay, modalPanel, title, desc, selectedBox, selectedDisplay, typeBtnObj.container, presetHeader];
    let chipY = topY + 266;

    MESSAGE_SUGGESTIONS.slice(0, 3).forEach((pText) => {
      const chipBg = this.add.rectangle(width / 2, chipY, innerW, 34, DUSK_COLORS.surfaceDark, 0.92)
        .setInteractive({ useHandCursor: true })
        .setStrokeStyle(1, DUSK_COLORS.outline).setDepth(10002);

      const chipLabel = this.add.text(width / 2, chipY, `"${pText}"`, {
        fontFamily: DUSK_FONTS.mono,
        fontSize: '12px',
        color: DUSK_CSS.onPrimaryContainer,
        wordWrap: { width: innerW - 20 }
      }).setOrigin(0.5).setDepth(10003);

      chipBg.on('pointerover', () => chipBg.setStrokeStyle(1.5, DUSK_COLORS.primaryLight));
      chipBg.on('pointerout', () => chipBg.setStrokeStyle(1, DUSK_COLORS.outline));
      chipBg.on('pointerdown', () => {
        SoundFX.playClick();
        selectedSentence = pText;
        selectedDisplay.setText(`"${selectedSentence}"`);
      });

      modalGroup.push(chipBg, chipLabel);
      chipY += 40;
    });

    const startBtnObj = createPolishedButton(
      this, width / 2, topY + modalH - 40, Math.min(280, innerW), 46,
      'START TRANSMISSION 🚀', 'primary',
      () => {
        modalGroup.forEach(el => el.destroy());
        startBtnObj.container.destroy();
        this.isModalOpen = false;

        this.userSentenceText = selectedSentence;
        this.roundState.userSentenceText = selectedSentence;
        this.inspectedIds.clear();
        this.selectedVillagerId = null;
        this.roundState.selectedVillagerId = null;
        this.runTransmission(selectedSentence);
        this.refreshMapAndDossier();
      }
    );
    startBtnObj.container.setDepth(10002);
  }

  runTransmission(sentenceText) {
    this.messageTemplate = createCustomMessage(sentenceText);
    this.simulationResult = this.network.simulateTransmission(
      this.villagers,
      this.messageTemplate,
      this.villagers[0].id
    );

    const hasCorruption = this.simulationResult.transmissionLogs.some(l => l.isCorruptedAtThisStep);
    if (!hasCorruption) {
      const forwardingVillagers = this.villagers.filter(v => v.forwardedMessages.length > 0);
      if (forwardingVillagers.length > 0) {
        const chosen = forwardingVillagers[Math.floor(Math.random() * forwardingVillagers.length)];
        this.villagers.forEach(v => { v.isVillain = (v.id === chosen.id); });
        this.secretVillain = chosen;
        this.villainManager.currentVillainId = chosen.id;
        this.simulationResult = this.network.simulateTransmission(
          this.villagers,
          this.messageTemplate,
          this.villagers[0].id
        );
      }
    }

    this.roundState.simulationResult = this.simulationResult;
    this.roundState.secretVillain = this.secretVillain;
  }

  verifyAccusation(accusedId) {
    const isCorrect = this.villainManager.verifyAccusation(accusedId);
    const attemptResult = this.scoreManager.registerAttempt(isCorrect, this.levelNumber - 1);
    this.header.updateStats();

    if (isCorrect) {
      this.scene.start('ResultScene', {
        success: true,
        levelNumber: this.levelNumber,
        secretVillain: this.secretVillain,
        accusedId,
        scoreGained: attemptResult.scoreGained,
        totalScore: this.scoreManager.totalScore,
        attemptsRemaining: this.scoreManager.attemptsRemaining
      });
    } else {
      SoundFX.playError();
      this.clearedIds.add(accusedId);
      this.refreshMapAndDossier();

      if (attemptResult.gameOver) {
        this.scene.start('ResultScene', {
          success: false,
          levelNumber: this.levelNumber,
          secretVillain: this.secretVillain,
          accusedId,
          scoreGained: 0,
          totalScore: this.scoreManager.totalScore,
          attemptsRemaining: 0
        });
      } else {
        this.showFeedbackModal(
          'INCORRECT ACCUSATION',
          `Villager ${accusedId} was NOT the culprit! (-${attemptResult.penalty} pts)\nAttempts remaining: ${'❤️'.repeat(this.scoreManager.attemptsRemaining)}`,
          DUSK_COLORS.tertiary
        );
      }
    }
  }

  showFeedbackModal(titleStr, bodyStr, headerColor = DUSK_COLORS.primaryLight) {
    const { width, height } = getViewportSize(this);
    this.isModalOpen = true;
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
      () => {
        [overlay, bg, title, body, okBtn.container].forEach(el => el.destroy());
        this.isModalOpen = false;
      }
    );
    okBtn.container.setDepth(10002);
  }

  goToInvestigationScene() {
    this.saveNormalizedPlayerPos();
    this.scene.start('InvestigationScene', this.roundState);
  }
}
