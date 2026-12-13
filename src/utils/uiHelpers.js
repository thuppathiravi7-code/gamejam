import { DUSK_COLORS, DUSK_CSS, DUSK_FONTS } from './theme.js';
import { SoundFX } from './audioSystem.js';
import { fitImageCover } from './assetLoader.js';

/**
 * Returns the logical CSS-pixel viewport dimensions regardless of HiDPI canvas backing scale.
 */
export function getViewportSize(scene) {
  const zoom = scene.scale.zoom || 1;
  return {
    width: Math.round(scene.scale.width * zoom),
    height: Math.round(scene.scale.height * zoom),
    dpr: 1 / zoom
  };
}

/**
 * Configures the scene's main camera for crisp 1:1 HiDPI physical pixel rendering.
 */
export function setupHiDpiCamera(scene) {
  const { width, height, dpr } = getViewportSize(scene);
  scene.cameras.main.setZoom(dpr);
  scene.cameras.main.centerOn(width / 2, height / 2);
  return { width, height, dpr };
}

/**
 * Renders the atmospheric Dusk Village backdrop with twilight vignette and drifting lantern embers.
 */
export function createDuskBackdrop(scene, tintAlpha = 0.72) {
  const { width, height } = getViewportSize(scene);

  const grad = scene.add.graphics().setDepth(0);
  grad.fillGradientStyle(DUSK_COLORS.bgDuskTop, DUSK_COLORS.bgDuskTop, DUSK_COLORS.bgDuskBottom, DUSK_COLORS.bgDuskBottom, 1);
  grad.fillRect(0, 0, width, height);

  if (scene.textures.exists('dusk_backdrop')) {
    const bgImg = scene.add.image(width / 2, height / 2, 'dusk_backdrop').setDepth(0);
    fitImageCover(bgImg, width, height);
    bgImg.setAlpha(0.62);
  }

  // Soft twilight vignette overlay for crisp foreground readability
  const vignette = scene.add.graphics().setDepth(1);
  vignette.fillGradientStyle(
    DUSK_COLORS.bgDuskTop, DUSK_COLORS.bgDuskTop,
    DUSK_COLORS.bgDuskBottom, DUSK_COLORS.bgDuskBottom,
    tintAlpha, tintAlpha, Math.min(0.95, tintAlpha + 0.14), Math.min(0.95, tintAlpha + 0.14)
  );
  vignette.fillRect(0, 0, width, height);

  // Subtle floating dusk lantern motes
  for (let i = 0; i < 16; i++) {
    const px = Phaser.Math.Between(30, width - 30);
    const py = Phaser.Math.Between(60, height - 30);
    const r = Phaser.Math.Between(2, 5);
    const color = i % 3 === 0 ? DUSK_COLORS.secondaryContainer : DUSK_COLORS.amberGlow;
    const mote = scene.add.circle(px, py, r, color, 0.14).setDepth(2);
    scene.tweens.add({
      targets: mote,
      y: py - Phaser.Math.Between(25, 55),
      x: px + Phaser.Math.Between(-14, 14),
      alpha: 0.35,
      duration: Phaser.Math.Between(3200, 6500),
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
  }
}

/**
 * Draws a polished rounded game panel with soft drop shadow and subtle top highlight.
 */
export function drawRoundedPanel(scene, x, y, w, h, options = {}) {
  const {
    radius = 16,
    fillColor = DUSK_COLORS.surface,
    fillAlpha = 0.94,
    strokeColor = DUSK_COLORS.outline,
    strokeWidth = 1.5,
    shadow = true,
    highlight = true,
    depth = 10
  } = options;

  const g = scene.add.graphics().setDepth(depth);

  if (shadow) {
    g.fillStyle(0x000000, 0.45);
    g.fillRoundedRect(x + 2, y + 6, w, h, radius);
  }

  g.fillStyle(fillColor, fillAlpha);
  g.fillRoundedRect(x, y, w, h, radius);

  if (highlight) {
    g.lineStyle(1, 0xffffff, 0.08);
    g.lineBetween(x + radius, y + 1.5, x + w - radius, y + 1.5);
  }

  if (strokeWidth > 0) {
    g.lineStyle(strokeWidth, strokeColor, 1);
    g.strokeRoundedRect(x, y, w, h, radius);
  }

  return g;
}

/**
 * Creates a rounded interactive game button with shadow, top bevel, hover glow, and click sound.
 */
export function createPolishedButton(scene, x, y, w, h, label, variant = 'primary', onClick = null) {
  const container = scene.add.container(x, y).setDepth(20);
  const radius = Math.min(12, h / 2);

  const palette = variant === 'primary'
    ? { fill: DUSK_COLORS.primaryContainer, hover: DUSK_COLORS.amberGlow, stroke: DUSK_COLORS.primaryLight, text: DUSK_CSS.onPrimary }
    : variant === 'danger'
      ? { fill: DUSK_COLORS.tertiary, hover: 0xd2302b, stroke: DUSK_COLORS.errorContainer, text: DUSK_CSS.onPrimary }
      : { fill: DUSK_COLORS.surfaceDark, hover: 0x2a2c30, stroke: DUSK_COLORS.outline, text: DUSK_CSS.onPrimaryContainer };

  const gfx = scene.add.graphics();
  const drawState = (fillCol, strokeCol) => {
    gfx.clear();
    gfx.fillStyle(0x000000, 0.48);
    gfx.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, radius);

    gfx.fillStyle(fillCol, 1);
    gfx.fillRoundedRect(-w / 2, -h / 2, w, h, radius);

    // Subtle top specular highlight
    gfx.lineStyle(1, 0xfff1eb, variant === 'primary' ? 0.35 : 0.12);
    gfx.lineBetween(-w / 2 + radius, -h / 2 + 1.5, w / 2 - radius, -h / 2 + 1.5);

    gfx.lineStyle(variant === 'primary' ? 2 : 1.2, strokeCol, 1);
    gfx.strokeRoundedRect(-w / 2, -h / 2, w, h, radius);
  };

  drawState(palette.fill, palette.stroke);

  const hitZone = scene.add.rectangle(0, 0, w, h, 0x000000, 0)
    .setInteractive({ useHandCursor: true });

  const textObj = scene.add.text(0, 0, label, {
    fontFamily: DUSK_FONTS.body,
    fontSize: h >= 50 ? '15px' : '13px',
    fontWeight: 'bold',
    color: palette.text
  }).setOrigin(0.5);

  container.add([gfx, hitZone, textObj]);

  let disabled = false;

  hitZone.on('pointerover', () => {
    if (disabled) return;
    SoundFX.playHover();
    drawState(palette.hover, DUSK_COLORS.primaryLight);
    scene.tweens.add({ targets: container, y: y - 1.5, duration: 100, ease: 'Sine.easeOut' });
  });

  hitZone.on('pointerout', () => {
    if (disabled) return;
    drawState(palette.fill, palette.stroke);
    scene.tweens.add({ targets: container, y, duration: 100, ease: 'Sine.easeOut' });
  });

  hitZone.on('pointerdown', () => {
    if (disabled) return;
    SoundFX.playClick();
    scene.tweens.add({ targets: container, scaleX: 0.97, scaleY: 0.97, duration: 60, yoyo: true });
    if (onClick) onClick();
  });

  return {
    container,
    hitZone,
    textObj,
    setLabel: (newText) => textObj.setText(newText),
    setDisabled: (isDisabled) => {
      disabled = isDisabled;
      container.setAlpha(isDisabled ? 0.52 : 1);
      if (isDisabled) {
        drawState(DUSK_COLORS.surfaceDark, DUSK_COLORS.outline);
      } else {
        drawState(palette.fill, palette.stroke);
      }
    }
  };
}

/**
 * Computes consistent responsive margins and header heights for any device viewport.
 */
export function getResponsiveMetrics(width, height) {
  const pad = Math.round(Phaser.Math.Clamp(width * 0.018, 12, 32));
  const isCompactWidth = width < 940;
  const headerBottom = isCompactWidth ? 104 : 74;
  return { pad, isCompactWidth, headerBottom };
}

/**
 * Debounced window/device resize handler that restarts the active scene cleanly at new dimensions.
 */
export function bindResponsiveResize(scene, getRestartData) {
  let timer = null;
  let lastW = scene.scale.width;
  let lastH = scene.scale.height;

  const onResize = (gameSize) => {
    const newW = Math.round(gameSize.width);
    const newH = Math.round(gameSize.height);
    if (newW === lastW && newH === lastH) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      if (!scene.sys || !scene.sys.isActive()) return;
      if (scene.isAnimatingDispatch || scene.isModalOpen) return;
      lastW = scene.scale.width;
      lastH = scene.scale.height;
      const payload = getRestartData ? getRestartData() : {};
      scene.scene.restart({ ...payload, isResize: true });
    }, 60);
  };

  scene.scale.on('resize', onResize);
  scene.events.once('shutdown', () => {
    if (timer) clearTimeout(timer);
    scene.scale.off('resize', onResize);
  });
}
