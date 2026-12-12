import Phaser from 'phaser';

export class VillagerEntity extends Phaser.GameObjects.Sprite {
  constructor(scene, villagerData, x, y, avatarKey) {
    super(scene, x, y, avatarKey);
    this.scene = scene;
    this.villagerData = villagerData;

    this.speed = 40; // Gentle, natural walking speed along the road
    this.isPausedForTalk = false;
    this.currentTarget = null;

    scene.add.existing(this);

    this.setScale(1.2);
    this.setDepth(this.y);

    // Label tag under NPC
    this.label = scene.add.text(x, y + 32, `${villagerData.id}: ${villagerData.name}`, {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '11px',
      fontWeight: 'bold',
      color: '#ffffff',
      backgroundColor: '#111827',
      padding: { x: 4, y: 2 }
    }).setOrigin(0.5).setDepth(this.y + 2);

    // Floating interaction prompt icon above NPC head
    this.promptIcon = scene.add.text(x, y - 36, '💬', {
      fontSize: '18px'
    }).setOrigin(0.5).setDepth(this.y + 3).setVisible(false);
  }

  update(time, delta, player) {
    if (!player) return;

    const distToPlayer = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);

    // When player gets near (within 80px), pause roaming and face player
    if (distToPlayer < 80) {
      this.isPausedForTalk = true;
      this.promptIcon.setVisible(true);

      // Face towards player
      this.flipX = (player.x < this.x);
    } else {
      this.isPausedForTalk = false;
      this.promptIcon.setVisible(false);

      // Multi-directional free roaming across connected road network
      if (!this.currentTarget) {
        this.currentTarget = this.scene.roadSystem
          ? this.scene.roadSystem.getRandomRoadTarget(this.x, this.y)
          : { x: this.x + 80, y: this.y };
      }

      const dx = this.currentTarget.x - this.x;
      const dy = this.currentTarget.y - this.y;
      const distToTarget = Math.hypot(dx, dy);

      if (distToTarget < 15) {
        // Pick new random direction across connected road network
        if (this.scene.roadSystem) {
          this.currentTarget = this.scene.roadSystem.getRandomRoadTarget(this.x, this.y);
        } else {
          this.currentTarget = { x: this.x + (Math.random() - 0.5) * 200, y: this.y + (Math.random() - 0.5) * 200 };
        }
      } else {
        const step = (this.speed * delta) / 1000;
        this.x += (dx / distToTarget) * step;
        this.y += (dy / distToTarget) * step;

        this.flipX = (dx < 0);
      }
    }

    // Keep depth and UI tags synchronized with NPC movement
    this.setDepth(this.y);
    if (this.label) {
      this.label.setPosition(this.x, this.y + 32);
      this.label.setDepth(this.y + 2);
    }
    if (this.promptIcon) {
      this.promptIcon.setPosition(this.x, this.y - 36);
      this.promptIcon.setDepth(this.y + 3);
    }
  }

  updateDepth() {
    this.setDepth(this.y);
    if (this.label) this.label.setDepth(this.y + 2);
    if (this.promptIcon) this.promptIcon.setDepth(this.y + 3);
  }
}
