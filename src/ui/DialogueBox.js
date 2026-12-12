import Phaser from 'phaser';
import { SoundFX } from '../utils/audioSystem.js';

export class DialogueBox extends Phaser.GameObjects.Container {
  constructor(scene, villager, villagersList, onAccuse, onViewEvidence) {
    const { width, height } = scene.scale;
    super(scene, width / 2, height / 2);
    this.scene = scene;
    this.villager = villager;
    scene.add.existing(this);
    this.setDepth(10000);

    // Play talk sound
    SoundFX.playTalk();

    // Dark backdrop overlay
    const overlay = scene.add.rectangle(0, 0, width, height, 0x000000, 0.75);

    // Box container (600x360 px - Exact Figma Specs)
    const boxW = 600;
    const boxH = 360;
    const boxBg = scene.add.rectangle(0, 0, boxW, boxH, 0x1e1b2e, 0.98)
      .setStrokeStyle(3, 0xf59e0b);

    // Header Title
    const title = scene.add.text(0, -145, `INVESTIGATING VILLAGER: ${villager.id} - ${villager.name}`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '18px',
      fontWeight: 'bold',
      color: '#f59e0b'
    }).setOrigin(0.5);

    // Avatar Portrait Card (100x110 px)
    const avatarKey = `npc_human_${(villagersList.indexOf(villager) % 8) + 1}`;
    const avatarBg = scene.add.rectangle(-220, -40, 100, 110, 0x0f172a, 1)
      .setStrokeStyle(2, 0x64748b);
    const avatarImg = scene.add.image(-220, -50, avatarKey).setScale(2.2);

    const traitLabel = scene.add.text(-220, 32, `${villager.trait.icon} ${villager.trait.name}`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '11px',
      fontWeight: 'bold',
      color: '#a78bfa'
    }).setOrigin(0.5);

    // Quote
    const quoteText = scene.add.text(-150, -90, `"${villager.trait.dialogue}"`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '13px',
      fontStyle: 'italic',
      color: '#cbd5e1',
      wordWrap: { width: 390 }
    });

    // Transmission Memory & Suspicion Rating Meter
    const recMsg = villager.getPrimaryReceivedMessage() || "Original Sender";
    const fwdMsg = villager.getPrimaryForwardedMessage() || "(End of transmission line)";

    const isAltered = (recMsg !== "Original Sender" && recMsg !== fwdMsg);
    const suspicionText = isAltered
      ? '🔴 SUSPICION LEVEL: 100% (WORD ALTERED HERE!)'
      : '🟢 SUSPICION LEVEL: 0% (MESSAGE PASSED INTACT)';
    const meterColor = isAltered ? 0xef4444 : 0x10b981;

    const suspicionBg = scene.add.rectangle(45, -45, 390, 22, 0x0f172a, 1)
      .setStrokeStyle(1, meterColor);
    const suspicionFill = scene.add.rectangle(-150 + (isAltered ? 195 : 0), -45, isAltered ? 390 : 0, 18, meterColor, 0.8);
    const suspicionLabel = scene.add.text(45, -45, suspicionText, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '11px',
      fontWeight: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5);

    // Message Log Box (#0f172a background)
    const logBox = scene.add.rectangle(45, 25, 390, 100, 0x0f172a, 0.95)
      .setStrokeStyle(1, 0x334155);

    const logRecHeader = scene.add.text(-140, -15, '📥 Received Message:', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '12px',
      fontWeight: 'bold',
      color: '#a6e3a1'
    });
    const logRecBody = scene.add.text(-140, 2, `"${recMsg}"`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '12px',
      fontStyle: 'italic',
      color: '#f8fafc',
      wordWrap: { width: 370 }
    });

    const logFwdHeader = scene.add.text(-140, 26, '📤 Forwarded Message:', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '12px',
      fontWeight: 'bold',
      color: '#f38ba8'
    });
    const logFwdBody = scene.add.text(-140, 43, `"${fwdMsg}"`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '12px',
      fontStyle: 'italic',
      color: '#f8fafc',
      wordWrap: { width: 370 }
    });

    // Accuse Button (180x44 px Red)
    const accuseBtn = scene.add.rectangle(-110, 125, 180, 44, 0xdc2626, 1)
      .setInteractive({ useHandCursor: true })
      .setStrokeStyle(2, 0xf87171);

    const accuseText = scene.add.text(-110, 125, 'ACCUSE VILLAIN ⚖️', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '14px',
      fontWeight: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5);

    accuseBtn.on('pointerdown', () => {
      SoundFX.playClick();
      this.destroy();
      onAccuse(villager.id);
    });

    // All Evidence Button (180x44 px Blue)
    const viewLogsBtn = scene.add.rectangle(90, 125, 180, 44, 0x2563eb, 1)
      .setInteractive({ useHandCursor: true })
      .setStrokeStyle(2, 0x60a5fa);

    const viewLogsText = scene.add.text(90, 125, 'ALL EVIDENCE 📜', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '14px',
      fontWeight: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5);

    viewLogsBtn.on('pointerdown', () => {
      SoundFX.playClick();
      this.destroy();
      onViewEvidence();
    });

    // Close Button
    const closeBtn = scene.add.rectangle(260, -145, 32, 32, 0x374151, 1)
      .setInteractive({ useHandCursor: true });
    scene.add.text(260, -145, '✖', { fontSize: '16px', color: '#ffffff' }).setOrigin(0.5);

    closeBtn.on('pointerdown', () => {
      SoundFX.playClick();
      this.destroy();
    });

    this.add([
      overlay, boxBg, title, avatarBg, avatarImg, traitLabel, quoteText,
      suspicionBg, suspicionFill, suspicionLabel, logBox, logRecHeader, logRecBody,
      logFwdHeader, logFwdBody, accuseBtn, accuseText, viewLogsBtn, viewLogsText, closeBtn
    ]);
  }
}

