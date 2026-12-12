import Phaser from 'phaser';

export class TransmissionScene extends Phaser.Scene {
  constructor() {
    super({ key: 'TransmissionScene' });
  }

  init(data) {
    this.levelNumber = data.levelNumber;
    this.villagers = data.villagers;
    this.network = data.network;
    this.simulationResult = data.simulationResult;
    this.secretVillain = data.secretVillain;
    this.scoreManager = data.scoreManager;
  }

  create() {
    const { width, height } = this.scale;

    // Dark backdrop
    const graphics = this.add.graphics();
    graphics.fillGradientStyle(0x0f172a, 0x0f172a, 0x1e1b2e, 0x1e1b2e, 1);
    graphics.fillRect(0, 0, width, height);

    // Title
    this.add.text(width / 2, 40, 'MESSAGE TRANSMISSION IN PROGRESS...', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '24px',
      fontWeight: 'bold',
      color: '#38bdf8'
    }).setOrigin(0.5);

    // Draw network layout
    this.renderNetworkLayout();

    // Start transmission animation queue
    this.animateTransmissionSteps(width, height);
  }

  renderNetworkLayout() {
    const edgeGraphics = this.add.graphics();
    edgeGraphics.lineStyle(2, 0x475569, 0.5);

    const villagerMap = new Map(this.villagers.map(v => [v.id, v]));

    this.network.edges.forEach(edge => {
      const from = villagerMap.get(edge.from);
      const to = villagerMap.get(edge.to);
      if (from && to) {
        edgeGraphics.lineBetween(from.x, from.y, to.x, to.y);
      }
    });

    // Nodes
    this.villagers.forEach(v => {
      this.add.circle(v.x, v.y, 22, 0x1e293b, 1)
        .setStrokeStyle(2, 0x64748b);

      this.add.text(v.x, v.y - 2, v.trait.icon, { fontSize: '18px' }).setOrigin(0.5);
      this.add.text(v.x, v.y + 30, v.id, {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: '11px',
        color: '#94a3b8'
      }).setOrigin(0.5);
    });
  }

  animateTransmissionSteps(width, height) {
    const logs = this.simulationResult.transmissionLogs;
    if (!logs || logs.length === 0) {
      this.goToInvestigation();
      return;
    }

    const villagerMap = new Map(this.villagers.map(v => [v.id, v]));
    let stepIdx = 0;

    // Status Log Box
    const logText = this.add.text(width / 2, height - 70, 'Starting transmission...', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '16px',
      color: '#f1f5f9',
      backgroundColor: '#0f172a',
      padding: { x: 16, y: 10 }
    }).setOrigin(0.5);

    const stepTimer = this.time.addEvent({
      delay: 1500,
      repeat: logs.length - 1,
      callback: () => {
        const log = logs[stepIdx];
        const sender = villagerMap.get(log.senderId);
        const receiver = villagerMap.get(log.receiverId);

        logText.setText(`Step ${log.step}: ${sender.name} (${sender.id}) ➔ ${receiver.name} (${receiver.id})\n"${log.forwardedText}"`);

        // Pulsing envelope animation along path
        if (sender && receiver) {
          const envelope = this.add.text(sender.x, sender.y, '✉️', { fontSize: '24px' }).setOrigin(0.5);

          this.tweens.add({
            targets: envelope,
            x: receiver.x,
            y: receiver.y,
            duration: 1000,
            ease: 'Cubic.easeOut',
            onComplete: () => {
              envelope.destroy();
              // Highlight receiver node
              const pulseCircle = this.add.circle(receiver.x, receiver.y, 24, 0x38bdf8, 0.4);
              this.tweens.add({
                targets: pulseCircle,
                scaleX: 1.5,
                scaleY: 1.5,
                alpha: 0,
                duration: 400,
                onComplete: () => pulseCircle.destroy()
              });
            }
          });
        }

        stepIdx++;
        if (stepIdx >= logs.length) {
          this.time.delayedCall(1500, () => this.goToInvestigation());
        }
      }
    });

    // Skip Button
    const skipBtn = this.add.rectangle(width - 80, 40, 100, 36, 0x334155, 1)
      .setInteractive({ useHandCursor: true });

    this.add.text(width - 80, 40, 'SKIP ▶', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '14px',
      color: '#ffffff'
    }).setOrigin(0.5);

    skipBtn.on('pointerdown', () => {
      stepTimer.remove();
      this.goToInvestigation();
    });
  }

  goToInvestigation() {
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
