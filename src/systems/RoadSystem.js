/**
 * ROAD SYSTEM & STRICT ROAD MOVEMENT CONSTRAINT MANAGER
 * Enforces strict player movement exclusively along orange/yellow road paths.
 * Positions villagers along the roadside for easy interaction.
 */

export class RoadSystem {
  constructor(width = 1280, height = 860) {
    this.width = width;
    this.height = height;
    this.roadWidth = 52; // Width of the walking road ribbon
    this.tolerance = 32; // Maximum allowed distance from road centerline

    // Define all road line segments for the 1280x860 expanded village
    this.segments = [
      // 1. Entry Bridge & West Main Highway
      { x1: 60, y1: 480, x2: 240, y2: 480 },

      // 2. West-to-NW Branch
      { x1: 240, y1: 480, x2: 380, y2: 360 },

      // 3. NW Cottage & Well Path
      { x1: 380, y1: 360, x2: 370, y2: 190 },
      { x1: 370, y1: 190, x2: 240, y2: 140 },

      // 4. North Temple Highway
      { x1: 370, y1: 190, x2: 640, y2: 180 },
      { x1: 640, y1: 180, x2: 640, y2: 260 },
      { x1: 640, y1: 180, x2: 860, y2: 140 },

      // 5. West-to-Southwest Branch
      { x1: 240, y1: 480, x2: 340, y2: 620 },
      { x1: 340, y1: 620, x2: 350, y2: 740 },

      // 6. Central Pond Loop (North Bank & South Bank)
      { x1: 380, y1: 360, x2: 640, y2: 300 },
      { x1: 640, y1: 300, x2: 840, y2: 340 },
      { x1: 380, y1: 360, x2: 560, y2: 520 },
      { x1: 560, y1: 520, x2: 840, y2: 510 },
      { x1: 840, y1: 510, x2: 840, y2: 340 },

      // 7. East Market Promenade & Top-Right Village District
      { x1: 840, y1: 340, x2: 1020, y2: 140 },
      { x1: 1020, y1: 140, x2: 1220, y2: 180 },
      { x1: 1220, y1: 180, x2: 1220, y2: 380 },
      { x1: 840, y1: 340, x2: 1040, y2: 380 },

      // 8. Southeast Well, Farm & Bottom-Right District
      { x1: 840, y1: 510, x2: 880, y2: 600 },
      { x1: 880, y1: 600, x2: 1040, y2: 580 },
      { x1: 1040, y1: 580, x2: 1220, y2: 680 },
      { x1: 1220, y1: 680, x2: 1220, y2: 780 },
      { x1: 880, y1: 600, x2: 800, y2: 780 }
    ];
  }

  /**
   * Draws the orange/yellow dirt roads matching the reference image layout
   */
  drawRoads(graphics) {
    graphics.fillStyle(0xf59e0b, 0.88); // Warm orange/yellow road color

    this.segments.forEach(seg => {
      graphics.lineStyle(this.roadWidth, 0xf59e0b, 0.88);
      graphics.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);
      graphics.fillCircle(seg.x1, seg.y1, this.roadWidth / 2);
      graphics.fillCircle(seg.x2, seg.y2, this.roadWidth / 2);
    });
  }

  /**
   * Clamps a position (x, y) to stay strictly ON THE ROAD.
   * Finds the closest point on any road segment if target is off-road.
   */
  clampToRoad(x, y) {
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

    // If within tolerance, movement is allowed as is
    if (closestDist <= this.tolerance) {
      return { x, y };
    }

    // Otherwise, project position onto road edge
    return { x: closestX, y: closestY };
  }

  /**
   * Calculates the nearest point on a line segment (x1, y1) -> (x2, y2)
   */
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
   * Returns a random roadside target anywhere across the full connected road network
   */
  getRandomRoadTarget(currentX, currentY) {
    const randomSeg = this.segments[Math.floor(Math.random() * this.segments.length)];
    const t = Math.random(); // Random position along segment [0, 1]

    const rx = randomSeg.x1 + t * (randomSeg.x2 - randomSeg.x1);
    const ry = randomSeg.y1 + t * (randomSeg.y2 - randomSeg.y1);

    const sideOffset = (Math.random() > 0.5 ? 1 : -1) * (18 + Math.random() * 12);
    const angle = Math.atan2(randomSeg.y2 - randomSeg.y1, randomSeg.x2 - randomSeg.x1) + Math.PI / 2;

    const targetX = Math.max(80, Math.min(this.width - 80, rx + Math.cos(angle) * sideOffset));
    const targetY = Math.max(120, Math.min(this.height - 100, ry + Math.sin(angle) * sideOffset));

    return { x: targetX, y: targetY };
  }
}
