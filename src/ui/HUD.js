import Phaser from 'phaser';
import { GameHistoryManager } from '../gameLogic/gameHistory.js';
import { SoundFX } from '../utils/audioSystem.js';

export class HUD extends Phaser.GameObjects.Container {
  constructor(scene, levelNumber) {
    super(scene, 0, 0);
    this.scene = scene;
    this.levelNumber = levelNumber;
    scene.add.existing(this);
    this.setDepth(5000);

    const { width, height } = scene.scale;
    const playerName = GameHistoryManager.getPlayerName();

    // 1. Top-Left Player Stats (Matching Figma Specs)
    const portraitBg = scene.add.rectangle(45, 45, 54, 54, 0x1e293b, 0.95)
      .setStrokeStyle(2, 0x94a3b8);
    const portraitIcon = scene.add.image(45, 45, 'player_hero').setScale(1.1);

    const nameLabel = scene.add.text(82, 10, `🕵️ ${playerName}`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '12px',
      fontWeight: 'bold',
      color: '#fbbf24'
    });

    const lvText = scene.add.text(82, 25, `Lv. ${this.levelNumber} Investigator`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '11px',
      fontWeight: 'bold',
      color: '#94a3b8'
    });

    // Attempts Bar (Red - 110x18 px)
    const hpBg = scene.add.rectangle(82, 42, 110, 18, 0x450a0a, 0.9)
      .setOrigin(0, 0.5)
      .setStrokeStyle(1, 0xef4444);
    this.attemptsFill = scene.add.rectangle(83, 42, 108, 14, 0xdc2626, 1)
      .setOrigin(0, 0.5);
    this.attemptsText = scene.add.text(137, 42, '❤️❤️❤️ 3 / 3', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '10px',
      fontWeight: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5);

    // Score Bar (Blue - 110x18 px)
    const mpBg = scene.add.rectangle(82, 64, 110, 18, 0x172554, 0.9)
      .setOrigin(0, 0.5)
      .setStrokeStyle(1, 0x3b82f6);
    const mpFill = scene.add.rectangle(83, 64, 108, 14, 0x2563eb, 1)
      .setOrigin(0, 0.5);
    this.scoreText = scene.add.text(137, 64, '🏆 0 pts', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '10px',
      fontWeight: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5);

    // 2. Main Quest Tracker Banner (190x44 px)
    const questBg = scene.add.rectangle(110, 115, 190, 44, 0x0f172a, 0.9)
      .setStrokeStyle(1, 0xf59e0b);
    const questTitle = scene.add.text(25, 100, '⚠️ Main Quest', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '12px',
      fontWeight: 'bold',
      color: '#f59e0b'
    });
    const questDesc = scene.add.text(25, 118, 'Talk to villagers & find the villain >', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '10px',
      color: '#e2e8f0'
    });

    // 3. Top-Right Minimap Frame (100x100 px)
    const mapSize = 100;
    const mapX = width - 65;
    const mapY = 65;

    const minimapBg = scene.add.rectangle(mapX, mapY, mapSize, mapSize, 0x0f172a, 0.9)
      .setStrokeStyle(2, 0x64748b);
    const minimapTitle = scene.add.text(mapX, 10, 'VILLAGE MAP', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '10px',
      fontWeight: 'bold',
      color: '#94a3b8'
    }).setOrigin(0.5, 0);

    const mapDots = [
      scene.add.circle(mapX - 25, mapY - 25, 4, 0xdc2626), // House 1
      scene.add.circle(mapX + 25, mapY - 25, 4, 0xdc2626), // House 2
      scene.add.circle(mapX, mapY - 30, 5, 0xfbbf24),       // Temple
      scene.add.circle(mapX + 20, mapY + 25, 4, 0x16a34a), // Farm
      scene.add.circle(mapX - 25, mapY + 25, 4, 0x3b82f6)  // Well
    ];

    this.playerMapMarker = scene.add.triangle(mapX, mapY, 0, 7, 4, -4, -4, -4, 0xfacc15);

    const pauseBtn = scene.add.rectangle(width - 25, 25, 28, 28, 0x334155, 1)
      .setInteractive({ useHandCursor: true })
      .setStrokeStyle(1, 0x64748b);
    const pauseText = scene.add.text(width - 25, 25, '⏸', { fontSize: '14px', color: '#ffffff' }).setOrigin(0.5);
    pauseBtn.on('pointerdown', () => {
      if (scene.showPauseModal) {
        SoundFX.playClick();
        scene.showPauseModal();
      }
    });

    // 4. Bottom-Left D-Pad Touch Controller (90px)
    const padX = 75;
    const padY = height - 75;

    const padOuter = scene.add.circle(padX, padY, 42, 0x1e293b, 0.75)
      .setStrokeStyle(2, 0x64748b)
      .setInteractive();

    const padCenter = scene.add.circle(padX, padY, 16, 0x475569, 0.9);

    const arrowUp = scene.add.text(padX, padY - 28, '▲', { fontSize: '12px', color: '#94a3b8' }).setOrigin(0.5);
    const arrowDown = scene.add.text(padX, padY + 28, '▼', { fontSize: '12px', color: '#94a3b8' }).setOrigin(0.5);
    const arrowLeft = scene.add.text(padX - 28, padY, '◀', { fontSize: '12px', color: '#94a3b8' }).setOrigin(0.5);
    const arrowRight = scene.add.text(padX + 28, padY, '▶', { fontSize: '12px', color: '#94a3b8' }).setOrigin(0.5);

    // Interactive Touch/Mouse D-Pad Controls
    const handleDPadInput = (pointer) => {
      if (!pointer.isDown) return;
      const dx = pointer.x - padX;
      const dy = pointer.y - padY;
      const len = Math.sqrt(dx * dx + dy * dy);
      if (len > 5) {
        const vx = dx / len;
        const vy = dy / len;
        if (scene.movementSystem) {
          scene.movementSystem.setJoystickVector(vx, vy);
        }
      }
    };

    padOuter.on('pointerdown', handleDPadInput);
    padOuter.on('pointermove', handleDPadInput);
    padOuter.on('pointerup', () => {
      if (scene.movementSystem) scene.movementSystem.setJoystickVector(0, 0);
    });
    padOuter.on('pointerout', () => {
      if (scene.movementSystem) scene.movementSystem.setJoystickVector(0, 0);
    });

    // 5. Bottom-Right Action (64px) & Sprint (48px) Buttons
    const actBtnX = width - 70;
    const actBtnY = height - 70;

    this.actionBtn = scene.add.circle(actBtnX, actBtnY, 32, 0x059669, 0.95)
      .setInteractive({ useHandCursor: true })
      .setStrokeStyle(2, 0x34d399);

    const actionIcon = scene.add.text(actBtnX, actBtnY - 2, '🗣️', { fontSize: '24px' }).setOrigin(0.5);
    const actionLabel = scene.add.text(actBtnX, actBtnY + 18, 'TALK', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '9px',
      fontWeight: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5);

    this.actionBtn.on('pointerdown', () => {
      if (scene.isModalOpen || scene.activeDialogueContainer) return;
      if (scene.nearbyVillager) {
        scene.openDialogueWindow(scene.nearbyVillager);
      }
    });

    // Sprint Button (48px)
    const sprintX = actBtnX - 70;
    const sprintY = actBtnY + 10;
    const sprintBtn = scene.add.circle(sprintX, sprintY, 24, 0x2563eb, 0.95)
      .setInteractive({ useHandCursor: true })
      .setStrokeStyle(2, 0x60a5fa);

    const sprintIcon = scene.add.text(sprintX, sprintY, '🏃', { fontSize: '18px' }).setOrigin(0.5);

    sprintBtn.on('pointerdown', () => {
      if (scene.player) scene.player.speed = 320;
      sprintBtn.setFillStyle(0x3b82f6);
    });
    sprintBtn.on('pointerup', () => {
      if (scene.player) scene.player.speed = 220;
      sprintBtn.setFillStyle(0x2563eb);
    });
    sprintBtn.on('pointerout', () => {
      if (scene.player) scene.player.speed = 220;
      sprintBtn.setFillStyle(0x2563eb);
    });

    this.add([
      portraitBg, portraitIcon, nameLabel, lvText, hpBg, this.attemptsFill, this.attemptsText, mpBg, mpFill, this.scoreText,
      questBg, questTitle, questDesc, minimapBg, minimapTitle, ...mapDots,
      this.playerMapMarker, pauseBtn, pauseText, padOuter, padCenter, arrowUp, arrowDown, arrowLeft, arrowRight,
      this.actionBtn, actionIcon, actionLabel, sprintBtn, sprintIcon
    ]);
  }

  updateStats(score, attempts) {
    const clampedAttempts = Math.max(0, Math.min(3, attempts));
    this.attemptsFill.width = (108 * clampedAttempts) / 3;
    this.attemptsText.setText(`${'❤️'.repeat(clampedAttempts)}${'🖤'.repeat(3 - clampedAttempts)} ${clampedAttempts} / 3`);
    this.scoreText.setText(`🏆 ${score} pts`);
  }

  updatePlayerMarker(playerX, playerY, width, height) {
    const normX = (playerX / width) * 75 - 37.5;
    const normY = (playerY / height) * 75 - 37.5;
    this.playerMapMarker.setPosition(width - 65 + normX, 65 + normY);
  }
}

