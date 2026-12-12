/**
 * REAL-TIME GAME HISTORY & LOCAL STORAGE SYSTEM
 * Saves player profiles, real-time score updates, round logs, and leaderboards.
 */

const STORAGE_KEYS = {
  PLAYER_NAME: 'villager_player_name',
  GAME_HISTORY: 'villager_game_history',
  HIGH_SCORE: 'villager_high_score'
};

export class GameHistoryManager {
  /**
   * Retrieves or sets default player name
   */
  static getPlayerName() {
    return localStorage.getItem(STORAGE_KEYS.PLAYER_NAME) || 'Inspector Player';
  }

  static setPlayerName(name) {
    const cleanName = name.trim() || 'Inspector Player';
    localStorage.setItem(STORAGE_KEYS.PLAYER_NAME, cleanName);
    return cleanName;
  }

  /**
   * Saves a completed round to game history in real-time
   */
  static recordRoundResult(roundData) {
    const history = this.getGameHistory();

    const record = {
      id: `ROUND_${Date.now()}`,
      playerName: this.getPlayerName(),
      timestamp: new Date().toLocaleString(),
      level: roundData.levelNumber,
      outcome: roundData.success ? 'VICTORY' : 'DEFEAT',
      scoreGained: roundData.scoreGained || 0,
      totalScore: roundData.totalScore || 0,
      attemptsRemaining: roundData.attemptsRemaining || 0,
      accusedId: roundData.accusedId,
      secretVillainId: roundData.secretVillain ? roundData.secretVillain.id : 'Unknown',
      secretVillainName: roundData.secretVillain ? roundData.secretVillain.name : 'Unknown'
    };

    history.unshift(record); // Add to top of history
    localStorage.setItem(STORAGE_KEYS.GAME_HISTORY, JSON.stringify(history.slice(0, 50))); // Keep last 50 rounds

    // Real-time High Score Update
    const currentHigh = this.getHighScore();
    if (roundData.totalScore > currentHigh) {
      localStorage.setItem(STORAGE_KEYS.HIGH_SCORE, roundData.totalScore);
    }

    return record;
  }

  /**
   * Returns array of past game rounds
   */
  static getGameHistory() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.GAME_HISTORY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  }

  /**
   * Returns current all-time high score
   */
  static getHighScore() {
    return parseInt(localStorage.getItem(STORAGE_KEYS.HIGH_SCORE) || '0', 10);
  }

  /**
   * Clears game history
   */
  static clearHistory() {
    localStorage.removeItem(STORAGE_KEYS.GAME_HISTORY);
    localStorage.removeItem(STORAGE_KEYS.HIGH_SCORE);
  }
}
