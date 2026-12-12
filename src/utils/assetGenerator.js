/**
 * HIGH QUALITY PIXEL ART ASSET GENERATOR
 * Crisp pixel art textures for Ground, Flora, and Human Character Sprites.
 */

export function generatePixelAssets(scene) {
  if (scene.textures.exists('tile_grass')) return;

  const createTexture = (key, width, height, drawFn) => {
    if (scene.textures.exists(key)) return;
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    drawFn(g, width, height);
    g.generateTexture(key, width, height);
    g.destroy();
  };

  // 1. Natural Grass Tile (64x64)
  createTexture('tile_grass', 64, 64, (g) => {
    g.fillStyle(0x38a169, 1);
    g.fillRect(0, 0, 64, 64);

    // Natural grass blade patterns
    g.fillStyle(0x2f855a, 1);
    for (let i = 0; i < 24; i++) {
      const x = (i * 17 + 5) % 60;
      const y = (i * 23 + 9) % 60;
      g.fillRect(x, y, 2, 5);
      g.fillRect(x + 2, y + 2, 2, 3);
    }
    g.fillStyle(0x48bb78, 1);
    for (let i = 0; i < 16; i++) {
      const x = (i * 29 + 11) % 60;
      const y = (i * 13 + 7) % 60;
      g.fillRect(x, y, 2, 4);
    }
  });

  // 2. Cobblestone / Dirt Path Tile (64x64)
  createTexture('tile_dirt', 64, 64, (g) => {
    g.fillStyle(0xd69e2e, 1);
    g.fillRect(0, 0, 64, 64);
    g.fillStyle(0xb7791f, 1);
    for (let i = 0; i < 20; i++) {
      const x = (i * 19 + 3) % 60;
      const y = (i * 31 + 5) % 60;
      g.fillRect(x, y, 6, 4);
    }
  });

  // 3. Human Hero Investigator (36x48 HD Detailed Pixel Character)
  const directions = ['down', 'up', 'left', 'right'];
  directions.forEach(dir => {
    createTexture(`player_hero_${dir}`, 36, 48, (g) => {
      // Soft shadow
      g.fillStyle(0x000000, 0.3);
      g.fillCircle(18, 44, 10);

      // Boots
      g.fillStyle(0x451a03, 1);
      g.fillRect(10, 42, 6, 4);
      g.fillRect(20, 42, 6, 4);

      // Pants (Blue jeans)
      g.fillStyle(0x1d4ed8, 1);
      g.fillRect(11, 32, 6, 10);
      g.fillRect(19, 32, 6, 10);
      g.fillRect(10, 30, 16, 4);

      // Shirt (White shirt with collar)
      g.fillStyle(0xf8fafc, 1);
      g.fillRect(9, 18, 18, 13);
      g.fillStyle(0xe2e8f0, 1);
      g.fillRect(11, 18, 14, 2);

      // Arms
      g.fillStyle(0xfde047, 1);
      g.fillRect(6, 20, 4, 10);
      g.fillRect(26, 20, 4, 10);

      // Head skin
      g.fillStyle(0xfde047, 1);
      g.fillCircle(18, 11, 7);

      // Black Hair
      g.fillStyle(0x0f172a, 1);
      g.fillCircle(18, 8, 8);
      g.fillRect(10, 4, 16, 6);

      // Eyes
      g.fillStyle(0x0f172a, 1);
      if (dir === 'down') {
        g.fillRect(14, 11, 2, 3);
        g.fillRect(20, 11, 2, 3);
      } else if (dir === 'left') {
        g.fillRect(12, 11, 2, 3);
      } else if (dir === 'right') {
        g.fillRect(22, 11, 2, 3);
      }
    });
  });

  // Base fallback
  createTexture('player_hero', 36, 48, (g) => {
    g.fillStyle(0x000000, 0.3);
    g.fillCircle(18, 44, 10);
    g.fillStyle(0x451a03, 1);
    g.fillRect(10, 42, 6, 4);
    g.fillRect(20, 42, 6, 4);
    g.fillStyle(0x1d4ed8, 1);
    g.fillRect(11, 32, 6, 10);
    g.fillRect(19, 32, 6, 10);
    g.fillStyle(0xf8fafc, 1);
    g.fillRect(9, 18, 18, 13);
    g.fillStyle(0xfde047, 1);
    g.fillCircle(18, 11, 7);
    g.fillStyle(0x0f172a, 1);
    g.fillCircle(18, 8, 8);
    g.fillRect(14, 11, 2, 3);
    g.fillRect(20, 11, 2, 3);
  });

  // 4. Human Villager Character Sprites (8 Outfits)
  const npcStyles = [
    { skin: 0xfde047, hair: 0x78350f, shirt: 0xdc2626, pants: 0x1e293b, hat: false },
    { skin: 0xfde047, hair: 0x1e293b, shirt: 0x2563eb, pants: 0x374151, hat: false },
    { skin: 0xfde047, hair: 0xca8a04, shirt: 0x16a34a, pants: 0x78350f, hat: true },
    { skin: 0xfde047, hair: 0x0f172a, shirt: 0xd97706, pants: 0x1f2937, hat: false },
    { skin: 0xfde047, hair: 0x475569, shirt: 0x9333ea, pants: 0x1e1b2e, hat: false },
    { skin: 0xfde047, hair: 0x78350f, shirt: 0x0284c7, pants: 0x451a03, hat: false },
    { skin: 0xfde047, hair: 0x15803d, shirt: 0xe11d48, pants: 0x1e293b, hat: false },
    { skin: 0xfde047, hair: 0x0f172a, shirt: 0xca8a04, pants: 0x374151, hat: true }
  ];

  npcStyles.forEach((style, idx) => {
    createTexture(`npc_human_${idx + 1}`, 36, 48, (g) => {
      // Shadow
      g.fillStyle(0x000000, 0.3);
      g.fillCircle(18, 44, 10);

      // Boots
      g.fillStyle(0x451a03, 1);
      g.fillRect(10, 42, 6, 4);
      g.fillRect(20, 42, 6, 4);

      // Pants
      g.fillStyle(style.pants, 1);
      g.fillRect(11, 32, 6, 10);
      g.fillRect(19, 32, 6, 10);
      g.fillRect(10, 30, 16, 4);

      // Shirt
      g.fillStyle(style.shirt, 1);
      g.fillRect(9, 18, 18, 13);

      // Arms
      g.fillStyle(style.skin, 1);
      g.fillRect(6, 20, 4, 10);
      g.fillRect(26, 20, 4, 10);

      // Head skin
      g.fillStyle(style.skin, 1);
      g.fillCircle(18, 11, 7);

      // Hair
      g.fillStyle(style.hair, 1);
      g.fillCircle(18, 8, 8);

      if (style.hat) {
        g.fillStyle(0xb45309, 1);
        g.fillRect(6, 4, 24, 4);
        g.fillRect(10, 0, 16, 5);
      }

      // Eyes
      g.fillStyle(0x0f172a, 1);
      g.fillRect(14, 11, 2, 3);
      g.fillRect(20, 11, 2, 3);
    });
  });

  // 5. Red-Tiled Roof Cottage (100x80) - Exact match to image spec
  createTexture('red_roof_cottage', 100, 80, (g) => {
    // Drop shadow
    g.fillStyle(0x000000, 0.25);
    g.fillEllipse(50, 72, 90, 16);

    // Wall (Cream/White Plaster)
    g.fillStyle(0xfffbeb, 1);
    g.fillRect(12, 32, 76, 40);
    g.lineStyle(2, 0x78350f, 1);
    g.strokeRect(12, 32, 76, 40);

    // Red-Tiled Roof (Isometric angled red roof)
    g.fillStyle(0xd97706, 1);
    g.beginPath();
    g.moveTo(50, 4);
    g.lineTo(96, 32);
    g.lineTo(4, 32);
    g.closePath();
    g.fillPath();
    g.fillStyle(0xdc2626, 1);
    g.beginPath();
    g.moveTo(50, 4);
    g.lineTo(92, 30);
    g.lineTo(8, 30);
    g.closePath();
    g.fillPath();

    // Roof tile lines
    g.lineStyle(1, 0x991b1b, 0.8);
    for (let y = 10; y < 30; y += 6) {
      g.lineBetween(50 - (y - 4) * 1.5, y, 50 + (y - 4) * 1.5, y);
    }

    // Door (Wooden Brown)
    g.fillStyle(0x92400e, 1);
    g.fillRect(42, 48, 16, 24);
    g.lineStyle(1, 0x451a03, 1);
    g.strokeRect(42, 48, 16, 24);
    // Door knob
    g.fillStyle(0xfacc15, 1);
    g.fillCircle(55, 60, 2);

    // Windows (Blue glass)
    g.fillStyle(0x38bdf8, 1);
    g.fillRect(20, 44, 14, 14);
    g.fillRect(66, 44, 14, 14);
    g.lineStyle(1, 0x1e3a8a, 1);
    g.strokeRect(20, 44, 14, 14);
    g.strokeRect(66, 44, 14, 14);
  });

  // 6. Grand Golden Temple (140x130) - Exact match to image spec
  createTexture('grand_temple', 140, 130, (g) => {
    // Elevated Grey Stone Base Platform & Steps
    g.fillStyle(0x64748b, 1);
    g.fillRect(10, 60, 120, 65);
    g.fillStyle(0x94a3b8, 1);
    g.fillRect(15, 65, 110, 55);
    g.lineStyle(2, 0x334155, 1);
    g.strokeRect(10, 60, 120, 65);

    // Front Steps
    g.fillStyle(0xcbd5e1, 1);
    g.fillRect(45, 105, 50, 20);
    g.lineStyle(1, 0x475569, 1);
    g.strokeRect(45, 105, 50, 20);
    g.lineBetween(45, 112, 95, 112);

    // Temple Pillars & Entrance
    g.fillStyle(0xfffbeb, 1);
    g.fillRect(28, 40, 84, 45);
    g.fillStyle(0xfbbf24, 1);
    g.fillRect(34, 40, 10, 45);
    g.fillRect(54, 40, 10, 45);
    g.fillRect(76, 40, 10, 45);
    g.fillRect(96, 40, 10, 45);

    // Temple Door
    g.fillStyle(0x78350f, 1);
    g.fillRect(58, 55, 24, 30);

    // Tiered Golden Roof (Pyramid Shikhara)
    g.fillStyle(0xd97706, 1);
    g.fillRect(24, 30, 92, 12);
    g.fillStyle(0xf59e0b, 1);
    g.fillRect(32, 20, 76, 12);
    g.fillStyle(0xfacc15, 1);
    g.fillRect(44, 10, 52, 12);
    g.fillStyle(0xfef08a, 1);
    g.beginPath();
    g.moveTo(70, 0);
    g.lineTo(84, 10);
    g.lineTo(56, 10);
    g.closePath();
    g.fillPath();

    // Red Flag Kalash on Top
    g.fillStyle(0xdc2626, 1);
    g.beginPath();
    g.moveTo(70, -12);
    g.lineTo(85, -6);
    g.lineTo(70, 0);
    g.closePath();
    g.fillPath();
    g.lineStyle(2, 0x78350f, 1);
    g.lineBetween(70, -14, 70, 2);
  });

  // 7. Water Well with Canopy & Bucket (70x75)
  createTexture('water_well_roof', 70, 75, (g) => {
    // Shadow
    g.fillStyle(0x000000, 0.2);
    g.fillCircle(35, 65, 25);

    // Circular Stone Well Wall
    g.fillStyle(0x64748b, 1);
    g.fillCircle(35, 52, 22);
    g.fillStyle(0x38bdf8, 1); // Water inside
    g.fillCircle(35, 52, 16);
    g.lineStyle(2, 0x334155, 1);
    g.strokeCircle(35, 52, 22);

    // Wooden Support Posts
    g.fillStyle(0x78350f, 1);
    g.fillRect(15, 15, 6, 40);
    g.fillRect(49, 15, 6, 40);

    // Wooden Canopy Roof
    g.fillStyle(0x92400e, 1);
    g.beginPath();
    g.moveTo(35, 2);
    g.lineTo(65, 18);
    g.lineTo(5, 18);
    g.closePath();
    g.fillPath();
    g.lineStyle(1, 0x451a03, 1);
    g.strokePath();

    // Hanging Bucket
    g.lineStyle(1, 0xe2e8f0, 1);
    g.lineBetween(35, 18, 35, 34);
    g.fillStyle(0xb45309, 1);
    g.fillRect(30, 34, 10, 10);

    // Wooden Barrel beside well
    g.fillStyle(0x92400e, 1);
    g.fillRect(56, 46, 12, 16);
    g.lineStyle(1, 0xfacc15, 1);
    g.lineBetween(56, 50, 68, 50);
    g.lineBetween(56, 58, 68, 58);
  });

  // 8. Golden Haystack (60x65)
  createTexture('haystack', 60, 65, (g) => {
    g.fillStyle(0x000000, 0.2);
    g.fillCircle(30, 58, 24);

    g.fillStyle(0xca8a04, 1);
    g.beginPath();
    g.moveTo(30, 5);
    g.lineTo(55, 58);
    g.lineTo(5, 58);
    g.closePath();
    g.fillPath();

    g.fillStyle(0xeab308, 1);
    g.beginPath();
    g.moveTo(30, 8);
    g.lineTo(50, 56);
    g.lineTo(10, 56);
    g.closePath();
    g.fillPath();

    // Straw texture lines
    g.lineStyle(1, 0xa16207, 0.6);
    for (let y = 15; y < 55; y += 8) {
      g.lineBetween(30 - (y - 5) * 0.4, y, 30 + (y - 5) * 0.4, y);
    }
  });

  // 9. Farm Field Plot (160x100)
  createTexture('farm_field_plot', 160, 100, (g) => {
    // Dirt Plot Base
    g.fillStyle(0x78350f, 1);
    g.fillRect(0, 0, 160, 100);
    g.lineStyle(2, 0x451a03, 1);
    g.strokeRect(0, 0, 160, 100);

    // Crop Rows (Green plants in dark furrows)
    for (let r = 12; r < 90; r += 18) {
      g.fillStyle(0x451a03, 1);
      g.fillRect(6, r - 2, 148, 14);

      for (let c = 14; c < 145; c += 16) {
        g.fillStyle(0x16a34a, 1);
        g.fillCircle(c, r + 4, 6);
        g.fillStyle(0x4ade80, 1);
        g.fillCircle(c - 1, r + 3, 3);
      }
    }

    // Wooden Border Fence
    g.lineStyle(2, 0x92400e, 1);
    g.strokeRect(2, 2, 156, 96);
  });

  // 10. Wooden Arch Bridge Across River (80x70)
  createTexture('wooden_bridge', 80, 70, (g) => {
    g.fillStyle(0x78350f, 1);
    g.fillRect(0, 10, 80, 50);
    g.lineStyle(2, 0x451a03, 1);
    g.strokeRect(0, 10, 80, 50);

    // Plank lines
    g.lineStyle(1, 0x451a03, 1);
    for (let x = 8; x < 80; x += 10) {
      g.lineBetween(x, 10, x, 60);
    }

    // Side Guard Rails
    g.fillStyle(0x92400e, 1);
    g.fillRect(0, 4, 80, 8);
    g.fillRect(0, 58, 80, 8);
    g.lineStyle(1, 0xfacc15, 1);
    g.strokeRect(0, 4, 80, 8);
    g.strokeRect(0, 58, 80, 8);
  });

  // 11. Lush Green Tree (70x85) - Match exact round canopy
  createTexture('lush_tree', 70, 85, (g) => {
    // Shadow
    g.fillStyle(0x000000, 0.25);
    g.fillEllipse(35, 78, 40, 14);

    // Trunk
    g.fillStyle(0x78350f, 1);
    g.fillRect(30, 48, 10, 30);
    g.lineStyle(1, 0x451a03, 1);
    g.strokeRect(30, 48, 10, 30);

    // Canopy layers (Lush green round canopy)
    g.fillStyle(0x15803d, 1);
    g.fillCircle(35, 36, 28);
    g.fillCircle(22, 28, 20);
    g.fillCircle(48, 28, 20);
    g.fillCircle(35, 20, 22);

    g.fillStyle(0x22c55e, 1);
    g.fillCircle(32, 32, 22);
    g.fillCircle(22, 24, 16);
    g.fillCircle(45, 24, 16);

    g.fillStyle(0x4ade80, 1);
    g.fillCircle(30, 20, 12);
    g.fillCircle(20, 18, 8);
  });

  // 12. Parchment Map Legend Card (140x170) - Exact match to bottom-right legend
  createTexture('legend_card', 140, 170, (g) => {
    // Shadow
    g.fillStyle(0x000000, 0.3);
    g.fillRect(4, 4, 136, 166);

    // Parchment paper background
    g.fillStyle(0xfef3c7, 0.98);
    g.fillRect(0, 0, 136, 166);
    g.lineStyle(2, 0x78350f, 1);
    g.strokeRect(0, 0, 136, 166);

    // Header
    g.fillStyle(0x78350f, 1);
    g.fillRect(0, 0, 136, 26);

    // Inner border line
    g.lineStyle(1, 0xd97706, 1);
    g.strokeRect(4, 4, 128, 158);
  });
}
