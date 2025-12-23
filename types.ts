export enum GameState {
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  GAME_OVER = 'GAME_OVER',
  PAUSED = 'PAUSED'
}

export interface Point {
  x: number;
  y: number;
}

export interface Entity extends Point {
  id: string;
  width: number;
  height: number;
  vx: number;
  vy: number;
  color: string;
  markedForDeletion: boolean;
}

export interface Player extends Entity {
  hp: number;
  maxHp: number;
  powerLevel: number; // 1 = single, 2 = double, 3 = spread
  bombCount: number;
  invulnerableUntil: number; // timestamp
}

export interface Projectile extends Entity {
  damage: number;
  isEnemy: boolean;
}

export interface Enemy extends Entity {
  hp: number;
  maxHp: number;
  scoreValue: number;
  type: 'drone' | 'scout' | 'battleship';
  lastShot: number;
  fireRate: number;
}

export interface Particle extends Entity {
  life: number; // 0 to 1
  maxLife: number;
  alpha: number;
}

export interface PowerUp extends Entity {
  type: 'health' | 'power' | 'bomb';
}

export interface Star {
  x: number;
  y: number;
  size: number;
  speed: number;
  brightness: number;
}