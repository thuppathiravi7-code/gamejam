/**
 * COLLISION-AWARE DYNAMIC SPAWNING SYSTEM
 * Dynamically calculates valid, non-overlapping spawn locations for 5 up to 35 villagers
 * across village districts (Temple, Plaza, Houses, Well, Farm, Gates).
 */

export class SpawningSystem {
  constructor(worldWidth = 2000, worldHeight = 1500) {
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;
  }

  /**
   * Generates non-overlapping spawn positions for villagers
   * @param {Array} villagers List of Villager data objects
   * @param {Array} obstacleZones List of { x, y, width, height } bounding boxes
   * @returns {Array} Array of { x, y } positions
   */
  generateSpawnPositions(villagers, obstacleZones = []) {
    const count = villagers.length;
    const positions = [];
    const minDistance = 75; // Minimum distance between villagers

    // Define scaled village districts matching 1024x768 canvas
    const districts = [
      { name: 'North Citadel', minX: 180, maxX: 840, minY: 150, maxY: 190 },
      { name: 'West Residential', minX: 100, maxX: 380, minY: 280, maxY: 640 },
      { name: 'Central Plaza', minX: 380, maxX: 640, minY: 320, maxY: 480 },
      { name: 'East Market', minX: 680, maxX: 940, minY: 280, maxY: 440 },
      { name: 'South Farm', minX: 480, maxX: 940, minY: 520, maxY: 660 }
    ];

    for (let i = 0; i < count; i++) {
      let valid = false;
      let attempts = 0;
      let posX = 0;
      let posY = 0;

      while (!valid && attempts < 100) {
        attempts++;
        // Pick district based on index
        const district = districts[i % districts.length];
        posX = district.minX + Math.random() * (district.maxX - district.minX);
        posY = district.minY + Math.random() * (district.maxY - district.minY);

        // Check collision with buildings / obstacles
        let collidesObstacle = false;
        for (const obs of obstacleZones) {
          if (
            posX >= obs.x - 40 &&
            posX <= obs.x + obs.width + 40 &&
            posY >= obs.y - 40 &&
            posY <= obs.y + obs.height + 40
          ) {
            collidesObstacle = true;
            break;
          }
        }

        if (collidesObstacle) continue;

        // Check distance to existing villagers
        let tooClose = false;
        for (const pos of positions) {
          const dx = pos.x - posX;
          const dy = pos.y - posY;
          if (Math.sqrt(dx * dx + dy * dy) < minDistance) {
            tooClose = true;
            break;
          }
        }

        if (!tooClose) {
          valid = true;
        }
      }

      // Fallback grid spawn if 100 attempts failed
      if (!valid) {
        posX = 300 + (i % 8) * 180;
        posY = 300 + Math.floor(i / 8) * 180;
      }

      positions.push({ x: posX, y: posY });
    }

    return positions;
  }
}
