/**
 * WATER FLOW & FOUNTAIN ANIMATION SYSTEM
 * Renders continuous flowing current ribbons, bridge underpass masking,
 * stone-wake ripples, and central plaza fountain shimmer across the painted river.
 */

const RIVER_POINTS = [
  [0.218, 0.005],
  [0.204, 0.080],
  [0.166, 0.165],
  [0.116, 0.255],
  [0.084, 0.345],
  [0.088, 0.425],
  [0.138, 0.482],
  [0.188, 0.545],
  [0.212, 0.615], // Passes directly under wooden arch bridge
  [0.232, 0.682],
  [0.208, 0.768],
  [0.152, 0.858],
  [0.082, 0.942],
  [0.036, 0.995]
];

const RIVER_ROCKS = [
  [0.138, 0.232],
  [0.135, 0.468],
  [0.166, 0.492],
  [0.118, 0.852]
];

export class WaterSystem {
  constructor(scene, worldBounds, parentContainer = null, customWaterSpec = null) {
    this.scene = scene;
    this.wb = worldBounds;
    this.graphics = scene.add.graphics().setDepth(3);
    this.bridgeZones = customWaterSpec?.bridgeZones || null;

    // Precompute river points in world coordinates
    this.points = customWaterSpec?.riverPoints
      ? customWaterSpec.riverPoints
      : RIVER_POINTS.map(([nx, ny]) => ({
        x: nx * worldBounds.w,
        y: ny * worldBounds.h
      }));

    // Build cumulative arc lengths for uniform downstream flow speed
    this.arcLengths = [0];
    let totalLen = 0;
    for (let i = 1; i < this.points.length; i++) {
      totalLen += Math.hypot(
        this.points[i].x - this.points[i - 1].x,
        this.points[i].y - this.points[i - 1].y
      );
      this.arcLengths.push(totalLen);
    }
    this.totalLength = totalLen;

    // Scale continuous stream current streaks proportionally to river length
    const streakCount = Math.max(48, Math.round(52 * (this.totalLength / 920)));
    this.streams = [];
    for (let i = 0; i < streakCount; i++) {
      this.streams.push({
        t: Math.random(),
        lane: (Math.random() - 0.5) * 0.022 * worldBounds.w,
        speed: 0.028 + Math.random() * 0.020,
        len: 0.012 + Math.random() * 0.014,
        alpha: 0.18 + Math.random() * 0.22,
        width: 1.4 + Math.random() * 1.4,
        tint: i % 3 === 0 ? 0xe0f2fe : 0x7dd3fc
      });
    }

    // Rock wake ripple phases
    this.rocks = customWaterSpec?.riverRocks
      ? customWaterSpec.riverRocks
      : RIVER_ROCKS.map(([nx, ny], idx) => ({
        x: nx * worldBounds.w,
        y: ny * worldBounds.h,
        phase: idx * 0.25
      }));

    // Central plaza fountain basin center & spout
    this.fountainCenter = customWaterSpec?.fountainCenter
      ? customWaterSpec.fountainCenter
      : { x: 0.500 * worldBounds.w, y: 0.548 * worldBounds.h };
    this.fountainRings = [0, 0.33, 0.66];
    this.fountainGfx = scene.add.graphics().setDepth(1000 + this.fountainCenter.y + 8);

    if (parentContainer) {
      parentContainer.add([this.graphics, this.fountainGfx]);
    }
  }

  /**
   * Samples smooth river position + unit tangent vector at normalized distance t in [0, 1].
   */
  getRiverPoint(t, laneOffset = 0) {
    const clampedT = Math.max(0, Math.min(1, t));
    const targetDist = clampedT * this.totalLength;

    let segIdx = 0;
    for (let i = 1; i < this.arcLengths.length; i++) {
      if (this.arcLengths[i] >= targetDist) {
        segIdx = i - 1;
        break;
      }
    }

    const segStart = this.arcLengths[segIdx];
    const segEnd = this.arcLengths[segIdx + 1] || this.totalLength;
    const localT = segEnd > segStart ? (targetDist - segStart) / (segEnd - segStart) : 0;

    // Catmull-Rom smooth interpolation across neighboring control points
    const p0 = this.points[Math.max(0, segIdx - 1)];
    const p1 = this.points[segIdx];
    const p2 = this.points[Math.min(this.points.length - 1, segIdx + 1)];
    const p3 = this.points[Math.min(this.points.length - 1, segIdx + 2)];

    const tt = localT;
    const tt2 = tt * tt;
    const tt3 = tt2 * tt;

    const x = 0.5 * (
      (2 * p1.x) +
      (-p0.x + p2.x) * tt +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * tt2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * tt3
    );
    const y = 0.5 * (
      (2 * p1.y) +
      (-p0.y + p2.y) * tt +
      (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * tt2 +
      (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * tt3
    );

    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    const nx = -ty;
    const ny = tx;

    return {
      x: x + nx * laneOffset,
      y: y + ny * laneOffset,
      tx,
      ty
    };
  }

  isUnderBridge(x, y) {
    if (this.bridgeZones) {
      return this.bridgeZones.some(b =>
        Math.abs(x - b.x) <= b.halfW && Math.abs(y - b.y) <= b.halfH
      );
    }
    const nx = x / this.wb.w;
    const ny = y / this.wb.h;
    return nx >= 0.168 && nx <= 0.258 && ny >= 0.582 && ny <= 0.654;
  }

  update(time, delta) {
    const dtSec = Math.min(delta, 50) / 1000;
    const g = this.graphics;
    g.clear();

    // 1. Subtle soft animated current sheen along the river channel
    this.streams.forEach(s => {
      s.t += s.speed * dtSec;
      if (s.t > 1) s.t -= 1;

      const pHead = this.getRiverPoint(s.t, s.lane);
      const pMid = this.getRiverPoint(Math.max(0, s.t - s.len * 0.5), s.lane + Math.sin(s.t * 25) * 1.8);
      const pTail = this.getRiverPoint(Math.max(0, s.t - s.len), s.lane);

      if (this.isUnderBridge(pHead.x, pHead.y) && this.isUnderBridge(pTail.x, pTail.y)) {
        return; // Flowing underneath the wooden arch bridge planks
      }

      // Edge fade near top/bottom and bridge rim
      const edgeFade = Math.min(1, s.t * 10, (1 - s.t) * 10);
      const bridgeFade = (this.isUnderBridge(pHead.x, pHead.y) || this.isUnderBridge(pTail.x, pTail.y)) ? 0.35 : 1;
      const alpha = s.alpha * edgeFade * bridgeFade;

      g.lineStyle(s.width, s.tint, alpha);
      g.beginPath();
      g.moveTo(pTail.x, pTail.y);
      g.lineTo(pMid.x, pMid.y);
      g.lineTo(pHead.x, pHead.y);
      g.strokePath();
    });

    // 2. Gentle white/aqua wake rings around river boulders & stepping stones
    this.rocks.forEach(rock => {
      rock.phase = (rock.phase + dtSec * 0.55) % 1;
      const radius = 8 + rock.phase * 14;
      const alpha = (1 - rock.phase) * 0.28;
      g.lineStyle(1.4, 0xe0f2fe, alpha);
      g.strokeEllipse(rock.x, rock.y + 2, radius * 2, radius * 1.25);
    });

    // 3. Central Stone Fountain Basin Ripples & Water Mist (on top of fountain sprite)
    const fg = this.fountainGfx;
    fg.clear();
    const fc = this.fountainCenter;
    for (let i = 0; i < this.fountainRings.length; i++) {
      this.fountainRings[i] = (this.fountainRings[i] + dtSec * 0.45) % 1;
      const p = this.fountainRings[i];
      const rx = 18 + p * 24;
      const ry = 9 + p * 12;
      fg.lineStyle(1.4, 0xbae6fd, (1 - p) * 0.44);
      fg.strokeEllipse(fc.x, fc.y + 6, rx * 2, ry * 2);
    }

    // Subtle animated fountain water droplets cascading from top spout
    for (let d = 0; d < 6; d++) {
      const ang = (time * 0.004 + d * 1.047) % (Math.PI * 2);
      const dropX = fc.x + Math.cos(ang) * 11;
      const dropY = fc.y - 34 + Math.abs(Math.sin(ang * 1.5)) * 20;
      fg.fillStyle(0xe0f2fe, 0.62);
      fg.fillCircle(dropX, dropY, 1.8);
    }
  }
}
