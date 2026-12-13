/**
 * GAME ASSET PRELOADER & PUBLIC CHARACTER REGISTRY
 * Loads bespoke Dusk artwork, modular village-pack sprites, 15 cutout characters
 * from public/, and builds circular/card portrait textures.
 */

export const VILLAGER_CHARACTER_SLUGS = [
  'boy_normal',
  'cute_girl',
  'old_man',
  'farmin_girl',
  'lady_1',
  'soldier',
  'lady_2',
  'boy_working',
  'small_boy',
  'slave_man',
  'women_working',
  'slave_2'
];

export function preloadGameAssets(scene) {
  const queueImage = (key, url) => {
    if (!scene.textures.exists(key)) {
      scene.load.image(key, url);
    }
  };

  // Bespoke Dusk Artwork & Legacy Fallback Map
  queueImage('dusk_backdrop', '/assets/generated/dusk_backdrop.jpg');
  queueImage('village_map_terrain', '/assets/generated/village_map_terrain.jpg');

  // Modular 2.5D Dusk Village Pack (Evolving Map Assets)
  const villagePack = [
    ['vp_cottage_terracotta', '/assets/village-pack/cottage_terracotta.png'],
    ['vp_cottage_slate', '/assets/village-pack/cottage_slate.png'],
    ['vp_cottage_manor', '/assets/village-pack/cottage_manor.png'],
    ['vp_belltower', '/assets/village-pack/landmark_belltower.png'],
    ['vp_fountain', '/assets/village-pack/landmark_fountain.png'],
    ['vp_bridge', '/assets/village-pack/prop_bridge.png'],
    ['vp_stall', '/assets/village-pack/prop_stall.png'],
    ['vp_well', '/assets/village-pack/prop_well.png'],
    ['vp_tree_oak', '/assets/village-pack/tree_oak.png'],
    ['vp_tree_pine', '/assets/village-pack/tree_pine.png'],
    ['vp_tile_grass', '/assets/village-pack/tile_grass.jpg'],
    ['vp_tile_cobble', '/assets/village-pack/tile_cobble.jpg']
  ];
  villagePack.forEach(([key, url]) => queueImage(key, url));

  // Extracted Public Folder Character Sprites & Round Portraits (15 distinct characters)
  ['hero', 'villain', 'village_head', ...VILLAGER_CHARACTER_SLUGS].forEach(slug => {
    queueImage(`char_${slug}`, `/assets/characters/char_${slug}.png`);
    queueImage(`avatar_${slug}`, `/assets/characters/avatar_${slug}.png`);
  });

  // Legacy Dusk portraits kept as secondary fallback
  for (let i = 1; i <= 8; i++) {
    queueImage(`portrait_${i}`, `/assets/generated/portrait_${i}.jpg`);
  }
}

export function buildMaskedPortraitTextures(scene) {
  for (let i = 1; i <= 8; i++) {
    const srcKey = `portrait_${i}`;
    if (!scene.textures.exists(srcKey)) continue;
    const srcImg = scene.textures.get(srcKey).getSourceImage();
    if (!srcImg) continue;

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

export function getCharacterSlug(indexOrSlug = 0) {
  if (typeof indexOrSlug === 'string' && indexOrSlug.length > 0) return indexOrSlug;
  const i = Math.abs(Number(indexOrSlug) || 0);
  return VILLAGER_CHARACTER_SLUGS[i % VILLAGER_CHARACTER_SLUGS.length];
}

export function getCharacterSpriteKey(scene, indexOrSlug = 0) {
  const slug = getCharacterSlug(indexOrSlug);
  const key = `char_${slug}`;
  if (scene.textures.exists(key)) return key;
  return 'player_hero_sheet';
}

export function getPortraitKey(scene, indexOrSlug = 0, variant = 'circle') {
  const slug = getCharacterSlug(indexOrSlug);
  const avatarKey = `avatar_${slug}`;
  if (scene.textures.exists(avatarKey)) return avatarKey;

  const idx = ((Number(indexOrSlug) || 0) % 8 + 8) % 8 + 1;
  const targetKey = `portrait_${variant}_${idx}`;
  if (scene.textures.exists(targetKey)) return targetKey;
  if (scene.textures.exists(`portrait_${idx}`)) return `portrait_${idx}`;
  return 'npc_human_1';
}

export function fitImageCover(img, targetW, targetH) {
  if (!img || !img.width || !img.height) return img;
  const scale = Math.max(targetW / img.width, targetH / img.height);
  img.setScale(scale);
  return img;
}
