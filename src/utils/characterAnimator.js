import { VILLAGER_CHARACTER_SLUGS } from './assetLoader.js';

const ALL_CHARACTER_SLUGS = ['hero', 'villain', 'village_head', ...VILLAGER_CHARACTER_SLUGS];

// Characters whose base PNG silhouette faces toward the left
const NATIVE_FACING_LEFT = new Set([
  'cute_girl',
  'farmin_girl',
  'hero',
  'lady_1',
  'lady_2',
  'old_man',
  'slave_2',
  'slave_man',
  'small_boy',
  'villain',
  'women_working'
]);

export function getSpriteFlipForFacing(slugOrKey, wantsFacingLeft) {
  const clean = typeof slugOrKey === 'string'
    ? slugOrKey.replace(/^charanim_/, '').replace(/^char_/, '')
    : '';
  const nativeLeft = NATIVE_FACING_LEFT.has(clean);
  return Boolean(wantsFacingLeft) !== nativeLeft;
}

/**
 * Measures real opaque pixel bounds, leg centroid, and leg-gap structure
 * from any PNG cutout so robes/dresses and trousered characters both animate cleanly.
 */
function analyzeCharacterMetrics(srcImg) {
  const w = srcImg.naturalWidth || srcImg.width || 120;
  const h = srcImg.naturalHeight || srcImg.height || 220;

  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  const ctx = tmp.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(srcImg, 0, 0, w, h);

  const data = ctx.getImageData(0, 0, w, h).data;
  const alphaAt = (x, y) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return 0;
    return data[(y * w + x) * 4 + 3];
  };

  let topY = h;
  let bottomY = 0;
  let legSumX = 0;
  let legCount = 0;
  let torsoSumX = 0;
  let torsoCount = 0;
  let torsoMinX = w;
  let torsoMaxX = 0;

  const legTopBound = Math.floor(h * 0.64);
  const legBotBound = Math.floor(h * 0.96);
  const torsoTopBound = Math.floor(h * 0.28);
  const torsoBotBound = Math.floor(h * 0.62);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (alphaAt(x, y) > 24) {
        if (y < topY) topY = y;
        if (y > bottomY) bottomY = y;
        if (y >= legTopBound && y <= legBotBound) {
          legSumX += x;
          legCount++;
        }
        if (y >= torsoTopBound && y <= torsoBotBound) {
          torsoSumX += x;
          torsoCount++;
          if (x < torsoMinX) torsoMinX = x;
          if (x > torsoMaxX) torsoMaxX = x;
        }
      }
    }
  }

  if (bottomY <= topY) {
    topY = 0;
    bottomY = h - 1;
  }

  const bodyH = Math.max(40, bottomY - topY);
  const legCx = legCount > 0 ? Math.round(legSumX / legCount) : Math.round(w / 2);
  const torsoCx = torsoCount > 0 ? Math.round(torsoSumX / torsoCount) : legCx;

  // Detect whether there is an open gap between left & right legs
  let gapRows = 0;
  const gapStart = Math.floor(topY + bodyH * 0.74);
  const gapEnd = Math.floor(topY + bodyH * 0.93);
  for (let y = gapStart; y <= gapEnd; y++) {
    const centerClear =
      alphaAt(legCx, y) < 24 ||
      alphaAt(legCx - 1, y) < 24 ||
      alphaAt(legCx + 1, y) < 24;
    if (centerClear) gapRows++;
  }

  return {
    w,
    h,
    topY,
    bottomY,
    bodyH,
    legCx,
    torsoCx,
    torsoHalfW: Math.max(18, Math.round((torsoMaxX - torsoMinX) * 0.5)),
    hasOpenLegs: gapRows >= 6,
    hipY: Math.round(topY + bodyH * 0.60),
    shoulderY: Math.round(topY + bodyH * 0.34),
    hemY: Math.round(topY + bodyH * 0.85)
  };
}

/**
 * Draws a cropped region of srcImg pivoted around (pivotX, pivotY) inside the target frame.
 */
function drawPivotedPart(ctx, srcImg, srcRect, dstPivotX, dstPivotY, srcPivotX, srcPivotY, opts = {}) {
  const { sx, sy, sw, sh } = srcRect;
  if (sw <= 0 || sh <= 0) return;

  const {
    angleDeg = 0,
    scaleX = 1,
    scaleY = 1,
    offsetX = 0,
    offsetY = 0,
    brightness = 1
  } = opts;

  ctx.save();
  if ('filter' in ctx && brightness !== 1) {
    ctx.filter = `brightness(${brightness})`;
  }
  ctx.translate(dstPivotX + offsetX, dstPivotY + offsetY);
  if (angleDeg !== 0) {
    ctx.rotate((angleDeg * Math.PI) / 180);
  }
  if (scaleX !== 1 || scaleY !== 1) {
    ctx.scale(scaleX, scaleY);
  }
  ctx.drawImage(
    srcImg,
    sx, sy, sw, sh,
    sx - srcPivotX, sy - srcPivotY, sw, sh
  );
  ctx.restore();
}

/**
 * Renders one articulated character pose into frame cell [frameIdx].
 */
function renderPoseFrame(ctx, srcImg, m, frameCenterX, frameGroundY, pose) {
  const {
    leftLegDeg = 0,
    rightLegDeg = 0,
    leftLiftY = 0,
    rightLiftY = 0,
    leftLegScaleY = 1,
    rightLegScaleY = 1,
    bodyBobY = 0,
    torsoLeanDeg = 0,
    torsoScaleX = 1,
    torsoScaleY = 1,
    leftArmDeg = 0,
    rightArmDeg = 0,
    headTiltDeg = 0
  } = pose;

  const anchorShiftX = frameCenterX - m.legCx;
  const anchorShiftY = frameGroundY - m.bottomY;
  const dstHipX = m.legCx + anchorShiftX;
  const dstHipY = m.hipY + anchorShiftY + bodyBobY * 0.45;

  if (m.hasOpenLegs) {
    // Trousered / two-legged silhouettes: genuine split leg swing from hip
    const leftSrcRect = {
      sx: 0,
      sy: m.hipY - 4,
      sw: Math.min(m.w, m.legCx + 2),
      sh: m.h - (m.hipY - 4)
    };
    const rightSrcRect = {
      sx: Math.max(0, m.legCx - 2),
      sy: m.hipY - 4,
      sw: m.w - Math.max(0, m.legCx - 2),
      sh: m.h - (m.hipY - 4)
    };

    const drawLeft = () => drawPivotedPart(
      ctx, srcImg, leftSrcRect,
      dstHipX - 3, dstHipY,
      m.legCx - 2, m.hipY,
      {
        angleDeg: leftLegDeg,
        scaleY: leftLegScaleY,
        offsetY: leftLiftY,
        brightness: leftLegDeg < -3 ? 0.85 : 1
      }
    );

    const drawRight = () => drawPivotedPart(
      ctx, srcImg, rightSrcRect,
      dstHipX + 3, dstHipY,
      m.legCx + 2, m.hipY,
      {
        angleDeg: rightLegDeg,
        scaleY: rightLegScaleY,
        offsetY: rightLiftY,
        brightness: rightLegDeg < -3 ? 0.85 : 1
      }
    );

    // Paint back-swinging leg behind forward-swinging leg for 2.5D depth
    if (leftLegDeg <= rightLegDeg) {
      drawLeft();
      drawRight();
    } else {
      drawRight();
      drawLeft();
    }
  } else {
    // Robe/dress silhouettes: sway hem naturally + animate articulated stepping feet underneath
    const robeRect = {
      sx: 0,
      sy: m.hipY - 4,
      sw: m.w,
      sh: Math.max(8, m.hemY - (m.hipY - 4))
    };
    const leftFootRect = {
      sx: 0,
      sy: m.hemY - 4,
      sw: Math.min(m.w, m.legCx + 2),
      sh: m.h - (m.hemY - 4)
    };
    const rightFootRect = {
      sx: Math.max(0, m.legCx - 2),
      sy: m.hemY - 4,
      sw: m.w - Math.max(0, m.legCx - 2),
      sh: m.h - (m.hemY - 4)
    };

    drawPivotedPart(
      ctx, srcImg, leftFootRect,
      dstHipX - 4, dstHipY + (m.hemY - m.hipY),
      m.legCx - 2, m.hemY,
      { angleDeg: leftLegDeg * 0.9, offsetY: leftLiftY, brightness: leftLegDeg < 0 ? 0.85 : 1 }
    );
    drawPivotedPart(
      ctx, srcImg, rightFootRect,
      dstHipX + 4, dstHipY + (m.hemY - m.hipY),
      m.legCx + 2, m.hemY,
      { angleDeg: rightLegDeg * 0.9, offsetY: rightLiftY, brightness: rightLegDeg < 0 ? 0.85 : 1 }
    );
    drawPivotedPart(
      ctx, srcImg, robeRect,
      dstHipX, dstHipY,
      m.legCx, m.hipY,
      { angleDeg: (leftLegDeg - rightLegDeg) * 0.14, scaleX: torsoScaleX }
    );
  }

  // Torso & shoulders (waist up to neck/shoulders + head with micro-tilt)
  const neckY = Math.round(m.topY + m.bodyH * 0.30);
  const torsoRect = {
    sx: 0,
    sy: neckY - 3,
    sw: m.w,
    sh: Math.max(10, (m.hipY + 5) - (neckY - 3))
  };

  drawPivotedPart(
    ctx, srcImg, torsoRect,
    dstHipX, dstHipY + 2,
    m.legCx, m.hipY,
    {
      angleDeg: torsoLeanDeg,
      scaleX: torsoScaleX,
      scaleY: torsoScaleY,
      offsetY: bodyBobY * 0.55
    }
  );

  // Outer shoulder/arm motion accents (subtle sleeve articulation on walk/talk)
  if (Math.abs(leftArmDeg) > 0.5 || Math.abs(rightArmDeg) > 0.5) {
    const armBandLeft = Math.max(0, m.torsoCx - Math.round(m.torsoHalfW * 0.95));
    const armSplitLeft = Math.max(armBandLeft + 6, m.torsoCx - Math.round(m.torsoHalfW * 0.45));
    const armSplitRight = Math.min(m.w - 6, m.torsoCx + Math.round(m.torsoHalfW * 0.45));
    const armBandRight = Math.min(m.w, m.torsoCx + Math.round(m.torsoHalfW * 0.98));

    const leftArmRect = {
      sx: armBandLeft,
      sy: m.shoulderY,
      sw: Math.max(0, armSplitLeft - armBandLeft),
      sh: Math.max(8, m.hipY + 8 - m.shoulderY)
    };
    const rightArmRect = {
      sx: armSplitRight,
      sy: m.shoulderY,
      sw: Math.max(0, armBandRight - armSplitRight),
      sh: Math.max(8, m.hipY + 8 - m.shoulderY)
    };

    const dstShY = m.shoulderY + anchorShiftY + bodyBobY;
    drawPivotedPart(
      ctx, srcImg, leftArmRect,
      armSplitLeft + anchorShiftX, dstShY,
      armSplitLeft, m.shoulderY,
      { angleDeg: leftArmDeg }
    );
    drawPivotedPart(
      ctx, srcImg, rightArmRect,
      armSplitRight + anchorShiftX, dstShY,
      armSplitRight, m.shoulderY,
      { angleDeg: rightArmDeg }
    );
  }

  // Head & hat/hair (top down to neck overlap so head bobs and turns cleanly)
  const headRect = {
    sx: 0,
    sy: 0,
    sw: m.w,
    sh: Math.max(12, neckY + 5)
  };
  drawPivotedPart(
    ctx, srcImg, headRect,
    (m.torsoCx + anchorShiftX), neckY + anchorShiftY + bodyBobY,
    m.torsoCx, neckY,
    { angleDeg: torsoLeanDeg * 0.45 + headTiltDeg }
  );
}

const POSE_FRAMES = [
  // 0..2: Alive Idle Breathing & Weight Shift
  { leftLegDeg: 0, rightLegDeg: 0, bodyBobY: 0, torsoScaleX: 1.0, torsoScaleY: 1.0, headTiltDeg: 0 },
  { leftLegDeg: 1.5, rightLegDeg: -1.5, bodyBobY: -1.5, torsoScaleX: 0.99, torsoScaleY: 1.02, headTiltDeg: -1.4 },
  { leftLegDeg: -1.5, rightLegDeg: 1.5, bodyBobY: -0.6, torsoScaleX: 1.01, torsoScaleY: 0.99, headTiltDeg: 1.2 },

  // 3..8: Full 6-Frame Double-Stride Walk Cycle (real forward/back leg swing & passing foot lift)
  {
    leftLegDeg: 22, rightLegDeg: -20, leftLiftY: -1, rightLiftY: 0,
    leftLegScaleY: 0.98, rightLegScaleY: 1.01,
    bodyBobY: 1.5, torsoLeanDeg: 3.0, leftArmDeg: -12, rightArmDeg: 14, headTiltDeg: -1.0
  },
  {
    leftLegDeg: 6, rightLegDeg: 8, leftLiftY: 0, rightLiftY: -7,
    leftLegScaleY: 1.01, rightLegScaleY: 0.91,
    bodyBobY: -4.0, torsoLeanDeg: 2.2, leftArmDeg: -3, rightArmDeg: 4, headTiltDeg: 0.5
  },
  {
    leftLegDeg: -14, rightLegDeg: 21, leftLiftY: 0, rightLiftY: -2,
    leftLegScaleY: 1.0, rightLegScaleY: 0.97,
    bodyBobY: -1.0, torsoLeanDeg: 3.2, leftArmDeg: 10, rightArmDeg: -11, headTiltDeg: 1.2
  },
  {
    leftLegDeg: -21, rightLegDeg: 22, leftLiftY: 0, rightLiftY: -1,
    leftLegScaleY: 1.01, rightLegScaleY: 0.98,
    bodyBobY: 1.5, torsoLeanDeg: 3.0, leftArmDeg: 14, rightArmDeg: -12, headTiltDeg: 1.0
  },
  {
    leftLegDeg: 8, rightLegDeg: 6, leftLiftY: -7, rightLiftY: 0,
    leftLegScaleY: 0.91, rightLegScaleY: 1.01,
    bodyBobY: -4.0, torsoLeanDeg: 2.2, leftArmDeg: 4, rightArmDeg: -3, headTiltDeg: -0.5
  },
  {
    leftLegDeg: 21, rightLegDeg: -14, leftLiftY: -2, rightLiftY: 0,
    leftLegScaleY: 0.97, rightLegScaleY: 1.0,
    bodyBobY: -1.0, torsoLeanDeg: 3.2, leftArmDeg: -11, rightArmDeg: 10, headTiltDeg: -1.2
  },

  // 9..10: Conversational Wave / Talk Pose
  { leftLegDeg: 3, rightLegDeg: -3, bodyBobY: -3.0, torsoLeanDeg: -1.8, leftArmDeg: -10, rightArmDeg: -24, headTiltDeg: -3.2 },
  { leftLegDeg: -2, rightLegDeg: 2, bodyBobY: -0.5, torsoLeanDeg: 1.5, leftArmDeg: 8, rightArmDeg: 12, headTiltDeg: 2.8 }
];

/**
 * Generates articulated 11-frame canvas spritesheets and Phaser animations
 * for every public/ PNG character cutout once per game session.
 */
export function buildAnimatedCharacterSheets(scene) {
  ALL_CHARACTER_SLUGS.forEach(slug => {
    const srcKey = `char_${slug}`;
    const animTexKey = `charanim_${slug}`;

    if (!scene.textures.exists(srcKey) || scene.textures.exists(animTexKey)) return;
    const srcImg = scene.textures.get(srcKey).getSourceImage();
    if (!srcImg) return;

    const metrics = analyzeCharacterMetrics(srcImg);
    const frameW = Math.max(150, Math.ceil(metrics.w * 1.48));
    const frameH = Math.ceil(metrics.h * 1.12);
    const totalFrames = POSE_FRAMES.length;

    const sheetCanvas = document.createElement('canvas');
    sheetCanvas.width = frameW * totalFrames;
    sheetCanvas.height = frameH;
    const ctx = sheetCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const frameGroundY = Math.round(frameH * 0.94);
    POSE_FRAMES.forEach((pose, idx) => {
      const frameCenterX = idx * frameW + Math.round(frameW / 2);
      renderPoseFrame(ctx, srcImg, metrics, frameCenterX, frameGroundY, pose);
    });

    scene.textures.addSpriteSheet(animTexKey, sheetCanvas, {
      frameWidth: frameW,
      frameHeight: frameH
    });

    if (!scene.anims.exists(`${animTexKey}_idle`)) {
      scene.anims.create({
        key: `${animTexKey}_idle`,
        frames: scene.anims.generateFrameNumbers(animTexKey, { frames: [0, 1, 0, 2] }),
        frameRate: 4,
        repeat: -1
      });
    }
    if (!scene.anims.exists(`${animTexKey}_walk`)) {
      scene.anims.create({
        key: `${animTexKey}_walk`,
        frames: scene.anims.generateFrameNumbers(animTexKey, { frames: [3, 4, 5, 6, 7, 8] }),
        frameRate: 11,
        repeat: -1
      });
    }
    if (!scene.anims.exists(`${animTexKey}_talk`)) {
      scene.anims.create({
        key: `${animTexKey}_talk`,
        frames: scene.anims.generateFrameNumbers(animTexKey, { frames: [0, 9, 10, 9] }),
        frameRate: 6,
        repeat: -1
      });
    }
  });
}

export function getAnimatedCharacterKey(scene, slugOrKey) {
  const clean = typeof slugOrKey === 'string' ? slugOrKey.replace(/^char_/, '') : '';
  const animKey = `charanim_${clean}`;
  if (clean && scene.textures.exists(animKey)) return animKey;
  if (clean && scene.textures.exists(`char_${clean}`)) return `char_${clean}`;
  if (scene.textures.exists('charanim_hero')) return 'charanim_hero';
  return 'char_hero';
}
