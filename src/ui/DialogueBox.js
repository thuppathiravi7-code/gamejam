import Phaser from 'phaser';
import { SoundFX } from '../utils/audioSystem.js';

export class DialogueBox extends Phaser.GameObjects.Container {
  constructor(scene, villager, villagersList, onAccuse, onViewEvidence, onClose = null) {
    const { width, height } = scene.scale;
    super(scene, width / 2, height / 2);
    this.scene = scene;
    this.villager = villager;
    scene.add.existing(this);
    this.setDepth(10000);

    // Play talk sound
    SoundFX.playTalk();

    // Dark backdrop overlay
    const overlay = scene.add.rectangle(0, 0, width, height, 0x000000, 0.75).setInteractive();

    // Box container (600x360 px)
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
    const quoteText = scene.add.text(-150, -95, `"${villager.trait.dialogue}"`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '13px',
      fontStyle: 'italic',
      color: '#cbd5e1',
      wordWrap: { width: 390 }
    });

    // Transmission Memory & Neutral Role Status (no villain spoiler)
    const hasReceived = villager.receivedMessages.length > 0;
    const hasForwarded = villager.forwardedMessages.length > 0;
    const recMsg = hasReceived ? villager.getPrimaryReceivedMessage() : '(Did not receive message)';
    const fwdMsg = hasForwarded ? villager.getPrimaryForwardedMessage() : '(End of transmission line)';

    let statusText = '⚪ STATUS: NOT REACHED IN NETWORK';
    let statusColor = 0x64748b;
    if (hasReceived) {
      if (villager.receivedMessages[0].senderId === 'SYSTEM' && hasForwarded) {
        statusText = '📨 ORIGIN NODE — COMPARE RECEIVED VS FORWARDED';
        statusColor = 0x3b82f6;
      } else if (!hasForwarded) {
        statusText = '📭 END OF LINE — DID NOT FORWARD MESSAGE';
        statusColor = 0x64748b;
      } else {
        statusText = '📤 RELAYED MESSAGE — COMPARE TEXT BELOW';
        statusColor = 0x0ea5e9;
      }
    }

    const statusBg = scene.add.rectangle(45, -48, 390, 22, 0x0f172a, 1)
      .setStrokeStyle(1, statusColor);
    const statusBar = scene.add.rectangle(45, -48, 386, 18, statusColor, 0.35);
    const statusLabel = scene.add.text(45, -48, statusText, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '11px',
      fontWeight: 'bold',
      color: '#f8fafc'
    }).setOrigin(0.5);

    // Message Log Box (#0f172a background)
    const logBox = scene.add.rectangle(45, 28, 390, 112, 0x0f172a, 0.95)
      .setStrokeStyle(1, 0x334155);

    const logRecHeader = scene.add.text(-140, -20, '📥 Received Message:', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '12px',
      fontWeight: 'bold',
      color: '#a6e3a1'
    });
    const logRecBody = scene.add.text(-140, -3, `"${recMsg}"`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '12px',
      fontStyle: 'italic',
      color: '#f8fafc',
      wordWrap: { width: 370 }
    });

    const logFwdHeader = scene.add.text(-140, 28, '📤 Forwarded Message:', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '12px',
      fontWeight: 'bold',
      color: '#f38ba8'
    });
    const logFwdBody = scene.add.text(-140, 45, `"${fwdMsg}"`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '12px',
      fontStyle: 'italic',
      color: '#f8fafc',
      wordWrap: { width: 370 }
    });

    // Accuse Button (180x44 px Red)
    const accuseBtn = scene.add.rectangle(-110, 128, 180, 44, 0xdc2626, 1)
      .setInteractive({ useHandCursor: true })
      .setStrokeStyle(2, 0xf87171);

    const accuseText = scene.add.text(-110, 128, 'ACCUSE VILLAIN ⚖️', {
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
    const viewLogsBtn = scene.add.rectangle(90, 128, 180, 44, 0x2563eb, 1)
      .setInteractive({ useHandCursor: true })
      .setStrokeStyle(2, 0x60a5fa);

    const viewLogsText = scene.add.text(90, 128, 'ALL EVIDENCE 📜', {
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
    const closeText = scene.add.text(260, -145, '✖', { fontSize: '16px', color: '#ffffff' }).setOrigin(0.5);

    closeBtn.on('pointerdown', () => {
      SoundFX.playClick();
      this.destroy();
      if (onClose) onClose();
    });

    this.add([
      overlay, boxBg, title, avatarBg, avatarImg, traitLabel, quoteText,
      statusBg, statusBar, statusLabel, logBox, logRecHeader, logRecBody,
      logFwdHeader, logFwdBody, accuseBtn, accuseText, viewLogsBtn, viewLogsText, closeBtn, closeText
    ]);
  }
}

