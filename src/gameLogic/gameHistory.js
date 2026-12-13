/**
 * REAL-TIME GAME HISTORY & LOCAL FALLBACK STORE
 * Shares keys with backendApi.js so local best score and profile stay in sync even offline.
 */
const STORAGE_KEYS = {
  PLAYER_NAME: 'villager_player_name',
  GAME_HISTORY: 'villager_game_history',
  HIGH_SCORE: 'villager_high_score'
};

export class GameHistoryManager {
  static getPlayerName() {
    return localStorage.getItem(STORAGE_KEYS.PLAYER_NAME) || 'Inspector Player';
  }

  static setPlayerName(name) {
    const cleanName = String(name || '').trim().slice(0, 24) || 'Inspector Player';
    localStorage.setItem(STORAGE_KEYS.PLAYER_NAME, cleanName);
    return cleanName;
  }

  static recordRoundResult(roundData) {
    const history = this.getGameHistory();

    const record = {
      id: `ROUND_${Date.now()}`,
      playerName: roundData.username || this.getPlayerName(),
      timestamp: new Date().toLocaleString(),
      level: roundData.levelNumber,
      routeMode: roundData.routeMode || 'min_hops_exit',
      outcome: roundData.success ? 'VICTORY' : 'DEFEAT',
      scoreGained: roundData.scoreGained || 0,
      totalScore: roundData.totalScore || 0,
      villainsCaught: roundData.villainsCaught || 0,
      cleanDeliveries: roundData.cleanDeliveries || 0,
      endReason: roundData.endReason || '',
      secretVillainId: roundData.secretVillain ? roundData.secretVillain.id : 'Unknown',
      secretVillainName: roundData.secretVillain ? roundData.secretVillain.name : 'Unknown'
    };

    history.unshift(record);
    localStorage.setItem(STORAGE_KEYS.GAME_HISTORY, JSON.stringify(history.slice(0, 50)));

    const currentHigh = this.getHighScore();
    if ((roundData.totalScore || 0) > currentHigh) {
      localStorage.setItem(STORAGE_KEYS.HIGH_SCORE, String(roundData.totalScore));
    }

    return record;
  }

  static getGameHistory() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.GAME_HISTORY);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  static getHighScore() {
    return parseInt(localStorage.getItem(STORAGE_KEYS.HIGH_SCORE) || '0', 10);
  }

  static clearHistory() {
    localStorage.removeItem(STORAGE_KEYS.GAME_HISTORY);
    localStorage.removeItem(STORAGE_KEYS.HIGH_SCORE);
  }
}
