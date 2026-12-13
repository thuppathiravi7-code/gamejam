/**
 * ROAD SYSTEM & STRICT ROAD MOVEMENT CONSTRAINT MANAGER
 * Coordinates calibrated directly against village_map_terrain.jpg (1344x756)
 * so the investigator's feet stay strictly inside the painted cobblestone & dirt roads,
 * and every villager enters/exits exclusively through a real cottage doorway.
 */

const ROAD_NODES = {
  W_ENTRY: [0.030, 0.720],
  BRIDGE_W: [0.145, 0.655],
  BRIDGE_MID: [0.210, 0.620],
  BRIDGE_E: [0.275, 0.595],

  // 8-point cobblestone plaza ring around central fountain
  PLAZA_W: [0.420, 0.545],
  PLAZA_NW: [0.440, 0.475],
  PLAZA_N: [0.500, 0.445],
  PLAZA_NE: [0.560, 0.475],
  PLAZA_E: [0.575, 0.540],
  PLAZA_SE: [0.550, 0.610],
  PLAZA_S: [0.495, 0.635],
  PLAZA_SW: [0.435, 0.605],

  // North Belltower courtyard & stairs
  TEMPLE_STEPS: [0.500, 0.355],
  TEMPLE_YARD: [0.458, 0.292],

  // North-West dirt trail outside belltower wall
  NW_FORK: [0.415, 0.395],
  NW_MID: [0.355, 0.315],
  NW_COTTAGE: [0.312, 0.245],
  NW_UPPER: [0.342, 0.145],
  NW_EXIT: [0.295, 0.035],

  // South cobblestone avenue
  SOUTH_MID: [0.465, 0.725],
  SOUTH_LOW: [0.450, 0.825],
  SOUTH_EXIT: [0.405, 0.960],

  // East cobblestone & dirt network
  EAST_MID: [0.655, 0.495],
  EAST_FORK: [0.745, 0.415],
  EAST_CROSS: [0.805, 0.315],
  NE_FORK: [0.860, 0.255],
  NE_EXIT: [0.965, 0.245],
  NE_TWIN_DOOR: [0.855, 0.220],

  // South-East dirt road
  SE_TURN_1: [0.790, 0.465],
  SE_TURN_2: [0.800, 0.545],
  SE_TURN_3: [0.865, 0.680],
  SE_TURN_4: [0.825, 0.785],
  SE_TURN_5: [0.735, 0.865],
  SE_EXIT: [0.640, 0.965]
};

const ROAD_EDGES = [
  ['W_ENTRY', 'BRIDGE_W'],
  ['BRIDGE_W', 'BRIDGE_MID'],
  ['BRIDGE_MID', 'BRIDGE_E'],
  ['BRIDGE_E', 'PLAZA_W'],

  ['PLAZA_W', 'PLAZA_NW'],
  ['PLAZA_NW', 'PLAZA_N'],
  ['PLAZA_N', 'PLAZA_NE'],
  ['PLAZA_NE', 'PLAZA_E'],
  ['PLAZA_E', 'PLAZA_SE'],
  ['PLAZA_SE', 'PLAZA_S'],
  ['PLAZA_S', 'PLAZA_SW'],
  ['PLAZA_SW', 'PLAZA_W'],

  ['PLAZA_N', 'TEMPLE_STEPS'],
  ['TEMPLE_STEPS', 'TEMPLE_YARD'],

  ['PLAZA_NW', 'NW_FORK'],
  ['NW_FORK', 'NW_MID'],
  ['NW_MID', 'NW_COTTAGE'],
  ['NW_COTTAGE', 'NW_UPPER'],
  ['NW_UPPER', 'NW_EXIT'],

  ['PLAZA_S', 'SOUTH_MID'],
  ['SOUTH_MID', 'SOUTH_LOW'],
  ['SOUTH_LOW', 'SOUTH_EXIT'],

  ['PLAZA_E', 'EAST_MID'],
  ['EAST_MID', 'EAST_FORK'],
  ['EAST_FORK', 'EAST_CROSS'],
  ['EAST_CROSS', 'NE_FORK'],
  ['NE_FORK', 'NE_EXIT'],
  ['NE_FORK', 'NE_TWIN_DOOR'],

  ['EAST_FORK', 'SE_TURN_1'],
  ['SE_TURN_1', 'SE_TURN_2'],
  ['SE_TURN_2', 'SE_TURN_3'],
  ['SE_TURN_3', 'SE_TURN_4'],
  ['SE_TURN_4', 'SE_TURN_5'],
  ['SE_TURN_5', 'SE_EXIT']
];

// Calibrated front doorways of actual cottages & belltower on village_map_terrain.jpg
const HOUSE_DOORS = [
  { door: [0.068, 0.625], porch: [0.095, 0.654], road: [0.115, 0.672] }, // 1. West Bridge Cottage
  { door: [0.376, 0.448], porch: [0.402, 0.472], road: [0.432, 0.498] }, // 2. Inner-West Garden Cottage
  { door: [0.448, 0.242], porch: [0.460, 0.285], road: [0.462, 0.300] }, // 3. Northern Belltower Chapel
  { door: [0.585, 0.408], porch: [0.568, 0.440], road: [0.556, 0.470] }, // 4. North-East Plaza Cottage
  { door: [0.418, 0.728], porch: [0.442, 0.728], road: [0.465, 0.725] }, // 5. South-West Cottage
  { door: [0.558, 0.778], porch: [0.515, 0.790], road: [0.456, 0.795] }, // 6. South-Center Cottage
  { door: [0.656, 0.642], porch: [0.626, 0.618], road: [0.598, 0.565] }, // 7. East-Central Cottage
  { door: [0.842, 0.448], porch: [0.818, 0.462], road: [0.790, 0.468] }, // 8. East Blue-Roof Cottage
  { door: [0.258, 0.282], porch: [0.285, 0.264], road: [0.312, 0.245] }, // 9. North-West River Cottage
  { door: [0.768, 0.148], porch: [0.802, 0.210], road: [0.836, 0.272] }, // 10. Top-Right Cottage Left
  { door: [0.878, 0.188], porch: [0.865, 0.220], road: [0.855, 0.235] }  // 11. Top-Right Cottage Right
];

export class RoadSystem {
  constructor(bounds = { x: 0, y: 0, w: 1420, h: 800 }, dynamicNetwork = null) {
    this.bounds = bounds;
    this.dynamicAssignments = dynamicNetwork?.houseAssignments || null;

    if (dynamicNetwork?.segments) {
      this.tolerance = dynamicNetwork.corridorHalfWidth || Math.max(10, Math.round(bounds.w * 0.008));
      this.segments = dynamicNetwork.segments;
    } else {
      // Tight corridor around road centerline so feet never step onto grass/buildings
      this.tolerance = Math.max(5, Math.round(bounds.w * 0.0068));

      const toPx = ([nx, ny]) => ({
        x: bounds.x + nx * bounds.w,
        y: bounds.y + ny * bounds.h
      });

      this.segments = ROAD_EDGES.map(([a, b]) => {
        const p1 = toPx(ROAD_NODES[a]);
        const p2 = toPx(ROAD_NODES[b]);
        return { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y };
      });
    }
  }

  /**
   * Subtle warm cobblestone road guide highlight
   */
  drawRoadOverlay(graphics) {
    graphics.clear();
    this.segments.forEach(seg => {
      graphics.lineStyle(this.tolerance * 2, 0xf59e0b, 0.05);
      graphics.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);
      graphics.lineStyle(1.2, 0xffb68e, 0.14);
      graphics.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);
    });
  }

  /**
   * Clamps a feet position (x, y) strictly onto the road corridor.
   */
  clampToRoad(x, y, customTolerance = this.tolerance) {
    let closestDist = Infinity;
    let closestX = x;
    let closestY = y;

    for (const seg of this.segments) {
      const pt = this.getClosestPointOnSegment(x, y, seg.x1, seg.y1, seg.x2, seg.y2);
      const dist = Math.hypot(x - pt.x, y - pt.y);

      if (dist < closestDist) {
        closestDist = dist;
        closestX = pt.x;
        closestY = pt.y;
      }
    }

    if (closestDist <= customTolerance) {
      return { x, y };
    }

    if (customTolerance > 0 && closestDist > 0) {
      const ratio = customTolerance / closestDist;
      return {
        x: closestX + (x - closestX) * ratio,
        y: closestY + (y - closestY) * ratio
      };
    }

    return { x: closestX, y: closestY };
  }

  getClosestPointOnSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;

    if (lenSq === 0) return { x: x1, y: y1 };

    let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));

    return {
      x: x1 + t * dx,
      y: y1 + t * dy
    };
  }

  /**
   * Returns exact cottage doorway, front porch spot, and roadside call spot.
   * For levels > 11 villagers, residents share real cottage doors and stand side-by-side on the porch.
   */
  getHouseAssignment(index) {
    if (this.dynamicAssignments && this.dynamicAssignments.length > 0) {
      const base = this.dynamicAssignments[index % this.dynamicAssignments.length];
      const unit = Math.floor(index / this.dynamicAssignments.length);
      if (unit === 0) return base;
      const offset = (unit % 2 === 1 ? 16 : -16) * Math.ceil(unit / 2);
      const roadPt = this.clampToRoad(base.roadX + offset, base.roadY, 0);
      return {
        ...base,
        porchX: base.porchX + offset,
        roadX: roadPt.x,
        roadY: roadPt.y,
        unitIndex: unit
      };
    }

    const mb = this.bounds;
    const spec = HOUSE_DOORS[index % HOUSE_DOORS.length];
    const unit = Math.floor(index / HOUSE_DOORS.length);

    const doorX = mb.x + spec.door[0] * mb.w;
    const doorY = mb.y + spec.door[1] * mb.h;

    const rawRoadX = mb.x + spec.road[0] * mb.w + (unit === 0 ? 0 : (unit % 2 === 1 ? 14 : -14) * Math.ceil(unit / 2));
    const rawRoadY = mb.y + spec.road[1] * mb.h;
    const roadPt = this.clampToRoad(rawRoadX, rawRoadY, 0);

    const porchOffset = unit === 0 ? 0 : (unit % 2 === 1 ? 14 : -14) * Math.ceil(unit / 2);
    const porchX = mb.x + spec.porch[0] * mb.w + porchOffset;
    const porchY = mb.y + spec.porch[1] * mb.h;

    return {
      doorX,
      doorY,
      porchX,
      porchY,
      roadX: roadPt.x,
      roadY: roadPt.y,
      houseIndex: index % HOUSE_DOORS.length,
      unitIndex: unit
    };
  }
}
