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

  generateAnimalSpritesheets(scene);
}

const ANIMAL_W = 64;
const ANIMAL_H = 56;

function drawQuadrupedLegs(ctx, cx, hipY, stride, frontCol, backCol, pawCol, legLen = 11, thick = 4.2) {
  const fSwing = stride * 5.5;
  const bSwing = -stride * 5.5;
  // Back pair (darker for depth)
  drawRoundedLimb(ctx, cx - 8, hipY, cx - 9 + bSwing, hipY + legLen, thick, backCol, '#1a1412');
  drawRoundedLimb(ctx, cx + 8, hipY, cx + 9 - bSwing, hipY + legLen, thick, backCol, '#1a1412');
  // Front pair
  drawRoundedLimb(ctx, cx - 7, hipY, cx - 7 - fSwing, hipY + legLen + 0.5, thick + 0.4, frontCol, '#1a1412');
  drawRoundedLimb(ctx, cx + 9, hipY, cx + 9 + fSwing, hipY + legLen + 0.5, thick + 0.4, frontCol, '#1a1412');

  if (pawCol) {
    ctx.fillStyle = pawCol;
    [cx - 9 + bSwing, cx + 9 - bSwing, cx - 7 - fSwing, cx + 9 + fSwing].forEach((px, idx) => {
      ctx.beginPath();
      ctx.ellipse(px + 1, hipY + legLen + (idx >= 2 ? 0.8 : 0.2), 3, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

function buildAnimalSheet(scene, key, frameRate, drawFn) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, ANIMAL_W * 4, ANIMAL_H);
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const strides = [0, 1, 0, -1];
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(i * ANIMAL_W, 0);
    drawFn(ctx, strides[i], i);
    ctx.restore();
  }
  tex.refresh();

  for (let i = 0; i < 4; i++) {
    tex.add(i, 0, i * ANIMAL_W, 0, ANIMAL_W, ANIMAL_H);
  }

  const animKey = `${key}_move`;
  if (!scene.anims.exists(animKey)) {
    scene.anims.create({
      key: animKey,
      frames: [
        { key, frame: 1 },
        { key, frame: 0 },
        { key, frame: 3 },
        { key, frame: 2 }
      ],
      frameRate,
      repeat: -1
    });
  }
}

function generateAnimalSpritesheets(scene) {
  const outline = '#1a1412';

  // 1. Loyal Village Shepherd Dog (facing right by default)
  buildAnimalSheet(scene, 'animal_dog', 8, (ctx, stride, idx) => {
    const bob = idx % 2 === 1 ? -1.4 : 0;
    const cx = 32;
    const by = 34 + bob;
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath(); ctx.ellipse(cx, 49, 15, 4, 0, 0, Math.PI * 2); ctx.fill();

    // Wagging tail
    drawRoundedLimb(ctx, cx - 13, by - 4, cx - 22, by - 11 + stride * 3.5, 4, '#92400e', outline);

    // 4 animated legs
    drawQuadrupedLegs(ctx, cx, by + 3, stride, '#d97706', '#92400e', '#451a03', 11, 4);

    // Body
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, by, 14, 8.2, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Cream chest & collar
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(cx + 10, by + 1, 5.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(cx + 9, by - 5); ctx.lineTo(cx + 13, by + 4); ctx.stroke();

    // Head & snout
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(cx + 14, by - 8, 7.5, 6.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx + 21, by - 6.5, 4.5, 3.3, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Nose & eye
    ctx.fillStyle = '#18181b';
    ctx.beginPath(); ctx.arc(cx + 24.5, by - 7.5, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 16.5, by - 9.5, 1.5, 0, Math.PI * 2); ctx.fill();
    // Perked ear
    ctx.fillStyle = '#78350f';
    ctx.beginPath(); ctx.moveTo(cx + 10, by - 13); ctx.lineTo(cx + 13, by - 20); ctx.lineTo(cx + 16, by - 13); ctx.closePath(); ctx.fill(); ctx.stroke();
  });

  // 2. Fluffy Grazing Sheep
  buildAnimalSheet(scene, 'animal_sheep', 6, (ctx, stride, idx) => {
    const bob = idx % 2 === 1 ? -1.1 : 0;
    const cx = 32;
    const by = 34 + bob;
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath(); ctx.ellipse(cx, 49, 14, 4, 0, 0, Math.PI * 2); ctx.fill();

    drawQuadrupedLegs(ctx, cx, by + 4, stride, '#27272a', '#18181b', '#09090b', 10, 3.6);

    // Scalloped cream wool puffs
    ctx.fillStyle = '#f5f5f4';
    ctx.strokeStyle = '#57534e';
    ctx.lineWidth = 1.4;
    const puffs = [[cx - 9, by, 7.5], [cx, by - 2, 9], [cx + 8, by, 7.5], [cx - 4, by + 3, 7], [cx + 4, by + 3, 7]];
    puffs.forEach(([px, py, pr]) => {
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    });
    ctx.beginPath(); ctx.ellipse(cx, by, 14.5, 10, 0, 0, Math.PI * 2); ctx.stroke();

    // Dark head & floppy ear
    ctx.fillStyle = '#292524';
    ctx.strokeStyle = outline;
    ctx.beginPath(); ctx.ellipse(cx + 15, by - 3, 6.2, 5.5, 0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx + 11.5, by - 5.5, 4, 2.2, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath(); ctx.arc(cx + 17, by - 4, 1.3, 0, Math.PI * 2); ctx.fill();
  });

  // 3. Pecking Farm Chicken / Hen
  buildAnimalSheet(scene, 'animal_chicken', 8, (ctx, stride, idx) => {
    const bob = idx === 2 ? 2.5 : idx % 2 === 1 ? -1.2 : 0;
    const cx = 32;
    const by = 36 + bob;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(cx, 49, 9, 3.2, 0, 0, Math.PI * 2); ctx.fill();

    // 2 stepping orange legs
    drawRoundedLimb(ctx, cx - 2, by + 5, cx - 3 - stride * 4, 48, 2.2, '#f59e0b', outline);
    drawRoundedLimb(ctx, cx + 2, by + 5, cx + 3 + stride * 4, 48, 2.2, '#f59e0b', outline);

    // Tail feathers
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(cx - 8, by); ctx.lineTo(cx - 16, by - 8); ctx.lineTo(cx - 12, by + 3); ctx.closePath(); ctx.fill(); ctx.stroke();

    // Plump hen body
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath(); ctx.ellipse(cx, by, 9.5, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Wing & Head
    ctx.fillStyle = '#fde68a';
    ctx.beginPath(); ctx.ellipse(cx - 1, by, 5.5, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath(); ctx.arc(cx + 8.5, by - 6, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Red comb & orange beak
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(cx + 8, by - 11.5, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.moveTo(cx + 13, by - 6.5); ctx.lineTo(cx + 18, by - 5); ctx.lineTo(cx + 13, by - 3.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#18181b';
    ctx.beginPath(); ctx.arc(cx + 10, by - 7, 1.1, 0, Math.PI * 2); ctx.fill();
  });

  // 4. Swimming River Duck
  buildAnimalSheet(scene, 'animal_duck', 6, (ctx, stride, idx) => {
    const bob = Math.sin((idx / 4) * Math.PI * 2) * 1.4;
    const cx = 32;
    const by = 34 + bob;

    // Water ripple ellipse beneath swimming duck
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(cx - 1, 41, 14 + idx * 1.1, 4.5, 0, 0, Math.PI * 2); ctx.stroke();

    // Duck body
    ctx.fillStyle = '#a8a29e';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(cx - 1, by + 2, 11.5, 6.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Wing & white collar
    ctx.fillStyle = '#78716c';
    ctx.beginPath(); ctx.ellipse(cx - 2, by + 1, 6.5, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#065f46';
    ctx.beginPath(); ctx.arc(cx + 9, by - 5, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Orange bill & eye
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.ellipse(cx + 15.5, by - 4.2, 4.2, 2.0, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#18181b';
    ctx.beginPath(); ctx.arc(cx + 10.5, by - 6, 1.2, 0, Math.PI * 2); ctx.fill();
  });

  // 5. Cozy Ginger Village Cat
  buildAnimalSheet(scene, 'animal_cat', 8, (ctx, stride, idx) => {
    const bob = idx % 2 === 1 ? -1.1 : 0;
    const cx = 32;
    const by = 36 + bob;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(cx, 49, 12, 3.6, 0, 0, Math.PI * 2); ctx.fill();

    // Curled tail
    drawRoundedLimb(ctx, cx - 10, by - 2, cx - 18, by - 12 + stride * 2.5, 3.2, '#ea580c', outline);
    drawQuadrupedLegs(ctx, cx, by + 3, stride, '#f97316', '#c2410c', '#fff7ed', 9.5, 3.2);

    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(cx, by, 11, 6.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Head + pointed ears
    ctx.beginPath(); ctx.arc(cx + 11, by - 6, 5.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 7, by - 10); ctx.lineTo(cx + 9, by - 16); ctx.lineTo(cx + 12, by - 11); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 12, by - 11); ctx.lineTo(cx + 15, by - 16); ctx.lineTo(cx + 16, by - 9); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#18181b';
    ctx.beginPath(); ctx.arc(cx + 13, by - 6.5, 1.3, 0, Math.PI * 2); ctx.fill();
  });

  // 6. Soaring Dusk Swallow / Songbird (4-frame wing flap)
  buildAnimalSheet(scene, 'animal_bird', 10, (ctx, stride, idx) => {
    const wingY = idx === 1 ? -11 : idx === 3 ? 9 : -2;
    const cx = 32;
    const cy = 28;

    ctx.fillStyle = '#334155';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.3;
    // Tail fork
    ctx.beginPath(); ctx.moveTo(cx - 6, cy); ctx.lineTo(cx - 16, cy - 4); ctx.lineTo(cx - 12, cy + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Body
    ctx.beginPath(); ctx.ellipse(cx, cy, 8, 4.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Warm amber breast
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.ellipse(cx + 3, cy + 1.5, 4, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    // Flapping wing
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(cx - 2, cy);
    ctx.quadraticCurveTo(cx - 4, cy + wingY, cx + 6, cy + wingY * 0.8);
    ctx.lineTo(cx + 4, cy);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Beak
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.moveTo(cx + 7.5, cy - 1); ctx.lineTo(cx + 12, cy); ctx.lineTo(cx + 7.5, cy + 1.5); ctx.closePath(); ctx.fill();
  });
}
