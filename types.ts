
export enum GameState {
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  GAME_OVER = 'GAME_OVER',
  PAUSED = 'PAUSED',
  SHOP = 'SHOP'
}

export enum WeaponType {
  BALANCED = 'BALANCED',
  SPREAD = 'SPREAD',
  LASER = 'LASER'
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
  powerLevel: number;
  weaponType: WeaponType;
  bombCount: number;
  invulnerableUntil: number;
  gold: number;
  // Persistent Upgrades
  upgradeFireRate: number;
  upgradeDamage: number;
  upgradeProjectiles: number;
  upgradeMaxHp: number;
}

export interface Projectile extends Entity {
  damage: number;
  isEnemy: boolean;
  type?: 'bullet' | 'laser';
}

export interface Enemy extends Entity {
  hp: number;
  maxHp: number;
  scoreValue: number;
  type: 'drone' | 'scout' | 'battleship' | 'interceptor' | 'carrier' | 'boss';
  lastShot: number;
  fireRate: number;
  phase: number; // For movement patterns
}

export interface Particle extends Entity {
  life: number;
  maxLife: number;
  alpha: number;
}

export interface DamageText extends Point {
  id: string;
  text: string;
  color: string;
  life: number;
  vy: number;
}

export interface PowerUp extends Entity {
  type: 'health' | 'power' | 'bomb' | 'weapon';
}

export interface GoldItem extends Entity {
  value: number;
}

export interface Star {
  x: number;
  y: number;
  size: number;
  speed: number;
  brightness: number;
}
