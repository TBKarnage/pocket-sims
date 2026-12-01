export const APP_VERSION = '1.0.0';
export const GAME_NAME = 'Pocket Sims';
export const GAME_SLUG = 'pocket-sims';

export interface AppSettings {
  soundEnabled: boolean;
  autonomyEnabled: boolean;
  wallMode: 'cutaway' | 'down' | 'full';
  freeBuildMode: boolean;
  parentWebhookUrl: string;
  parentEmail: string;
  parentPin: string;
}

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

export const APP_DEFAULT_SETTINGS: AppSettings = {
  soundEnabled: env.VITE_SOUND_ENABLED !== 'false',
  autonomyEnabled: env.VITE_AUTONOMY_ENABLED !== 'false',
  wallMode: 'cutaway',
  freeBuildMode: false,
  parentWebhookUrl: env.VITE_PARENT_WEBHOOK_URL?.trim() || '',
  parentEmail: env.VITE_PARENT_EMAIL?.trim() || '',
  parentPin: env.VITE_PARENT_PIN?.trim() || '1234',
};
