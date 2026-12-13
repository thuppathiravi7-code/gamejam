import Phaser from 'phaser';
import { DUSK_COLORS, DUSK_CSS, DUSK_FONTS } from '../utils/theme.js';
import { createPolishedButton, drawRoundedPanel, getResponsiveMetrics, getViewportSize } from '../utils/uiHelpers.js';
import { SoundFX } from '../utils/audioSystem.js';

/**
 * Interactive Level-1 Feature Tour:
 * Highlights each core HUD control in place and renders an explanatory
 * callout card beside it with Next -> / Skip controls.
 */
export class FeatureTour {
  constructor(scene, steps = [], onComplete = null) {
    this.scene = scene;
    this.steps = steps;
    this.onComplete = onComplete;
    this.index = 0;
    this.active = false;
    this.elements = [];
    this.pulseTween = null;
  }

  start() {
    if (!this.steps.length) {
      if (this.onComplete) this.onComplete();
      return;
    }
    this.active = true;
    this.index = 0;
    this.scene.isModalOpen = true;
    this.renderStep();
  }

  clearStepGraphics() {
    if (this.pulseTween) {
      this.pulseTween.stop();
      this.pulseTween = null;
    }
    this.elements.forEach(el => {
      if (el && el.destroy) el.destroy();
    });
    this.elements = [];
  }

  finish(skipped = false) {
    this.clearStepGraphics();
    this.active = false;
    this.scene.isModalOpen = false;
    if (this.onComplete) this.onComplete(skipped);
  }

  renderStep() {
    this.clearStepGraphics();
    const step = this.steps[this.index];
    if (!step) {
      this.finish(false);
      return;
    }

    const { width, height } = getViewportSize(this.scene);
    const { pad, headerBottom } = getResponsiveMetrics(width, height);
    const target = typeof step.getRect === 'function' ? step.getRect() : step.rect;

    // Subtle dim backdrop that blocks clicks to underlying controls while keeping HUD visible
    const backdrop = this.scene.add.rectangle(width / 2, height / 2, width, height, 0x0b0e0c, 0.42)
      .setInteractive()
      .setDepth(9500);
    this.elements.push(backdrop);

    // Highlight ring around the target UI option
    const tx = target.x;
    const ty = target.y;
    const tw = target.w;
    const th = target.h;

    const ring = this.scene.add.graphics().setDepth(9510);
    ring.lineStyle(2.5, DUSK_COLORS.primaryLight, 1);
    ring.strokeRoundedRect(tx - 4, ty - 4, tw + 8, th + 8, 12);
    ring.lineStyle(5, DUSK_COLORS.amberGlow, 0.35);
    ring.strokeRoundedRect(tx - 7, ty - 7, tw + 14, th + 14, 14);
    this.elements.push(ring);

    this.pulseTween = this.scene.tweens.add({
      targets: ring,
      alpha: { from: 1, to: 0.48 },
      duration: 650,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    // Compute callout card size & placement beside the target option
    const cardW = Math.min(316, Math.max(248, width - pad * 2));
    const cardH = 166;
    const gap = 16;

    const pos = this.computeCalloutPosition(
      { x: tx, y: ty, w: tw, h: th },
      cardW,
      cardH,
      gap,
      step.prefer || 'auto',
      { minX: pad, maxX: width - pad, minY: headerBottom + 6, maxY: height - pad }
    );

    // Connector line from card edge to target center
    const cardCx = pos.x + cardW / 2;
    const cardCy = pos.y + cardH / 2;
    const targetCx = tx + tw / 2;
    const targetCy = ty + th / 2;

    const anchorX = Phaser.Math.Clamp(targetCx, pos.x + 12, pos.x + cardW - 12);
    const anchorY = Phaser.Math.Clamp(targetCy, pos.y + 12, pos.y + cardH - 12);
    const edgeTargetX = Phaser.Math.Clamp(cardCx, tx, tx + tw);
    const edgeTargetY = Phaser.Math.Clamp(cardCy, ty, ty + th);

    const connector = this.scene.add.graphics().setDepth(9515);
    connector.lineStyle(2, DUSK_COLORS.primaryLight, 0.92);
    connector.lineBetween(anchorX, anchorY, edgeTargetX, edgeTargetY);
    connector.fillStyle(DUSK_COLORS.amberGlow, 1);
    connector.fillCircle(edgeTargetX, edgeTargetY, 4.5);
    this.elements.push(connector);

    // Callout panel
    const panel = drawRoundedPanel(this.scene, pos.x, pos.y, cardW, cardH, {
      radius: 14,
      fillColor: DUSK_COLORS.surface,
      fillAlpha: 0.97,
      strokeColor: DUSK_COLORS.primaryLight,
      strokeWidth: 1.8,
      depth: 9520
    });
    this.elements.push(panel);

    const stepBadge = this.scene.add.text(pos.x + 14, pos.y + 16, `GUIDE  ${this.index + 1} / ${this.steps.length}`, {
      fontFamily: DUSK_FONTS.mono,
      fontSize: '10px',
      fontWeight: 'bold',
      color: DUSK_CSS.sageMint
    }).setOrigin(0, 0.5).setDepth(9522);
    this.elements.push(stepBadge);

    const title = this.scene.add.text(pos.x + 14, pos.y + 36, step.title, {
      fontFamily: DUSK_FONTS.display,
      fontSize: '15px',
      fontWeight: 'bold',
      color: DUSK_CSS.primaryLight,
      wordWrap: { width: cardW - 28 }
    }).setOrigin(0, 0.5).setDepth(9522);
    this.elements.push(title);

    const body = this.scene.add.text(pos.x + 14, pos.y + 54, step.body, {
      fontFamily: DUSK_FONTS.body,
      fontSize: '11.5px',
      lineSpacing: 3,
      color: DUSK_CSS.onPrimaryContainer,
      wordWrap: { width: cardW - 28 }
    }).setOrigin(0, 0).setDepth(9522);
    this.elements.push(body);

    const btnY = pos.y + cardH - 22;
    const skipBtn = createPolishedButton(this.scene, pos.x + 48, btnY, 72, 28, 'Skip', 'neutral', () => {
      SoundFX.playClick();
      this.finish(true);
    });
    skipBtn.textObj.setFontSize('11px');
    skipBtn.container.setDepth(9525);
    this.elements.push(skipBtn.container);

    const isLast = this.index >= this.steps.length - 1;
    const nextLabel = isLast ? 'Got It! ✓' : 'Next →';
    const nextBtn = createPolishedButton(this.scene, pos.x + cardW - 60, btnY, 96, 28, nextLabel, 'primary', () => {
      SoundFX.playClick();
      if (isLast) {
        this.finish(false);
      } else {
        this.index += 1;
        this.renderStep();
      }
    });
    nextBtn.textObj.setFontSize('11px');
    nextBtn.container.setDepth(9525);
    this.elements.push(nextBtn.container);
  }

  computeCalloutPosition(rect, cardW, cardH, gap, prefer, bounds) {
    const candidates = {
      right: { x: rect.x + rect.w + gap, y: rect.y + rect.h / 2 - cardH / 2 },
      left: { x: rect.x - cardW - gap, y: rect.y + rect.h / 2 - cardH / 2 },
      below: { x: rect.x + rect.w / 2 - cardW / 2, y: rect.y + rect.h + gap },
      above: { x: rect.x + rect.w / 2 - cardW / 2, y: rect.y - cardH - gap }
    };

    const order = prefer !== 'auto' && candidates[prefer]
      ? [prefer, 'right', 'left', 'below', 'above']
      : ['right', 'left', 'below', 'above'];

    for (const dir of order) {
      const c = candidates[dir];
      const fitsX = c.x >= bounds.minX && (c.x + cardW) <= bounds.maxX;
      const fitsY = c.y >= bounds.minY && (c.y + cardH) <= bounds.maxY;
      if (fitsX && fitsY) {
        return c;
      }
    }

    const fallback = candidates[prefer !== 'auto' && candidates[prefer] ? prefer : 'below'];
    return {
      x: Phaser.Math.Clamp(fallback.x, bounds.minX, Math.max(bounds.minX, bounds.maxX - cardW)),
      y: Phaser.Math.Clamp(fallback.y, bounds.minY, Math.max(bounds.minY, bounds.maxY - cardH))
    };
  }
}
