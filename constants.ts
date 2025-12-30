
export const CANVAS_WIDTH = 480;
export const CANVAS_HEIGHT = 800;

export const COLORS = {
  primary: '#0ea5e9',
  accent: '#f43f5e',
  enemy: '#ef4444',
  enemyBullet: '#fcd34d',
  playerBullet: '#38bdf8',
  laser: '#22d3ee',
  powerUp: '#22c55e',
  gold: '#fbbf24',
  star: '#ffffff',
  uiBg: 'rgba(15, 23, 42, 0.9)',
};

export const PLAYER_SIZE = 40;
export const PLAYER_HITBOX = 12;

export const ENEMY_TYPES = {
  drone: { width: 30, height: 30, hp: 30, speed: 2.5, score: 100, color: '#ef4444' },
  scout: { width: 25, height: 25, hp: 20, speed: 4.5, score: 200, color: '#a855f7' },
  interceptor: { width: 35, height: 35, hp: 50, speed: 3.5, score: 350, color: '#ec4899' },
  carrier: { width: 50, height: 40, hp: 150, speed: 1.2, score: 600, color: '#f59e0b' },
  battleship: { width: 80, height: 70, hp: 500, speed: 0.6, score: 2000, color: '#f97316' },
  boss: { width: 160, height: 120, hp: 5000, speed: 0.4, score: 10000, color: '#ffffff' },
};

export const UPGRADE_COSTS = {
  fireRate: [500, 1000, 2500, 5000, 10000],
  damage: [500, 1200, 3000, 7000, 15000],
  projectiles: [2000, 5000, 10000],
  maxHp: [800, 1500, 3500, 8000, 18000],
};

export const REVIVE_COST = 500;
