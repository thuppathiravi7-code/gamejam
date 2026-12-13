/**
 * Procedural alive-motion utilities for 2.5D character cutouts:
 * - Cobblestone footstep dust puffs
 * - Stride bounce via originY modulation (keeps road X/Y physics untouched!)
 * - Expressive lean, breathing, squash-and-stretch, and dynamic contact shadows
 */
export function spawnStepDust(scene, parentContainer, x, y, tint = 0xe7d3b8) {
  if (!scene || !scene.add) return;
  const puff = scene.add.circle(
    x + (Math.random() - 0.5) * 8,
    y - 2,
    2.6 + Math.random() * 1.4,
    tint,
    0.42
  ).setDepth(Math.max(10, 998 + y));

  if (parentContainer) parentContainer.add(puff);

  scene.tweens.add({
    targets: puff,
    y: y - 9 - Math.random() * 5,
    x: puff.x + (Math.random() - 0.5) * 10,
    scaleX: 1.7,
    scaleY: 1.4,
    alpha: 0,
    duration: 320,
    ease: 'Quad.easeOut',
    onComplete: () => puff.destroy()
  });
}

export function applyAliveMotion(sprite, shadow, opts = {}) {
  const {
    isMoving = false,
    stridePhase = 0,
    timeSec = 0,
    baseScale = 0.28,
    bobHeight = 0.032,
    swayAmp = 0.085,
    facingLeft = false,
    baseOriginY = 0.94
  } = opts;

  sprite.setFlipX(Boolean(facingLeft));

  if (isMoving) {
    const stepWave = Math.abs(Math.sin(stridePhase));
    const sway = Math.sin(stridePhase);
    sprite.setOrigin(0.5, baseOriginY + stepWave * bobHeight);
    sprite.setRotation(sway * swayAmp);
    sprite.setScale(
      baseScale * (1.03 - stepWave * 0.04),
      baseScale * (0.95 + stepWave * 0.08)
    );
    if (shadow) {
      shadow.setScale(1 - stepWave * 0.20, 1 - stepWave * 0.14);
      shadow.setAlpha(0.42 - stepWave * 0.14);
    }
  } else {
    const breath = Math.sin(timeSec * 3.1);
    const sway = Math.sin(timeSec * 1.5);
    sprite.setOrigin(0.5, baseOriginY);
    sprite.setRotation(sway * 0.018);
    sprite.setScale(
      baseScale * (1 - breath * 0.014),
      baseScale * (1 + breath * 0.022)
    );
    if (shadow) {
      shadow.setScale(1, 1);
      shadow.setAlpha(0.42);
    }
  }
}
