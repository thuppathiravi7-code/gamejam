import Phaser from 'phaser';

export class MovementSystem {
  constructor(scene, player) {
    this.scene = scene;
    this.player = player;

    this.cursors = scene.input.keyboard.createCursorKeys();
    this.wasd = {
      up: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      down: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      left: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      right: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      interact: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E)
    };

    this.joystickVector = { x: 0, y: 0 };
  }

  setJoystickVector(x, y) {
    this.joystickVector.x = x;
    this.joystickVector.y = y;
  }

  update() {
    let dx = 0;
    let dy = 0;

    if (this.cursors.left.isDown || this.wasd.left.isDown) dx -= 1;
    if (this.cursors.right.isDown || this.wasd.right.isDown) dx += 1;
    if (this.cursors.up.isDown || this.wasd.up.isDown) dy -= 1;
    if (this.cursors.down.isDown || this.wasd.down.isDown) dy += 1;

    // Add joystick input
    if (dx === 0 && dy === 0) {
      dx = this.joystickVector.x;
      dy = this.joystickVector.y;
    }

    if (dx !== 0 && dy !== 0) {
      dx *= 0.7071;
      dy *= 0.7071;
    }

    if (dx !== 0 || dy !== 0) {
      this.player.move(dx, dy);
    } else {
      this.player.stop();
    }
  }

  isInteractJustPressed() {
    return Phaser.Input.Keyboard.JustDown(this.wasd.interact);
  }
}
