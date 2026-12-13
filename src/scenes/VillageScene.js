import Phaser from 'phaser';
import { generatePixelAssets } from '../utils/assetGenerator.js';
import { preloadGameAssets, buildMaskedPortraitTextures, getPortraitKey, getCharacterSpriteKey } from '../utils/assetLoader.js';
import { buildAnimatedCharacterSheets, getAnimatedCharacterKey, getSpriteFlipForFacing } from '../utils/characterAnimator.js';
import { resolveDispatchOutcome } from '../gameLogic/dispatch.js';
import { describeTextDiff } from '../gameLogic/traits.js';
import { drawRoundedPanel, createPolishedButton, getResponsiveMetrics, bindResponsiveResize, setupHiDpiCamera, getViewportSize } from '../utils/uiHelpers.js';
import { createCampaignRound, getLevelConfig } from '../gameLogic/levels.js';
import { MESSAGE_SUGGESTIONS } from '../gameLogic/message.js';
import {
  buildRouteFromStarter,
  extendRouteToExit,
  transmitMessage,
  validateTransmissionRoute,
  getRequiredHopCount,
  TRANSMISSION_MODES
} from '../gameLogic/transmission.js';
import { resolveAccusation } from '../gameLogic/accusation.js';
import { ScoreManager } from '../gameLogic/scoring.js';
import { Player } from '../entities/Player.js';
import { VillagerEntity } from '../entities/Villager.js';
import { AnimalEntity } from '../entities/Animal.js';
import { AmbientTownsfolk } from '../entities/AmbientTownsfolk.js';
import { MovementSystem } from '../systems/MovementSystem.js';
import { RoadSystem } from '../systems/RoadSystem.js';
import { WaterSystem } from '../systems/WaterSystem.js';
import { VillageBuilder } from '../systems/VillageBuilder.js';
import { getStoredUsername } from '../api/backendApi.js';
import { SoundFX } from '../utils/audioSystem.js';
import { DUSK_COLORS, DUSK_CSS, DUSK_FONTS } from '../utils/theme.js';
import { DuskHeader } from '../ui/DuskHeader.js';
import { FeatureTour } from '../ui/FeatureTour.js';

export class VillageScene extends Phaser.Scene {
  constructor() {
    super({ key: 'VillageScene' });
  }

  init(data = {}) {
    this.resumeRound = data.resumeRound || null;
    this.isResize = Boolean(data.isResize);
    this.isModalOpen = false;
    this.isAnimatingDispatch = false;
    this.nearbyEntity = null;
    this.villagerEntities = [];
    this.animalEntities = [];
    this.ambientWorkers = [];
    this.camX = 0;
    this.camY = 0;

    if (this.resumeRound) {
      this.roundState = this.resumeRound;
    } else {
      const routeMode = data.routeMode || this.registry?.get('routeModePref') || TRANSMISSION_MODES.MIN_HOPS_EXIT;
      this.roundState = createCampaignRound(data.level || 1, {
        routeMode,
        startingScore: data.score || 0,
        customSentence: data.customSentence || null
      });
    }

    this.levelNumber = this.roundState.levelNumber;
    this.villagers = this.roundState.villagers;
    this.inspectedIds = this.roundState.inspectedIds || (this.roundState.inspectedIds = new Set());
    this.clearedIds = this.roundState.clearedIds || (this.roundState.clearedIds = new Set());
    this.selectedVillagerId = this.roundState.selectedVillagerId || null;
    this.route = Array.isArray(this.roundState.activeRoute) ? [...this.roundState.activeRoute] : [];
    this.playerNormPos = this.roundState.playerNormPos || { nx: 0.16, ny: 0.545 };
    this.levelConfig = getLevelConfig(this.levelNumber);

    this.scoreManager = new ScoreManager(this.roundState.lives, this.roundState.score);
    this.roundState.scoreManager = this.scoreManager;
  }

  preload() {
    preloadGameAssets(this);
  }

  create() {
    const { width, height } = setupHiDpiCamera(this);

    generatePixelAssets(this);
    buildMaskedPortraitTextures(this);
    buildAnimatedCharacterSheets(this);

    const startVillageAudio = () => SoundFX.startMusic('village');
    this.input.once('pointerdown', startVillageAudio);
    this.input.keyboard?.once('keydown', startVillageAudio);
    if (SoundFX.ctx && SoundFX.ctx.state === 'running') {
      startVillageAudio();
    }

    this.cameras.main.setBackgroundColor('#121613');
    if (!this.isResize) {
      this.cameras.main.fadeIn(220, 18, 22, 19);
    }

    // 1. Full-Screen Interactive Village Map (entire viewport edge-to-edge)
    this.renderFullScreenMap(width, height);
    this.spawnWalkableCharacters();
    this.spawnAmbientAnimals();
    this.spawnAmbientTownsfolk();

    // 2. Floating Translucent Overlays over the Live Map (zero dedicated panels/sections)
    this.header = new DuskHeader(this, 'village', this.roundState);
    const { pad, headerBottom } = getResponsiveMetrics(width, height);

    this.renderFloatingMissionHud(width, height, pad, headerBottom);
    this.renderMinimap(width, height, pad, headerBottom);
    this.renderMapControlsOverlay(width, height, pad);
    this.renderFloatingInspector(width, height, pad);

    // Defensively resolve any in-flight dispatch if scene restarted mid-flight
    if (this.roundState.lastDispatch && !this.roundState.lastDispatch.processed) {
      resolveDispatchOutcome(this.roundState, this.roundState.lastDispatch);
      this.route = [];
      this.roundState.activeRoute = [];
    }

    this.refreshMapAndDossier();
    this.scorchEliminatedHouses();

    this.messageInputWrap = null;
    this.briefingWrap = null;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.featureTour?.active) {
        this.featureTour.finish(true);
      }
      if (this.briefingWrap) {
        this.briefingWrap.remove();
        this.briefingWrap = null;
      }
      if (this.messageInputWrap) {
        this.messageInputWrap.remove();
        this.messageInputWrap = null;
      }
      if (this.input?.keyboard) this.input.keyboard.enabled = true;
    });

    if (this.roundState.pendingAccuseId) {
      this.activateKillTarget(this.roundState.pendingAccuseId);
    } else if (!this.isResize && !this.roundState.firstMessageEntered && (this.roundState.clueHistory?.length || 0) === 0) {
      this.promptCustomSentenceModal(width, height, true);
    } else if (!this.isResize && !this.roundState.briefingShown) {
      this.showLevelBriefingModal();
    } else if (!this.isResize && this.levelNumber === 1 && !this.roundState.tourCompleted) {
      this.maybeStartLevel1Tour();
    }

    bindResponsiveResize(this, () => {
      this.saveNormalizedPlayerPos();
      this.roundState.activeRoute = [...this.route];
      return {
        level: this.levelNumber,
        score: this.roundState.score,
        attempts: this.roundState.lives,
        routeMode: this.roundState.routeMode,
        resumeRound: this.roundState
      };
    });
  }

  renderFullScreenMap(width, height) {
    this.mapBounds = { x: 0, y: 0, w: width, h: height };
    const mb = this.mapBounds;

    this.worldBounds = VillageBuilder.getWorldBounds(this.levelNumber, this.villagers.length);
    const worldW = this.worldBounds.w;
    const worldH = this.worldBounds.h;

    const fitZoom = Math.max(mb.w / worldW, mb.h / worldH);
    const defaultZoom = Math.max(1.0, fitZoom);
    this.minWorldZoom = fitZoom;
    this.defaultWorldZoom = defaultZoom;
    this.maxWorldZoom = Math.max(2.9, defaultZoom + 1.5);
    this.worldZoom = this.resumeRound?.worldZoom
      ? Phaser.Math.Clamp(this.resumeRound.worldZoom, this.minWorldZoom, this.maxWorldZoom)
      : defaultZoom;
    this.roundState.worldZoom = this.worldZoom;

    this.buildZoomedWorldContainer(mb, this.worldBounds);

    this.villageLayout = VillageBuilder.build(this, this.levelNumber, this.villagers, this.worldContainer);

    this.roadSystem = new RoadSystem(this.worldBounds, this.villageLayout.roadNetwork);
    this.roadGraphics = this.add.graphics().setDepth(17);
    this.roadSystem.drawRoadOverlay(this.roadGraphics);

    this.waterSystem = new WaterSystem(this, this.worldBounds, this.worldContainer, this.villageLayout.waterSpec);

    this.edgeGraphics = this.add.graphics().setDepth(28);
    this.packetContainer = this.add.container(0, 0).setDepth(29);
    this.worldContainer.add([this.roadGraphics, this.edgeGraphics, this.packetContainer]);

    this.computeHousePositions();
  }

  buildZoomedWorldContainer(mb, wb) {
    this.worldContainer = this.add.container(mb.x, mb.y).setDepth(14).setScale(this.worldZoom);

    const mapHit = this.add.rectangle(mb.x + mb.w / 2, mb.y + mb.h / 2, mb.w, mb.h, 0x000000, 0)
      .setInteractive().setDepth(12);

    mapHit.on('pointerdown', (pointer) => {
      if (this.isModalOpen || this.isAnimatingDispatch) return;
      const wx = (pointer.worldX - this.worldContainer.x) / this.worldZoom;
      const wy = (pointer.worldY - this.worldContainer.y) / this.worldZoom;

      // Click Village Headman (Receiver) directly on the map to transmit the assembled route
      if (this.headmanPos && Phaser.Math.Distance.Between(wx, wy, this.headmanPos.x, this.headmanPos.y - 32) < 52) {
        this.executeDispatch();
        return;
      }

      for (const ve of this.villagerEntities) {
        const hitDoor = Phaser.Math.Distance.Between(wx, wy, ve.doorX, ve.doorY) < 46;
        const hitRoad = Phaser.Math.Distance.Between(wx, wy, ve.roadX, ve.roadY) < 36;
        const hitPin = Phaser.Math.Distance.Between(wx, wy, ve.pinX, ve.pinY) < 28;
        if (hitDoor || hitRoad || hitPin) {
          const distToPlayer = Phaser.Math.Distance.Between(this.player.x, this.player.y, ve.roadX, ve.roadY);
          const alreadyMet = this.inspectedIds.has(ve.villagerData.id);
          if (distToPlayer < 76) {
            if (ve.state === 'outside') {
              this.handleVillagerRouteClick(ve.villagerData);
            } else {
              this.callAndInspectVillager(ve, true);
            }
          } else if (alreadyMet) {
            this.pingHouseBeacon(ve.villagerData);
            this.handleVillagerRouteClick(ve.villagerData);
          } else {
            this.pingHouseBeacon(ve.villagerData);
            this.showMapToast(`Walk near ${ve.villagerData.name}'s cottage on the road and press [E] to call them out!`);
          }
          return;
        }
      }
    });

    mapHit.on('wheel', (_pointer, _deltaX, deltaY) => {
      if (this.isModalOpen || this.isAnimatingDispatch) return;
      const zoomStep = deltaY > 0 ? -0.18 : 0.18;
      this.setWorldZoom(this.worldZoom + zoomStep);
    });
  }

  setWorldZoom(nextZoom) {
    if (!this.worldContainer || !this.mapBounds || !this.worldBounds) return;
    const mb = this.mapBounds;
    const wb = this.worldBounds;

    this.worldZoom = Phaser.Math.Clamp(nextZoom, this.minWorldZoom, this.maxWorldZoom);
    this.roundState.worldZoom = this.worldZoom;
    this.worldContainer.setScale(this.worldZoom);

    if (this.player) {
      const viewW = mb.w / this.worldZoom;
      const viewH = mb.h / this.worldZoom;
      this.camX = Phaser.Math.Clamp(this.player.x - viewW / 2, 0, Math.max(0, wb.w - viewW));
      this.camY = Phaser.Math.Clamp(this.player.y - viewH / 2, 0, Math.max(0, wb.h - viewH));
      this.worldContainer.setPosition(mb.x - this.camX * this.worldZoom, mb.y - this.camY * this.worldZoom);
    }

    this.updateZoomControlsUI();
    this.updateMinimap();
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

    this.villagerEntities = this.villagers.map((v, idx) => {
      return new VillagerEntity(
        this,
        v,
        this.houseAssignments[idx],
        v.characterSlug || idx,
        compactLabels,
        this.worldContainer
      );
    });

    const rawStartX = this.playerNormPos.nx * wb.w;
    const rawStartY = this.playerNormPos.ny * wb.h;
    const roadStart = this.roadSystem.clampToRoad(rawStartX, rawStartY, 0);
    const startX = Phaser.Math.Clamp(roadStart.x, 28, wb.w - 28);
    const startY = Phaser.Math.Clamp(roadStart.y, 34, wb.h - 24);

    this.player = new Player(this, startX, startY, 'player_hero_sheet', this.worldContainer);
    this.movementSystem = new MovementSystem(this, this.player);

    // Physical Village Headman (End-User / Receiver) standing at the East End of the village road
    const eastPos = this.villageLayout?.headmanPos || { x: Math.round(wb.w * 0.65), y: Math.round(wb.h * 0.545) };
    const hx = eastPos.x;
    const hy = eastPos.y;
    this.headmanPos = { x: hx, y: hy };

    this.headmanGlow = this.add.circle(hx, hy - 2, 22, 0x10b981, 0.22)
      .setStrokeStyle(2.2, 0x34d399, 0.94)
      .setDepth(28);
    this.headmanShadow = this.add.ellipse(hx, hy + 2, 24, 8, 0x090b0a, 0.46)
      .setDepth(999 + hy);
    const headmanKey = getAnimatedCharacterKey(this, 'village_head');
    this.headmanTexKey = headmanKey;
    this.headmanSprite = this.add.sprite(hx, hy, headmanKey, 0)
      .setOrigin(0.5, 0.94)
      .setScale(headmanKey.startsWith('charanim_') ? 0.30 : 0.32)
      .setDepth(1000 + hy);
    if (this.anims.exists(`${headmanKey}_idle`)) {
      this.headmanSprite.anims.play(`${headmanKey}_idle`);
    }

    const hmPinY = hy - 96;
    const hmPinGfx = this.add.graphics().setDepth(2910);
    hmPinGfx.fillStyle(0x064e3b, 0.95);
    hmPinGfx.fillCircle(hx, hmPinY, 17);
    hmPinGfx.lineStyle(2.2, 0x34d399, 1);
    hmPinGfx.strokeCircle(hx, hmPinY, 17);
    hmPinGfx.fillStyle(0x064e3b, 0.95);
    hmPinGfx.fillRoundedRect(hx - 62, hmPinY + 18, 124, 19, 8);
    hmPinGfx.lineStyle(1.3, 0x34d399, 0.95);
    hmPinGfx.strokeRoundedRect(hx - 62, hmPinY + 18, 124, 19, 8);

    const hmAvatar = this.add.image(hx, hmPinY, getPortraitKey(this, 'village_head', 'circle'))
      .setDisplaySize(28, 28)
      .setDepth(2911);
    const hmLabel = this.add.text(hx, hmPinY + 27.5, '👑 HEADMAN (END USER)', {
      fontFamily: DUSK_FONTS.body, fontSize: '9px', fontWeight: 'bold', color: '#a7f3d0'
    }).setOrigin(0.5).setDepth(2912);

    this.worldContainer.add([
      this.headmanGlow, this.headmanShadow, this.headmanSprite, hmPinGfx, hmAvatar, hmLabel
    ]);

    const viewW = mb.w / this.worldZoom;
    const viewH = mb.h / this.worldZoom;
    this.camX = Phaser.Math.Clamp(this.player.x - viewW / 2, 0, Math.max(0, wb.w - viewW));
    this.camY = Phaser.Math.Clamp(this.player.y - viewH / 2, 0, Math.max(0, wb.h - viewH));
    this.worldContainer.setPosition(mb.x - this.camX * this.worldZoom, mb.y - this.camY * this.worldZoom);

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

    this.mapToastBg = this.add.graphics().setDepth(2150).setVisible(false);
    this.mapToastText = this.add.text(mb.w / 2, mb.h - 74, '', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '12px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(2151).setVisible(false);
    this.toastTimer = null;
  }

  spawnAmbientAnimals() {
    const specs = (this.villageLayout?.animalSpecs || []).map(cfg =>
      cfg.mode === 'river' ? { ...cfg, waterSystem: this.waterSystem } : cfg
    );
    this.animalEntities = specs.map(cfg => new AnimalEntity(this, cfg, this.worldContainer));
  }

  spawnAmbientTownsfolk() {
    const workers = this.villageLayout?.workerSpecs || [];
    this.ambientWorkers = workers.map(cfg => new AmbientTownsfolk(this, cfg, this.worldContainer));
  }

  /**
   * Top-Left Translucent Glass Overlay: Neat Player Briefing, Message Card, Clues & Route Actions
   */
  renderFloatingMissionHud(width, height, pad, headerBottom) {
    const hx = pad;
    const hy = headerBottom + 8;
    const hw = Math.min(448, Math.max(328, width < 760 ? width - pad * 2 : width * 0.36));
    const hh = 186;
    this.missionHudRect = { x: hx, y: hy, w: hw, h: hh };

    const glass = this.add.graphics().setDepth(2040);
    // Main frosted dusk card
    glass.fillStyle(DUSK_COLORS.surfaceDark, 0.88);
    glass.fillRoundedRect(hx, hy, hw, hh, 14);
    // Subtle header band & top specular line
    glass.fillStyle(DUSK_COLORS.surface, 0.72);
    glass.fillRoundedRect(hx + 2, hy + 2, hw - 4, 30, { tl: 12, tr: 12, bl: 4, br: 4 });
    glass.lineStyle(1.3, DUSK_COLORS.outline, 0.88);
    glass.strokeRoundedRect(hx, hy, hw, hh, 14);

    // Compact stat bar backdrop
    glass.fillStyle(0x121613, 0.65);
    glass.fillRoundedRect(hx + 12, hy + 36, hw - 24, 21, 7);

    // Inset Message Container
    const msgY = hy + 62;
    const msgH = 34;
    this.msgBoxRect = { x: hx + 12, y: msgY, w: hw - 24, h: msgH };
    this.hudStatsRect = { x: hx + 12, y: hy + 4, w: hw - 24, h: 54 };
    glass.fillStyle(0x111513, 0.92);
    glass.fillRoundedRect(hx + 12, msgY, hw - 24, msgH, 9);
    glass.lineStyle(1.1, DUSK_COLORS.secondary, 0.85);
    glass.strokeRoundedRect(hx + 12, msgY, hw - 24, msgH, 9);

    // Divider above action pills
    glass.lineStyle(1, DUSK_COLORS.outline, 0.45);
    glass.lineBetween(hx + 14, hy + hh - 43, hx + hw - 14, hy + hh - 43);

    // Block map clicks behind the floating translucent HUD
    this.add.rectangle(hx + hw / 2, hy + hh / 2, hw, hh, 0x000000, 0)
      .setInteractive().setDepth(2041);

    this.briefUserText = this.add.text(hx + 14, hy + 17, '', {
      fontFamily: DUSK_FONTS.body, fontSize: '12px', fontWeight: 'bold', color: DUSK_CSS.primaryLight
    }).setOrigin(0, 0.5).setDepth(2042);

    this.briefHeartsText = this.add.text(hx + hw - 14, hy + 17, '', {
      fontFamily: DUSK_FONTS.body, fontSize: '12px', fontWeight: 'bold', color: DUSK_CSS.crimsonWash
    }).setOrigin(1, 0.5).setDepth(2042);

    this.briefSubText = this.add.text(hx + 20, hy + 46.5, '', {
      fontFamily: DUSK_FONTS.body, fontSize: '10.5px', fontWeight: 'bold', color: DUSK_CSS.onPrimaryContainer
    }).setOrigin(0, 0.5).setDepth(2042);

    this.briefOrigText = this.add.text(hx + 20, msgY + msgH / 2, '', {
      fontFamily: DUSK_FONTS.mono, fontSize: '11px', color: DUSK_CSS.sageMint
    }).setOrigin(0, 0.5).setDepth(2042);

    // Clean framed Edit pill anchored inside the right side of the Message Box
    const editChip = this.add.text(hx + hw - 18, msgY + msgH / 2, '✏️ Edit', {
      fontFamily: DUSK_FONTS.body, fontSize: '10.5px', fontWeight: 'bold', color: DUSK_CSS.primaryLight,
      backgroundColor: '#242528', padding: { x: 7, y: 3 }
    }).setOrigin(1, 0.5).setDepth(2044).setInteractive({ useHandCursor: true });
    editChip.on('pointerdown', () => {
      if (!this.isModalOpen && !this.isAnimatingDispatch) {
        SoundFX.playClick();
        this.promptCustomSentenceModal(width, height);
      }
    });

    this.briefWrongText = this.add.text(hx + 14, hy + 109, '', {
      fontFamily: DUSK_FONTS.body, fontSize: '11px', fontWeight: 'bold', color: DUSK_CSS.crimsonWash
    }).setOrigin(0, 0.5).setDepth(2042);

    this.routePreviewText = this.add.text(hx + 14, hy + 129, '', {
      fontFamily: DUSK_FONTS.mono, fontSize: '10.5px', fontWeight: 'bold', color: DUSK_CSS.sageMint
    }).setOrigin(0, 0.5).setDepth(2042);

    // Balanced row of floating action pills
    const btnY = hy + hh - 21;
    const gap = 6;
    const innerW = hw - 24;
    const wAuto = Math.round(innerW * 0.21);
    const wUndo = Math.round(innerW * 0.19);
    const wClear = Math.round(innerW * 0.09);
    const wDispatch = Math.round(innerW * 0.27);
    const wAccuse = innerW - wAuto - wUndo - wClear - wDispatch - gap * 4;

    const specs = [
      { key: 'auto', label: '⚡ Auto', w: wAuto, variant: 'secondary', fn: () => this.autoCompleteRoute() },
      { key: 'undo', label: '↩ Undo', w: wUndo, variant: 'secondary', fn: () => this.undoLastHop() },
      { key: 'clear', label: '✕', w: wClear, variant: 'secondary', fn: () => this.clearRoute() },
      { key: 'dispatch', label: '🚀 Dispatch', w: wDispatch, variant: 'primary', fn: () => this.executeDispatch() },
      { key: 'accuse', label: '⚖️ Accuse', w: wAccuse, variant: 'secondary', fn: () => this.goToInvestigationScene() }
    ];

    let curX = hx + 12;
    this.hudButtons = {};
    specs.forEach(s => {
      const b = createPolishedButton(this, curX + s.w / 2, btnY, s.w, 28, s.label, s.variant, () => {
        if (!this.isModalOpen && !this.isAnimatingDispatch) s.fn();
      });
      b.textObj.setFontSize('11px');
      b.container.setDepth(2045).setAlpha(0.96);
      b.rect = { x: curX, y: btnY - 14, w: s.w, h: 28 };
      this.hudButtons[s.key] = b;
      curX += s.w + gap;
    });
  }

  renderMinimap(width, height, pad, headerBottom) {
    const miniW = Math.round(Phaser.Math.Clamp(width * 0.18, 152, 220));
    const miniH = Math.round(miniW * (this.worldBounds.h / this.worldBounds.w));
    const mx = width - pad - miniW;
    const my = width < 760 ? (this.missionHudRect.y + this.missionHudRect.h + 10) : (headerBottom + 8);

    this.minimapRect = { x: mx, y: my, w: miniW, h: miniH };

    drawRoundedPanel(this, mx - 4, my - 4, miniW + 8, miniH + 8, {
      radius: 12,
      fillColor: DUSK_COLORS.surfaceDark,
      fillAlpha: 0.78,
      strokeColor: DUSK_COLORS.outline,
      strokeWidth: 1.4,
      shadow: false,
      depth: 2040
    });

    const miniTexKey = (this.villageLayout?.bakedTexKey && this.textures.exists(this.villageLayout.bakedTexKey))
      ? this.villageLayout.bakedTexKey
      : 'village_map_terrain';
    if (this.textures.exists(miniTexKey)) {
      const miniImg = this.add.image(mx + miniW / 2, my + miniH / 2, miniTexKey).setDepth(2042).setAlpha(0.92);
      miniImg.setDisplaySize(miniW, miniH);
      const maskG = this.make.graphics({ add: false });
      maskG.fillStyle(0xffffff);
      maskG.fillRoundedRect(mx, my, miniW, miniH, 8);
      miniImg.setMask(maskG.createGeometryMask());
    }

    const lblG = this.add.graphics().setDepth(2045);
    lblG.fillStyle(DUSK_COLORS.surfaceDark, 0.80);
    lblG.fillRoundedRect(mx + 6, my + 6, 82, 16, 6);
    this.add.text(mx + 11, my + 14, '🗺️ FULL MAP', {
      fontFamily: DUSK_FONTS.body, fontSize: '9.5px', fontWeight: 'bold', color: DUSK_CSS.primaryLight
    }).setOrigin(0, 0.5).setDepth(2046);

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

    const exitSet = new Set(this.roundState.receiverAcceptsFrom || []);
    const safeSet = new Set(this.roundState.safeVillagerIds || []);
    const routeSet = new Set(this.route);

    if (this.route.length > 1) {
      g.lineStyle(1.8, DUSK_COLORS.amberGlow, 0.92);
      const vMap = new Map(this.villagers.map(v => [v.id, v]));
      for (let i = 0; i < this.route.length - 1; i++) {
        const a = vMap.get(this.route[i]);
        const b = vMap.get(this.route[i + 1]);
        if (a && b) {
          g.lineBetween(mx + a.x * scaleX, my + a.y * scaleY, mx + b.x * scaleX, my + b.y * scaleY);
        }
      }
    }

    this.villagers.forEach(v => {
      const hx = mx + v.x * scaleX;
      const hy = my + v.y * scaleY;
      const inRoute = routeSet.has(v.id);
      const isExit = exitSet.has(v.id);
      const isSafe = safeSet.has(v.id);

      const color = v.isEliminated
        ? 0x475569
        : inRoute
          ? DUSK_COLORS.amberGlow
          : isExit || isSafe
            ? DUSK_COLORS.secondaryContainer
            : v.id === this.selectedVillagerId
              ? DUSK_COLORS.primaryLight
              : 0xd6d3d1;
      g.fillStyle(color, v.isEliminated ? 0.5 : 0.95);
      g.fillCircle(hx, hy, inRoute || v.id === this.selectedVillagerId ? 3.5 : 2.5);
    });

    if (this.headmanPos) {
      const hmx = mx + this.headmanPos.x * scaleX;
      const hmy = my + this.headmanPos.y * scaleY;
      g.fillStyle(0x10b981, 0.98);
      g.fillCircle(hmx, hmy, 4.4);
      g.lineStyle(1.6, 0xfef08a, 1);
      g.strokeCircle(hmx, hmy, 5.2);
    }

    const viewW = mb.w / this.worldZoom;
    const viewH = mb.h / this.worldZoom;
    const vx = mx + this.camX * scaleX;
    const vy = my + this.camY * scaleY;
    const vw = Math.min(miniW, viewW * scaleX);
    const vh = Math.min(miniH, viewH * scaleY);
    g.lineStyle(1.4, 0xfff1eb, 0.72);
    g.strokeRect(vx, vy, vw, vh);

    this.minimapPlayerDot.setPosition(
      mx + this.player.x * scaleX,
      my + this.player.y * scaleY
    );
  }

  renderMapControlsOverlay(width, height, pad) {
    // Bottom-Left Translucent Touch/Mouse D-Pad
    const padX = pad + 44;
    const padY = height - pad - 44;
    const padOuter = this.add.circle(padX, padY, 34, DUSK_COLORS.surfaceDark, 0.56)
      .setStrokeStyle(1.4, DUSK_COLORS.outline, 0.72)
      .setInteractive().setDepth(2050);
    this.add.circle(padX, padY, 12, DUSK_COLORS.surface, 0.78).setDepth(2051);
    this.add.text(padX, padY - 22, '▲', { fontSize: '9px', color: DUSK_CSS.muted }).setOrigin(0.5).setDepth(2051);
    this.add.text(padX, padY + 22, '▼', { fontSize: '9px', color: DUSK_CSS.muted }).setOrigin(0.5).setDepth(2051);
    this.add.text(padX - 22, padY, '◀', { fontSize: '9px', color: DUSK_CSS.muted }).setOrigin(0.5).setDepth(2051);
    this.add.text(padX + 22, padY, '▶', { fontSize: '9px', color: DUSK_CSS.muted }).setOrigin(0.5).setDepth(2051);

    const handlePad = (pointer) => {
      if (!pointer.isDown || this.isModalOpen) return;
      const dx = pointer.worldX - padX;
      const dy = pointer.worldY - padY;
      const len = Math.hypot(dx, dy);
      if (len > 4) this.movementSystem.setJoystickVector(dx / len, dy / len);
    };
    padOuter.on('pointerdown', handlePad);
    padOuter.on('pointermove', handlePad);
    padOuter.on('pointerup', () => this.movementSystem.setJoystickVector(0, 0));
    padOuter.on('pointerout', () => this.movementSystem.setJoystickVector(0, 0));

    // Bottom-Center Translucent Call-Out Pill & Contextual Kill Pill
    const actY = height - pad - 24;
    this.mapInspectBtn = createPolishedButton(
      this, width / 2, actY, 148, 36,
      '📣 CALL OUT [E]', 'primary',
      () => {
        if (!this.isModalOpen && !this.isAnimatingDispatch && this.nearbyEntity) {
          this.callAndInspectVillager(this.nearbyEntity);
        }
      }
    );
    this.mapInspectBtn.container.setDepth(2050).setAlpha(0.92);
    this.mapInspectBtn.setDisabled(true);
    this.mapInspectRect = { x: width / 2 - 74, y: actY - 18, w: 148, h: 36 };

    this.mapKillBtn = createPolishedButton(
      this, width / 2 + 80, actY, 142, 36,
      '💣 KILL [K]', 'danger',
      () => {
        if (this.isModalOpen || this.isAnimatingDispatch) return;
        const targetId = this.roundState.pendingAccuseId;
        if (targetId && this.nearbyEntity?.villagerData?.id === targetId) {
          this.executeMapKill(targetId);
        }
      }
    );
    this.mapKillBtn.container.setDepth(2050).setAlpha(0.96).setVisible(false);
    this.mapKillBtn.setDisabled(true);

    this.killTargetBanner = this.add.text(width / 2, actY - 34, '', {
      fontFamily: DUSK_FONTS.body,
      fontSize: '11.5px',
      fontWeight: 'bold',
      color: '#FEF08A',
      backgroundColor: '#3b1518',
      padding: { x: 10, y: 4 }
    }).setOrigin(0.5).setDepth(2052).setVisible(false).setInteractive({ useHandCursor: true });
    this.killTargetBanner.on('pointerdown', () => {
      if (this.isModalOpen || this.isAnimatingDispatch) return;
      SoundFX.playClick();
      this.clearKillTarget();
      this.showMapToast('Cancelled elimination target.');
    });

    if (width >= 760) {
      this.add.text(pad + 96, height - pad - 14, 'WASD/Arrows: Walk  •  Shift: Sprint  •  [E]: Call Out  •  +/- Wheel: Zoom', {
        fontFamily: DUSK_FONTS.body,
        fontSize: '11px',
        color: DUSK_CSS.onPrimaryContainer,
        backgroundColor: '#12161399',
        padding: { x: 8, y: 3 }
      }).setOrigin(0, 0.5).setDepth(2044);
    }

    this.renderZoomControls();

    this.input.keyboard.on('keydown', (event) => {
      if (this.isModalOpen || this.isAnimatingDispatch) return;
      if (event.key === '+' || event.key === '=') {
        this.setWorldZoom(this.worldZoom + 0.25);
      } else if (event.key === '-' || event.key === '_') {
        this.setWorldZoom(this.worldZoom - 0.25);
      } else if (event.key === '0') {
        this.setWorldZoom(this.defaultWorldZoom);
      } else if (event.key === 'k' || event.key === 'K') {
        const targetId = this.roundState.pendingAccuseId;
        if (targetId && this.nearbyEntity?.villagerData?.id === targetId) {
          this.executeMapKill(targetId);
        }
      }
    });
  }

  renderZoomControls() {
    const mr = this.minimapRect;
    const barW = 128;
    const barH = 28;
    const cx = mr.x + mr.w - barW / 2;
    const cy = mr.y + mr.h + 14 + barH / 2;
    this.zoomRect = { x: cx - barW / 2, y: cy - barH / 2, w: barW, h: barH };

    const pillBg = this.add.graphics().setDepth(2050);
    pillBg.fillStyle(DUSK_COLORS.surfaceDark, 0.78);
    pillBg.fillRoundedRect(cx - barW / 2, cy - barH / 2, barW, barH, 10);
    pillBg.lineStyle(1.2, DUSK_COLORS.outline, 0.85);
    pillBg.strokeRoundedRect(cx - barW / 2, cy - barH / 2, barW, barH, 10);

    this.zoomReadoutText = this.add.text(cx, cy, `${this.worldZoom.toFixed(1)}×`, {
      fontFamily: DUSK_FONTS.mono, fontSize: '11.5px', fontWeight: 'bold', color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(2052);

    const resetHit = this.add.rectangle(cx, cy, 48, barH - 4, 0x000000, 0)
      .setInteractive({ useHandCursor: true }).setDepth(2053);
    resetHit.on('pointerdown', () => {
      if (this.isModalOpen) return;
      SoundFX.playClick();
      this.setWorldZoom(this.defaultWorldZoom);
    });

    this.zoomStepButtons = [
      { key: 'out', symbol: '−', delta: -0.25, x: cx - 42 },
      { key: 'in', symbol: '+', delta: 0.25, x: cx + 42 }
    ].map(cfg => {
      const btnBg = this.add.rectangle(cfg.x, cy, 30, barH - 6, DUSK_COLORS.surface, 0.82)
        .setStrokeStyle(1, DUSK_COLORS.outline, 0.8)
        .setInteractive({ useHandCursor: true })
        .setDepth(2051);
      const btnTxt = this.add.text(cfg.x, cy - 0.5, cfg.symbol, {
        fontFamily: DUSK_FONTS.body, fontSize: '15px', fontWeight: 'bold', color: DUSK_CSS.onPrimary
      }).setOrigin(0.5).setDepth(2052);

      btnBg.on('pointerover', () => { if (!this.isModalOpen) btnBg.setFillStyle(DUSK_COLORS.primaryContainer, 0.9); });
      btnBg.on('pointerout', () => btnBg.setFillStyle(DUSK_COLORS.surface, 0.82));
      btnBg.on('pointerdown', () => {
        if (this.isModalOpen) return;
        SoundFX.playClick();
        this.setWorldZoom(this.worldZoom + cfg.delta);
      });
      return { ...cfg, btnBg, btnTxt };
    });

    this.updateZoomControlsUI();
  }

  updateZoomControlsUI() {
    if (this.zoomReadoutText) {
      this.zoomReadoutText.setText(`${this.worldZoom.toFixed(1)}×`);
    }
    if (!this.zoomStepButtons) return;
    const atMin = this.worldZoom <= this.minWorldZoom + 0.01;
    const atMax = this.worldZoom >= this.maxWorldZoom - 0.01;
    this.zoomStepButtons.forEach(btn => {
      const disabled = btn.key === 'out' ? atMin : atMax;
      btn.btnBg.setAlpha(disabled ? 0.4 : 1);
      btn.btnTxt.setAlpha(disabled ? 0.45 : 1);
    });
  }

  /**
   * Bottom-Right Translucent Context Inspector Card:
   * Only expands when a villager is inspected (keeps screen wide open while walking!).
   */
  renderFloatingInspector(width, height, pad) {
    const dw = Math.min(340, Math.max(270, width - pad * 2));
    const dh = 268;
    const dx = width - pad - dw;
    const dy = height - pad - dh;

    this.inspectorContainer = this.add.container(0, 0).setDepth(2060);

    const glass = this.add.graphics();
    glass.fillStyle(DUSK_COLORS.surfaceDark, 0.82);
    glass.fillRoundedRect(dx, dy, dw, dh, 14);
    glass.lineStyle(1.4, DUSK_COLORS.outline, 0.88);
    glass.strokeRoundedRect(dx, dy, dw, dh, 14);

    // Block clicks from passing through onto map
    const blocker = this.add.rectangle(dx + dw / 2, dy + dh / 2, dw, dh, 0x000000, 0).setInteractive();

    const closeBtn = this.add.text(dx + dw - 14, dy + 14, '✕', {
      fontFamily: DUSK_FONTS.body, fontSize: '14px', fontWeight: 'bold', color: DUSK_CSS.muted
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => {
      SoundFX.playClick();
      this.selectedVillagerId = null;
      this.roundState.selectedVillagerId = null;
      this.refreshMapAndDossier();
    });

    const avBox = 52;
    const avBg = this.add.graphics();
    avBg.fillStyle(DUSK_COLORS.surface, 0.9);
    avBg.fillRoundedRect(dx + 12, dy + 12, avBox, avBox, 10);
    avBg.lineStyle(1.2, DUSK_COLORS.primaryLight, 0.9);
    avBg.strokeRoundedRect(dx + 12, dy + 12, avBox, avBox, 10);

    this.dossierAvatarSize = 46;
    this.dossierAvatar = this.add.image(dx + 12 + avBox / 2, dy + 12 + avBox / 2, 'player_hero_down');

    const tx = dx + 12 + avBox + 10;
    this.dossierBadgePos = { x: tx, y: dy + 12 };
    this.dossierBadgeGfx = this.add.graphics();
    this.dossierBadgeText = this.add.text(tx + 58, dy + 21, '', {
      fontFamily: DUSK_FONTS.body, fontSize: '9.5px', fontWeight: 'bold', color: DUSK_CSS.onPrimary
    }).setOrigin(0.5);

    this.dossierName = this.add.text(tx, dy + 33, '', {
      fontFamily: DUSK_FONTS.display, fontSize: '16px', fontWeight: 'bold', color: DUSK_CSS.primaryLight
    });
    this.dossierRole = this.add.text(tx, dy + 52, '', {
      fontFamily: DUSK_FONTS.body, fontSize: '10.5px', color: DUSK_CSS.onPrimaryContainer
    });

    this.dossierTrait = this.add.text(dx + 12, dy + 72, '', {
      fontFamily: DUSK_FONTS.body, fontSize: '11px', color: DUSK_CSS.onPrimaryContainer, wordWrap: { width: dw - 24 }
    });

    this.connHeader = this.add.text(dx + 12, dy + 106, 'Suggested Forward Links:', {
      fontFamily: DUSK_FONTS.body, fontSize: '10.5px', fontWeight: 'bold', color: DUSK_CSS.primaryLight
    });

    this.inspectorContainer.add([
      glass, blocker, closeBtn, avBg, this.dossierAvatar,
      this.dossierBadgeGfx, this.dossierBadgeText,
      this.dossierName, this.dossierRole, this.dossierTrait, this.connHeader
    ]);

    const btnY = dy + dh - 24;
    const bw = Math.floor((dw - 30) / 2);
    this.addHopBtn = createPolishedButton(this, dx + 12 + bw / 2, btnY, bw, 32, '+ ADD TO ROUTE', 'primary', () => {
      if (this.isModalOpen || !this.selectedVillagerId) return;
      if (this.route.length > 0 && this.route[this.route.length - 1] === this.selectedVillagerId) {
        this.undoLastHop();
      } else {
        this.addVillagerToRoute(this.selectedVillagerId);
      }
    });
    this.inspAccuseBtn = createPolishedButton(this, dx + dw - 12 - bw / 2, btnY, bw, 32, '⚖️ CLUES / KILL', 'secondary', () => {
      if (!this.isModalOpen) this.handleInspectorAccuseOrClues();
    });
    this.inspectorContainer.add([this.addHopBtn.container, this.inspAccuseBtn.container]);

    this.connectionRowsGroup = [];
    this.inspectorCoords = { dx, dy, dw, dh, connListY: dy + 136, maxConnRows: 2 };

    // Collapsed floating hint chip when no villager is selected
    const isClassicMode = this.roundState.routeMode === TRANSMISSION_MODES.N_MINUS_1;
    this.patrolHintBtn = createPolishedButton(
      this, width - pad - 102, height - pad - 24, 204, 34,
      isClassicMode ? '📍 PING NEXT SUGGESTION' : '★ PING GREEN EXITS', 'secondary',
      () => {
        if (this.isModalOpen || this.isAnimatingDispatch) return;
        const exitId = (this.roundState.receiverAcceptsFrom || [])[0];
        const target = isClassicMode
          ? (this.villagers.find(v => !v.isEliminated && !this.route.includes(v.id)) || this.villagers.find(v => !v.isEliminated))
          : (this.villagers.find(v => v.id === exitId && !v.isEliminated) || this.villagers.find(v => !v.isEliminated));
        if (target) {
          this.pingHouseBeacon(target);
          this.showMapToast(`Pinged ${target.name}'s cottage on corner map — walk road & press [E]!`);
        }
      }
    );
    this.patrolHintBtn.container.setDepth(2050).setAlpha(0.86);
  }

  showMapToast(msg, durationMs = 2600) {
    const mb = this.mapBounds;
    const ty = mb.h - 76;
    this.mapToastText.setText(msg).setPosition(mb.w / 2, ty).setVisible(true);
    const tw = Math.min(mb.w - 120, this.mapToastText.width + 28);
    this.mapToastBg.clear();
    this.mapToastBg.fillStyle(DUSK_COLORS.surfaceDark, 0.88);
    this.mapToastBg.fillRoundedRect(mb.w / 2 - tw / 2, ty - 14, tw, 28, 10);
    this.mapToastBg.lineStyle(1, DUSK_COLORS.primaryLight, 0.9);
    this.mapToastBg.strokeRoundedRect(mb.w / 2 - tw / 2, ty - 14, tw, 28, 10);
    this.mapToastBg.setVisible(true);

    if (this.toastTimer) this.toastTimer.remove();
    this.toastTimer = this.time.delayedCall(durationMs, () => {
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
    if (this.waterSystem) this.waterSystem.update(time, delta);
    if (!this.player || !this.movementSystem) return;

    const mb = this.mapBounds;
    const wb = this.worldBounds;

    this.animalEntities.forEach(ae => ae.update(time, delta, this.player));
    this.ambientWorkers.forEach(aw => aw.update(time, delta));

    let closestEntity = null;
    let minDistance = 76;
    this.villagerEntities.forEach(ve => {
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, ve.roadX, ve.roadY);
      if (dist < minDistance) {
        minDistance = dist;
        closestEntity = ve;
      }
    });

    this.nearbyEntity = closestEntity;

    const exitSet = new Set(this.roundState.receiverAcceptsFrom || []);
    const safeSet = new Set(this.roundState.safeVillagerIds || []);
    const vById = new Map(this.villagers.map(v => [v.id, v]));
    const validNextSet = new Set();
    if (this.route.length > 0) {
      const cap = this.roundState.routeMode === TRANSMISSION_MODES.N_MINUS_1
        ? getRequiredHopCount(this.villagers)
        : this.villagers.length;
      if (this.route.length < cap) {
        const lastV = vById.get(this.route[this.route.length - 1]);
        (lastV?.suggests || []).forEach(tid => {
          const target = vById.get(tid);
          if (target && !target.isEliminated && !this.route.includes(tid)) {
            validNextSet.add(tid);
          }
        });
      }
    }

    if (this.headmanSprite && this.headmanShadow) {
      const routeCheck = validateTransmissionRoute(this.villagers, this.route, {
        routeMode: this.roundState.routeMode,
        receiverAcceptsFrom: this.roundState.receiverAcceptsFrom,
        minHops: this.roundState.minHops
      });
      this.headmanSprite.setFlipX(getSpriteFlipForFacing(this.headmanTexKey, this.player ? this.player.x < this.headmanPos.x : true));
      const hmAnim = `${this.headmanTexKey || 'charanim_village_head'}_${routeCheck.valid ? 'talk' : 'idle'}`;
      if (this.anims.exists(hmAnim) && this.headmanSprite.anims?.currentAnim?.key !== hmAnim) {
        this.headmanSprite.anims.play(hmAnim);
      }
      if (this.headmanGlow) {
        const pulse = 0.92 + Math.sin(time * 0.006) * 0.14;
        this.headmanGlow.setScale(routeCheck.valid ? pulse * 1.25 : pulse);
        this.headmanGlow.setFillStyle(0x10b981, routeCheck.valid ? 0.36 : 0.16);
      }
    }

    this.villagerEntities.forEach(ve => {
      const id = ve.villagerData.id;
      const isNear = Boolean(closestEntity && closestEntity === ve);
      const hopIdx = this.route.indexOf(id);
      ve.update(time, delta, this.player, isNear, this.inspectedIds.has(id), ve.villagerData.isEliminated, {
        isExit: exitSet.has(id),
        isSafe: safeSet.has(id),
        isValidNext: validNextSet.has(id),
        isEliminated: ve.villagerData.isEliminated,
        hopNumber: hopIdx >= 0 ? hopIdx + 1 : 0
      });
    });

    if (this.isModalOpen || this.isAnimatingDispatch) {
      this.player.stop();
      this.talkPrompt.setVisible(false);
      this.mapInspectBtn.setDisabled(true);
      this.worldContainer.sort('depth');
      return;
    }

    this.movementSystem.update(delta, wb);
    this.saveNormalizedPlayerPos();

    const viewW = mb.w / this.worldZoom;
    const viewH = mb.h / this.worldZoom;
    const targetCamX = Phaser.Math.Clamp(this.player.x - viewW / 2, 0, Math.max(0, wb.w - viewW));
    const targetCamY = Phaser.Math.Clamp(this.player.y - viewH / 2, 0, Math.max(0, wb.h - viewH));
    const followLerp = 1 - Math.exp(-9 * Math.min(delta, 50) / 1000);
    this.camX += (targetCamX - this.camX) * followLerp;
    this.camY += (targetCamY - this.camY) * followLerp;
    this.worldContainer.setPosition(mb.x - this.camX * this.worldZoom, mb.y - this.camY * this.worldZoom);

    this.worldContainer.sort('depth');
    this.updateMinimap();

    const targetKillId = this.roundState.pendingAccuseId;
    const isAtKillTarget = Boolean(targetKillId && closestEntity?.villagerData?.id === targetKillId);

    if (closestEntity) {
      const vName = closestEntity.villagerData.name;
      this.talkPrompt.setVisible(true);

      if (isAtKillTarget) {
        this.talkPrompt.updateAt(this.player.x, this.player.y, `[E] CALL OUT  •  [K] 💣 KILL ${vName.toUpperCase()}`);
      }

      if (closestEntity.state === 'coming_out') {
        if (!isAtKillTarget) this.talkPrompt.updateAt(this.player.x, this.player.y, `${vName} is coming out...`);
        this.mapInspectBtn.setLabel('⏳ COMING...');
        this.mapInspectBtn.setDisabled(true);
      } else if (closestEntity.state === 'outside') {
        if (!isAtKillTarget) this.talkPrompt.updateAt(this.player.x, this.player.y, `[E] INSPECT ${vName.toUpperCase()}`);
        this.mapInspectBtn.setLabel('💬 INSPECT');
        this.mapInspectBtn.setDisabled(false);
      } else {
        if (!isAtKillTarget) this.talkPrompt.updateAt(this.player.x, this.player.y, `[E] CALL ${vName.toUpperCase()} OUT`);
        this.mapInspectBtn.setLabel('📣 CALL OUT [E]');
        this.mapInspectBtn.setDisabled(false);
      }

      if (this.movementSystem.isInteractJustPressed()) {
        this.callAndInspectVillager(closestEntity);
      }
    } else {
      this.talkPrompt.setVisible(false);
      this.mapInspectBtn.setLabel('📣 CALL OUT [E]');
      this.mapInspectBtn.setDisabled(true);
    }

    if (this.mapKillBtn) {
      if (targetKillId) {
        this.mapKillBtn.container.setVisible(true);
        if (isAtKillTarget) {
          this.mapKillBtn.setLabel('💣 KILL [K]');
          this.mapKillBtn.setDisabled(false);
        } else {
          this.mapKillBtn.setLabel('🎯 GO TO HOME');
          this.mapKillBtn.setDisabled(true);
        }
      } else {
        this.mapKillBtn.container.setVisible(false);
      }
    }
  }

  callAndInspectVillager(villagerEntity, autoLinkRoute = false) {
    if (!villagerEntity) return;
    SoundFX.playDoorKnock();
    villagerEntity.callOut(() => {
      this.inspectVillager(villagerEntity.villagerData);
      if (autoLinkRoute) {
        this.handleVillagerRouteClick(villagerEntity.villagerData);
      }
    });
  }

  inspectVillager(villager) {
    SoundFX.playTalk();
    this.selectedVillagerId = villager.id;
    this.inspectedIds.add(villager.id);
    this.roundState.selectedVillagerId = villager.id;
    this.refreshMapAndDossier();
  }

  handleVillagerRouteClick(v) {
    if (!v) return;
    SoundFX.playClick();
    this.selectedVillagerId = v.id;
    this.inspectedIds.add(v.id);
    this.roundState.selectedVillagerId = v.id;

    if (v.isEliminated) {
      SoundFX.playError();
      this.showMapToast(`${v.name} has already been eliminated.`);
      this.refreshMapAndDossier();
      return;
    }

    // Clicking the last hop in the route pops/undoes it (same 1-by-1 flow as ref_repo)
    if (this.route.length > 0 && this.route[this.route.length - 1] === v.id) {
      this.route.pop();
      this.roundState.activeRoute = [...this.route];
      this.refreshMapAndDossier();
      this.showMapToast(`Removed ${v.name} from route.`);
      return;
    }

    this.addVillagerToRoute(v.id, true);
  }

  addVillagerToRoute(villagerId, skipSound = false) {
    const v = this.villagers.find(item => item.id === villagerId);
    const vMap = new Map(this.villagers.map(item => [item.id, item]));
    if (!v || v.isEliminated) {
      SoundFX.playError();
      this.showMapToast('That villager has already been eliminated!');
      return;
    }
    if (this.route.includes(villagerId)) {
      if (!skipSound) SoundFX.playClick();
      this.showMapToast(`${v.name} is already Hop #${this.route.indexOf(villagerId) + 1} (click last hop to undo).`);
      this.refreshMapAndDossier();
      return;
    }

    if (this.route.length > 0) {
      const lastId = this.route[this.route.length - 1];
      const lastV = vMap.get(lastId);
      if (lastV && !lastV.suggests.includes(villagerId)) {
        SoundFX.playError();
        const validNames = (lastV.suggests || [])
          .map(tid => vMap.get(tid))
          .filter(t => t && !t.isEliminated && !this.route.includes(t.id))
          .map(t => t.name);
        const hint = validNames.length > 0 ? `Next valid: ${validNames.join(', ')}` : 'Click last hop to undo!';
        this.showMapToast(`${lastV.name} cannot link to ${v.name}. ${hint}`);
        this.refreshMapAndDossier();
        return;
      }

      if (this.roundState.routeMode === TRANSMISSION_MODES.N_MINUS_1) {
        const required = getRequiredHopCount(this.villagers);
        if (this.route.length >= required) {
          SoundFX.playError();
          this.showMapToast(`Route already reached ${required} hops — click 👑 Headman or 🚀 Dispatch!`);
          this.refreshMapAndDossier();
          return;
        }
      }
    }

    if (!skipSound) SoundFX.playRouteLink();
    this.route.push(villagerId);
    this.roundState.activeRoute = [...this.route];
    this.selectedVillagerId = villagerId;
    this.roundState.selectedVillagerId = villagerId;
    this.refreshMapAndDossier();

    const check = validateTransmissionRoute(this.villagers, this.route, {
      routeMode: this.roundState.routeMode,
      receiverAcceptsFrom: this.roundState.receiverAcceptsFrom,
      minHops: this.roundState.minHops
    });
    if (check.valid) {
      this.showMapToast('✓ Route reaches Village Headman! Click 👑 Headman or 🚀 Dispatch.');
    } else if (this.route.length === 1) {
      this.showMapToast(`Started with ${v.name} — click a cyan (➔) neighbor next!`);
    }
  }

  autoCompleteRoute() {
    const startId = this.route.length > 0
      ? null
      : (this.selectedVillagerId && !this.villagers.find(v => v.id === this.selectedVillagerId)?.isEliminated
        ? this.selectedVillagerId
        : this.villagers.find(v => !v.isEliminated)?.id);

    let built = null;
    if (this.route.length > 0 && this.roundState.routeMode === TRANSMISSION_MODES.MIN_HOPS_EXIT) {
      built = extendRouteToExit(
        this.villagers,
        this.route,
        this.roundState.receiverAcceptsFrom,
        this.roundState.minHops
      );
    } else if (startId) {
      built = buildRouteFromStarter(this.villagers, startId, {
        routeMode: this.roundState.routeMode,
        receiverAcceptsFrom: this.roundState.receiverAcceptsFrom,
        minHops: this.roundState.minHops
      });
    }

    if (!built || !built.route) {
      SoundFX.playError();
      this.showMapToast('No valid exit path from current hop. Try Undo/Clear or inspect another starter.');
      return;
    }

    SoundFX.playSuccess();
    this.route = [...built.route];
    this.roundState.activeRoute = [...this.route];
    this.refreshMapAndDossier();
    this.showMapToast(`Auto-built ${this.route.length}-hop route — click 🚀 Dispatch when ready!`);
  }

  undoLastHop() {
    if (this.route.length === 0) return;
    SoundFX.playClick();
    this.route.pop();
    this.roundState.activeRoute = [...this.route];
    this.refreshMapAndDossier();
  }

  clearRoute() {
    if (this.route.length === 0) return;
    SoundFX.playClick();
    this.route = [];
    this.roundState.activeRoute = [];
    this.refreshMapAndDossier();
  }

  executeDispatch() {
    if (this.isAnimatingDispatch) return;
    const state = this.roundState;
    if (state.sendsLeft <= 0) {
      SoundFX.playError();
      this.showMapToast('No sends remaining! Click ⚔️ Kill Villain or ⚖️ Accuse to banish the traitor.');
      return;
    }

    const check = validateTransmissionRoute(this.villagers, this.route, {
      routeMode: state.routeMode,
      receiverAcceptsFrom: state.receiverAcceptsFrom,
      minHops: state.minHops
    });
    if (!check.valid) {
      SoundFX.playError();
      this.showMapToast(check.reason);
      return;
    }

    const tx = transmitMessage(this.villagers, this.route, state.currentMessage, state.villainId, {
      routeMode: state.routeMode,
      receiverAcceptsFrom: state.receiverAcceptsFrom,
      minHops: state.minHops
    });

    state.sendsLeft = Math.max(0, state.sendsLeft - 1);
    const byId = new Map(this.villagers.map(v => [v.id, v]));
    const sendNumber = (state.clueHistory?.length || 0) + 1;

    state.clueHistory.unshift({
      sendNumber,
      route: [...tx.route],
      routeNames: tx.route.map(id => byId.get(id)?.name || id),
      skippedVillagerIds: [...tx.skippedVillagerIds],
      skippedNames: tx.skippedVillagerIds.map(id => byId.get(id)?.name || id),
      originalMessage: tx.originalMessage,
      receivedMessage: tx.arrivedMessage,
      corrupted: tx.corrupted,
      hitVillain: tx.hitVillain
    });

    state.lastDispatch = { ...tx, processed: false, sendNumber };
    state.simulationResult = tx;
    this.saveNormalizedPlayerPos();
    SoundFX.playSend();
    this.animateDispatchAlongMap(state.lastDispatch);
  }

  animateDispatchAlongMap(tx) {
    const mb = this.mapBounds;
    const wb = this.worldBounds;
    this.isAnimatingDispatch = true;
    this.hudButtons.dispatch.setDisabled(true);
    this.hudButtons.undo.setDisabled(true);
    this.hudButtons.clear.setDisabled(true);
    this.hudButtons.auto.setDisabled(true);

    const startX = this.player ? this.player.x : wb.w * 0.16;
    const startY = this.player ? this.player.y - 20 : wb.h * 0.545;

    const carrierGlow = this.add.circle(0, 0, 15, DUSK_COLORS.amberGlow, 0.36)
      .setStrokeStyle(2, DUSK_COLORS.primaryLight, 0.95);
    const carrierIcon = this.add.text(0, 0, '✉️', { fontSize: '18px' }).setOrigin(0.5);
    const carrier = this.add.container(startX, startY, [carrierGlow, carrierIcon]).setDepth(3150);
    this.worldContainer.add(carrier);

    const legs = (tx.transmissionLogs || []).map(log => {
      const ve = this.villagerEntities.find(e => e.villagerData.id === log.villagerId);
      const v = this.villagers.find(item => item.id === log.villagerId);
      return {
        x: ve ? ve.x : (v?.x || startX),
        y: (ve ? ve.y : (v?.y || startY)) - 18,
        log,
        isHeadman: false
      };
    });

    if (this.headmanPos) {
      legs.push({
        x: this.headmanPos.x,
        y: this.headmanPos.y - 26,
        log: null,
        isHeadman: true
      });
    }

    const pulseRing = (x, y, color) => {
      const ring = this.add.circle(x, y, 16, color, 0.42)
        .setStrokeStyle(2.2, color, 0.95)
        .setDepth(3140);
      this.worldContainer.add(ring);
      this.tweens.add({
        targets: ring,
        scaleX: 2.3,
        scaleY: 2.3,
        alpha: 0,
        duration: 550,
        onComplete: () => ring.destroy()
      });
    };

    const runLeg = (idx) => {
      if (idx >= legs.length) {
        carrier.destroy();
        const st = this.roundState;
        const res = resolveDispatchOutcome(st, tx);
        this.isAnimatingDispatch = false;
        this.route = [];
        st.activeRoute = [];
        this.hudButtons.auto.setDisabled(false);
        this.refreshMapAndDossier();

        if (res.outcome === 'won') {
          if (this.headmanPos) {
            pulseRing(this.headmanPos.x, this.headmanPos.y - 16, 0x34d399);
            this.showHeadmanReactionBubble('Got your message! ✓', '#dcfce7', '#064e3b');
          }
          SoundFX.playVictory();
          this.showDispatchResultModal(tx, res);
        } else if (res.outcome === 'lost') {
          if (this.headmanPos) {
            pulseRing(this.headmanPos.x, this.headmanPos.y - 16, DUSK_COLORS.tertiary);
            this.showHeadmanReactionBubble('Wait... what?!', '#fee2e2', '#7f1d1d');
          }
          SoundFX.playError();
          this.cameras.main.shake(260, 0.006);
          this.showDispatchResultModal(tx, res);
        } else if (res.outcome === 'corrupted_continue') {
          if (this.headmanPos) {
            pulseRing(this.headmanPos.x, this.headmanPos.y - 16, DUSK_COLORS.tertiary);
            this.showHeadmanReactionBubble('Wait... what?!', '#fee2e2', '#7f1d1d');
          }
          SoundFX.playError();
          this.cameras.main.shake(220, 0.005);
          this.showDispatchResultModal(tx, res);
        } else if (res.outcome === 'clean_continue') {
          if (this.headmanPos) {
            pulseRing(this.headmanPos.x, this.headmanPos.y - 16, 0x34d399);
            this.showHeadmanReactionBubble('Got your message! ✓', '#dcfce7', '#064e3b');
          }
          SoundFX.playVictory();
          this.showDispatchResultModal(tx, res);
        }
        return;
      }

      const leg = legs[idx];
      const dist = Phaser.Math.Distance.Between(carrier.x, carrier.y, leg.x, leg.y);
      const duration = Phaser.Math.Clamp(Math.round(dist * 1.45), 380, 780);

      this.tweens.add({
        targets: carrier,
        x: leg.x,
        y: leg.y,
        duration,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          const viewW = mb.w / this.worldZoom;
          const viewH = mb.h / this.worldZoom;
          const txCam = Phaser.Math.Clamp(carrier.x - viewW / 2, 0, Math.max(0, wb.w - viewW));
          const tyCam = Phaser.Math.Clamp(carrier.y - viewH / 2, 0, Math.max(0, wb.h - viewH));
          this.camX += (txCam - this.camX) * 0.14;
          this.camY += (tyCam - this.camY) * 0.14;
          this.worldContainer.setPosition(mb.x - this.camX * this.worldZoom, mb.y - this.camY * this.worldZoom);
          this.updateMinimap();
        },
        onComplete: () => {
          if (!leg.isHeadman && leg.log) {
            pulseRing(leg.x, leg.y, DUSK_COLORS.amberGlow);
            const txt = leg.log.forwardedText || '';
            const clipped = txt.length > 36 ? txt.slice(0, 34) + '…' : txt;
            this.showMapToast(`✉️ Hop ${leg.log.step}/${tx.transmissionLogs.length} • ${leg.log.villagerName}: "${clipped}"`, 1500);
            this.time.delayedCall(260, () => runLeg(idx + 1));
          } else {
            runLeg(idx + 1);
          }
        }
      });
    };

    runLeg(0);
  }

  showHeadmanReactionBubble(text, color = '#dcfce7', bgColor = '#064e3b') {
    if (!this.headmanPos) return;
    const bx = this.headmanPos.x - 8;
    const by = this.headmanPos.y - 54;
    const bubble = this.add.text(bx, by, text, {
      fontFamily: DUSK_FONTS.body,
      fontSize: '12px',
      fontWeight: 'bold',
      color,
      backgroundColor: bgColor,
      padding: { x: 8, y: 4 }
    }).setOrigin(0.5).setScale(0.6).setDepth(3200);
    this.worldContainer.add(bubble);

    this.tweens.add({
      targets: bubble,
      scale: 1,
      y: by - 14,
      duration: 240,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.time.delayedCall(2100, () => {
          if (!bubble?.scene) return;
          this.tweens.add({
            targets: bubble,
            alpha: 0,
            duration: 280,
            onComplete: () => bubble.destroy()
          });
        });
      }
    });
  }

  showDispatchResultModal(tx, res) {
    const { width, height } = getViewportSize(this);
    const st = this.roundState;
    this.isModalOpen = true;

    const isSuccess = tx.arrivedMessage === tx.originalMessage && !tx.corrupted;
    const isTerminal = res.outcome === 'won' || res.outcome === 'lost';
    const accent = isSuccess ? DUSK_COLORS.secondary : DUSK_COLORS.tertiary;
    const titleCol = isSuccess ? DUSK_CSS.sageMint : DUSK_CSS.crimsonWash;
    const { headerBottom } = getResponsiveMetrics(width, height);
    const modalW = Math.min(580, width - 32);
    const modalH = Math.min(342, height - headerBottom - 24);
    const mx = width / 2 - modalW / 2;
    const my = Math.max(headerBottom + 8, Math.round((height - modalH) / 2));

    const overlay = this.add.rectangle(width / 2, height / 2, width, height, DUSK_COLORS.bgDuskTop, 0.78)
      .setInteractive().setDepth(10000);
    const panel = drawRoundedPanel(this, mx, my, modalW, modalH, {
      radius: 18,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.97,
      strokeColor: accent,
      strokeWidth: 2.2,
      depth: 10001
    });

    const headline = isSuccess
      ? `✓ EXACT MATCH — DISPATCH SUCCEEDED! (+${res.pts || 0} PTS)`
      : `✗ MESSAGE MISMATCH — DISPATCH FAILED! (−1 ❤️)`;

    const title = this.add.text(width / 2, my + 34, headline, {
      fontFamily: DUSK_FONTS.display,
      fontSize: modalW < 460 ? '15px' : '19px',
      fontWeight: 'bold',
      color: titleCol,
      align: 'center',
      wordWrap: { width: modalW - 40 }
    }).setOrigin(0.5).setDepth(10002);

    const byId = new Map(this.villagers.map(v => [v.id, v]));
    const routeNames = (tx.route || []).map(id => byId.get(id)?.name || id).join(' → ');
    const pathTxt = this.add.text(width / 2, my + 66, `Path: Dispatcher → ${routeNames} → 👑 Headman`, {
      fontFamily: DUSK_FONTS.body,
      fontSize: '11.5px',
      color: DUSK_CSS.onPrimaryContainer,
      align: 'center',
      wordWrap: { width: modalW - 44 }
    }).setOrigin(0.5).setDepth(10002);

    const boxW = modalW - 44;
    const sentBox = drawRoundedPanel(this, mx + 22, my + 88, boxW, 56, {
      radius: 10, fillColor: DUSK_COLORS.surfaceDark, strokeColor: DUSK_COLORS.outline, strokeWidth: 1, shadow: false, depth: 10002
    });
    const sentLbl = this.add.text(mx + 34, my + 98, 'ENGINE GENERATED MESSAGE:', {
      fontFamily: DUSK_FONTS.body, fontSize: '9.5px', fontWeight: 'bold', color: DUSK_CSS.primaryLight
    }).setDepth(10003);
    const sentVal = this.add.text(mx + 34, my + 115, `"${tx.originalMessage}"`, {
      fontFamily: DUSK_FONTS.mono, fontSize: '12px', color: DUSK_CSS.sageMint, wordWrap: { width: boxW - 24 }
    }).setDepth(10003);

    const recvBox = drawRoundedPanel(this, mx + 22, my + 152, boxW, 62, {
      radius: 10, fillColor: DUSK_COLORS.surfaceDark, strokeColor: accent, strokeWidth: 1.5, shadow: false, depth: 10002
    });
    const recvLbl = this.add.text(mx + 34, my + 162, `HEADMAN RECEIVED MESSAGE (${isSuccess ? 'MATCH ✓' : 'ALTERED ✗'}):`, {
      fontFamily: DUSK_FONTS.body, fontSize: '9.5px', fontWeight: 'bold', color: titleCol
    }).setDepth(10003);
    const recvVal = this.add.text(mx + 34, my + 179, `"${tx.arrivedMessage}"`, {
      fontFamily: DUSK_FONTS.mono, fontSize: '12px', color: titleCol, wordWrap: { width: boxW - 24 }
    }).setDepth(10003);

    const diffOrNote = isSuccess
      ? `Generated message & Headman's received message match identically!\n${st.cleanDeliveries}/${st.targetCleanDeliveries} clean dispatches completed — route villagers verified SAFE ✓.`
      : res.outOfSends
        ? `${describeTextDiff(tx.originalMessage, tx.arrivedMessage)}\nAll dispatches spent! Investigate clues and eliminate the Villain (${st.lives}/${st.maxLives} ❤️ left).`
        : `Messages do NOT match — Villain inside selected path altered it!\n${describeTextDiff(tx.originalMessage, tx.arrivedMessage)} • Lives left: ${'❤️'.repeat(Math.max(0, st.lives))} (${st.lives}/${st.maxLives})`;

    const noteTxt = this.add.text(width / 2, my + 246, diffOrNote, {
      fontFamily: DUSK_FONTS.body,
      fontSize: '12px',
      fontWeight: 'bold',
      color: isSuccess ? DUSK_CSS.sageMint : DUSK_CSS.primaryLight,
      align: 'center',
      wordWrap: { width: modalW - 44 }
    }).setOrigin(0.5).setDepth(10002);

    const els = [overlay, panel, title, pathTxt, sentBox, sentLbl, sentVal, recvBox, recvLbl, recvVal, noteTxt];
    const btns = [];
    let autoTimer = null;

    const cleanup = () => {
      if (autoTimer) autoTimer.remove();
      els.forEach(el => el?.scene && el.destroy());
      btns.forEach(b => b?.container?.scene && b.container.destroy());
      this.isModalOpen = false;
    };

    const btnY = my + modalH - 36;
    if (isTerminal) {
      const doneBtn = createPolishedButton(
        this, width / 2, btnY, Math.min(280, boxW), 40,
        res.outcome === 'won' ? '🏆 VIEW CHAPTER VICTORY ▶' : '💀 VIEW RESULT SUMMARY ▶',
        res.outcome === 'won' ? 'primary' : 'danger',
        () => {
          cleanup();
          this.saveNormalizedPlayerPos();
          this.scene.start('ResultScene', st);
        }
      );
      doneBtn.container.setDepth(10002);
      btns.push(doneBtn);

      autoTimer = this.time.delayedCall(2200, () => {
        if (!this.scene.isActive()) return;
        cleanup();
        this.saveNormalizedPlayerPos();
        this.scene.start('ResultScene', st);
      });
    } else if (res.outcome === 'corrupted_continue') {
      const halfW = Math.min(240, Math.floor((boxW - 14) / 2));
      const invBtn = createPolishedButton(this, mx + 22 + halfW / 2, btnY, halfW, 38, '⚖️ INVESTIGATE CLUE', 'secondary', () => {
        cleanup();
        this.goToInvestigationScene();
      });
      const retryBtn = createPolishedButton(this, mx + modalW - 22 - halfW / 2, btnY, halfW, 38, '↺ RETRY PATH ON MAP', 'primary', () => {
        cleanup();
      });
      invBtn.container.setDepth(10002);
      retryBtn.container.setDepth(10002);
      btns.push(invBtn, retryBtn);
    } else {
      const contBtn = createPolishedButton(this, width / 2, btnY, Math.min(260, boxW), 40, 'CONTINUE ON MAP ▶', 'primary', () => {
        cleanup();
      });
      contBtn.container.setDepth(10002);
      btns.push(contBtn);
    }
  }

  refreshMapAndDossier() {
    this.drawNetworkEdges();
    this.spawnRouteSparks();
    this.updateDossier();
    this.updateMinimap();
    this.header.updateStats();
  }

  drawNetworkEdges() {
    this.edgeGraphics.clear();
    const vMap = new Map(this.villagers.map(v => [v.id, v]));

    const drawArrow = (from, to, color, alpha, lineWidth) => {
      this.edgeGraphics.lineStyle(lineWidth, color, alpha);
      this.edgeGraphics.lineBetween(from.x, from.y, to.x, to.y);

      const mx = (from.x + to.x) / 2;
      const my = (from.y + to.y) / 2;
      const angle = Math.atan2(to.y - from.y, to.x - from.x);
      const size = lineWidth > 2.5 ? 8 : 5.5;
      this.edgeGraphics.fillStyle(color, alpha);
      this.edgeGraphics.fillTriangle(
        mx + Math.cos(angle) * size, my + Math.sin(angle) * size,
        mx + Math.cos(angle + 2.45) * size, my + Math.sin(angle + 2.45) * size,
        mx + Math.cos(angle - 2.45) * size, my + Math.sin(angle - 2.45) * size
      );
    };

    const focusId = this.route.length > 0 ? this.route[this.route.length - 1] : this.selectedVillagerId;

    this.villagers.forEach(v => {
      if (v.isEliminated) return;
      (v.suggests || []).forEach(tid => {
        const to = vMap.get(tid);
        if (!to || to.isEliminated) return;
        const isFocus = focusId && v.id === focusId;
        drawArrow(v, to, isFocus ? DUSK_COLORS.secondaryContainer : DUSK_COLORS.secondary, isFocus ? 0.65 : 0.16, isFocus ? 2.4 : 1.4);
      });
    });

    for (let i = 0; i < this.route.length - 1; i++) {
      const a = vMap.get(this.route[i]);
      const b = vMap.get(this.route[i + 1]);
      if (a && b) drawArrow(a, b, DUSK_COLORS.primaryLight, 0.94, 3.6);
    }

    // Highlight final emerald link to Village Headman when assembled route is valid
    const routeCheck = validateTransmissionRoute(this.villagers, this.route, {
      routeMode: this.roundState.routeMode,
      receiverAcceptsFrom: this.roundState.receiverAcceptsFrom,
      minHops: this.roundState.minHops
    });
    if (routeCheck.valid && this.headmanPos && this.route.length > 0) {
      const lastV = vMap.get(this.route[this.route.length - 1]);
      if (lastV) {
        drawArrow(lastV, { x: this.headmanPos.x, y: this.headmanPos.y - 24 }, 0x34d399, 0.95, 3.6);
      }
    }
  }

  spawnRouteSparks() {
    this.packetContainer.removeAll(true);
    const vMap = new Map(this.villagers.map(v => [v.id, v]));

    for (let i = 0; i < this.route.length - 1; i++) {
      const from = vMap.get(this.route[i]);
      const to = vMap.get(this.route[i + 1]);
      if (!from || !to) continue;
      const spark = this.add.circle(from.x, from.y, 4.5, DUSK_COLORS.amberGlow, 0.95);
      this.packetContainer.add(spark);
      this.tweens.add({
        targets: spark,
        x: to.x,
        y: to.y,
        duration: 1100,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }

    const routeCheck = validateTransmissionRoute(this.villagers, this.route, {
      routeMode: this.roundState.routeMode,
      receiverAcceptsFrom: this.roundState.receiverAcceptsFrom,
      minHops: this.roundState.minHops
    });
    if (routeCheck.valid && this.headmanPos && this.route.length > 0) {
      const lastV = vMap.get(this.route[this.route.length - 1]);
      if (lastV) {
        const endSpark = this.add.circle(lastV.x, lastV.y, 5, 0x34d399, 0.95);
        this.packetContainer.add(endSpark);
        this.tweens.add({
          targets: endSpark,
          x: this.headmanPos.x,
          y: this.headmanPos.y - 24,
          duration: 1000,
          repeat: -1,
          ease: 'Sine.easeInOut'
        });
      }
    }
  }

  pingHouseBeacon(targetVillager) {
    const px = targetVillager.roadX || targetVillager.x;
    const py = targetVillager.roadY || targetVillager.y;
    const ring = this.add.circle(px, py, 20, DUSK_COLORS.amberGlow, 0.25)
      .setStrokeStyle(2.5, DUSK_COLORS.primaryLight, 1)
      .setDepth(29);
    this.worldContainer.add(ring);
    this.tweens.add({
      targets: ring, scaleX: 2.3, scaleY: 2.3, alpha: 0, duration: 900, repeat: 2,
      onComplete: () => ring.destroy()
    });

    if (this.minimapRect) {
      const { x: mx, y: my, w: miniW, h: miniH } = this.minimapRect;
      const hx = mx + targetVillager.x * (miniW / this.worldBounds.w);
      const hy = my + targetVillager.y * (miniH / this.worldBounds.h);
      const miniPing = this.add.circle(hx, hy, 5, DUSK_COLORS.amberGlow, 0.35)
        .setStrokeStyle(1.5, DUSK_COLORS.primaryLight, 1)
        .setDepth(2048);
      this.tweens.add({
        targets: miniPing, scaleX: 2.6, scaleY: 2.6, alpha: 0, duration: 900, repeat: 2,
        onComplete: () => miniPing.destroy()
      });
    }
  }

  updateDossier() {
    const st = this.roundState;
    const playerName = getStoredUsername();
    const clip = (str, n) => (str.length > n ? str.slice(0, n - 1) + '…' : str);
    const maxMsgChars = Math.max(20, Math.floor((this.missionHudRect.w - 118) / 6.7));
    const maxLineChars = Math.max(28, Math.floor((this.missionHudRect.w - 32) / 6.4));
    const latestClue = st.clueHistory[0];

    const heartsLeft = Math.max(0, st.lives ?? 3);
    const maxLives = st.maxLives || 3;
    const heartsStr = '❤️'.repeat(heartsLeft) + '🖤'.repeat(Math.max(0, maxLives - heartsLeft));

    this.briefUserText.setText(`🕵️ ${clip(playerName, 14)}  •  Lv ${this.levelNumber}: ${this.levelConfig.name}`);
    this.briefHeartsText.setText(heartsStr);
    this.briefSubText.setText(
      `Clean ${st.cleanDeliveries}/${st.targetCleanDeliveries}  •  Traitors ${st.traitorsRemaining}  •  Safe ${(st.safeVillagerIds || []).length}/${this.villagers.length}  •  Min ${st.minHops}h`
    );
    this.briefOrigText.setText(`📨 "${clip(st.currentMessage, maxMsgChars)}"`);
    this.briefWrongText
      .setText(
        latestClue
          ? `${latestClue.corrupted ? '⚠ Mutated #' + latestClue.sendNumber : '✓ Clean #' + latestClue.sendNumber}: "${clip(latestClue.receivedMessage, maxLineChars - 14)}"`
          : '🧭 Walk doors [E] → pick safe path → 🚀 Dispatch'
      )
      .setColor(latestClue ? (latestClue.corrupted ? DUSK_CSS.crimsonWash : DUSK_CSS.sageMint) : DUSK_CSS.onPrimaryContainer);

    const vMap = new Map(this.villagers.map(v => [v.id, v]));
    const routeCheck = validateTransmissionRoute(this.villagers, this.route, {
      routeMode: st.routeMode,
      receiverAcceptsFrom: st.receiverAcceptsFrom,
      minHops: st.minHops
    });

    if (this.route.length === 0) {
      this.routePreviewText.setText('Route (0): Walk & call cottages [E], then link path').setColor(DUSK_CSS.muted);
    } else {
      const names = this.route.map(id => vMap.get(id)?.name || id).join(' → ');
      const tag = routeCheck.valid ? '✓ TO 👑 HEADMAN' : `• ${routeCheck.reason}`;
      this.routePreviewText.setText(`Route (${this.route.length}): ${clip(names + ' ' + tag, maxLineChars)}`)
        .setColor(routeCheck.valid ? DUSK_CSS.sageMint : DUSK_CSS.primaryLight);
    }

    this.hudButtons.dispatch.setDisabled(st.sendsLeft <= 0 || this.route.length === 0);
    this.hudButtons.undo.setDisabled(this.route.length === 0);
    this.hudButtons.clear.setDisabled(this.route.length === 0);

    // Floating Bottom-Right Inspector toggles cleanly based on selection
    this.connectionRowsGroup.forEach(el => el.destroy());
    this.connectionRowsGroup = [];

    if (!this.selectedVillagerId) {
      this.inspectorContainer.setVisible(false);
      this.patrolHintBtn.container.setVisible(true);
      return;
    }

    this.inspectorContainer.setVisible(true);
    this.patrolHintBtn.container.setVisible(false);

    const idx = this.villagers.findIndex(v => v.id === this.selectedVillagerId);
    const v = this.villagers[Math.max(0, idx)];
    if (!v) return;

    this.dossierAvatar.setTexture(getPortraitKey(this, v.characterSlug || Math.max(0, idx), 'card'));
    this.dossierAvatar.setDisplaySize(this.dossierAvatarSize, this.dossierAvatarSize);

    const exitSet = new Set(st.receiverAcceptsFrom || []);
    const safeSet = new Set(st.safeVillagerIds || []);
    const hopNum = this.route.indexOf(v.id) + 1;

    this.dossierName.setText(`${v.name} (${v.id})`);
    this.dossierRole.setText(`${v.trait.icon} ${v.trait.name}${exitSet.has(v.id) ? ' • Green Exit ★' : ''}`);
    this.dossierTrait.setText(`${v.trait.possibleBehaviour}`);

    const { x: bx, y: by } = this.dossierBadgePos;
    let bFill = DUSK_COLORS.secondaryContainer;
    let bStroke = DUSK_COLORS.secondary;
    let bLabel = 'Active Villager';
    let bTxtCol = DUSK_CSS.onSecondaryContainer;
    if (v.isEliminated) {
      bFill = DUSK_COLORS.surfaceDark; bStroke = DUSK_COLORS.outline; bLabel = 'Banished ✗'; bTxtCol = DUSK_CSS.muted;
    } else if (hopNum > 0) {
      bFill = DUSK_COLORS.primaryContainer; bStroke = DUSK_COLORS.primaryLight; bLabel = `Route Hop #${hopNum}`; bTxtCol = DUSK_CSS.onPrimary;
    } else if (safeSet.has(v.id)) {
      bLabel = 'Verified SAFE ✓';
    } else if (exitSet.has(v.id)) {
      bFill = 0x064e3b; bStroke = DUSK_COLORS.secondaryContainer; bLabel = 'Green Exit ★'; bTxtCol = DUSK_CSS.sageMint;
    }

    this.dossierBadgeGfx.clear();
    this.dossierBadgeGfx.fillStyle(bFill, 1);
    this.dossierBadgeGfx.fillRoundedRect(bx, by, 116, 19, 9);
    this.dossierBadgeGfx.lineStyle(1, bStroke, 1);
    this.dossierBadgeGfx.strokeRoundedRect(bx, by, 116, 19, 9);
    this.dossierBadgeText.setPosition(bx + 58, by + 9.5).setText(bLabel).setColor(bTxtCol);

    const isTail = hopNum > 0 && hopNum === this.route.length;
    this.addHopBtn.setLabel(isTail ? '↩ UNDO LAST' : '+ ADD TO ROUTE');
    this.addHopBtn.setDisabled(v.isEliminated || (hopNum > 0 && !isTail));

    const canKillDirect = (st.clueHistory?.length || 0) > 0 && !v.isEliminated && !safeSet.has(v.id);
    this.inspAccuseBtn.setLabel(canKillDirect ? '⚔️ KILL VILLAIN' : `⚖️ CLUES (${st.clueHistory?.length || 0})`);
    this.inspAccuseBtn.setDisabled(false);

    const { dx, dw, connListY, maxConnRows } = this.inspectorCoords;
    let rowY = connListY;
    const activeLinks = (v.suggests || []).map(id => vMap.get(id)).filter(t => t && !t.isEliminated);

    activeLinks.slice(0, maxConnRows).forEach(target => {
      const lastInRoute = this.route[this.route.length - 1];
      const canAppendNow = this.route.length === 0 || lastInRoute === v.id;
      const suffix = this.route.includes(target.id)
        ? `#${this.route.indexOf(target.id) + 1} ✓`
        : exitSet.has(target.id)
          ? '★ Exit (+Add)'
          : canAppendNow
            ? '+ Add Hop'
            : '📍 Locate';

      const rowG = drawRoundedPanel(this, dx + 12, rowY - 12, dw - 24, 24, {
        radius: 7, fillColor: DUSK_COLORS.surface, fillAlpha: 0.78, strokeColor: DUSK_COLORS.outline, strokeWidth: 1, shadow: false, highlight: false, depth: 2061
      });
      const hit = this.add.rectangle(dx + dw / 2, rowY, dw - 24, 24, 0x000000, 0)
        .setInteractive({ useHandCursor: true }).setDepth(2063);
      const rowLbl = this.add.text(dx + 22, rowY, `${target.trait.icon} ${target.name} (${target.id})`, {
        fontFamily: DUSK_FONTS.body, fontSize: '11px', fontWeight: 'bold', color: DUSK_CSS.onPrimary
      }).setOrigin(0, 0.5).setDepth(2062);
      const rowTag = this.add.text(dx + dw - 22, rowY, suffix, {
        fontFamily: DUSK_FONTS.body, fontSize: '10px', fontWeight: 'bold',
        color: exitSet.has(target.id) ? DUSK_CSS.sageMint : DUSK_CSS.primaryLight
      }).setOrigin(1, 0.5).setDepth(2062);

      hit.on('pointerdown', () => {
        if (this.isModalOpen) return;
        SoundFX.playClick();
        if (this.route.length === 0) {
          this.addVillagerToRoute(v.id);
          this.addVillagerToRoute(target.id);
        } else if (lastInRoute === v.id && !this.route.includes(target.id)) {
          this.addVillagerToRoute(target.id);
        } else {
          this.pingHouseBeacon(target);
          this.showMapToast(`Pinged ${target.name}'s cottage on corner map.`);
        }
      });

      this.connectionRowsGroup.push(rowG, hit, rowLbl, rowTag);
      rowY += 28;
    });
  }

  promptCustomSentenceModal(_width, _height, isFirstMessage = false) {
    if (this.messageInputWrap) {
      this.messageInputWrap.remove();
      this.messageInputWrap = null;
    }

    this.isModalOpen = true;
    if (this.input?.keyboard) this.input.keyboard.enabled = false;

    const current = this.roundState.currentMessage || MESSAGE_SUGGESTIONS[0];
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(12,15,13,0.78);backdrop-filter:blur(4px);z-index:9999;padding:16px;';

    const card = document.createElement('div');
    card.style.cssText = 'background:#242528;border:2px solid #FFB68E;border-radius:18px;padding:22px 24px;width:min(540px,100%);color:#FFFFFF;font-family:"Instrument Sans",sans-serif;box-shadow:0 24px 60px rgba(0,0,0,0.72);';

    const chipsHtml = MESSAGE_SUGGESTIONS.slice(0, 3)
      .map((s, idx) => `<button type="button" data-msg-idx="${idx}" style="text-align:left;padding:8px 11px;border-radius:9px;border:1px solid #6b584f;background:#18191B;color:#FFF1EB;font-family:'Cutive Mono',monospace;font-size:12px;cursor:pointer;">"${s}"</button>`)
      .join('');

    card.innerHTML = `
      <div style="font-size:11px;font-weight:700;letter-spacing:1.8px;color:#99EFE5;margin-bottom:4px;">CHAPTER ${this.levelNumber} • ${this.levelConfig.name.toUpperCase()}</div>
      <h3 style="margin:0 0 6px;font-family:Fraunces,serif;font-size:21px;color:#FFB68E;">${isFirstMessage ? 'Write Your First Dispatch Message' : 'Edit Dispatch Message'}</h3>
      <p style="margin:0 0 14px;font-size:12.5px;line-height:1.45;color:#E7DFDA;">
        Type the secret message to send to the <b>👑 Village Headman</b>. If the exact message arrives unchanged, the dispatch succeeds. If a Villain is in your path, it will be altered (−1 ❤️).
      </p>
      <input id="vg-msg-input" type="text" maxlength="120"
        value="${isFirstMessage ? '' : current.replace(/"/g, '&quot;')}"
        placeholder="e.g. Meet near the river bridge at sunset."
        style="width:100%;padding:11px 13px;border-radius:10px;border:1.5px solid #006A63;background:#141517;color:#99EFE5;font-family:'Cutive Mono',monospace;font-size:14px;box-sizing:border-box;margin-bottom:10px;outline:none;" />
      <div id="vg-msg-err" style="min-height:16px;font-size:11.5px;color:#FFDAD6;margin-bottom:8px;">Tip: Multi-word capitalized sentences give clearest traitor clues.</div>
      <div style="font-size:11px;font-weight:700;color:#FFB68E;margin-bottom:6px;">Or tap a quick suggestion:</div>
      <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:16px;">${chipsHtml}</div>
      <div style="display:flex;gap:10px;justify-content:flex-end;">
        <button id="vg-msg-cancel" type="button" style="padding:9px 15px;border-radius:10px;border:1px solid #897267;background:#1B1C1E;color:#F2F0F3;cursor:pointer;font-weight:600;">${isFirstMessage ? 'Use Suggested' : 'Cancel'}</button>
        <button id="vg-msg-submit" type="button" style="padding:9px 18px;border-radius:10px;border:1.5px solid #FFB68E;background:#B45309;color:#FFFFFF;cursor:pointer;font-weight:700;">SET MESSAGE ✓</button>
      </div>
    `;

    wrap.appendChild(card);
    document.body.appendChild(wrap);
    this.messageInputWrap = wrap;

    const stopEvt = e => e.stopPropagation();
    ['pointerdown', 'mousedown', 'mouseup', 'click', 'touchstart', 'keydown', 'keyup', 'keypress'].forEach(ev =>
      wrap.addEventListener(ev, stopEvt)
    );

    const inputEl = card.querySelector('#vg-msg-input');
    const errEl = card.querySelector('#vg-msg-err');

    const closeModal = () => {
      if (this.messageInputWrap) {
        this.messageInputWrap.remove();
        this.messageInputWrap = null;
      }
      this.isModalOpen = false;
      if (this.input?.keyboard) this.input.keyboard.enabled = true;
    };

    const submitMsg = () => {
      const clean = String(inputEl?.value || '').trim();
      if (clean.length < 2) {
        if (errEl) errEl.textContent = 'Please type at least 2 characters (or tap a suggestion above).';
        inputEl?.focus();
        return;
      }
      SoundFX.playClick();
      this.roundState.currentMessage = clean;
      this.roundState.firstMessageEntered = true;
      closeModal();
      this.refreshMapAndDossier();
      if (isFirstMessage && !this.roundState.briefingShown) {
        this.showLevelBriefingModal();
      } else if (isFirstMessage) {
        this.maybeStartLevel1Tour();
      }
    };

    card.querySelectorAll('[data-msg-idx]').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute('data-msg-idx'));
        if (inputEl && MESSAGE_SUGGESTIONS[idx]) {
          inputEl.value = MESSAGE_SUGGESTIONS[idx];
          if (errEl) errEl.textContent = '';
          inputEl.focus();
        }
      };
    });

    card.querySelector('#vg-msg-cancel').onclick = () => {
      SoundFX.playClick();
      if (isFirstMessage) {
        this.roundState.firstMessageEntered = true;
      }
      closeModal();
      this.refreshMapAndDossier();
      if (isFirstMessage && !this.roundState.briefingShown) {
        this.showLevelBriefingModal();
      } else if (isFirstMessage) {
        this.maybeStartLevel1Tour();
      }
    };

    card.querySelector('#vg-msg-submit').onclick = submitMsg;
    if (inputEl) {
      inputEl.onkeydown = e => {
        if (e.key === 'Enter') submitMsg();
        if (e.key === 'Escape' && !isFirstMessage) closeModal();
      };
      setTimeout(() => {
        inputEl.focus();
        if (!isFirstMessage) inputEl.select();
      }, 40);
    }
  }

  handleInspectorAccuseOrClues() {
    const st = this.roundState;
    const suspect = this.villagers.find(v => v.id === this.selectedVillagerId);
    const safeSet = new Set(st.safeVillagerIds || []);
    const canKillDirect = suspect && (st.clueHistory?.length || 0) > 0 && !suspect.isEliminated && !safeSet.has(suspect.id);

    if (canKillDirect) {
      this.confirmKillVillager(suspect);
    } else {
      this.goToInvestigationScene();
    }
  }

  confirmKillVillager(suspect) {
    const { width, height } = getViewportSize(this);
    this.isModalOpen = true;
    const modalW = Math.min(460, width - 32);
    const modalH = 228;
    const mx = width / 2 - modalW / 2;
    const my = height / 2 - modalH / 2;

    const overlay = this.add.rectangle(width / 2, height / 2, width, height, DUSK_COLORS.bgDuskTop, 0.78)
      .setInteractive().setDepth(10000);
    const panel = drawRoundedPanel(this, mx, my, modalW, modalH, {
      radius: 18, fillColor: DUSK_COLORS.surface, fillAlpha: 0.96, strokeColor: DUSK_COLORS.tertiary, strokeWidth: 2, depth: 10001
    });

    const title = this.add.text(width / 2, my + 34, `⚔️ ELIMINATE ${suspect.name.toUpperCase()}?`, {
      fontFamily: DUSK_FONTS.display, fontSize: '18px', fontWeight: 'bold', color: DUSK_CSS.primaryLight
    }).setOrigin(0.5).setDepth(10002);

    const desc = this.add.text(
      width / 2,
      my + 94,
      `Strike ${suspect.name} (${suspect.trait.name}) from the village?\nWrong accusations cost ❤️ 1 Life (${this.roundState.lives} left).`,
      {
        fontFamily: DUSK_FONTS.body, fontSize: '12.5px', color: DUSK_CSS.onPrimaryContainer, align: 'center', wordWrap: { width: modalW - 44 }
      }
    ).setOrigin(0.5).setDepth(10002);

    const group = [overlay, panel, title, desc];
    const close = () => {
      group.forEach(el => el.destroy());
      cancelBtn.container.destroy();
      cluesBtn.container.destroy();
      killBtn.container.destroy();
      this.isModalOpen = false;
    };

    const btnY = my + modalH - 36;
    const cancelBtn = createPolishedButton(this, mx + 74, btnY, 112, 34, 'CANCEL', 'neutral', () => close());
    const cluesBtn = createPolishedButton(this, width / 2, btnY, 126, 34, '⚖️ CLUE LOG', 'secondary', () => {
      close();
      this.goToInvestigationScene();
    });
    const killBtn = createPolishedButton(this, mx + modalW - 74, btnY, 128, 34, '💣 TARGET HOME', 'danger', () => {
      close();
      this.activateKillTarget(suspect.id);
    });
    cancelBtn.container.setDepth(10002);
    cluesBtn.container.setDepth(10002);
    killBtn.container.setDepth(10002);
  }

  activateKillTarget(accusedId) {
    const suspect = this.villagers.find(v => v.id === accusedId && !v.isEliminated);
    if (!suspect) return;

    const { width } = getViewportSize(this);
    this.roundState.pendingAccuseId = accusedId;

    if (this.mapInspectBtn?.container) {
      this.mapInspectBtn.container.x = width / 2 - 78;
    }
    if (this.mapKillBtn?.container) {
      this.mapKillBtn.container.x = width / 2 + 78;
      this.mapKillBtn.container.setVisible(true);
    }
    if (this.killTargetBanner) {
      this.killTargetBanner
        .setText(`🎯 Take Hero to ${suspect.name}'s cottage → press 💣 KILL [K]   (✕ Cancel)`)
        .setVisible(true);
    }

    this.pingHouseBeacon(suspect);
    this.showMapToast(`💣 Walk to ${suspect.name}'s cottage (pinged on corner map), then click 💣 KILL [K]!`);
  }

  clearKillTarget() {
    const { width } = getViewportSize(this);
    this.roundState.pendingAccuseId = null;
    if (this.mapInspectBtn?.container) {
      this.mapInspectBtn.container.x = width / 2;
    }
    if (this.mapKillBtn?.container) {
      this.mapKillBtn.container.setVisible(false);
    }
    if (this.killTargetBanner) {
      this.killTargetBanner.setVisible(false);
    }
  }

  executeMapKill(accusedId) {
    if (this.isAnimatingDispatch) return;
    const suspect = this.villagers.find(v => v.id === accusedId);
    const ve = this.villagerEntities.find(e => e.villagerData.id === accusedId);
    this.clearKillTarget();

    if (!suspect || suspect.isEliminated || !ve) {
      this.finalizeAccusationOutcome(accusedId);
      return;
    }

    this.isAnimatingDispatch = true;
    this.showMapToast(`💣 Throwing bomb at ${suspect.name}'s cottage!`);
    this.throwBombAtCottage(ve, () => {
      this.finalizeAccusationOutcome(accusedId);
    });
  }

  finalizeAccusationOutcome(accusedId) {
    const res = resolveAccusation(this.roundState, accusedId);
    this.isAnimatingDispatch = false;
    if (!res.handled) return;

    this.route = [...(this.roundState.activeRoute || [])];
    this.selectedVillagerId = null;
    this.refreshMapAndDossier();

    if (res.outcome === 'win' || res.outcome === 'lose') {
      if (res.caughtTraitor) SoundFX.playVictory();
      else SoundFX.playError();
      this.showMapToast(
        res.caughtTraitor
          ? `💥 ${res.suspect.name} was a TRAITOR! (+${res.pts} pts)`
          : `🛡️ ${res.suspect.name} is INNOCENT! No lives left.`
      );
      this.time.delayedCall(620, () => {
        this.saveNormalizedPlayerPos();
        this.scene.start('ResultScene', this.roundState);
      });
      return;
    }

    if (res.caughtTraitor) {
      SoundFX.playVictory();
      this.showMapToast(`💥 Traitor ${res.suspect.name} eliminated (+${res.pts} pts)! ${this.roundState.traitorsRemaining} traitor(s) remain!`);
    } else {
      SoundFX.playError();
      this.showMapToast(`🛡️ ${res.suspect.name} is INNOCENT & spared! You lost 1 Life (${'❤️'.repeat(this.roundState.lives)} left).`);
    }
  }

  findNearestHouseSprite(doorX, doorY) {
    const houses = this.villageLayout?.placedHouses || [];
    let best = null;
    let bestD = Infinity;
    houses.forEach(h => {
      const d = Phaser.Math.Distance.Between(doorX, doorY, h.x, h.y);
      if (d < bestD) {
        bestD = d;
        best = h;
      }
    });
    return best;
  }

  scorchHouseSprite(houseObj, doorX, doorY) {
    if (houseObj?.imageObj && !houseObj._scorched) {
      houseObj._scorched = true;
      houseObj.imageObj.setTint(0x473d38).setAlpha(0.76);
    }
    const crater = this.add.ellipse(doorX, doorY - 12, 62, 26, 0x12100f, 0.68)
      .setStrokeStyle(1.5, 0x78350f, 0.55)
      .setDepth(26);
    this.worldContainer.add(crater);
  }

  scorchEliminatedHouses() {
    this.villagerEntities.forEach(ve => {
      if (ve.villagerData.isEliminated) {
        const house = this.findNearestHouseSprite(ve.doorX, ve.doorY);
        this.scorchHouseSprite(house, ve.doorX, ve.doorY);
      }
    });
  }

  computeRoadWaypoints(startX, startY, endX, endY) {
    const segs = this.villageLayout?.roadNetwork?.segments || [];
    if (!segs.length) return [{ x: endX, y: endY }];

    const keyOf = (x, y) => `${Math.round(x)},${Math.round(y)}`;
    const adj = new Map();
    const coords = new Map();

    const addEdge = (ax, ay, bx, by) => {
      const ka = keyOf(ax, ay);
      const kb = keyOf(bx, by);
      coords.set(ka, { x: ax, y: ay });
      coords.set(kb, { x: bx, y: by });
      if (!adj.has(ka)) adj.set(ka, []);
      if (!adj.has(kb)) adj.set(kb, []);
      if (!adj.get(ka).includes(kb)) adj.get(ka).push(kb);
      if (!adj.get(kb).includes(ka)) adj.get(kb).push(ka);
    };

    segs.forEach(s => addEdge(s.x1, s.y1, s.x2, s.y2));

    const nearestNode = (px, py) => {
      let bestK = null;
      let bestD = Infinity;
      coords.forEach((pt, k) => {
        const d = Phaser.Math.Distance.Between(px, py, pt.x, pt.y);
        if (d < bestD) {
          bestD = d;
          bestK = k;
        }
      });
      return bestK;
    };

    const startK = nearestNode(startX, startY);
    const endK = nearestNode(endX, endY);
    if (!startK || !endK) return [{ x: endX, y: endY }];

    const queue = [[startK]];
    const seen = new Set([startK]);
    let foundPath = null;

    while (queue.length > 0) {
      const path = queue.shift();
      const tail = path[path.length - 1];
      if (tail === endK) {
        foundPath = path;
        break;
      }
      for (const nextK of adj.get(tail) || []) {
        if (!seen.has(nextK)) {
          seen.add(nextK);
          queue.push([...path, nextK]);
        }
      }
    }

    const pts = foundPath ? foundPath.map(k => coords.get(k)) : [];
    pts.push({ x: endX, y: endY });
    return pts;
  }

  walkPlayerAlongWaypoints(waypoints, onArrived) {
    if (!waypoints.length) {
      onArrived();
      return;
    }

    const walkAnim = `${this.player.sheetKey}_walk`;
    const idleAnim = `${this.player.sheetKey}_idle`;
    if (this.player.anims && this.anims.exists(walkAnim)) {
      this.player.anims.play(walkAnim, true);
    }

    const stepNext = (idx) => {
      if (idx >= waypoints.length) {
        if (this.player.anims && this.anims.exists(idleAnim)) {
          this.player.anims.play(idleAnim, true);
        }
        onArrived();
        return;
      }
      const target = waypoints[idx];
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, target.x, target.y);
      if (dist < 4) {
        stepNext(idx + 1);
        return;
      }

      if (Math.abs(target.x - this.player.x) > 2) {
        this.player.facingLeft = target.x < this.player.x;
        this.player.setFlipX(getSpriteFlipForFacing(this.player.sheetKey, this.player.facingLeft));
      }

      const duration = Phaser.Math.Clamp((dist / 360) * 1000, 70, 520);
      this.tweens.add({
        targets: this.player,
        x: target.x,
        y: target.y,
        duration,
        ease: 'Linear',
        onUpdate: () => {
          this.player.setDepth(1000 + this.player.y);
          if (this.player.shadow) {
            this.player.shadow.setPosition(this.player.x, this.player.y).setDepth(999 + this.player.y);
          }
          if (this.player.lanternAura) {
            this.player.lanternAura.setPosition(this.player.x, this.player.y - 20).setDepth(998 + this.player.y);
          }
          this.updateCameraFollow();
          this.updateMinimap();
        },
        onComplete: () => stepNext(idx + 1)
      });
    };

    stepNext(0);
  }

  throwBombAtCottage(ve, onDone) {
    SoundFX.playBombThrow();
    this.player.facingLeft = ve.doorX < this.player.x;
    this.player.setFlipX(getSpriteFlipForFacing(this.player.sheetKey, this.player.facingLeft));

    const startX = this.player.x;
    const startY = this.player.y - 24;
    const endX = ve.doorX;
    const endY = ve.doorY - 26;

    const bomb = this.add.text(startX, startY, '💣', { fontSize: '24px' })
      .setOrigin(0.5)
      .setDepth(2800);
    const spark = this.add.circle(startX + 8, startY - 10, 4, 0xfbbf24, 0.95)
      .setDepth(2801);
    this.worldContainer.add([bomb, spark]);

    const progress = { t: 0 };
    this.tweens.add({
      targets: progress,
      t: 1,
      duration: 460,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        const t = progress.t;
        const arc = Math.sin(t * Math.PI) * 62;
        const bx = Phaser.Math.Linear(startX, endX, t);
        const by = Phaser.Math.Linear(startY, endY, t) - arc;
        bomb.setPosition(bx, by).setAngle(t * 360);
        spark.setPosition(bx + 8, by - 10).setScale(0.7 + Math.random() * 0.6);
      },
      onComplete: () => {
        bomb.destroy();
        spark.destroy();
        this.triggerHouseBlast(ve, onDone);
      }
    });
  }

  triggerHouseBlast(ve, onDone) {
    const isTraitor = ve.villagerData.id === this.roundState.villainId;
    const bx = ve.doorX;
    const by = ve.doorY - 26;
    const house = this.findNearestHouseSprite(ve.doorX, ve.doorY);

    if (!isTraitor) {
      // Innocent villager cannot be killed: protective shield deflects the bomb, player loses 1 life
      SoundFX.playError();
      this.cameras.main.shake(180, 0.005);

      if (house?.imageObj) {
        house.imageObj.setTint(0x99efe5);
        this.tweens.add({
          targets: house.imageObj,
          x: house.imageObj.x + 3,
          duration: 45,
          yoyo: true,
          repeat: 2,
          onComplete: () => house.imageObj.clearTint()
        });
      }

      [0x99efe5, 0x006a63].forEach((col, i) => {
        const shield = this.add.circle(bx, by, 14 + i * 8, col, 0.45 - i * 0.15)
          .setStrokeStyle(2.5, 0x99efe5, 0.95)
          .setDepth(2820 + i);
        this.worldContainer.add(shield);
        this.tweens.add({
          targets: shield,
          scale: 2.8 + i * 0.7,
          alpha: 0,
          duration: 480 + i * 90,
          ease: 'Cubic.easeOut',
          onComplete: () => shield.destroy()
        });
      });

      const shieldTxt = this.add.text(bx, by - 28, '🛡️ INNOCENT! SPARED (−1 ❤️)', {
        fontFamily: DUSK_FONTS.display,
        fontSize: '14px',
        fontWeight: 'bold',
        color: '#99EFE5',
        stroke: '#00504A',
        strokeThickness: 4
      }).setOrigin(0.5).setDepth(2960);
      this.worldContainer.add(shieldTxt);
      this.tweens.add({
        targets: shieldTxt,
        y: shieldTxt.y - 34,
        alpha: 0,
        duration: 900,
        ease: 'Cubic.easeOut',
        onComplete: () => shieldTxt.destroy()
      });

      this.time.delayedCall(680, onDone);
      return;
    }

    SoundFX.playExplosion();
    this.cameras.main.shake(320, 0.012);

    if (house?.imageObj) {
      house.imageObj.setTint(0xffedd5);
      this.tweens.add({
        targets: house.imageObj,
        x: house.imageObj.x + 5,
        duration: 45,
        yoyo: true,
        repeat: 4,
        onComplete: () => this.scorchHouseSprite(house, ve.doorX, ve.doorY)
      });
    } else {
      this.scorchHouseSprite(null, ve.doorX, ve.doorY);
    }

    // Fiery shockwave rings
    [0xffedd5, 0xf97316, 0xdc2626].forEach((col, i) => {
      const ring = this.add.circle(bx, by, 10 + i * 6, col, 0.78 - i * 0.18)
        .setStrokeStyle(2.5, 0xfef08a, 0.9)
        .setDepth(2820 + i);
      this.worldContainer.add(ring);
      this.tweens.add({
        targets: ring,
        scale: 3.4 + i * 1.1,
        alpha: 0,
        duration: 420 + i * 90,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy()
      });
    });

    // Radial ember & smoke debris
    for (let i = 0; i < 14; i++) {
      const ang = (Math.PI * 2 * i) / 14 + Math.random() * 0.3;
      const dist = 34 + Math.random() * 44;
      const isSmoke = i % 3 === 0;
      const p = this.add.circle(
        bx,
        by,
        isSmoke ? 7 + Math.random() * 5 : 3 + Math.random() * 3,
        isSmoke ? 0x292524 : (i % 2 === 0 ? 0xfbbf24 : 0xef4444),
        0.92
      ).setDepth(2830);
      this.worldContainer.add(p);
      this.tweens.add({
        targets: p,
        x: bx + Math.cos(ang) * dist,
        y: by + Math.sin(ang) * dist - (isSmoke ? 24 : 6),
        scale: isSmoke ? 1.8 : 0.3,
        alpha: 0,
        duration: isSmoke ? 680 : 440,
        ease: 'Quad.easeOut',
        onComplete: () => p.destroy()
      });
    }

    // Blast villager sprite away if standing outside
    if (ve.visible) {
      this.tweens.add({
        targets: ve,
        y: ve.y - 24,
        alpha: 0,
        duration: 280
      });
    }

    const boomTxt = this.add.text(bx, by - 28, '💥 ELIMINATED!', {
      fontFamily: DUSK_FONTS.display,
      fontSize: '15px',
      fontWeight: 'bold',
      color: '#FEF08A',
      stroke: '#7F1D1D',
      strokeThickness: 4
    }).setOrigin(0.5).setDepth(2960);
    this.worldContainer.add(boomTxt);
    this.tweens.add({
      targets: boomTxt,
      y: boomTxt.y - 36,
      alpha: 0,
      duration: 850,
      ease: 'Cubic.easeOut',
      onComplete: () => boomTxt.destroy()
    });

    this.time.delayedCall(720, onDone);
  }

  showLevelBriefingModal() {
    if (this.briefingWrap) {
      this.briefingWrap.remove();
      this.briefingWrap = null;
    }

    this.isModalOpen = true;
    if (this.input?.keyboard) this.input.keyboard.enabled = false;

    const st = this.roundState;
    const esc = (str) => String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

    const activeVillagers = this.villagers.filter(v => !v.isEliminated);
    const starterSet = new Set(st.senderConnectsTo || []);
    const exitSet = new Set(st.receiverAcceptsFrom || []);
    const isClassic = st.routeMode === TRANSMISSION_MODES.N_MINUS_1;
    const exitNames = activeVillagers
      .filter(v => exitSet.has(v.id))
      .map(v => esc(v.name));

    const villagerChipsHtml = activeVillagers.map(v => {
      const isStarter = starterSet.has(v.id);
      const isExit = exitSet.has(v.id);
      const badges = [
        isStarter ? '<span style="padding:1px 6px;border-radius:999px;background:#3a2810;color:#FFB68E;border:1px solid #D97706;font-size:10px;font-weight:700;">🚩 Starter</span>' : '',
        isExit ? '<span style="padding:1px 6px;border-radius:999px;background:#0a332f;color:#99EFE5;border:1px solid #006A63;font-size:10px;font-weight:700;">🚪 Exit → 👑</span>' : ''
      ].filter(Boolean).join(' ');

      return `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:9px;background:#18191B;border:1px solid #4e413b;">
          <div style="min-width:0;">
            <div style="font-size:12.5px;font-weight:700;color:#FFF1EB;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(v.name)}</div>
            <div style="font-size:10.5px;color:#c9bcb5;">${esc(v.role || 'Villager')}</div>
          </div>
          <div style="display:flex;gap:4px;flex-shrink:0;">${badges || '<span style="font-size:10px;color:#9ca3af;">Relay</span>'}</div>
        </div>
      `;
    }).join('');

    const symbolsHtml = [
      ['👑', 'Village Headman', 'Final recipient at the East end. Your message must reach them unchanged.'],
      ['🚩', 'Starter Villager', 'Can begin a message chain from the village sender side.'],
      ['🚪', 'Exit (Green Ring)', 'Connects directly to the 👑 Headman to finish a route.'],
      ['✓', 'SAFE Badge', 'Villager cleared by a previous clean delivery—guaranteed innocent.'],
      ['❤️', 'Lives (3 Max)', 'Lost if a Traitor is inside your route or if you accuse an innocent.'],
      ['⚔️', 'Accuse / Clue Log', 'Compare tampered clues and banish the Traitor from the village.']
    ].map(([icon, label, desc]) => `
      <div style="display:flex;align-items:flex-start;gap:8px;padding:7px 9px;border-radius:8px;background:#18191B;border:1px solid #3c3430;">
        <span style="font-size:14px;line-height:1.2;flex-shrink:0;">${icon}</span>
        <div>
          <div style="font-size:11.5px;font-weight:700;color:#FFB68E;">${label}</div>
          <div style="font-size:11px;line-height:1.35;color:#d6ccc6;">${desc}</div>
        </div>
      </div>
    `).join('');

    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(12,15,13,0.82);backdrop-filter:blur(5px);z-index:9999;padding:16px;';

    const card = document.createElement('div');
    card.style.cssText = 'background:#242528;border:2px solid #FFB68E;border-radius:18px;padding:20px 22px;width:min(680px,100%);max-height:88vh;overflow-y:auto;color:#FFFFFF;font-family:"Instrument Sans",sans-serif;box-shadow:0 24px 60px rgba(0,0,0,0.78);';

    card.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
        <span style="font-size:11px;font-weight:700;letter-spacing:1.6px;color:#99EFE5;">CHAPTER ${this.levelNumber} • ${esc(this.levelConfig.name.toUpperCase())}</span>
        <span style="font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;background:#141517;border:1px solid #897267;color:#FFB68E;">
          ${isClassic ? 'Classic N−1' : 'Branching Deduction'} • Min ${st.minHops} Hops • ${st.sendsLeft} Sends • ${'❤️'.repeat(st.lives)}
        </span>
      </div>
      <h3 style="margin:0 0 12px;font-family:Fraunces,serif;font-size:21px;color:#FFB68E;">Level Briefing & Village Symbols</h3>

      <div style="padding:11px 13px;border-radius:11px;background:#141517;border:1.5px solid #006A63;margin-bottom:10px;">
        <div style="font-size:10.5px;font-weight:700;letter-spacing:1px;color:#99EFE5;margin-bottom:4px;">YOUR DISPATCH MESSAGE (MUST ARRIVE EXACTLY AS WRITTEN)</div>
        <div style="font-family:'Cutive Mono',monospace;font-size:14px;color:#FFFFFF;word-break:break-word;">"${esc(st.currentMessage)}"</div>
      </div>

      <div style="padding:10px 13px;border-radius:11px;background:#18191B;border:1px solid #6b584f;margin-bottom:12px;">
        <div style="font-size:11px;font-weight:700;color:#FFB68E;margin-bottom:3px;">👑 WHO NEEDS TO RECEIVE IT</div>
        <div style="font-size:12.5px;line-height:1.45;color:#E7DFDA;">
          <b>Village Headman</b> (East Manor) — Goal: <b>${st.targetCleanDeliveries} clean delivery(s)</b> or banish <b>${st.targetTraitors} traitor(s)</b>.<br/>
          <span style="font-size:11.5px;color:#99EFE5;">
            ${isClassic
              ? 'Any active villager can hand off to the Headman as long as your chain visits N−1 villagers.'
              : `Accepted Exit Villagers → Headman: <b>${exitNames.join(', ') || 'See green rings on map'}</b>`}
          </span>
        </div>
      </div>

      <div style="font-size:11.5px;font-weight:700;color:#FFB68E;margin-bottom:6px;">🏘️ AVAILABLE VILLAGERS (${activeVillagers.length})</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(195px,1fr));gap:7px;margin-bottom:12px;">
        ${villagerChipsHtml}
      </div>

      <div style="font-size:11.5px;font-weight:700;color:#FFB68E;margin-bottom:6px;">🧭 SYMBOLS & MEANINGS</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:7px;margin-bottom:16px;">
        ${symbolsHtml}
      </div>

      <div style="display:flex;justify-content:flex-end;">
        <button id="vg-briefing-continue" type="button" style="padding:10px 22px;border-radius:10px;border:1.5px solid #FFB68E;background:#B45309;color:#FFFFFF;cursor:pointer;font-weight:700;font-size:13px;">CONTINUE TO GAME →</button>
      </div>
    `;

    wrap.appendChild(card);
    document.body.appendChild(wrap);
    this.briefingWrap = wrap;

    const stopEvt = e => e.stopPropagation();
    ['pointerdown', 'mousedown', 'mouseup', 'click', 'touchstart', 'keydown', 'keyup', 'keypress'].forEach(ev =>
      wrap.addEventListener(ev, stopEvt)
    );

    const onContinue = () => {
      SoundFX.playClick();
      if (this.briefingWrap) {
        this.briefingWrap.remove();
        this.briefingWrap = null;
      }
      this.roundState.briefingShown = true;
      this.isModalOpen = false;
      if (this.input?.keyboard) this.input.keyboard.enabled = true;
      this.maybeStartLevel1Tour();
    };

    const btn = card.querySelector('#vg-briefing-continue');
    if (btn) {
      btn.onclick = onContinue;
      setTimeout(() => btn.focus(), 40);
    }
    wrap.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === 'Escape') onContinue();
    };
  }

  maybeStartLevel1Tour() {
    if (this.levelNumber !== 1 || this.roundState.tourCompleted || this.isModalOpen) return;

    const steps = [
      {
        title: 'Secret Dispatch Message',
        body: 'Why we need it: Deliver this exact sentence to the 👑 Village Headman unchanged. If a Traitor sits in your path, they secretly alter it! Tap ✏️ Edit anytime to test a new phrase.',
        prefer: 'right',
        getRect: () => this.msgBoxRect
      },
      {
        title: 'Walk & Call Out [E]',
        body: 'Why we need it: Walk along village roads (WASD/Arrows or D-Pad) up to any cottage door, then press [E] or click CALL OUT to summon the villager and see who they link to.',
        prefer: 'above',
        getRect: () => this.mapInspectRect
      },
      {
        title: 'Full Map & Zoom (− / +)',
        body: 'Why we need it: Spot the 👑 Headman, green Safe/Exit villagers, and your amber path across the whole village at once. Use − / + or scroll wheel to zoom in or out.',
        prefer: 'left',
        getRect: () => ({
          x: this.minimapRect.x,
          y: this.minimapRect.y,
          w: this.minimapRect.w,
          h: (this.zoomRect.y + this.zoomRect.h) - this.minimapRect.y
        })
      },
      {
        title: 'Auto-Complete Route (⚡ Auto)',
        body: 'Why we need it: Need a fast valid path? ⚡ Auto builds a legal chain from your selected starter to a Headman exit so you can test routes quickly or tweak hops with ↩ Undo.',
        prefer: 'below',
        getRect: () => this.hudButtons.auto.rect
      },
      {
        title: 'Dispatch Message (🚀 Dispatch)',
        body: 'Why we need it: Once your route meets the minimum hops and ends at a Headman exit, click 🚀 Dispatch to send the messenger and test if the message arrives intact!',
        prefer: 'below',
        getRect: () => this.hudButtons.dispatch.rect
      },
      {
        title: 'Clue Log & Accuse (⚖️ Accuse)',
        body: 'Why we need it: Tampered dispatches leave clues showing how the text changed. Open ⚖️ Accuse to compare clues, deduce who the Traitor is, and banish them!',
        prefer: 'below',
        getRect: () => this.hudButtons.accuse.rect
      },
      {
        title: 'Lives (❤️) & Sends Left',
        body: 'Why we need it: You have ❤️ 3 Lives and limited Sends. Clean deliveries mark route villagers SAFE ✓; hitting a traitor costs 1 Life. Clear the target deliveries or catch the traitor to win!',
        prefer: 'right',
        getRect: () => this.hudStatsRect
      }
    ];

    this.featureTour = new FeatureTour(this, steps, () => {
      this.roundState.tourCompleted = true;
    });
    this.featureTour.start();
  }

  goToInvestigationScene() {
    this.saveNormalizedPlayerPos();
    this.roundState.activeRoute = [...this.route];
    this.scene.start('InvestigationScene', this.roundState);
  }
}
