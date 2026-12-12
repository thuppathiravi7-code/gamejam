/**
 * SCORING & GAME ATTEMPTS MANAGER
 * Calculates scores, tracks attempts remaining (max 3), bonus points, and hint penalties.
 */

export class ScoreManager {
  constructor(maxAttempts = 3) {
    this.maxAttempts = maxAttempts;
    this.attemptsRemaining = maxAttempts;
    this.totalScore = 0;
    this.currentStreak = 0;
    this.hintsUsed = 0;
    this.roundStartTime = 0;
  }

  startRound() {
    this.attemptsRemaining = this.maxAttempts;
    this.roundStartTime = Date.now();
  }

  useHint() {
    this.hintsUsed++;
    this.totalScore = Math.max(0, this.totalScore - 50);
  }

  /**
   * Evaluates an accusation attempt
   * @returns {Object} result: { success, scoreGained, penalty, gameOver }
   */
  registerAttempt(isCorrect, levelIndex = 0) {
    if (isCorrect) {
      const timeTakenSec = Math.max(1, Math.floor((Date.now() - this.roundStartTime) / 1000));
      const speedBonus = Math.max(0, 300 - timeTakenSec * 5);
      const attemptMultiplier = this.attemptsRemaining; // 3x for 1st try, 2x for 2nd try, 1x for 3rd try
      const basePoints = 500 + (levelIndex + 1) * 100;

      const roundScore = Math.round((basePoints + speedBonus) * (attemptMultiplier / 3));
      this.totalScore += roundScore;
      this.currentStreak++;

      return {
        success: true,
        scoreGained: roundScore,
        attemptsRemaining: this.attemptsRemaining,
        gameOver: false
      };
    } else {
      this.attemptsRemaining--;
      this.currentStreak = 0;
      const penalty = 150;
      this.totalScore = Math.max(0, this.totalScore - penalty);

      return {
        success: false,
        scoreGained: 0,
        penalty,
        attemptsRemaining: this.attemptsRemaining,
        gameOver: this.attemptsRemaining <= 0
      };
    }
  }

  reset() {
    this.attemptsRemaining = this.maxAttempts;
    this.totalScore = 0;
    this.currentStreak = 0;
    this.hintsUsed = 0;
  }
}
