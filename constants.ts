export const CANVAS_WIDTH = 480; // Logical width, scaled by CSS
export const CANVAS_HEIGHT = 800; // Logical height

export const COLORS = {
  primary: '#0ea5e9', // Sky blue
  accent: '#f43f5e', // Rose
  enemy: '#ef4444', // Red
  enemyBullet: '#fcd34d', // Amber
  playerBullet: '#38bdf8', // Light blue
  powerUp: '#22c55e', // Green
  star: '#ffffff',
  uiBg: 'rgba(15, 23, 42, 0.9)',
};

export const PLAYER_SPEED = 0; // Controlled by pointer
export const PLAYER_SIZE = 40;
export const PLAYER_HITBOX = 10;
export const MAX_FPS = 60;

export const ENEMY_TYPES = {
  drone: { width: 30, height: 30, hp: 20, speed: 2, score: 100, color: '#ef4444' },
  scout: { width: 25, height: 25, hp: 10, speed: 5, score: 200, color: '#a855f7' }, // Purple
  battleship: { width: 60, height: 60, hp: 150, speed: 0.8, score: 1000, color: '#f97316' }, // Orange
};

export const GAME_DIFFICULTY_SCALE = 0.0001; // Spawn rate increase per frame