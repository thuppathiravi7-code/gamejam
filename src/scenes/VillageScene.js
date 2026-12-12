import Phaser from 'phaser';
import { generatePixelAssets } from '../utils/assetGenerator.js';
import { getLevelConfig } from '../gameLogic/levels.js';
import { generateVillagers } from '../gameLogic/villagers.js';
import { getRandomMessage, createCustomMessage, MESSAGE_SUGGESTIONS } from '../gameLogic/message.js';
import { CommunicationNetwork } from '../gameLogic/transmission.js';
import { VillainManager } from '../gameLogic/villain.js';
import { ScoreManager } from '../gameLogic/scoring.js';
import { SoundFX } from '../utils/audioSystem.js';

import { Player } from '../entities/Player.js';
import { VillagerEntity } from '../entities/Villager.js';
import { MovementSystem } from '../systems/MovementSystem.js';
import { CollisionSystem } from '../systems/CollisionSystem.js';
import { SpawningSystem } from '../systems/SpawningSystem.js';
import { RoadSystem } from '../systems/RoadSystem.js';
import { HUD } from '../ui/HUD.js';
import { DialogueBox } from '../ui/DialogueBox.js';

export class VillageScene extends Phaser.Scene {
  constructor() {
    super({ key: 'VillageScene' });
  }

  init(data) {
    this.levelNumber = data.level || 1;
    this.score = data.score || 0;
    this.attempts = data.attempts !== undefined ? data.attempts : 3;
    this.activeDialogueContainer = null;
    this.nearbyVillager = null;
    this.userSentenceText = data.customSentence || null;
  }

  preload() {
    // Kenney Town PNG Assets Preloads (Extracted 2.5D & HD Assets)
    const loadAsset = (key, path1, path2) => {
      this.load.image(key, path1);
    };

    loadAsset('tree_preview', '/assets/fantasy-town/Previews/tree.png');
    loadAsset('tree_high_preview', '/assets/fantasy-town/Previews/tree-high.png');
    loadAsset('fountain_preview', '/assets/fantasy-town/Previews/fountain-round.png');
    loadAsset('cart_preview', '/assets/fantasy-town/Previews/cart.png');
    loadAsset('stall_green', '/assets/fantasy-town/Previews/stall-green.png');
    loadAsset('stall_red', '/assets/fantasy-town/Previews/stall-red.png');
    loadAsset('lantern_preview', '/assets/fantasy-town/Previews/lantern.png');
    loadAsset('fence_preview', '/assets/fantasy-town/Previews/fence.png');
    loadAsset('windmill_preview', '/assets/fantasy-town/Previews/windmill.png');

    // Kenney Sketch Town 2.5D Building & Structure Tiles
    loadAsset('house_sketch_1', '/assets/sketch-town/Tiles/building_stackBeige_E.png');
    loadAsset('house_sketch_2', '/assets/sketch-town/Tiles/building_stack_E.png');
    loadAsset('castle_tower', '/assets/sketch-town/Tiles/castle_endRound_E.png');
    loadAsset('castle_ruined', '/assets/sketch-town/Tiles/castle_endRuined_E.png');
    loadAsset('balcony_wood', '/assets/sketch-town/Tiles/balcony_wood_E.png');
    loadAsset('balcony_stone', '/assets/sketch-town/Tiles/balcony_stone_E.png');
    loadAsset('building_corner', '/assets/sketch-town/Tiles/building_stackCornerBeige_E.png');
    loadAsset('well_2d', '/assets/sketch-town/Tiles/well_E.png');
    loadAsset('farm_wheat_2d', '/assets/sketch-town/Tiles/furrow_cropWheat_E.png');
    loadAsset('tree_pine_2d', '/assets/sketch-town/Tiles/tree_pineLarge_E.png');
    loadAsset('fence_wood_2d', '/assets/sketch-town/Tiles/fence_wood_E.png');
  }

  create() {
    const { width, height } = this.scale;
    this.levelConfig = getLevelConfig(this.levelNumber);

    // 0. Initialize Strict Road Movement Constraint System
    this.roadSystem = new RoadSystem(width, height);

    // 1. Generate Character Textures & Backup Terrain
    generatePixelAssets(this);

    // 2. Setup Logic Managers
    this.villainManager = new VillainManager();
    this.scoreManager = new ScoreManager(3);
    this.scoreManager.totalScore = this.score;
    this.scoreManager.attemptsRemaining = this.attempts;
    this.scoreManager.startRound();

    // 3. Generate Villagers & Network Structure
    this.villagers = generateVillagers(this.levelConfig.villagerCount);
    this.secretVillain = this.villainManager.assignSecretVillain(this.villagers);

    this.network = new CommunicationNetwork();
    this.network.buildTopology(this.villagers, this.levelConfig.mode);

    // 4. Render Village Environment with Expanded 1280x860 Map
    this.renderEnvironment(width, height);

    // 5. Spawn Villager Entities Right Beside Road Edge
    this.spawnVillagers(width, height);

    // 6. Create Player & Systems (Starting at West Road Entrance)
    this.player = new Player(this, 120, 480);
    this.movementSystem = new MovementSystem(this, this.player);
    this.collisionSystem = new CollisionSystem(this);
    this.collisionSystem.setupPlayerCollisions(this.player);

    // 7. Render Modular HUD
    this.hud = new HUD(this, this.levelNumber);

    // 8. Proximity Talk Prompt UI
    this.talkPrompt = this.add.text(0, 0, '[E] TALK 💬', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '14px',
      fontWeight: 'bold',
      color: '#fbbf24',
      backgroundColor: '#1e1b2e',
      padding: { x: 8, y: 4 }
    }).setOrigin(0.5).setDepth(6000).setVisible(false);

    // 9. Prompt Custom Sentence Modal if not set
    if (!this.userSentenceText) {
      this.promptCustomSentenceModal(width, height);
    } else {
      this.runTransmission(this.userSentenceText);
    }
  }

  promptCustomSentenceModal(width, height) {
    const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.75).setDepth(10000);
    const modalBg = this.add.rectangle(width / 2, height / 2, 650, 440, 0x1e1b2e, 1)
      .setStrokeStyle(3, 0xf59e0b).setDepth(10001);

    const title = this.add.text(width / 2, height / 2 - 180, '✍️ CREATE ORIGINAL VILLAGE MESSAGE', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '20px',
      fontWeight: 'bold',
      color: '#f59e0b'
    }).setOrigin(0.5).setDepth(10002);

    const desc = this.add.text(width / 2, height / 2 - 145, 'Enter your own secret sentence to pass through the village network:\n(The secret Villain will alter a word in your custom message!)', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '13px',
      color: '#cbd5e1',
      align: 'center'
    }).setOrigin(0.5).setDepth(10002);

    let selectedSentence = "I love my village.";

    // Active Selected Sentence Display Box
    const selectedBox = this.add.rectangle(width / 2, height / 2 - 80, 560, 48, 0x0f172a, 1)
      .setStrokeStyle(2, 0x3b82f6).setDepth(10002);

    const selectedDisplay = this.add.text(width / 2, height / 2 - 80, `"${selectedSentence}"`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '15px',
      fontWeight: 'bold',
      color: '#a6e3a1'
    }).setOrigin(0.5).setDepth(10003);

    // Type Custom Button
    const typeBtn = this.add.rectangle(width / 2 - 140, height / 2 - 20, 240, 38, 0x3b82f6, 1)
      .setInteractive({ useHandCursor: true }).setDepth(10002);
    this.add.text(width / 2 - 140, height / 2 - 20, '✏️ TYPE CUSTOM SENTENCE', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '13px',
      fontWeight: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5).setDepth(10003);

    typeBtn.on('pointerdown', () => {
      SoundFX.playClick();
      const input = window.prompt("Type your custom original sentence:", selectedSentence);
      if (input && input.trim()) {
        selectedSentence = input.trim();
        selectedDisplay.setText(`"${selectedSentence}"`);
      }
    });

    // Preset Suggestions Header
    const presetHeader = this.add.text(width / 2, height / 2 + 25, 'OR PICK A QUICK SUGGESTION:', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '12px',
      fontWeight: 'bold',
      color: '#94a3b8'
    }).setOrigin(0.5).setDepth(10002);

    const modalGroup = [overlay, modalBg, title, desc, selectedBox, selectedDisplay, typeBtn, presetHeader];
    const presets = MESSAGE_SUGGESTIONS.slice(0, 3);
    let chipY = height / 2 + 55;

    presets.forEach((pText) => {
      const chipBg = this.add.rectangle(width / 2, chipY, 560, 32, 0x111827, 0.9)
        .setInteractive({ useHandCursor: true })
        .setStrokeStyle(1, 0x374151).setDepth(10002);

      const chipLabel = this.add.text(width / 2, chipY, `"${pText}"`, {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: '12px',
        color: '#e2e8f0'
      }).setOrigin(0.5).setDepth(10003);

      chipBg.on('pointerdown', () => {
        SoundFX.playClick();
        selectedSentence = pText;
        selectedDisplay.setText(`"${selectedSentence}"`);
      });

      modalGroup.push(chipBg, chipLabel);
      chipY += 38;
    });

    // START TRANSMISSION BUTTON
    const startTransBtn = this.add.rectangle(width / 2, height / 2 + 180, 260, 48, 0x059669, 1)
      .setInteractive({ useHandCursor: true })
      .setStrokeStyle(2, 0x34d399).setDepth(10002);

    const startTransText = this.add.text(width / 2, height / 2 + 180, 'START TRANSMISSION 🚀', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '16px',
      fontWeight: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5).setDepth(10003);

    startTransBtn.on('pointerdown', () => {
      SoundFX.playClick();
      modalGroup.forEach(el => el.destroy());
      startTransBtn.destroy();
      startTransText.destroy();

      this.userSentenceText = selectedSentence;
      this.runTransmission(selectedSentence);
    });
  }

  runTransmission(sentenceText) {
    this.messageTemplate = createCustomMessage(sentenceText);
    this.simulationResult = this.network.simulateTransmission(
      this.villagers,
      this.messageTemplate,
      this.villagers[0].id
    );
  }

  renderEnvironment(width, height) {
    // 1. Base Layer: Tiled Grass Ground (Depth 0)
    for (let x = 0; x < width; x += 64) {
      for (let y = 0; y < height; y += 64) {
        this.add.image(x + 32, y + 32, 'tile_grass').setDepth(0);
      }
    }

    // 2. River Stream Graphics (Left Side)
    const riverG = this.add.graphics().setDepth(1);
    riverG.fillStyle(0x38bdf8, 0.95);
    riverG.beginPath();
    riverG.moveTo(0, 360);
    riverG.lineTo(60, 410);
    riverG.lineTo(100, 520);
    riverG.lineTo(40, 640);
    riverG.lineTo(0, 860);
    riverG.lineTo(160, 860);
    riverG.lineTo(120, 640);
    riverG.lineTo(150, 480);
    riverG.lineTo(80, 360);
    riverG.closePath();
    riverG.fillPath();

    // River Shore Bank Rocks
    riverG.fillStyle(0x64748b, 1);
    const riverRocks = [
      [20, 400, 6], [45, 460, 8], [60, 530, 7], [85, 620, 9], [120, 740, 10], [140, 800, 8]
    ];
    riverRocks.forEach(([rx, ry, rr]) => riverG.fillCircle(rx, ry, rr));

    // 3. Render Orange/Yellow Road Network Graphics
    const roadG = this.add.graphics().setDepth(2);
    if (this.roadSystem) {
      this.roadSystem.drawRoads(roadG);
    }

    // Helper for 2.5D Depth-Sorted Props
    const addProp = (key, x, y, scale = 1.0) => {
      return this.add.image(x, y, key).setDepth(y).setScale(scale);
    };

    // 4. Wooden Arch Bridge across River
    addProp('wooden_bridge', 100, 480, 1.15);

    // 5. Central Water Pond (Lake) with Lily Pads & Shore Rocks
    const pondG = this.add.graphics().setDepth(400);
    pondG.fillStyle(0x38bdf8, 0.95);
    pondG.fillEllipse(640, 410, 260, 140);
    pondG.lineStyle(4, 0x0284c7, 1);
    pondG.strokeEllipse(640, 410, 260, 140);

    // Lily Pads inside Pond
    pondG.fillStyle(0x22c55e, 1);
    pondG.fillCircle(570, 400, 10);
    pondG.fillCircle(590, 420, 8);
    pondG.fillCircle(680, 390, 12);
    pondG.fillCircle(700, 420, 9);
    pondG.fillCircle(640, 450, 11);

    // Shoreline Rocks & Wooden Fence
    const pondRocks = [
      [530, 390, 6], [550, 360, 8], [590, 350, 7], [670, 350, 8],
      [730, 370, 9], [750, 410, 7], [730, 450, 8], [670, 470, 7]
    ];
    pondG.fillStyle(0x64748b, 1);
    pondRocks.forEach(([prx, pry, prr]) => pondG.fillCircle(prx, pry, prr));

    addProp('fence_wood_2d', 720, 460, 0.85);

    // 6. Grand Temple (North / Top-Center)
    addProp('grand_temple', 640, 130, 1.15);

    // 7. Water Wells
    addProp('water_well_roof', 330, 160, 1.0);  // Well 1 (North-West)
    addProp('water_well_roof', 880, 600, 1.0);  // Well 2 (South-East)

    // 8. Farm Fields & Haystacks (Expanded Layout)
    addProp('farm_field_plot', 110, 220, 1.0);  // Farm 1 Top-Left
    addProp('farm_field_plot', 1040, 190, 1.0); // Farm 2 Top-Right
    addProp('farm_field_plot', 1080, 580, 1.0); // Farm 3 Bottom-Right

    addProp('haystack', 90, 110, 1.0);   // Haystack 1 Top-Left
    addProp('haystack', 1160, 360, 1.0); // Haystack 2 East
    addProp('cart_preview', 1060, 410, 0.85); // Merchant Cart

    // 9. Red Roof Cottages (11 Cottages filling expanded space)
    addProp('red_roof_cottage', 180, 105, 0.95);  // House 1 Top-Left
    addProp('red_roof_cottage', 145, 390, 0.95);  // House 2 Middle-West 1
    addProp('red_roof_cottage', 295, 430, 0.95);  // House 3 Center-West
    addProp('red_roof_cottage', 425, 290, 0.95);  // House 4 Inner NW
    addProp('red_roof_cottage', 315, 660, 1.1);   // House 5 Bottom-Left Main
    addProp('red_roof_cottage', 480, 660, 0.95);  // House 6 Bottom-Center
    addProp('red_roof_cottage', 740, 720, 0.95);  // House 7 Bottom-Right
    addProp('red_roof_cottage', 960, 65, 0.95);   // House 8 Top-Right
    addProp('red_roof_cottage', 1020, 335, 0.95); // House 9 Middle-East
    addProp('red_roof_cottage', 1220, 240, 0.95); // House 10 Expanded East
    addProp('red_roof_cottage', 1220, 720, 0.95); // House 11 Expanded SE

    // Fences around cottages
    addProp('fence_wood_2d', 30, 140, 0.85);
    addProp('fence_wood_2d', 210, 740, 0.85);
    addProp('fence_wood_2d', 680, 780, 0.85);

    // 10. Lush Canopy Trees & Shrubs
    const treePositions = [
      [40, 80], [120, 40], [240, 40], [380, 40], [480, 40], [780, 40], [1120, 40],
      [40, 260], [40, 720], [40, 820], [210, 700], [310, 820], [420, 820],
      [750, 740], [880, 800], [1180, 800], [1240, 560], [1240, 320],
      [520, 260], [560, 260], [310, 360], [600, 700]
    ];
    treePositions.forEach(([tx, ty]) => addProp('lush_tree', tx, ty, 0.9));

    // 11. Parchment Map Legend Card (Bottom-Right Corner)
    const legendContainer = this.add.container(1140, 740).setDepth(900);
    const legendBg = this.add.image(0, 0, 'legend_card');

    const legendTitle = this.add.text(0, -70, 'Legend', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '14px',
      fontWeight: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5);

    const legendItems = [
      { icon: '🏠', text: 'House' },
      { icon: '🌳', text: 'Tree' },
      { icon: '⛲', text: 'Well' },
      { icon: '🌿', text: 'Greenery' },
      { icon: '🛕', text: 'Temple' },
      { icon: '🌾', text: 'Farm Field' },
      { icon: '🌊', text: 'Water Body' },
      { icon: '🛤️', text: 'Road' }
    ];

    let iy = -45;
    legendItems.forEach(item => {
      const iconTxt = this.add.text(-52, iy, item.icon, { fontSize: '11px' }).setOrigin(0, 0.5);
      const labelTxt = this.add.text(-25, iy, item.text, {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: '10px',
        fontWeight: 'bold',
        color: '#451a03'
      }).setOrigin(0, 0.5);

      legendContainer.add([iconTxt, labelTxt]);
      iy += 15;
    });

    legendContainer.add([legendBg, legendTitle]);
  }

  spawnVillagers(width, height) {
    this.villagerEntities = [];

    this.villagers.forEach((v, idx) => {
      let startPos = { x: 200 + (idx % 6) * 120, y: 300 + Math.floor(idx / 6) * 100 };
      if (this.roadSystem) {
        startPos = this.roadSystem.getRandomRoadTarget(0, 0);
      }
      v.x = startPos.x;
      v.y = startPos.y;

      const avatarKey = `npc_human_${(idx % 8) + 1}`;
      const entity = new VillagerEntity(this, v, v.x, v.y, avatarKey);
      this.villagerEntities.push(entity);
    });
  }

  update(time, delta) {
    const { width, height } = this.scale;

    // Movement & Inputs
    this.movementSystem.update();

    // Strict World Border Clamping
    this.player.x = Phaser.Math.Clamp(this.player.x, 35, width - 35);
    this.player.y = Phaser.Math.Clamp(this.player.y, 100, height - 80);

    // Update HUD Minimap Marker
    this.hud.updatePlayerMarker(this.player.x, this.player.y, width, height);

    // Update All Roadside Patrolling Villagers
    this.villagerEntities.forEach(ve => ve.update(time, delta, this.player));

    // Proximity Detection for Conversation
    let closestNpc = null;
    let minDistance = 75;

    this.villagerEntities.forEach(ve => {
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, ve.x, ve.y);
      if (dist < minDistance) {
        minDistance = dist;
        closestNpc = ve.villagerData;
      }
    });

    this.nearbyVillager = closestNpc;

    if (closestNpc) {
      this.talkPrompt.setPosition(this.player.x, this.player.y - 45).setVisible(true);

      if (this.movementSystem.isInteractJustPressed()) {
        this.openDialogueWindow(closestNpc);
      }
    } else {
      this.talkPrompt.setVisible(false);
    }
  }

  openDialogueWindow(villager) {
    if (this.activeDialogueContainer) this.activeDialogueContainer.destroy();

    this.activeDialogueContainer = new DialogueBox(
      this,
      villager,
      this.villagers,
      (accusedId) => this.verifyAccusation(accusedId),
      () => this.goToInvestigationScene()
    );
  }

  verifyAccusation(accusedId) {
    const isCorrect = (accusedId === this.secretVillain.id);
    const attemptResult = this.scoreManager.registerAttempt(isCorrect, this.levelNumber - 1);

    if (isCorrect) {
      this.scene.start('ResultScene', {
        success: true,
        levelNumber: this.levelNumber,
        secretVillain: this.secretVillain,
        accusedId,
        scoreGained: attemptResult.scoreGained,
        totalScore: this.scoreManager.totalScore
      });
    } else {
      if (attemptResult.gameOver) {
        this.scene.start('ResultScene', {
          success: false,
          levelNumber: this.levelNumber,
          secretVillain: this.secretVillain,
          accusedId,
          scoreGained: 0,
          totalScore: this.scoreManager.totalScore
        });
      } else {
        this.openDialogueWindow(this.villagers.find(v => v.id === accusedId));
      }
    }
  }

  goToInvestigationScene() {
    this.scene.start('InvestigationScene', {
      levelNumber: this.levelNumber,
      villagers: this.villagers,
      network: this.network,
      simulationResult: this.simulationResult,
      secretVillain: this.secretVillain,
      scoreManager: this.scoreManager
    });
  }
}
