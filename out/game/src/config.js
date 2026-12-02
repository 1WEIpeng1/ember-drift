// Ember Drift: tuning numbers in one place. The arena is a fixed logical field;
// the renderer scales it to the canvas, so the game plays the same at any window size.
export const FIELD = { width: 960, height: 600 };
export const STEP = 1 / 60;
export const PLAYER = {
  radius: 14,
  accel: 2600,
  maxSpeed: 340,
  drag: 4.2,
  fireInterval: 0.16,
  boltSpeed: 620,
  dashSpeed: 900,
  dashTime: 0.16,
  dashCooldown: 1.5,
  invulnTime: 1.4,
};
export const LIVES = 3;
export const COMBO_WINDOW = 2.5;
export const COMBO_MAX = 8;
export const BRAVE_RANGE = 150;
export const ENEMY = {
  cinder: { radius: 16, speed: 62, hp: 1, score: 100, color: '#ff9f43' },
  dart: { radius: 12, speed: 130, hp: 1, score: 150, color: '#ff5e78' },
  spinner: { radius: 18, speed: 48, hp: 2, score: 200, color: '#c77dff' },
  splitter: { radius: 26, speed: 38, hp: 3, score: 250, color: '#4fc3f7' },
  mini: { radius: 9, speed: 150, hp: 1, score: 75, color: '#7fe7ff' },
};
export const PICKUP = { shardScore: 100, heartChance: 0.05, shardChance: 0.45 };
export const WAVE_CLEAR_BONUS = 500;
export const BEST_KEY = 'ember-drift.best';
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const PALETTE = {
  background: '#0a0618',
  nebulaA: '#1b0f3a',
  nebulaB: '#0f2a3a',
  grid: '#1d1440',
  text: '#f5f0ff',
  muted: '#9d8fc7',
  gold: '#ffd166',
  danger: '#ff5e78',
};
