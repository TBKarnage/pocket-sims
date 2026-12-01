import { APP_DEFAULT_SETTINGS, AppSettings } from '../config/appDefaults';
import { FeedbackReport, GameState } from '../types/game';

const GAME_SAVE_KEY = 'pocket_sims_save_v1';
const SETTINGS_KEY = 'pocket_sims_settings_v1';
const FEEDBACK_KEY = 'pocket_sims_feedback_v1';

function safeGetItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemoveItem(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore sandboxed storage errors
  }
}

export function loadSettings(): AppSettings {
  const raw = safeGetItem(SETTINGS_KEY);
  if (!raw) return { ...APP_DEFAULT_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...APP_DEFAULT_SETTINGS,
      ...parsed,
      parentPin:
        typeof parsed.parentPin === 'string' && parsed.parentPin.trim().length >= 4
          ? parsed.parentPin.trim()
          : APP_DEFAULT_SETTINGS.parentPin,
    };
  } catch {
    return { ...APP_DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  safeSetItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadGameState(): GameState | null {
  const raw = safeGetItem(GAME_SAVE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || !Array.isArray(parsed.sims) || parsed.sims.length === 0 || !Array.isArray(parsed.floors)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveGameState(state: GameState): void {
  safeSetItem(GAME_SAVE_KEY, JSON.stringify(state));
}

export function clearGameState(): void {
  safeRemoveItem(GAME_SAVE_KEY);
}

export function encodeSaveBackup(state: GameState): string {
  const json = JSON.stringify(state);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function decodeSaveBackup(code: string): GameState | null {
  try {
    const trimmed = code.trim();
    if (!trimmed) return null;
    const binary = atob(trimmed);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as GameState;
    if (
      !parsed ||
      typeof parsed.simoleons !== 'number' ||
      !Array.isArray(parsed.sims) ||
      parsed.sims.length === 0 ||
      !Array.isArray(parsed.floors) ||
      !Array.isArray(parsed.objects)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function loadFeedbackReports(): FeedbackReport[] {
  const raw = safeGetItem(FEEDBACK_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FeedbackReport[]) : [];
  } catch {
    return [];
  }
}

export function saveFeedbackReport(report: FeedbackReport): FeedbackReport[] {
  const existing = loadFeedbackReports();
  const next = [report, ...existing].slice(0, 100);
  safeSetItem(FEEDBACK_KEY, JSON.stringify(next));
  return next;
}

export function clearFeedbackReports(): void {
  safeRemoveItem(FEEDBACK_KEY);
}
