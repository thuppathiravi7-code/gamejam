/**
 * GAME ASSET PRELOADER & PORTRAIT TEXTURE BUILDER
 * Loads bespoke Dusk artwork, 8 villager portraits, and builds crisp circular/rounded textures.
 */

export function preloadGameAssets(scene) {
  const queueImage = (key, url) => {
    if (!scene.textures.exists(key)) {
      scene.load.image(key, url);
    }
  };

  // Bespoke Dusk Artwork & Map Terrain
  queueImage('dusk_backdrop', '/assets/generated/dusk_backdrop.jpg');
  queueImage('village_map_terrain', '/assets/generated/village_map_terrain.jpg');

  // 8 Distinct Villager Character Portraits
  for (let i = 1; i <= 8; i++) {
    queueImage(`portrait_${i}`, `/assets/generated/portrait_${i}.jpg`);
  }

  // Kenney Fantasy Town Lantern & Banner accents
  queueImage('prop_lantern', '/assets/fantasy-town/Previews/lantern.png');
  queueImage('prop_banner_red', '/assets/fantasy-town/Previews/banner-red.png');
  queueImage('prop_banner_green', '/assets/fantasy-town/Previews/banner-green.png');
}

/**
 * Generates crisp anti-aliased circular (128x128) and rounded-card (256x256)
 * textures from the loaded portrait images so pins/cards require zero WebGL masks.
 */
export function buildMaskedPortraitTextures(scene) {
  for (let i = 1; i <= 8; i++) {
    const srcKey = `portrait_${i}`;
    if (!scene.textures.exists(srcKey)) continue;
    const srcImg = scene.textures.get(srcKey).getSourceImage();
    if (!srcImg) continue;

    // 1. High-Res Circular Pin Avatar (192x192)
    const circleKey = `portrait_circle_${i}`;
    if (!scene.textures.exists(circleKey)) {
      const tex = scene.textures.createCanvas(circleKey, 192, 192);
      const ctx = tex.getContext();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.save();
      ctx.beginPath();
      ctx.arc(96, 96, 93, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(srcImg, 0, 0, 192, 192);
      ctx.restore();
      tex.refresh();
    }

    // 2. High-Res Rounded Dossier Card Portrait (384x384)
    const cardKey = `portrait_card_${i}`;
    if (!scene.textures.exists(cardKey)) {
      const tex = scene.textures.createCanvas(cardKey, 384, 384);
      const ctx = tex.getContext();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const r = 42;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.lineTo(384 - r, 0);
      ctx.quadraticCurveTo(384, 0, 384, r);
      ctx.lineTo(384, 384 - r);
      ctx.quadraticCurveTo(384, 384, 384 - r, 384);
      ctx.lineTo(r, 384);
      ctx.quadraticCurveTo(0, 384, 0, 384 - r);
      ctx.lineTo(0, r);
      ctx.quadraticCurveTo(0, 0, r, 0);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(srcImg, 0, 0, 384, 384);
      ctx.restore();
      tex.refresh();
    }
  }
}

export function getPortraitKey(scene, index, variant = 'circle') {
  const idx = ((index % 8) + 8) % 8 + 1;
  const targetKey = `portrait_${variant}_${idx}`;
  if (scene.textures.exists(targetKey)) return targetKey;
  if (scene.textures.exists(`portrait_${idx}`)) return `portrait_${idx}`;
  return `npc_human_${idx}`;
}

export function fitImageCover(img, targetW, targetH) {
  if (!img || !img.width || !img.height) return img;
  const scale = Math.max(targetW / img.width, targetH / img.height);
  img.setScale(scale);
  return img;
}
