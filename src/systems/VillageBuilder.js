import Phaser from 'phaser';
import { DUSK_COLORS } from '../utils/theme.js';

/**
 * Calibrated doorway anchors relative to each transparent PNG asset
 * when displayed with origin(0.5, originY).
 */
const BUILDING_SPECS = {
  vp_cottage_terracotta: {
    baseW: 192,
    originY: 0.90,
    doorRelX: 0.11,
    doorRelY: -0.03,
    porchStep: { x: 24, y: 18 }
  },
  vp_cottage_slate: {
    baseW: 200,
    originY: 0.90,
    doorRelX: -0.19,
    doorRelY: -0.06,
    porchStep: { x: -24, y: 18 }
  },
  vp_cottage_manor: {
    baseW: 238,
    originY: 0.92,
    doorRelX: -0.05,
    doorRelY: -0.02,
    porchStep: { x: 14, y: 20 }
  },
  vp_belltower: {
    baseW: 214,
    originY: 0.94,
    doorRelX: -0.32,
    doorRelY: -0.03,
    porchStep: { x: -20, y: 20 }
  }
};

function seededRandom(seed) {
  let s = (seed * 9301 + 49297) % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function pointToSegmentDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function closestPointOnSegments(px, py, segments) {
  let bestDist = Infinity;
  let bestPt = { x: px, y: py };
  for (const s of segments) {
    const dx = s.x2 - s.x1;
    const dy = s.y2 - s.y1;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - s.x1) * dx + (py - s.y1) * dy) / lenSq));
    const cx = s.x1 + t * dx;
    const cy = s.y1 + t * dy;
    const d = Math.hypot(px - cx, py - cy);
    if (d < bestDist) {
      bestDist = d;
      bestPt = { x: cx, y: cy };
    }
  }
  return { ...bestPt, dist: bestDist };
}

/**
 * Generates an evolving, modular 2.5D Dusk village map where world size,
 * cobblestone road network, house count, tree density, market props,
 * animated river/bridges, ambient townsfolk, and animals grow every level.
 */
export class VillageBuilder {
  static getWorldBounds(levelNumber, villagerCount) {
    if (villagerCount <= 5 && levelNumber <= 1) return { x: 0, y: 0, w: 1960, h: 1120 };
    if (villagerCount <= 8 && levelNumber <= 2) return { x: 0, y: 0, w: 2080, h: 1200 };
    if (villagerCount <= 13) return { x: 0, y: 0, w: 2240, h: 1300 };
    if (villagerCount <= 20) return { x: 0, y: 0, w: 2480, h: 1440 };
    if (villagerCount <= 26) return { x: 0, y: 0, w: 2720, h: 1580 };
    return { x: 0, y: 0, w: 2960, h: 1720 };
  }

  /**
   * Builds all world layers, bakes crisp cobblestone/grass/riverbed ground texture,
   * spawns 2.5D depth-sorted buildings, trees, lanterns, and props, and returns
   * specs for RoadSystem, WaterSystem, AnimalEntity, AmbientTownsfolk, and minimap.
   */
  static build(scene, levelNumber, villagers, worldContainer) {
    const villagerCount = villagers.length;
    const wb = this.getWorldBounds(levelNumber, villagerCount);
    const w = wb.w;
    const h = wb.h;
    const rand = seededRandom(levelNumber * 137 + villagerCount * 31);

    // 1. River spline along west valley + bridges
    const riverNorm = [
      [0.195, 0.004], [0.184, 0.085], [0.156, 0.175], [0.138, 0.255],
      [0.125, 0.355], [0.136, 0.455], [0.165, 0.545], [0.178, 0.640],
      [0.158, 0.745], [0.128, 0.855], [0.095, 0.996]
    ];
    const riverPoints = riverNorm.map(([nx, ny]) => ({ x: nx * w, y: ny * h }));
    const riverRocks = [
      [0.158, 0.165], [0.126, 0.382], [0.172, 0.635], [0.126, 0.858]
    ].map(([nx, ny], idx) => ({ x: nx * w, y: ny * h, phase: idx * 0.25 }));

    const hasUpperBridge = levelNumber >= 5 || villagerCount >= 14;
    const bridges = [
      { x: 0.165 * w, y: 0.545 * h, w: 175, h: 80 }
    ];
    if (hasUpperBridge) {
      bridges.push({ x: 0.138 * w, y: 0.255 * h, w: 168, h: 76 });
    }

    // 2. Plaza hub & progressive town district nodes
    const plazaCenter = { x: 0.455 * w, y: 0.545 * h };
    const plazaR = Math.round(Phaser.Math.Clamp(w * 0.062, 92, 126));

    const nodes = {
      // Main Plaza Octagon Walk Ring
      P_W: [plazaCenter.x - plazaR * 0.78, plazaCenter.y],
      P_NW: [plazaCenter.x - plazaR * 0.55, plazaCenter.y - plazaR * 0.55],
      P_N: [plazaCenter.x, plazaCenter.y - plazaR * 0.78],
      P_NE: [plazaCenter.x + plazaR * 0.55, plazaCenter.y - plazaR * 0.55],
      P_E: [plazaCenter.x + plazaR * 0.78, plazaCenter.y],
      P_SE: [plazaCenter.x + plazaR * 0.55, plazaCenter.y + plazaR * 0.55],
      P_S: [plazaCenter.x, plazaCenter.y + plazaR * 0.78],
      P_SW: [plazaCenter.x - plazaR * 0.55, plazaCenter.y + plazaR * 0.55],

      // Tier 0: West Bridge Crossing + North Belltower Courtyard
      BR1_E: [0.240 * w, 0.545 * h],
      BR1_W: [0.088 * w, 0.545 * h],
      W_HAMLET_N: [0.088 * w, 0.435 * h],
      BELL_MID: [0.455 * w, 0.365 * h],
      BELL_SQ: [0.455 * w, 0.265 * h],

      // Tier 1 (Lv2+ or >5 homes): South Cobblestone Avenue & East Market Entry
      SOUTH_1: [0.455 * w, 0.720 * h],
      SOUTH_2: [0.455 * w, 0.835 * h],
      EAST_1: [0.640 * w, 0.545 * h],
      W_HAMLET_S: [0.088 * w, 0.705 * h],

      // Tier 2 (Lv3+ or >9 homes): East Market Square + South Spurs + North-East Street
      SOUTH_W_SPUR: [0.275 * w, 0.835 * h],
      SOUTH_E_SPUR: [0.640 * w, 0.835 * h],
      EAST_2: [0.765 * w, 0.545 * h],
      NE_1: [0.640 * w, 0.265 * h],

      // Tier 3 (Lv5+ or >14 homes): Upper River Bridge + NW Lane + Far-East Loop
      NW_MID: [0.240 * w, 0.265 * h],
      BR2_W: [0.088 * w, 0.255 * h],
      NE_2: [0.875 * w, 0.265 * h],
      EAST_END: [0.875 * w, 0.545 * h],

      // Tier 4 (Lv7+ or >21 homes): Outer South-East Boulevard & West Promenade Link
      SE_OUTER: [0.875 * w, 0.835 * h]
    };

    const tier =
      villagerCount >= 22 || levelNumber >= 7 ? 4 :
      villagerCount >= 14 || levelNumber >= 5 ? 3 :
      villagerCount >= 10 || levelNumber >= 3 ? 2 :
      villagerCount >= 6 || levelNumber >= 2 ? 1 : 0;

    const edgeDefs = [
      // Tier 0: Plaza loop + Main bridge + Belltower square + East Gate avenue
      { minTier: 0, e: ['P_W', 'P_NW'] }, { minTier: 0, e: ['P_NW', 'P_N'] },
      { minTier: 0, e: ['P_N', 'P_NE'] }, { minTier: 0, e: ['P_NE', 'P_E'] },
      { minTier: 0, e: ['P_E', 'P_SE'] }, { minTier: 0, e: ['P_SE', 'P_S'] },
      { minTier: 0, e: ['P_S', 'P_SW'] }, { minTier: 0, e: ['P_SW', 'P_W'] },
      { minTier: 0, e: ['P_W', 'BR1_E'] }, { minTier: 0, e: ['BR1_E', 'BR1_W'] },
      { minTier: 0, e: ['BR1_W', 'W_HAMLET_N'] },
      { minTier: 0, e: ['P_N', 'BELL_MID'] }, { minTier: 0, e: ['BELL_MID', 'BELL_SQ'] },
      { minTier: 0, e: ['P_E', 'EAST_1'] },

      // Tier 1
      { minTier: 1, e: ['P_S', 'SOUTH_1'] }, { minTier: 1, e: ['SOUTH_1', 'SOUTH_2'] },
      { minTier: 1, e: ['BR1_W', 'W_HAMLET_S'] },

      // Tier 2
      { minTier: 2, e: ['SOUTH_2', 'SOUTH_W_SPUR'] },
      { minTier: 2, e: ['SOUTH_2', 'SOUTH_E_SPUR'] },
      { minTier: 2, e: ['EAST_1', 'EAST_2'] },
      { minTier: 2, e: ['BELL_SQ', 'NE_1'] },
      { minTier: 2, e: ['NE_1', 'EAST_1'] },

      // Tier 3
      { minTier: 3, e: ['BELL_SQ', 'NW_MID'] },
      { minTier: 3, e: ['NW_MID', 'BR2_W'] },
      { minTier: 3, e: ['BR2_W', 'W_HAMLET_N'] },
      { minTier: 3, e: ['NE_1', 'NE_2'] },
      { minTier: 3, e: ['EAST_2', 'EAST_END'] },
      { minTier: 3, e: ['NE_2', 'EAST_END'] },

      // Tier 4
      { minTier: 4, e: ['SOUTH_E_SPUR', 'SE_OUTER'] },
      { minTier: 4, e: ['EAST_END', 'SE_OUTER'] },
      { minTier: 4, e: ['EAST_2', 'SOUTH_E_SPUR'] }
    ];

    const roadSegments = edgeDefs
      .filter(d => d.minTier <= tier)
      .map(d => {
        const [ax, ay] = nodes[d.e[0]];
        const [bx, by] = nodes[d.e[1]];
        return { x1: ax, y1: ay, x2: bx, y2: by };
      });

    // 3. Curated Plot Blueprints (37 distinct spaced home slots across all districts)
    const candidatePlots = [
      // Tier 0 Core (7 homes)
      { minTier: 0, nx: 0.455, ny: 0.165, sprite: 'vp_belltower', flipX: false, scale: 1.0, role: 'belltower' },
      { minTier: 0, nx: 0.305, ny: 0.415, sprite: 'vp_cottage_terracotta', flipX: false, scale: 0.96 },
      { minTier: 0, nx: 0.560, ny: 0.415, sprite: 'vp_cottage_slate', flipX: false, scale: 0.96 },
      { minTier: 0, nx: 0.255, ny: 0.655, sprite: 'vp_cottage_terracotta', flipX: false, scale: 0.95 },
      { minTier: 0, nx: 0.055, ny: 0.385, sprite: 'vp_cottage_terracotta', flipX: false, scale: 0.92 },
      { minTier: 0, nx: 0.575, ny: 0.645, sprite: 'vp_cottage_slate', flipX: false, scale: 0.95 },
      { minTier: 0, nx: 0.355, ny: 0.305, sprite: 'vp_cottage_terracotta', flipX: false, scale: 0.92 },

      // Tier 1 Expansion (4 more = 11 homes)
      { minTier: 1, nx: 0.365, ny: 0.715, sprite: 'vp_cottage_terracotta', flipX: false, scale: 0.95 },
      { minTier: 1, nx: 0.545, ny: 0.765, sprite: 'vp_cottage_slate', flipX: false, scale: 0.95 },
      { minTier: 1, nx: 0.055, ny: 0.665, sprite: 'vp_cottage_terracotta', flipX: false, scale: 0.92 },
      { minTier: 1, nx: 0.655, ny: 0.445, sprite: 'vp_cottage_manor', flipX: false, scale: 0.94 },

      // Tier 2 Expansion (6 more = 17 homes)
      { minTier: 2, nx: 0.230, ny: 0.785, sprite: 'vp_cottage_terracotta', flipX: false, scale: 0.94 },
      { minTier: 2, nx: 0.345, ny: 0.915, sprite: 'vp_cottage_slate', flipX: true, scale: 0.94 },
      { minTier: 2, nx: 0.560, ny: 0.915, sprite: 'vp_cottage_terracotta', flipX: false, scale: 0.94 },
      { minTier: 2, nx: 0.775, ny: 0.455, sprite: 'vp_cottage_slate', flipX: false, scale: 0.95 },
      { minTier: 2, nx: 0.735, ny: 0.655, sprite: 'vp_cottage_terracotta', flipX: true, scale: 0.95 },
      { minTier: 2, nx: 0.610, ny: 0.160, sprite: 'vp_cottage_manor', flipX: false, scale: 0.98 },

      // Tier 3 Expansion (8 more = 25 homes)
      { minTier: 3, nx: 0.275, ny: 0.165, sprite: 'vp_cottage_slate', flipX: false, scale: 0.94 },
      { minTier: 3, nx: 0.052, ny: 0.175, sprite: 'vp_cottage_terracotta', flipX: false, scale: 0.90 },
      { minTier: 3, nx: 0.745, ny: 0.165, sprite: 'vp_cottage_terracotta', flipX: false, scale: 0.94 },
      { minTier: 3, nx: 0.875, ny: 0.165, sprite: 'vp_cottage_slate', flipX: false, scale: 0.94 },
      { minTier: 3, nx: 0.940, ny: 0.345, sprite: 'vp_cottage_terracotta', flipX: true, scale: 0.94 },
      { minTier: 3, nx: 0.940, ny: 0.475, sprite: 'vp_cottage_slate', flipX: false, scale: 0.94 },
      { minTier: 3, nx: 0.775, ny: 0.330, sprite: 'vp_cottage_manor', flipX: false, scale: 0.92 },
      { minTier: 3, nx: 0.255, ny: 0.925, sprite: 'vp_cottage_terracotta', flipX: false, scale: 0.93 },

      // Tier 4 Metropolis Expansion (12 more = 37 homes!)
      { minTier: 4, nx: 0.052, ny: 0.855, sprite: 'vp_cottage_slate', flipX: true, scale: 0.90 },
      { minTier: 4, nx: 0.220, ny: 0.345, sprite: 'vp_cottage_terracotta', flipX: false, scale: 0.91 },
      { minTier: 4, nx: 0.645, ny: 0.325, sprite: 'vp_cottage_terracotta', flipX: false, scale: 0.91 },
      { minTier: 4, nx: 0.835, ny: 0.655, sprite: 'vp_cottage_manor', flipX: false, scale: 0.94 },
      { minTier: 4, nx: 0.942, ny: 0.715, sprite: 'vp_cottage_slate', flipX: false, scale: 0.92 },
      { minTier: 4, nx: 0.695, ny: 0.915, sprite: 'vp_cottage_slate', flipX: false, scale: 0.93 },
      { minTier: 4, nx: 0.825, ny: 0.915, sprite: 'vp_cottage_terracotta', flipX: false, scale: 0.93 },
      { minTier: 4, nx: 0.942, ny: 0.865, sprite: 'vp_cottage_slate', flipX: false, scale: 0.92 },
      { minTier: 4, nx: 0.640, ny: 0.755, sprite: 'vp_cottage_terracotta', flipX: false, scale: 0.91 },
      { minTier: 4, nx: 0.775, ny: 0.760, sprite: 'vp_cottage_slate', flipX: false, scale: 0.91 },
      { minTier: 4, nx: 0.455, ny: 0.935, sprite: 'vp_cottage_terracotta', flipX: false, scale: 0.91 },
      { minTier: 4, nx: 0.365, ny: 0.165, sprite: 'vp_cottage_terracotta', flipX: false, scale: 0.92 }
    ];

    // Activate enough real house plots for every villager in this level (minimum 5 + belltower)
    const activePlots = candidatePlots.slice(0, Math.max(villagerCount, 5));

    const placedHouses = [];
    const houseAssignments = [];
    const gardenPaths = [];

    activePlots.forEach((plot, idx) => {
      const bx = plot.nx * w;
      const by = plot.ny * h;
      const spec = BUILDING_SPECS[plot.sprite] || BUILDING_SPECS.vp_cottage_terracotta;
      const texW = spec.baseW * (plot.scale || 1);

      let aspect = 1;
      if (scene.textures.exists(plot.sprite)) {
        const frame = scene.textures.getFrame(plot.sprite);
        if (frame && frame.width) aspect = frame.height / frame.width;
      }
      const texH = texW * aspect;

      const flipSign = plot.flipX ? -1 : 1;
      const doorX = bx + spec.doorRelX * texW * flipSign;
      const doorY = by + spec.doorRelY * texH;
      const porchX = doorX + spec.porchStep.x * flipSign;
      const porchY = doorY + spec.porchStep.y;

      const roadMatch = closestPointOnSegments(porchX, porchY, roadSegments);
      gardenPaths.push({ x1: doorX, y1: doorY, x2: roadMatch.x, y2: roadMatch.y });

      placedHouses.push({
        id: idx,
        sprite: plot.sprite,
        x: bx,
        y: by,
        displayW: texW,
        displayH: texH,
        originY: spec.originY,
        flipX: Boolean(plot.flipX),
        doorX,
        doorY,
        roadX: roadMatch.x,
        roadY: roadMatch.y
      });

      houseAssignments.push({
        doorX,
        doorY,
        porchX,
        porchY,
        roadX: roadMatch.x,
        roadY: roadMatch.y,
        houseIndex: idx,
        unitIndex: 0
      });
    });

    // 4. Level-evolving Village Props (Fountain, Market Stalls, Wishing Wells, Street Lanterns)
    const props = [];
    if (tier >= 1) {
      props.push({ sprite: 'vp_well', x: 0.345 * w, y: 0.595 * h, w: 72, originY: 0.88 });
    }
    if (tier >= 2) {
      props.push({ sprite: 'vp_stall', x: 0.675 * w, y: 0.515 * h, w: 96, originY: 0.88 });
      props.push({ sprite: 'vp_stall', x: 0.745 * w, y: 0.585 * h, w: 94, originY: 0.88, flipX: true });
    }
    if (tier >= 3) {
      props.push({ sprite: 'vp_well', x: 0.715 * w, y: 0.235 * h, w: 72, originY: 0.88 });
      props.push({ sprite: 'vp_stall', x: 0.525 * w, y: 0.320 * h, w: 92, originY: 0.88 });
    }
    if (tier >= 4) {
      props.push({ sprite: 'vp_stall', x: 0.535 * w, y: 0.805 * h, w: 96, originY: 0.88 });
      props.push({ sprite: 'vp_well', x: 0.755 * w, y: 0.815 * h, w: 72, originY: 0.88 });
    }

    // 5. Evolving Forest Trees (scales cleanly with world size while strictly avoiding roads/houses/river)
    const targetTreeCount = 24 + tier * 9;
    const trees = [];
    let attempts = 0;
    while (trees.length < targetTreeCount && attempts < 1400) {
      attempts++;
      const tx = (0.03 + rand() * 0.94) * w;
      const ty = (0.06 + rand() * 0.90) * h;

      // Clear river
      let nearRiver = false;
      for (let i = 0; i < riverPoints.length - 1; i++) {
        if (pointToSegmentDist(tx, ty, riverPoints[i].x, riverPoints[i].y, riverPoints[i + 1].x, riverPoints[i + 1].y) < 74) {
          nearRiver = true;
          break;
        }
      }
      if (nearRiver) continue;

      // Clear bridges & plaza
      if (Math.hypot(tx - plazaCenter.x, ty - plazaCenter.y) < plazaR + 48) continue;
      if (bridges.some(b => Math.hypot(tx - b.x, ty - b.y) < 110)) continue;

      // Clear roads and garden walkways
      if (closestPointOnSegments(tx, ty, roadSegments).dist < 56) continue;
      if (closestPointOnSegments(tx, ty, gardenPaths).dist < 38) continue;

      // Clear placed buildings & props
      if (placedHouses.some(hObj => Math.hypot(tx - hObj.x, ty - (hObj.y - 25)) < 126)) continue;
      if (props.some(p => Math.hypot(tx - p.x, ty - p.y) < 82)) continue;

      // Keep crisp spacing between sibling trees
      if (trees.some(other => Math.hypot(tx - other.x, ty - other.y) < 84)) continue;

      const isPine = rand() > 0.56;
      const baseScale = 0.88 + rand() * 0.28;
      trees.push({
        sprite: isPine ? 'vp_tree_pine' : 'vp_tree_oak',
        x: tx,
        y: ty,
        targetW: (isPine ? 96 : 122) * baseScale
      });
    }

    // 6. Bake Seamless Grass + Textured Cobblestone Roads + Riverbed Terrain
    const bakedTexKey = `village_baked_lv${levelNumber}_c${villagerCount}`;
    this.bakeTerrainTexture(scene, bakedTexKey, {
      wb,
      riverPoints,
      riverRocks,
      plazaCenter,
      plazaR,
      bellSqCenter: nodes.BELL_SQ,
      roadSegments,
      gardenPaths,
      bridges,
      placedHouses,
      trees,
      props
    });

    // 7. Add Baked Terrain Base Image (Depth 1)
    const groundImg = scene.add.image(w / 2, h / 2, bakedTexKey).setDepth(1);
    worldContainer.add(groundImg);

    // 8. Spawn 2.5D Wooden Bridges (above flowing water, below walking investigator!)
    bridges.forEach(b => {
      if (scene.textures.exists('vp_bridge')) {
        const brImg = scene.add.image(b.x, b.y, 'vp_bridge').setDepth(25);
        const frame = scene.textures.getFrame('vp_bridge');
        const ratio = frame && frame.width ? frame.height / frame.width : 0.4;
        brImg.setDisplaySize(b.w, Math.round(b.w * ratio));
        worldContainer.add(brImg);
      }
    });

    // 9. Spawn Depth-Sorted Plaza Fountain
    if (scene.textures.exists('vp_fountain')) {
      const fImg = scene.add.image(plazaCenter.x, plazaCenter.y + 18, 'vp_fountain')
        .setOrigin(0.5, 0.72)
        .setDepth(1000 + plazaCenter.y + 4);
      const frame = scene.textures.getFrame('vp_fountain');
      const ratio = frame && frame.width ? frame.height / frame.width : 0.96;
      const fw = 128;
      fImg.setDisplaySize(fw, Math.round(fw * ratio));
      worldContainer.add(fImg);
    }

    // 10. Spawn Depth-Sorted Houses (Cottages, Manors, Belltower Chapel)
    placedHouses.forEach(hObj => {
      if (scene.textures.exists(hObj.sprite)) {
        const bImg = scene.add.image(hObj.x, hObj.y, hObj.sprite)
          .setOrigin(0.5, hObj.originY)
          .setDisplaySize(hObj.displayW, hObj.displayH)
          .setFlipX(hObj.flipX)
          .setDepth(1000 + hObj.y - 26);
        hObj.imageObj = bImg;
        worldContainer.add(bImg);
      }
    });

    // 11. Spawn Depth-Sorted Trees & Market Props
    trees.forEach(t => {
      if (scene.textures.exists(t.sprite)) {
        const tImg = scene.add.image(t.x, t.y, t.sprite).setOrigin(0.5, 0.92).setDepth(1000 + t.y);
        const frame = scene.textures.getFrame(t.sprite);
        const ratio = frame && frame.width ? frame.height / frame.width : 1.25;
        tImg.setDisplaySize(t.targetW, Math.round(t.targetW * ratio));
        worldContainer.add(tImg);
      }
    });

    props.forEach(p => {
      if (scene.textures.exists(p.sprite)) {
        const pImg = scene.add.image(p.x, p.y, p.sprite)
          .setOrigin(0.5, p.originY)
          .setFlipX(Boolean(p.flipX))
          .setDepth(1000 + p.y);
        const frame = scene.textures.getFrame(p.sprite);
        const ratio = frame && frame.width ? frame.height / frame.width : 1;
        pImg.setDisplaySize(p.w, Math.round(p.w * ratio));
        worldContainer.add(pImg);
      }
    });

    // 12. Warm Animated Street Lanterns along active roads
    const lanternNodes = ['BR1_E', 'P_NW', 'P_NE', 'P_SW', 'P_SE', 'BELL_SQ'];
    if (tier >= 1) lanternNodes.push('SOUTH_1', 'EAST_1');
    if (tier >= 2) lanternNodes.push('EAST_2', 'NE_1', 'SOUTH_2');
    if (tier >= 3) lanternNodes.push('NE_2', 'BR2_W', 'EAST_END');
    if (tier >= 4) lanternNodes.push('SE_OUTER', 'SOUTH_E_SPUR');

    lanternNodes.forEach((key, idx) => {
      const pt = nodes[key];
      if (!pt) return;
      const lx = pt[0] + 18;
      const ly = pt[1] - 18;

      const postG = scene.add.graphics().setDepth(1000 + ly);
      postG.lineStyle(3, 0x292524, 1);
      postG.lineBetween(lx, ly, lx, ly - 20);
      postG.fillStyle(0xfbbf24, 1);
      postG.fillCircle(lx, ly - 22, 4);

      const glow = scene.add.circle(lx, ly - 22, 26, DUSK_COLORS.amberGlow, 0.22).setDepth(1000 + ly + 2);
      worldContainer.add([postG, glow]);
      scene.tweens.add({
        targets: glow,
        scaleX: 1.24,
        scaleY: 1.24,
        alpha: 0.34,
        duration: 1300 + (idx % 5) * 220,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    });

    // 13. Compute East-End Receiver Post (at the Eastern Gate end of the village road)
    const eastAnchor = tier >= 3 ? nodes.EAST_END : tier >= 2 ? nodes.EAST_2 : nodes.EAST_1;
    const headmanPos = { x: Math.round(eastAnchor[0] + 16), y: Math.round(eastAnchor[1]) };

    // 14. Build Evolving Ambient Animals & Ambient Townsfolk Workers
    const animalSpecs = this.buildAnimalSpecs(wb, tier, plazaCenter, nodes);
    const workerSpecs = this.buildWorkerSpecs(wb, tier, plazaCenter, nodes, props);

    return {
      worldBounds: wb,
      bakedTexKey,
      plazaCenter,
      headmanPos,
      placedHouses,
      roadNetwork: {
        segments: roadSegments,
        houseAssignments,
        corridorHalfWidth: 16
      },
      waterSpec: {
        riverPoints,
        riverRocks,
        fountainCenter: { x: plazaCenter.x, y: plazaCenter.y - 4 },
        bridgeZones: bridges.map(b => ({ x: b.x, y: b.y, halfW: b.w * 0.42, halfH: b.h * 0.45 }))
      },
      animalSpecs,
      workerSpecs
    };
  }

  static bakeTerrainTexture(scene, texKey, cfg) {
    const prevKey = scene.registry?.get('lastBakedTerrainKey');
    if (prevKey && prevKey !== texKey && scene.textures.exists(prevKey)) {
      scene.textures.remove(prevKey);
    }
    if (scene.textures.exists(texKey)) {
      scene.textures.remove(texKey);
    }
    scene.registry?.set('lastBakedTerrainKey', texKey);

    const { wb, riverPoints, riverRocks, plazaCenter, plazaR, bellSqCenter, roadSegments, gardenPaths, placedHouses, trees, props } = cfg;
    const canvasTex = scene.textures.createCanvas(texKey, wb.w, wb.h);
    const ctx = canvasTex.getContext();

    // A. Base Meadow Grass Pattern
    if (scene.textures.exists('vp_tile_grass')) {
      const grassImg = scene.textures.get('vp_tile_grass').getSourceImage();
      const pat = ctx.createPattern(grassImg, 'repeat');
      if (pat) {
        if (pat.setTransform) pat.setTransform(new DOMMatrix().scale(0.55, 0.55));
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, wb.w, wb.h);
      }
    } else {
      ctx.fillStyle = '#4e5d38';
      ctx.fillRect(0, 0, wb.w, wb.h);
    }

    // Subtle Dusk Edge Vignette Shading on Grass
    const grad = ctx.createRadialGradient(wb.w * 0.48, wb.h * 0.5, wb.w * 0.22, wb.w * 0.5, wb.h * 0.5, wb.w * 0.72);
    grad.addColorStop(0, 'rgba(18, 22, 19, 0.0)');
    grad.addColorStop(1, 'rgba(16, 20, 18, 0.36)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, wb.w, wb.h);

    // B. Soft Earthen Verge Beneath Roads & Garden Paths
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(54, 44, 32, 0.85)';
    ctx.lineWidth = 52;
    roadSegments.forEach(s => {
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    });

    ctx.lineWidth = 26;
    gardenPaths.forEach(g => {
      ctx.beginPath();
      ctx.moveTo(g.x1, g.y1);
      ctx.lineTo(g.x2, g.y2);
      ctx.stroke();
    });

    // Belltower courtyard terrace & Central Plaza rim
    ctx.beginPath();
    ctx.arc(plazaCenter.x, plazaCenter.y, plazaR + 10, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(54, 44, 32, 0.9)';
    ctx.fill();

    ctx.fillRect(bellSqCenter[0] - 96, bellSqCenter[1] - 46, 192, 74);
    ctx.restore();

    // C. Textured Sandstone Cobblestone Roads & Plaza
    let cobblePattern = null;
    if (scene.textures.exists('vp_tile_cobble')) {
      const cobImg = scene.textures.get('vp_tile_cobble').getSourceImage();
      cobblePattern = ctx.createPattern(cobImg, 'repeat');
      if (cobblePattern && cobblePattern.setTransform) {
        cobblePattern.setTransform(new DOMMatrix().scale(0.30, 0.30));
      }
    }

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = cobblePattern || '#b59a74';
    ctx.lineWidth = 42;
    roadSegments.forEach(s => {
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    });

    ctx.lineWidth = 19;
    gardenPaths.forEach(g => {
      ctx.beginPath();
      ctx.moveTo(g.x1, g.y1);
      ctx.lineTo(g.x2, g.y2);
      ctx.stroke();
    });

    ctx.fillStyle = cobblePattern || '#c2a67d';
    ctx.beginPath();
    ctx.arc(plazaCenter.x, plazaCenter.y, plazaR + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#3b2f24';
    ctx.stroke();

    // Stone Belltower Courtyard Floor
    ctx.fillRect(bellSqCenter[0] - 90, bellSqCenter[1] - 40, 180, 62);
    ctx.strokeRect(bellSqCenter[0] - 90, bellSqCenter[1] - 40, 180, 62);
    ctx.restore();

    // D. Painterly Riverbed & Mossy Banks (Left Valley)
    const traceRiver = () => {
      ctx.beginPath();
      ctx.moveTo(riverPoints[0].x, riverPoints[0].y);
      for (let i = 1; i < riverPoints.length - 1; i++) {
        const xc = (riverPoints[i].x + riverPoints[i + 1].x) * 0.5;
        const yc = (riverPoints[i].y + riverPoints[i + 1].y) * 0.5;
        ctx.quadraticCurveTo(riverPoints[i].x, riverPoints[i].y, xc, yc);
      }
      const last = riverPoints[riverPoints.length - 1];
      ctx.lineTo(last.x, last.y);
    };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    traceRiver();
    ctx.strokeStyle = '#364a2e';
    ctx.lineWidth = 96;
    ctx.stroke();

    traceRiver();
    ctx.strokeStyle = '#1b3a44';
    ctx.lineWidth = 76;
    ctx.stroke();

    traceRiver();
    ctx.strokeStyle = '#2b5d6c';
    ctx.lineWidth = 54;
    ctx.stroke();

    traceRiver();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.14)';
    ctx.lineWidth = 24;
    ctx.stroke();

    // Riverbank Boulders
    riverRocks.forEach(r => {
      ctx.fillStyle = '#57534e';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 13, 9, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();

    // E. Soft Ground Contact Shadows under Buildings, Props & Trees
    ctx.save();
    ctx.fillStyle = 'rgba(14, 18, 16, 0.42)';
    placedHouses.forEach(h => {
      ctx.beginPath();
      ctx.ellipse(h.x, h.y + 6, h.displayW * 0.44, 24, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    trees.forEach(t => {
      ctx.beginPath();
      ctx.ellipse(t.x, t.y + 4, t.targetW * 0.34, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    props.forEach(p => {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 4, p.w * 0.40, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    canvasTex.refresh();
  }

  static buildAnimalSpecs(wb, tier, plazaCenter, nodes) {
    const specs = [
      { key: 'animal_duck', mode: 'river', tMin: 0.12, tMax: 0.42, laneOffset: -5, speed: 0.022, scale: 0.54 },
      { key: 'animal_duck', mode: 'river', tMin: 0.65, tMax: 0.90, laneOffset: 5, speed: 0.020, scale: 0.54 },
      { key: 'animal_dog', mode: 'ground', homeX: plazaCenter.x + 56, homeY: plazaCenter.y + 58, radius: 34, speed: 34, scale: 0.60 },
      { key: 'animal_cat', mode: 'ground', homeX: nodes.BELL_SQ[0] + 44, homeY: nodes.BELL_SQ[1] - 12, radius: 24, speed: 24, scale: 0.54 },
      { key: 'animal_sheep', mode: 'ground', homeX: 0.72 * wb.w, homeY: 0.34 * wb.h, radius: 32, speed: 20, scale: 0.58 },
      { key: 'animal_chicken', mode: 'ground', homeX: 0.31 * wb.w, homeY: 0.51 * wb.h, radius: 22, speed: 22, scale: 0.52 },
      { key: 'animal_bird', mode: 'sky', homeX: plazaCenter.x, homeY: plazaCenter.y, radius: 150, speed: 0.42, scale: 0.54, worldBounds: wb }
    ];

    if (tier >= 2) {
      specs.push(
        { key: 'animal_sheep', mode: 'ground', homeX: 0.76 * wb.w, homeY: 0.32 * wb.h, radius: 30, speed: 18, scale: 0.58 },
        { key: 'animal_chicken', mode: 'ground', homeX: 0.38 * wb.w, homeY: 0.78 * wb.h, radius: 24, speed: 24, scale: 0.52 },
        { key: 'animal_bird', mode: 'sky', homeX: 0.24 * wb.w, homeY: 0.38 * wb.h, radius: 120, speed: -0.46, scale: 0.50, worldBounds: wb }
      );
    }
    if (tier >= 3) {
      specs.push(
        { key: 'animal_duck', mode: 'river', tMin: 0.35, tMax: 0.62, laneOffset: 4, speed: 0.021, scale: 0.54 },
        { key: 'animal_dog', mode: 'ground', homeX: 0.72 * wb.w, homeY: 0.54 * wb.h, radius: 38, speed: 34, scale: 0.60 },
        { key: 'animal_sheep', mode: 'ground', homeX: 0.90 * wb.w, homeY: 0.68 * wb.h, radius: 30, speed: 20, scale: 0.58 }
      );
    }
    if (tier >= 4) {
      specs.push(
        { key: 'animal_cat', mode: 'ground', homeX: 0.85 * wb.w, homeY: 0.30 * wb.h, radius: 28, speed: 26, scale: 0.54 },
        { key: 'animal_chicken', mode: 'ground', homeX: 0.66 * wb.w, homeY: 0.84 * wb.h, radius: 24, speed: 24, scale: 0.52 },
        { key: 'animal_bird', mode: 'sky', homeX: 0.76 * wb.w, homeY: 0.44 * wb.h, radius: 170, speed: 0.38, scale: 0.54, worldBounds: wb }
      );
    }

    return specs;
  }

  static buildWorkerSpecs(wb, tier, plazaCenter, nodes, props) {
    const workers = [
      // Plaza water carrier & sweeper around central stone fountain
      {
        characterSlug: 'farmin_girl',
        speed: 42,
        waypoints: [
          { x: nodes.P_W[0], y: nodes.P_W[1], workIcon: '💧' },
          { x: nodes.P_NW[0], y: nodes.P_NW[1] },
          { x: nodes.P_N[0], y: nodes.P_N[1], workIcon: '🧹' },
          { x: nodes.P_NE[0], y: nodes.P_NE[1] },
          { x: nodes.P_E[0], y: nodes.P_E[1], workIcon: '💧' },
          { x: nodes.P_NE[0], y: nodes.P_NE[1] },
          { x: nodes.P_N[0], y: nodes.P_N[1] },
          { x: nodes.P_NW[0], y: nodes.P_NW[1] }
        ]
      },
      // Northern belltower caretaker
      {
        characterSlug: 'old_man',
        speed: 32,
        waypoints: [
          { x: nodes.BELL_SQ[0] - 42, y: nodes.BELL_SQ[1], workIcon: '🧹' },
          { x: nodes.BELL_SQ[0] + 42, y: nodes.BELL_SQ[1], workIcon: '🔔' }
        ]
      },
      // Riverside bridge watchman
      {
        characterSlug: 'soldier',
        speed: 40,
        waypoints: [
          { x: nodes.BR1_E[0], y: nodes.BR1_E[1], workIcon: '🏮' },
          { x: nodes.BR1_W[0], y: nodes.BR1_W[1], workIcon: '🛡️' }
        ]
      }
    ];

    if (tier >= 1) {
      workers.push({
        characterSlug: 'boy_working',
        speed: 36,
        waypoints: [
          { x: nodes.SOUTH_1[0] - 28, y: nodes.SOUTH_1[1], workIcon: '🌾' },
          { x: nodes.SOUTH_2[0] + 24, y: nodes.SOUTH_2[1], workIcon: '🧺' }
        ]
      });
    }
    if (tier >= 2) {
      const stall = props.find(p => p.sprite === 'vp_stall');
      const sx = stall ? stall.x : nodes.EAST_1[0];
      const sy = stall ? stall.y + 18 : nodes.EAST_1[1];
      workers.push(
        {
          characterSlug: 'women_working',
          speed: 34,
          waypoints: [
            { x: sx - 24, y: sy, workIcon: '🍞' },
            { x: sx + 38, y: sy + 8, workIcon: '🧺' }
          ]
        },
        {
          characterSlug: 'slave_man',
          speed: 42,
          waypoints: [
            { x: nodes.EAST_1[0], y: nodes.EAST_1[1], workIcon: '🏮' },
            { x: nodes.NE_1[0], y: nodes.NE_1[1], workIcon: '📦' }
          ]
        }
      );
    }
    if (tier >= 3) {
      workers.push(
        {
          characterSlug: 'small_boy',
          speed: 46,
          waypoints: [
            { x: nodes.NW_MID[0], y: nodes.NW_MID[1], workIcon: '🌿' },
            { x: nodes.BR2_W[0], y: nodes.BR2_W[1], workIcon: '💧' }
          ]
        },
        {
          characterSlug: 'lady_2',
          speed: 36,
          waypoints: [
            { x: nodes.NE_2[0], y: nodes.NE_2[1], workIcon: '📜' },
            { x: nodes.EAST_END[0], y: nodes.EAST_END[1], workIcon: '🏮' }
          ]
        }
      );
    }
    if (tier >= 4) {
      workers.push(
        {
          characterSlug: 'slave_2',
          speed: 44,
          waypoints: [
            { x: nodes.SOUTH_E_SPUR[0], y: nodes.SOUTH_E_SPUR[1], workIcon: '🧺' },
            { x: nodes.SE_OUTER[0], y: nodes.SE_OUTER[1], workIcon: '📦' }
          ]
        },
        {
          characterSlug: 'boy_normal',
          speed: 38,
          waypoints: [
            { x: nodes.W_HAMLET_S[0], y: nodes.W_HAMLET_S[1], workIcon: '🌾' },
            { x: nodes.BR1_W[0], y: nodes.BR1_W[1] },
            { x: nodes.W_HAMLET_N[0], y: nodes.W_HAMLET_N[1], workIcon: '💧' },
            { x: nodes.BR1_W[0], y: nodes.BR1_W[1] }
          ]
        }
      );
    }

    return workers;
  }
}
