
import React, { useRef, useEffect, useState, useCallback } from 'react';
import { GameState, Player, Enemy, Projectile, Particle, PowerUp, Star, WeaponType, GoldItem, DamageText } from '../types';
import { CANVAS_WIDTH, CANVAS_HEIGHT, COLORS, ENEMY_TYPES, UPGRADE_COSTS, REVIVE_COST } from '../constants';
import { GameRenderer } from './GameRenderer';
import { checkCollision, generateId, randomRange } from '../utils/gameLogic';
import { audio } from '../utils/audio';

const INITIAL_PLAYER: Player = {
  id: 'player',
  x: CANVAS_WIDTH / 2,
  y: CANVAS_HEIGHT - 100,
  width: 40,
  height: 48,
  vx: 0,
  vy: 0,
  color: COLORS.primary,
  markedForDeletion: false,
  hp: 100,
  maxHp: 100,
  powerLevel: 1,
  weaponType: WeaponType.BALANCED,
  bombCount: 2,
  invulnerableUntil: 0,
  gold: 0,
  upgradeFireRate: 0,
  upgradeDamage: 0,
  upgradeProjectiles: 0,
  upgradeMaxHp: 0,
};

const Game: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameStateRef = useRef<GameState>(GameState.MENU);
  const playerRef = useRef<Player>({ ...INITIAL_PLAYER });
  const enemiesRef = useRef<Enemy[]>([]);
  const projectilesRef = useRef<Projectile[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const powerUpsRef = useRef<PowerUp[]>([]);
  const goldItemsRef = useRef<GoldItem[]>([]);
  const damageTextsRef = useRef<DamageText[]>([]);
  const starsRef = useRef<Star[]>([]);
  
  const scoreRef = useRef(0);
  const levelRef = useRef(1);
  const levelProgressRef = useRef(0);
  const frameCountRef = useRef(0);
  const bossSpawnedRef = useRef(false);
  const animationFrameId = useRef<number>(0);
  const lastTimeRef = useRef(0);

  // Dynamic Difficulty Adjustment (DDA) State
  // performanceFactor: 1.0 is neutral. Higher = more aggressive game.
  const performanceFactorRef = useRef(1.0);

  const [uiState, setUiState] = useState<GameState>(GameState.MENU);
  const [scoreDisplay, setScoreDisplay] = useState(0);
  const [goldDisplay, setGoldDisplay] = useState(0);
  const [hpDisplay, setHpDisplay] = useState(100);
  const [bombDisplay, setBombDisplay] = useState(2);
  const [levelDisplay, setLevelDisplay] = useState(1);
  const [levelProgress, setLevelProgress] = useState(0);
  const [activeBoss, setActiveBoss] = useState<Enemy | null>(null);
  const [threatLevel, setThreatLevel] = useState(1.0); // UI representation of performanceFactor

  const initStars = () => {
    const stars: Star[] = [];
    for (let i = 0; i < 80; i++) {
      stars.push({
        x: Math.random() * CANVAS_WIDTH,
        y: Math.random() * CANVAS_HEIGHT,
        size: Math.random() * 2 + 0.5,
        speed: Math.random() * 2 + 0.5,
        brightness: Math.random(),
      });
    }
    starsRef.current = stars;
  };

  const startGame = () => {
    const currentGold = playerRef.current.gold;
    const upFR = playerRef.current.upgradeFireRate;
    const upDMG = playerRef.current.upgradeDamage;
    const upPROJ = playerRef.current.upgradeProjectiles;
    const upHP = playerRef.current.upgradeMaxHp;

    const baseMaxHp = 100 + upHP * 50;

    playerRef.current = { 
      ...INITIAL_PLAYER, 
      gold: currentGold,
      upgradeFireRate: upFR,
      upgradeDamage: upDMG,
      upgradeProjectiles: upPROJ,
      upgradeMaxHp: upHP,
      maxHp: baseMaxHp,
      hp: baseMaxHp
    };
    
    enemiesRef.current = [];
    projectilesRef.current = [];
    particlesRef.current = [];
    powerUpsRef.current = [];
    goldItemsRef.current = [];
    damageTextsRef.current = [];
    scoreRef.current = 0;
    levelRef.current = 1;
    levelProgressRef.current = 0;
    bossSpawnedRef.current = false;
    frameCountRef.current = 0;
    performanceFactorRef.current = 1.0;
    
    gameStateRef.current = GameState.PLAYING;
    setUiState(GameState.PLAYING);
    setScoreDisplay(0);
    setGoldDisplay(currentGold);
    setHpDisplay(100);
    setBombDisplay(2);
    setLevelDisplay(1);
    setLevelProgress(0);
    setActiveBoss(null);
    setThreatLevel(1.0);
    
    if (starsRef.current.length === 0) initStars();
    audio.startBGM();
  };

  const togglePause = useCallback(() => {
    if (gameStateRef.current === GameState.PLAYING) {
      gameStateRef.current = GameState.PAUSED;
      setUiState(GameState.PAUSED);
    } else if (gameStateRef.current === GameState.PAUSED) {
      gameStateRef.current = GameState.PLAYING;
      setUiState(GameState.PLAYING);
    }
  }, []);

  const revive = () => {
    if (playerRef.current.gold < REVIVE_COST) return;
    
    playerRef.current.gold -= REVIVE_COST;
    playerRef.current.hp = playerRef.current.maxHp;
    playerRef.current.invulnerableUntil = Date.now() + 3000;
    
    // Penalty to threat level on death/revive to help the player recover
    performanceFactorRef.current = Math.max(0.8, performanceFactorRef.current * 0.7);
    
    projectilesRef.current = [];
    enemiesRef.current = enemiesRef.current.filter(e => e.type === 'boss');
    
    gameStateRef.current = GameState.PLAYING;
    setUiState(GameState.PLAYING);
    setGoldDisplay(playerRef.current.gold);
    setHpDisplay(100);
    audio.startBGM();
  };

  const quitToMenu = () => {
    gameStateRef.current = GameState.MENU;
    setUiState(GameState.MENU);
    audio.stopBGM();
  };

  const spawnDamageText = (x: number, y: number, text: string, color: string) => {
    damageTextsRef.current.push({
      id: generateId(),
      x, y, text, color,
      life: 1.0,
      vy: -1.5
    });
  };

  const spawnBoss = () => {
    bossSpawnedRef.current = true;
    const type = ENEMY_TYPES.boss;
    const hpScale = Math.pow(1.6, levelRef.current - 1) * 1.5;
    const boss: Enemy = {
      id: generateId(),
      x: CANVAS_WIDTH / 2,
      y: -150,
      vx: 1.5,
      vy: 0.5,
      ...type,
      hp: type.hp * hpScale,
      maxHp: type.hp * hpScale,
      lastShot: 0,
      fireRate: 800,
      phase: 0,
      markedForDeletion: false,
      scoreValue: type.score * levelRef.current,
      type: 'boss',
    };
    enemiesRef.current.push(boss);
    setActiveBoss(boss);
  };

  const spawnEnemy = (difficulty: number) => {
    if (bossSpawnedRef.current) return;
    const roll = Math.random();
    let typeKey: keyof typeof ENEMY_TYPES = 'drone';
    if (roll > 0.98 && difficulty > 4) typeKey = 'battleship';
    else if (roll > 0.90 && difficulty > 3) typeKey = 'carrier';
    else if (roll > 0.80 && difficulty > 2) typeKey = 'interceptor';
    else if (roll > 0.60 && difficulty > 1) typeKey = 'scout';

    const type = ENEMY_TYPES[typeKey];
    const hpScale = 1 + (difficulty * 0.25);
    
    // Performance factor scales enemy downward movement speed
    const enemySpeed = (type.speed + (difficulty * 0.08)) * performanceFactorRef.current;

    const enemy: Enemy = {
      id: generateId(),
      x: randomRange(type.width / 2, CANVAS_WIDTH - type.width / 2),
      y: -type.height,
      vx: typeKey === 'interceptor' ? 2 : randomRange(-0.3, 0.3),
      vy: enemySpeed,
      ...type,
      type: typeKey as any,
      hp: type.hp * hpScale,
      maxHp: type.hp * hpScale,
      lastShot: 0,
      fireRate: typeKey === 'battleship' ? 1200 : typeKey === 'carrier' ? 1800 : typeKey === 'scout' ? 2500 : 0,
      phase: Math.random() * Math.PI * 2,
      markedForDeletion: false,
      scoreValue: type.score,
    };
    enemiesRef.current.push(enemy);
  };

  const spawnExplosion = (x: number, y: number, color: string, count: number) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 4;
      particlesRef.current.push({
        id: generateId(), x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        width: randomRange(2, 5), height: randomRange(2, 5),
        color, life: 1.0, maxLife: 1.0, alpha: 1, markedForDeletion: false,
      });
    }
  };

  const spawnGold = (x: number, y: number, level: number, isBoss = false) => {
    const count = isBoss ? 35 + level * 15 : (Math.random() < (0.12 + level * 0.05) ? 1 + Math.floor(level/1.5) : 0);
    for (let i = 0; i < count; i++) {
      goldItemsRef.current.push({
        id: generateId(), x: x + randomRange(-35, 35), y: y + randomRange(-35, 35),
        vx: randomRange(-3, 3), vy: randomRange(-2, 5),
        width: 12, height: 16, color: COLORS.gold, value: 10 * level, markedForDeletion: false
      });
    }
  };

  const spawnPowerUp = (x: number, y: number) => {
    const types: ('health' | 'power' | 'bomb' | 'weapon')[] = ['health', 'power', 'bomb', 'weapon'];
    const type = types[Math.floor(Math.random() * types.length)];
    powerUpsRef.current.push({
      id: generateId(), x, y, vx: 0, vy: 2.5, width: 24, height: 24, color: COLORS.powerUp, type, markedForDeletion: false,
    });
  };

  const useBomb = useCallback(() => {
    if (gameStateRef.current !== GameState.PLAYING || playerRef.current.bombCount <= 0) return;
    playerRef.current.bombCount--;
    setBombDisplay(playerRef.current.bombCount);
    audio.playExplosion();
    spawnExplosion(CANVAS_WIDTH/2, CANVAS_HEIGHT/2, '#fff', 120);
    enemiesRef.current.forEach(e => {
      const dmg = 1200 + levelRef.current * 300;
      e.hp -= dmg;
      spawnDamageText(e.x, e.y, `-${dmg}`, '#fff');
      if (e.hp <= 0) {
        spawnExplosion(e.x, e.y, e.color, 20);
        scoreRef.current += e.scoreValue;
      }
    });
    projectilesRef.current.forEach(p => p.markedForDeletion = true);
  }, []);

  const shoot = () => {
    const p = playerRef.current;
    const bulletSpeed = 12;
    audio.playShoot();
    const damage = (15 + p.upgradeDamage * 10) * p.powerLevel;
    const baseCount = 1 + p.upgradeProjectiles;

    if (p.weaponType === WeaponType.BALANCED) {
      for (let i = 0; i < baseCount; i++) {
        const offset = (i - (baseCount-1)/2) * 10;
        projectilesRef.current.push({
          id: generateId(), x: p.x + offset, y: p.y - p.height / 2,
          width: 5, height: 20, vx: 0, vy: -bulletSpeed,
          color: COLORS.playerBullet, damage, isEnemy: false, markedForDeletion: false,
        });
      }
    } else if (p.weaponType === WeaponType.SPREAD) {
      const count = baseCount + 2;
      for (let i = 0; i < count; i++) {
        const angle = (i / (count - 1) - 0.5) * 0.6;
        projectilesRef.current.push({
          id: generateId(), x: p.x, y: p.y - p.height / 2,
          width: 4, height: 12, vx: Math.sin(angle) * bulletSpeed, vy: -Math.cos(angle) * bulletSpeed,
          color: COLORS.accent, damage: damage * 0.75, isEnemy: false, markedForDeletion: false,
        });
      }
    }
  };

  const update = (dt: number) => {
    if (gameStateRef.current !== GameState.PLAYING) return;
    frameCountRef.current++;
    
    // Performance Drift: Slowly trend back to neutral difficulty if game is too hard/easy, but bias towards increasing over time
    performanceFactorRef.current += 0.00002; 
    
    const difficulty = levelRef.current + Math.floor(scoreRef.current / 5000);
    
    if (!bossSpawnedRef.current) {
      levelProgressRef.current += 0.06;
      if (levelProgressRef.current >= 100) spawnBoss();
      
      // DDA Spawn Rate: Higher performance Factor = lower spawn interval (more enemies)
      const baseSpawnRate = Math.max(15, 80 - difficulty * 6);
      const spawnRate = Math.max(10, baseSpawnRate / performanceFactorRef.current);
      
      if (frameCountRef.current % Math.floor(spawnRate) === 0) spawnEnemy(difficulty);
    }

    starsRef.current.forEach(star => {
      star.y += star.speed;
      if (star.y > CANVAS_HEIGHT) { star.y = 0; star.x = Math.random() * CANVAS_WIDTH; }
    });

    const fireInterval = Math.max(4, 12 - playerRef.current.upgradeFireRate * 2);
    if (frameCountRef.current % fireInterval === 0) shoot();

    projectilesRef.current.forEach(p => {
      p.x += p.vx; p.y += p.vy;
      if (p.y < -50 || p.y > CANVAS_HEIGHT + 50) p.markedForDeletion = true;
    });

    enemiesRef.current.forEach(enemy => {
      const lvl = levelRef.current;
      const damageScale = 1 + (lvl - 1) * 0.5;

      if (enemy.type === 'boss') {
        enemy.phase += 0.02;
        enemy.x = CANVAS_WIDTH / 2 + Math.sin(enemy.phase) * 150;
        enemy.y = Math.min(160, enemy.y + enemy.vy);
        const now = Date.now();
        
        // DDA Fire rate for Boss
        const baseBossCooldown = Math.max(350, 1000 - lvl * 120);
        const bossCooldown = baseBossCooldown / performanceFactorRef.current;

        if (now - enemy.lastShot > bossCooldown) {
          // Boss projectile speed scales with performance factor
          const projSpeedScale = performanceFactorRef.current;
          
          if (lvl === 1) {
            for(let i=0; i<12; i++) {
              const angle = (i / 12) * Math.PI * 2 + enemy.phase;
              projectilesRef.current.push({
                id: generateId(), x: enemy.x, y: enemy.y, 
                vx: Math.cos(angle) * 3 * projSpeedScale, 
                vy: Math.sin(angle) * 3 * projSpeedScale,
                width: 12, height: 12, color: COLORS.enemyBullet, damage: 20 * damageScale, isEnemy: true, markedForDeletion: false
              });
            }
          } else if (lvl === 2) {
            for(let i=0; i<4; i++) {
              const angle = enemy.phase * 6 + (i * Math.PI * 2 / 4);
              projectilesRef.current.push({
                id: generateId(), x: enemy.x, y: enemy.y, 
                vx: Math.cos(angle) * 4.5 * projSpeedScale, 
                vy: Math.sin(angle) * 4.5 * projSpeedScale,
                width: 11, height: 11, color: '#f472b6', damage: 25 * damageScale, isEnemy: true, markedForDeletion: false
              });
            }
          } else if (lvl >= 3) {
            for(let i=0; i<10; i++) {
              const angle = (i / 10) * Math.PI * 2 - enemy.phase * 2;
              projectilesRef.current.push({
                id: generateId(), x: enemy.x, y: enemy.y, 
                vx: Math.cos(angle) * 4 * projSpeedScale, 
                vy: Math.sin(angle) * 4 * projSpeedScale,
                width: 14, height: 14, color: '#fbbf24', damage: 30 * damageScale, isEnemy: true, markedForDeletion: false
              });
            }
            const dx = playerRef.current.x - enemy.x;
            const dy = playerRef.current.y - enemy.y;
            const dist = Math.sqrt(dx*dx + dy*dy);
            projectilesRef.current.push({
              id: generateId(), x: enemy.x, y: enemy.y, 
              vx: (dx/dist) * 7.5 * projSpeedScale, 
              vy: (dy/dist) * 7.5 * projSpeedScale,
              width: 10, height: 35, color: '#fff', damage: 45 * damageScale, isEnemy: true, markedForDeletion: false
            });
          }
          enemy.lastShot = now;
        }
      } else {
        enemy.x += enemy.vx;
        enemy.y += enemy.vy;
        if (enemy.type === 'interceptor') {
          enemy.phase += 0.05;
          enemy.x += Math.sin(enemy.phase) * 5;
        }
        const now = Date.now();
        
        // DDA enemy fire rate
        const baseEnemyFireRate = enemy.fireRate;
        const actualFireRate = baseEnemyFireRate / performanceFactorRef.current;

        if (enemy.fireRate > 0 && now - enemy.lastShot > actualFireRate) {
          projectilesRef.current.push({
            id: generateId(), x: enemy.x, y: enemy.y + enemy.height/2,
            vx: 0, 
            vy: (5.5 + (lvl * 0.6)) * performanceFactorRef.current, 
            width: 10, height: 10,
            color: COLORS.enemyBullet, damage: 15 * damageScale, isEnemy: true, markedForDeletion: false,
          });
          enemy.lastShot = now;
        }
      }
      if (enemy.y > CANVAS_HEIGHT + 200) enemy.markedForDeletion = true;
    });

    goldItemsRef.current.forEach(g => {
      const dx = playerRef.current.x - g.x;
      const dy = playerRef.current.y - g.y;
      const dist = Math.sqrt(dx*dx + dy*dy);
      if (dist < 160) {
        g.vx += (dx / dist) * 0.6;
        g.vy += (dy / dist) * 0.6;
      }
      g.x += g.vx; g.y += g.vy;
      if (g.y > CANVAS_HEIGHT) g.markedForDeletion = true;
      if (dist < 32) {
        g.markedForDeletion = true;
        playerRef.current.gold += g.value;
        setGoldDisplay(playerRef.current.gold);
        audio.playPowerUp();
        // Picking up gold slightly increases performance factor
        performanceFactorRef.current += 0.001;
      }
    });

    powerUpsRef.current.forEach(p => {
      p.y += p.vy;
      if (p.y > CANVAS_HEIGHT) p.markedForDeletion = true;
      if (!p.markedForDeletion && checkCollision(playerRef.current, p, 0.8, 0.8)) {
        p.markedForDeletion = true;
        audio.playPowerUp();
        if (p.type === 'health') {
          playerRef.current.hp = Math.min(playerRef.current.maxHp, playerRef.current.hp + playerRef.current.maxHp * 0.3);
        } else if (p.type === 'power') {
          playerRef.current.powerLevel = Math.min(3, playerRef.current.powerLevel + 1);
        } else if (p.type === 'bomb') {
          playerRef.current.bombCount++;
          setBombDisplay(playerRef.current.bombCount);
        } else if (p.type === 'weapon') {
          playerRef.current.weaponType = playerRef.current.weaponType === WeaponType.BALANCED ? WeaponType.SPREAD : WeaponType.BALANCED;
        }
        setHpDisplay((playerRef.current.hp / playerRef.current.maxHp) * 100);
        // Getting power-ups rewards the player by slightly increasing difficulty
        performanceFactorRef.current += 0.02;
      }
    });

    damageTextsRef.current.forEach(dt => { dt.y += dt.vy; dt.life -= 0.025; });
    damageTextsRef.current = damageTextsRef.current.filter(dt => dt.life > 0);

    projectilesRef.current.filter(p => !p.isEnemy).forEach(p => {
      enemiesRef.current.forEach(e => {
        if (!p.markedForDeletion && !e.markedForDeletion && checkCollision(p, e)) {
          p.markedForDeletion = true;
          e.hp -= p.damage;
          spawnDamageText(e.x, e.y, `-${Math.floor(p.damage)}`, COLORS.playerBullet);
          if (e.hp <= 0) {
            e.markedForDeletion = true;
            scoreRef.current += e.scoreValue;
            spawnExplosion(e.x, e.y, e.color, e.type === 'boss' ? 60 : 15);
            spawnGold(e.x, e.y, levelRef.current, e.type === 'boss');
            
            // Killing enemies increases performance factor (DDA)
            performanceFactorRef.current += e.type === 'boss' ? 0.2 : 0.005;
            
            if (Math.random() < 0.15) spawnPowerUp(e.x, e.y);
            audio.playExplosion();
          }
        }
      });
    });

    if (playerRef.current.invulnerableUntil < Date.now()) {
      enemiesRef.current.forEach(e => {
        if (!e.markedForDeletion && checkCollision(playerRef.current, e, 0.4)) {
          const dmg = Math.floor(30 * (1 + (levelRef.current - 1) * 0.4));
          playerRef.current.hp -= dmg;
          spawnDamageText(playerRef.current.x, playerRef.current.y, `-${dmg}`, COLORS.enemy);
          playerRef.current.invulnerableUntil = Date.now() + 1500;
          if (e.type !== 'boss') e.markedForDeletion = true;
          
          // Taking damage decreases performance factor (DDA)
          performanceFactorRef.current = Math.max(0.7, performanceFactorRef.current * 0.85);
        }
      });
      projectilesRef.current.filter(p => p.isEnemy).forEach(p => {
        if (!p.markedForDeletion && checkCollision(playerRef.current, p, 0.4)) {
          p.markedForDeletion = true;
          playerRef.current.hp -= p.damage;
          spawnDamageText(playerRef.current.x, playerRef.current.y, `-${Math.floor(p.damage)}`, COLORS.enemy);
          playerRef.current.invulnerableUntil = Date.now() + 500;
          
          // Taking damage decreases performance factor (DDA)
          performanceFactorRef.current = Math.max(0.7, performanceFactorRef.current * 0.9);
        }
      });
      setHpDisplay((playerRef.current.hp / playerRef.current.maxHp) * 100);
    }

    particlesRef.current.forEach(p => { p.x += p.vx; p.y += p.vy; p.life -= 0.04; p.alpha = p.life; });
    enemiesRef.current = enemiesRef.current.filter(e => !e.markedForDeletion);
    projectilesRef.current = projectilesRef.current.filter(p => !p.markedForDeletion);
    particlesRef.current = particlesRef.current.filter(p => !p.markedForDeletion);
    powerUpsRef.current = powerUpsRef.current.filter(p => !p.markedForDeletion);
    goldItemsRef.current = goldItemsRef.current.filter(g => !g.markedForDeletion);

    if (playerRef.current.hp <= 0) {
      gameStateRef.current = GameState.GAME_OVER;
      setUiState(GameState.GAME_OVER);
      audio.stopBGM();
    }
    setLevelProgress(levelProgressRef.current);
    if (frameCountRef.current % 10 === 0) {
      setScoreDisplay(scoreRef.current);
      setThreatLevel(performanceFactorRef.current);
    }
  };

  const draw = (renderer: GameRenderer) => {
    renderer.clear(CANVAS_WIDTH, CANVAS_HEIGHT);
    renderer.drawStars(starsRef.current);
    goldItemsRef.current.forEach(g => renderer.drawGoldItem(g));
    powerUpsRef.current.forEach(p => renderer.drawPowerUp(p));
    projectilesRef.current.forEach(p => renderer.drawProjectile(p));
    enemiesRef.current.forEach(e => renderer.drawEnemy(e, levelRef.current));
    if (activeBoss) renderer.drawBossHealth(activeBoss, levelRef.current);
    if (gameStateRef.current !== GameState.GAME_OVER) {
      renderer.drawPlayer(playerRef.current);
    }
    damageTextsRef.current.forEach(dt => renderer.drawDamageText(dt));
    particlesRef.current.forEach(p => renderer.drawParticle(p));
  };

  const loop = (time: number) => {
    const dt = time - lastTimeRef.current;
    lastTimeRef.current = time;
    if (gameStateRef.current === GameState.PLAYING) update(dt);
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) draw(new GameRenderer(ctx));
    }
    animationFrameId.current = requestAnimationFrame(loop);
  };

  const buyUpgrade = (type: 'fireRate' | 'damage' | 'projectiles' | 'maxHp') => {
    const p = playerRef.current;
    let currentLevel = 0;
    if (type === 'fireRate') currentLevel = p.upgradeFireRate;
    if (type === 'damage') currentLevel = p.upgradeDamage;
    if (type === 'projectiles') currentLevel = p.upgradeProjectiles;
    if (type === 'maxHp') currentLevel = p.upgradeMaxHp;

    const costs = UPGRADE_COSTS[type];
    if (currentLevel < costs.length) {
      const cost = costs[currentLevel];
      if (p.gold >= cost) {
        p.gold -= cost;
        if (type === 'fireRate') p.upgradeFireRate++;
        if (type === 'damage') p.upgradeDamage++;
        if (type === 'projectiles') p.upgradeProjectiles++;
        if (type === 'maxHp') {
          p.upgradeMaxHp++;
          p.maxHp += 50;
          p.hp = p.maxHp;
          setHpDisplay(100);
        }
        setGoldDisplay(p.gold);
        audio.playPowerUp();
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (gameStateRef.current !== GameState.PLAYING) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) * (CANVAS_WIDTH / rect.width);
    const y = (e.clientY - rect.top) * (CANVAS_HEIGHT / rect.height);
    playerRef.current.x = Math.max(20, Math.min(CANVAS_WIDTH - 20, x));
    playerRef.current.y = Math.max(20, Math.min(CANVAS_HEIGHT - 50, y - 60));
  };

  useEffect(() => {
    initStars();
    animationFrameId.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationFrameId.current);
  }, []);

  return (
    <div className="w-full h-screen bg-slate-950 flex justify-center items-center overflow-hidden font-sans">
      <div className="relative w-full max-w-md h-full max-h-[900px] shadow-2xl bg-black overflow-hidden border-x border-slate-800">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="w-full h-full touch-none cursor-crosshair block"
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerMove}
        />

        {(uiState === GameState.PLAYING || uiState === GameState.PAUSED) && (
          <div className="absolute inset-0 p-4 pointer-events-none z-10">
            <div className="flex justify-between items-start">
              <div className="flex flex-col gap-1 w-28 drop-shadow-lg">
                <div className="flex justify-between text-[10px] font-black text-green-400 uppercase tracking-tighter">
                  <span>Armor</span>
                  <span>{Math.ceil(playerRef.current.hp)} / {playerRef.current.maxHp}</span>
                </div>
                <div className="h-2 w-full bg-slate-800/80 rounded-full border border-slate-700/50 overflow-hidden shadow-inner">
                  <div 
                    className="h-full bg-green-500 transition-all duration-300 shadow-[0_0_8px_rgba(34,197,94,0.6)]"
                    style={{ width: `${Math.max(0, hpDisplay)}%` }}
                  />
                </div>
              </div>

              {/* Threat Level Display */}
              <div className="flex flex-col items-center">
                 <div className={`text-[10px] font-black uppercase tracking-widest ${threatLevel > 1.5 ? 'text-rose-500 animate-pulse' : 'text-slate-400'}`}>
                   Threat Level
                 </div>
                 <div className="text-xs font-mono font-bold text-white">
                   {threatLevel.toFixed(2)}x
                 </div>
              </div>

              <div className="flex flex-col items-end">
                <div className="text-cyan-400 font-black text-xl tracking-tighter drop-shadow-lg leading-none">
                  {scoreDisplay.toLocaleString()}
                </div>
                <div className="text-amber-400 font-bold text-xs flex items-center gap-1 drop-shadow-md">
                  <span className="w-1.5 h-1.5 bg-amber-400 rounded-full animate-pulse" />
                  {goldDisplay.toLocaleString()} G
                </div>
              </div>
            </div>

            <div className="absolute bottom-4 right-4 flex flex-col items-end gap-3">
              <div className="flex flex-col items-end drop-shadow-lg">
                <div className="text-white/80 font-black text-[10px] tracking-widest uppercase mb-1 drop-shadow-md">STAGE {levelDisplay}</div>
                <div className="w-24 h-1.5 bg-slate-800/80 rounded-full overflow-hidden border border-slate-700/50">
                   <div className="h-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.5)]" style={{ width: `${levelProgress}%` }} />
                </div>
              </div>

              <div className="flex items-center gap-3 pointer-events-auto">
                <button 
                  onClick={quitToMenu}
                  className="w-10 h-10 rounded-lg bg-slate-800/60 border border-slate-700 flex items-center justify-center text-slate-300 active:scale-90 transition-transform backdrop-blur-sm shadow-xl"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
                </button>
                <button 
                  onClick={togglePause}
                  className="w-10 h-10 rounded-lg bg-slate-800/60 border border-slate-700 flex items-center justify-center text-white active:scale-90 transition-transform backdrop-blur-sm shadow-xl"
                >
                  {uiState === GameState.PAUSED ? (
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>
                  )}
                </button>
                <button 
                  className={`flex flex-col items-center justify-center w-16 h-16 rounded-full border-2 shadow-2xl transition-transform active:scale-95 ${bombDisplay > 0 ? 'bg-rose-600 border-rose-400 shadow-rose-900/60' : 'bg-slate-800 border-slate-700 opacity-40 grayscale'}`}
                  onClick={useBomb}
                  disabled={bombDisplay <= 0}
                >
                  <span className="font-black text-white text-[10px] tracking-tighter">BOMB</span>
                  <span className="text-[10px] text-white/90">x{bombDisplay}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {uiState === GameState.MENU && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 backdrop-blur-md z-20 p-8 text-center">
            <h1 className="text-6xl font-black text-transparent bg-clip-text bg-gradient-to-b from-cyan-400 to-blue-600 mb-2 italic tracking-tighter">NEON THUNDER</h1>
            <p className="text-blue-300/60 uppercase tracking-[0.3em] text-xs mb-12">Universal Combat Flight Sim</p>
            <div className="flex flex-col gap-4 w-full max-w-xs">
              <button onClick={startGame} className="w-full py-4 bg-cyan-600 text-white font-black rounded-sm text-xl hover:bg-cyan-500 transition-all shadow-[0_0_30px_rgba(8,145,178,0.3)]">Launch Mission</button>
              <button onClick={() => setUiState(GameState.SHOP)} className="w-full py-3 bg-slate-800 text-amber-400 font-black rounded-sm text-lg border border-amber-400/30 hover:bg-slate-700 transition-all">Hangar (Upgrades)</button>
            </div>
          </div>
        )}
        {uiState === GameState.PAUSED && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-sm z-30">
            <h2 className="text-4xl font-black text-white mb-8 tracking-widest italic">PAUSED</h2>
            <div className="flex flex-col gap-4 w-48">
              <button onClick={togglePause} className="py-4 bg-cyan-600 text-white font-bold rounded uppercase tracking-widest hover:bg-cyan-500 transition-colors shadow-lg shadow-cyan-950">Resume</button>
              <button onClick={quitToMenu} className="py-3 bg-slate-800 text-slate-300 font-bold rounded uppercase tracking-widest hover:bg-slate-700 transition-colors">Quit to Menu</button>
            </div>
          </div>
        )}
        {uiState === GameState.SHOP && (
          <div className="absolute inset-0 flex flex-col bg-slate-950 z-30 p-6 overflow-y-auto no-scrollbar">
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-3xl font-black text-white tracking-tighter italic">SHIP HANGAR</h2>
              <button onClick={() => setUiState(GameState.MENU)} className="text-slate-400 hover:text-white uppercase font-bold text-sm tracking-widest">Back</button>
            </div>
            <div className="bg-slate-900 rounded-lg p-4 border border-slate-800 mb-6 flex justify-between items-center">
               <span className="text-slate-400 text-sm font-bold tracking-widest">Available Gold</span>
               <span className="text-amber-400 font-black text-xl">{goldDisplay.toLocaleString()}</span>
            </div>
            <div className="flex flex-col gap-4 pb-12">
              {['maxHp', 'fireRate', 'damage', 'projectiles'].map((type: any) => {
                const level = playerRef.current[`upgrade${type.charAt(0).toUpperCase() + type.slice(1)}` as keyof Player] as number;
                const maxLevel = UPGRADE_COSTS[type as keyof typeof UPGRADE_COSTS].length;
                return (
                  <div key={type} className="bg-slate-900/50 p-4 rounded-lg border border-slate-800 shadow-lg">
                    <div className="flex justify-between items-end mb-2">
                      <span className="text-white font-black text-lg">{type.toUpperCase()}</span>
                      <span className="text-cyan-400 font-bold text-sm">LV. {level}</span>
                    </div>
                    <div className="w-full h-1 bg-slate-800 mb-4 rounded-full flex gap-1">
                      {Array.from({length: maxLevel}).map((_, i) => (
                        <div key={i} className={`flex-1 h-full rounded-full ${level > i ? 'bg-cyan-400' : 'bg-slate-700'}`} />
                      ))}
                    </div>
                    {level < maxLevel ? (
                      <button onClick={() => buyUpgrade(type)} className={`w-full py-2 rounded font-black text-sm uppercase ${playerRef.current.gold >= UPGRADE_COSTS[type as keyof typeof UPGRADE_COSTS][level] ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}`}>Upgrade ({UPGRADE_COSTS[type as keyof typeof UPGRADE_COSTS][level]})</button>
                    ) : <div className="text-center text-cyan-400 font-bold text-xs">MAXED</div>}
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {uiState === GameState.GAME_OVER && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-rose-950/90 backdrop-blur-xl z-40 p-8 text-center">
            <h2 className="text-5xl font-black text-white mb-2 italic tracking-tighter shadow-black drop-shadow-2xl">MISSION FAILED</h2>
            <div className="flex flex-col items-center gap-1 mb-12">
               <span className="text-rose-300 font-mono text-xl uppercase">{scoreDisplay.toLocaleString()}</span>
               <span className="text-amber-400 text-sm font-bold">GOLD: {goldDisplay.toLocaleString()}</span>
            </div>
            <div className="flex flex-col gap-4 w-full">
              <button onClick={revive} disabled={playerRef.current.gold < REVIVE_COST} className={`w-full py-4 font-black rounded text-lg uppercase transition-all ${playerRef.current.gold >= REVIVE_COST ? 'bg-amber-500 text-slate-950 animate-pulse shadow-xl' : 'bg-slate-800 text-slate-500 opacity-50'}`}>Revive ({REVIVE_COST}G)</button>
              <button onClick={startGame} className="w-full py-4 bg-white text-rose-950 font-black rounded text-lg hover:bg-slate-200 transition-all uppercase">Restart</button>
              <button onClick={quitToMenu} className="text-rose-300/50 hover:text-rose-100 transition-colors uppercase text-xs tracking-widest font-bold">Quit</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Game;
