import { SAVE_KEY } from "./data.js";

export class SaveManager {
  static hasSave() {
    try {
      return Boolean(window.localStorage.getItem(SAVE_KEY));
    } catch {
      return false;
    }
  }

  static write(state) {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 1, savedAt: Date.now(), state }));
      return true;
    } catch {
      return false;
    }
  }

  static read() {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed?.version !== 1 || !parsed.state) return null;
      return parsed.state;
    } catch {
      return null;
    }
  }

  static clear() {
    try {
      window.localStorage.removeItem(SAVE_KEY);
    } catch {
      // Storage can be disabled in private browsing; the game still works in memory.
    }
  }
}
