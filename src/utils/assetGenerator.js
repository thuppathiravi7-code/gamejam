/**
 * HIGH-DEFINITION PAINTERLY CHARACTER SPRITESHEET & ASSET GENERATOR
 * Generates 80x104 multi-frame walking spritesheets (4 directions x 4 stride frames)
 * with articulated moving legs, swinging arms, shaded clothing, and distinct hairstyles/accessories
 * matching the 8 Dusk Harbor villager portraits.
 */

const FRAME_W = 80;
const FRAME_H = 104;
const DIRS = ['down', 'up', 'left', 'right'];

function drawRoundedLimb(ctx, x1, y1, x2, y2, thickness, fillColor, strokeColor = null) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = thickness + 2.4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.strokeStyle = fillColor;
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawBoot(ctx, x, y, facingDir, bootColor) {
  ctx.save();
  ctx.fillStyle = bootColor;
  ctx.strokeStyle = '#18120e';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  if (facingDir === 'left') {
    ctx.ellipse(x - 3, y, 7.5, 4.2, -0.08, 0, Math.PI * 2);
  } else if (facingDir === 'right') {
    ctx.ellipse(x + 3, y, 7.5, 4.2, 0.08, 0, Math.PI * 2);
  } else {
    ctx.ellipse(x, y, 5.5, 4.0, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCharacterFrame(ctx, ox, oy, dir, frameIdx, style) {
  ctx.save();
  ctx.translate(ox, oy);

  // Stride phase: 0 = idle, 1 = left forward, 2 = passing, 3 = right forward
  const strideAngles = [0, 1, 0, -1];
  const stride = strideAngles[frameIdx];
  const bobY = frameIdx === 0 || frameIdx === 2 ? 0 : -2.2;

  const cx = FRAME_W / 2;
  const hipY = 66 + bobY;
  const shoulderY = 42 + bobY;
  const headY = 25 + bobY;

  const darkOutline = '#1a1412';
  const bootColor = style.boot || '#2b1b12';

  // Soft ground shadow inside frame
  ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
  ctx.beginPath();
  ctx.ellipse(cx, 94, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (dir === 'left' || dir === 'right') {
    const faceSign = dir === 'right' ? 1 : -1;
    const legSwing = stride * 10.5;
    const armSwing = -stride * 9;

    // Back Arm
    drawRoundedLimb(
      ctx,
      cx - faceSign * 2, shoulderY + 3,
      cx - faceSign * 2 - armSwing * 0.8, shoulderY + 21,
      6.5, style.coatDark || style.shirtDark, darkOutline
    );
    ctx.fillStyle = style.skinDark || '#d9a787';
    ctx.beginPath();
    ctx.arc(cx - faceSign * 2 - armSwing * 0.8, shoulderY + 22, 3.4, 0, Math.PI * 2);
    ctx.fill();

    // Back Leg (darker for 3D depth)
    const backFootX = cx - legSwing;
    const backFootY = 89 - Math.max(0, -stride) * 3.5;
    drawRoundedLimb(ctx, cx, hipY, backFootX, backFootY - 2, 7.8, style.pantsDark || '#1e2430', darkOutline);
    drawBoot(ctx, backFootX, backFootY, dir, bootColor);

    // Front Leg
    const frontFootX = cx + legSwing;
    const frontFootY = 90 - Math.max(0, stride) * 3.5;
    drawRoundedLimb(ctx, cx, hipY, frontFootX, frontFootY - 2, 8.2, style.pants, darkOutline);
    drawBoot(ctx, frontFootX, frontFootY, dir, bootColor);

    // Torso / Coat
    const torsoGrad = ctx.createLinearGradient(cx - 12, shoulderY, cx + 12, hipY + 8);
    torsoGrad.addColorStop(0, style.coat);
    torsoGrad.addColorStop(1, style.coatDark || style.coat);
    ctx.fillStyle = torsoGrad;
    ctx.strokeStyle = darkOutline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(cx - 10, shoulderY - 2, 20, style.longCoat ? 33 : 27, 7);
    ctx.fill();
    ctx.stroke();

    // Scarf / Vest detail
    if (style.scarf) {
      ctx.fillStyle = style.scarf;
      ctx.beginPath();
      ctx.roundRect(cx - 9, shoulderY - 2, 18, 7, 3.5);
      ctx.fill();
      ctx.stroke();
    }

    // Front Arm
    drawRoundedLimb(
      ctx,
      cx + faceSign * 2, shoulderY + 4,
      cx + faceSign * 2 + armSwing, shoulderY + 22,
      7, style.coat, darkOutline
    );
    ctx.fillStyle = style.skin;
    ctx.beginPath();
    ctx.arc(cx + faceSign * 2 + armSwing, shoulderY + 23, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = darkOutline;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Neck & Head (side profile)
    ctx.fillStyle = style.skinDark || style.skin;
    ctx.fillRect(cx - 3.5, headY + 9, 7, 7);

    const headGrad = ctx.createRadialGradient(cx + faceSign * 3, headY - 2, 2, cx, headY, 15);
    headGrad.addColorStop(0, style.skinLight || style.skin);
    headGrad.addColorStop(1, style.skin);
    ctx.fillStyle = headGrad;
    ctx.strokeStyle = darkOutline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(cx + faceSign * 1.5, headY, 11.5, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Nose hint
    ctx.fillStyle = style.skin;
    ctx.beginPath();
    ctx.arc(cx + faceSign * 12, headY + 1.5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Eye & Brow
    ctx.fillStyle = '#1f1916';
    ctx.beginPath();
    ctx.ellipse(cx + faceSign * 6.5, headY - 0.5, 1.7, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();

    if (style.glasses) {
      ctx.strokeStyle = '#d4a359';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx + faceSign * 6.5, headY - 0.5, 3.6, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (style.beard) {
      ctx.fillStyle = style.hair;
      ctx.beginPath();
      ctx.arc(cx + faceSign * 4, headY + 6, 7.5, 0, Math.PI);
      ctx.fill();
    }

    // Hair & Hat
    ctx.fillStyle = style.hair;
    ctx.strokeStyle = darkOutline;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx - faceSign * 1.5, headY - 3, 12.2, Math.PI * 0.65, Math.PI * 2.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (style.hat) {
      ctx.fillStyle = style.hat;
      ctx.beginPath();
      ctx.ellipse(cx + faceSign * 1, headY - 10, 15, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(cx - 9, headY - 18, 18, 9, 4);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // DOWN or UP view with alternating left/right leg stride & arm swing
    const isUp = (dir === 'up');
    const leftLegLift = stride > 0 ? 5.5 : stride < 0 ? -2.5 : 0;
    const rightLegLift = stride < 0 ? 5.5 : stride > 0 ? -2.5 : 0;
    const leftArmLift = -stride * 5.5;
    const rightArmLift = stride * 5.5;

    // Left & Right Legs (clear alternating stride)
    const leftFootY = 89 - leftLegLift;
    const rightFootY = 89 - rightLegLift;
    drawRoundedLimb(ctx, cx - 6, hipY, cx - 6.5, leftFootY - 2, 7.6, stride > 0 ? style.pants : (style.pantsDark || style.pants), darkOutline);
    drawRoundedLimb(ctx, cx + 6, hipY, cx + 6.5, rightFootY - 2, 7.6, stride < 0 ? style.pants : (style.pantsDark || style.pants), darkOutline);
    drawBoot(ctx, cx - 6.5, leftFootY, dir, bootColor);
    drawBoot(ctx, cx + 6.5, rightFootY, dir, bootColor);

    // Left & Right Swinging Arms
    drawRoundedLimb(ctx, cx - 12, shoulderY + 4, cx - 15, shoulderY + 21 + leftArmLift, 6.4, style.coat, darkOutline);
    drawRoundedLimb(ctx, cx + 12, shoulderY + 4, cx + 15, shoulderY + 21 + rightArmLift, 6.4, style.coat, darkOutline);
    ctx.fillStyle = style.skin;
    ctx.beginPath();
    ctx.arc(cx - 15, shoulderY + 22 + leftArmLift, 3.4, 0, Math.PI * 2);
    ctx.arc(cx + 15, shoulderY + 22 + rightArmLift, 3.4, 0, Math.PI * 2);
    ctx.fill();

    // Torso / Coat / Apron
    const torsoGrad = ctx.createLinearGradient(cx - 13, shoulderY, cx + 13, hipY + 8);
    torsoGrad.addColorStop(0, style.coat);
    torsoGrad.addColorStop(1, style.coatDark || style.coat);
    ctx.fillStyle = torsoGrad;
    ctx.strokeStyle = darkOutline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(cx - 13, shoulderY - 2, 26, style.longCoat ? 33 : 27, 8);
    ctx.fill();
    ctx.stroke();

    if (!isUp && style.shirt) {
      ctx.fillStyle = style.shirt;
      ctx.beginPath();
      ctx.moveTo(cx - 5, shoulderY);
      ctx.lineTo(cx + 5, shoulderY);
      ctx.lineTo(cx, shoulderY + 13);
      ctx.closePath();
      ctx.fill();
    }

    if (style.apron && !isUp) {
      ctx.fillStyle = style.apron;
      ctx.beginPath();
      ctx.roundRect(cx - 8, shoulderY + 9, 16, 17, 4);
      ctx.fill();
    }

    if (style.scarf) {
      ctx.fillStyle = style.scarf;
      ctx.beginPath();
      ctx.roundRect(cx - 11, shoulderY - 2, 22, 6.5, 3);
      ctx.fill();
      ctx.stroke();
    }

    // Neck & Head
    ctx.fillStyle = style.skinDark || style.skin;
    ctx.fillRect(cx - 4, headY + 9, 8, 7);

    const headGrad = ctx.createRadialGradient(cx - 3, headY - 3, 2, cx, headY, 15);
    headGrad.addColorStop(0, style.skinLight || style.skin);
    headGrad.addColorStop(1, style.skin);
    ctx.fillStyle = headGrad;
    ctx.strokeStyle = darkOutline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(cx, headY, 12.2, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (isUp) {
      // Full hair coverage on back of head
      ctx.fillStyle = style.hair;
      ctx.beginPath();
      ctx.arc(cx, headY - 1, 12.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Eyes & Brows
      ctx.fillStyle = '#1f1916';
      ctx.beginPath();
      ctx.ellipse(cx - 4.5, headY + 0.5, 1.6, 2.2, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 4.5, headY + 0.5, 1.6, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle warm mouth / smile
      ctx.strokeStyle = '#8b5742';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(cx, headY + 5.5, 3.2, 0.2, Math.PI - 0.2);
      ctx.stroke();

      if (style.glasses) {
        ctx.strokeStyle = '#d4a359';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx - 4.5, headY + 0.5, 3.6, 0, Math.PI * 2);
        ctx.moveTo(cx - 0.9, headY + 0.5);
        ctx.lineTo(cx + 0.9, headY + 0.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + 4.5, headY + 0.5, 3.6, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (style.beard) {
        ctx.fillStyle = style.hair;
        ctx.beginPath();
        ctx.arc(cx, headY + 5.5, 9.5, 0.1, Math.PI - 0.1);
        ctx.fill();
      }

      // Top hair
      ctx.fillStyle = style.hair;
      ctx.strokeStyle = darkOutline;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, headY - 4, 12.6, Math.PI, Math.PI * 2);
      ctx.quadraticCurveTo(cx + 4, headY - 5, cx, headY - 8);
      ctx.quadraticCurveTo(cx - 5, headY - 5, cx - 12.6, headY - 4);
      ctx.fill();
      ctx.stroke();
    }

    if (style.hat) {
      ctx.fillStyle = style.hat;
      ctx.strokeStyle = darkOutline;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(cx, headY - 10, 16, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(cx - 10, headY - 19, 20, 10, 4);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

function buildSpritesheetForCharacter(scene, key, style) {
  if (scene.textures.exists(key)) return;

  // 4 columns (frames 0..3) x 4 rows (down, up, left, right)
  const tex = scene.textures.createCanvas(key, FRAME_W * 4, FRAME_H * 4);
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  DIRS.forEach((dir, rowIdx) => {
    for (let colIdx = 0; colIdx < 4; colIdx++) {
      drawCharacterFrame(ctx, colIdx * FRAME_W, rowIdx * FRAME_H, dir, colIdx, style);
    }
  });

  tex.refresh();

  // Register spritesheet frames cleanly
  for (let rowIdx = 0; rowIdx < 4; rowIdx++) {
    for (let colIdx = 0; colIdx < 4; colIdx++) {
      const frameIndex = rowIdx * 4 + colIdx;
      tex.add(frameIndex, 0, colIdx * FRAME_W, rowIdx * FRAME_H, FRAME_W, FRAME_H);
    }
  }

  // Register walk animations
  DIRS.forEach((dir, rowIdx) => {
    const animKey = `${key}_walk_${dir}`;
    if (!scene.anims.exists(animKey)) {
      const start = rowIdx * 4;
      scene.anims.create({
        key: animKey,
        frames: [
          { key, frame: start + 1 },
          { key, frame: start + 0 },
          { key, frame: start + 3 },
          { key, frame: start + 2 }
        ],
        frameRate: 9,
        repeat: -1
      });
    }
  });
}

export function generatePixelAssets(scene) {
  // 1. Investigator Hero (Trenchcoat Detective matching Dusk aesthetic)
  buildSpritesheetForCharacter(scene, 'player_hero_sheet', {
    skin: '#f2c2a2',
    skinLight: '#f8d8c0',
    skinDark: '#d69e7c',
    hair: '#3e2723',
    coat: '#4b5563',
    coatDark: '#374151',
    shirt: '#f8fafc',
    scarf: '#d97706',
    pants: '#1f2937',
    pantsDark: '#111827',
    boot: '#3b2314',
    hat: '#292524',
    longCoat: true
  });

  // 2. 8 Distinct Villager Character Sheets matching portrait_1..8
  const npcStyles = [
    // 1: Archivist (amber scarf, tweed vest, brass glasses)
    { skin: '#f1c2a0', skinLight: '#f8d7be', hair: '#6b4226', coat: '#78553a', coatDark: '#593e29', shirt: '#fef3c7', scarf: '#d97706', pants: '#292524', glasses: true },
    // 2: Guard Captain (silver-blonde hair, teal tunic, dark leather cloak)
    { skin: '#edd0bc', skinLight: '#f7e2d4', hair: '#cbd5e1', coat: '#0f766e', coatDark: '#115e59', scarf: '#334155', pants: '#1e293b', longCoat: true },
    // 3: Apothecary (auburn hair, emerald shawl)
    { skin: '#f0be9e', skinLight: '#f9d8c3', hair: '#9a3412', coat: '#15803d', coatDark: '#14532d', shirt: '#fef9c3', scarf: '#34d399', pants: '#3f2e21' },
    // 4: Ferryman (salt-pepper beard, knit cap, olive oilskin)
    { skin: '#e2ae8c', skinLight: '#f0c8ae', hair: '#94a3b8', coat: '#856e28', coatDark: '#5c4b19', pants: '#1e293b', hat: '#334155', beard: true, longCoat: true },
    // 5: Tailor (curly dark hair, amber vest, cream sleeves)
    { skin: '#eec0a0', skinLight: '#f9d9c2', hair: '#27272a', coat: '#b45309', coatDark: '#78350f', shirt: '#fffbeb', scarf: '#facc15', pants: '#27272a' },
    // 6: Baker (chestnut hair, linen kerchief, flour apron)
    { skin: '#f2c4a6', skinLight: '#f9dac6', hair: '#6d3b27', coat: '#be5b4c', coatDark: '#943c30', apron: '#fef3c7', hat: '#f5f5f4', pants: '#3f2e26' },
    // 7: Storyteller (rust cloak, plumed hat, beard)
    { skin: '#e9b796', skinLight: '#f6d2ba', hair: '#451a03', coat: '#9a3412', coatDark: '#7c2d12', scarf: '#fbbf24', pants: '#292524', hat: '#57534e', beard: true, longCoat: true },
    // 8: Elder Clockmaker (silver hair, leather apron, jacket)
    { skin: '#e8bca0', skinLight: '#f4d4bf', hair: '#d4d4d8', coat: '#475569', coatDark: '#334155', apron: '#78350f', pants: '#1e293b', beard: true, glasses: true }
  ];

  npcStyles.forEach((style, idx) => {
    buildSpritesheetForCharacter(scene, `npc_sheet_${idx + 1}`, style);
  });

  // Fallback legacy static icons (used if any non-sheet texture is referenced)
  if (!scene.textures.exists('player_hero_down')) {
    const tex = scene.textures.createCanvas('player_hero_down', FRAME_W, FRAME_H);
    drawCharacterFrame(tex.getContext(), 0, 0, 'down', 0, {
      skin: '#f2c2a2', hair: '#3e2723', coat: '#4b5563', shirt: '#f8fafc', scarf: '#d97706', pants: '#1f2937', hat: '#292524', longCoat: true
    });
    tex.refresh();
  }
}
