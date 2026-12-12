import Phaser from 'phaser';

export class CollisionSystem {
  constructor(scene) {
    this.scene = scene;
    this.obstaclesGroup = scene.physics ? scene.physics.add.staticGroup() : null;
  }

  addObstacle(x, y, width, height) {
    if (this.obstaclesGroup) {
      const zone = this.scene.add.zone(x, y, width, height);
      this.scene.physics.add.existing(zone, true);
      this.obstaclesGroup.add(zone);
    }
  }

  setupPlayerCollisions(player) {
    if (this.obstaclesGroup && player.body) {
      this.scene.physics.add.collider(player, this.obstaclesGroup);
    }
  }
}
