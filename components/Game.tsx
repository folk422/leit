import React, { useRef, useEffect, useState, useCallback } from 'react';
import { GameState, Player, Enemy, Projectile, Particle, PowerUp, Star } from '../types';
import { CANVAS_WIDTH, CANVAS_HEIGHT, COLORS, ENEMY_TYPES, GAME_DIFFICULTY_SCALE } from '../constants';
import { GameRenderer } from './GameRenderer';
import { checkCollision, generateId, randomRange } from '../utils/gameLogic';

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
  bombCount: 1,
  invulnerableUntil: 0,
};

const Game: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Game State Refs (Mutable for performance in loop)
  const gameStateRef = useRef<GameState>(GameState.MENU);
  const playerRef = useRef<Player>({ ...INITIAL_PLAYER });
  const enemiesRef = useRef<Enemy[]>([]);
  const projectilesRef = useRef<Projectile[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const powerUpsRef = useRef<PowerUp[]>([]);
  const starsRef = useRef<Star[]>([]);
  
  const scoreRef = useRef(0);
  const frameCountRef = useRef(0);
  const animationFrameId = useRef<number>(0);
  const lastTimeRef = useRef(0);

  // React State for UI overlays (synced occasionally or on event)
  const [uiState, setUiState] = useState<GameState>(GameState.MENU);
  const [scoreDisplay, setScoreDisplay] = useState(0);
  const [hpDisplay, setHpDisplay] = useState(100);
  const [bombDisplay, setBombDisplay] = useState(1);

  // Init Stars
  const initStars = () => {
    const stars: Star[] = [];
    for (let i = 0; i < 100; i++) {
      stars.push({
        x: Math.random() * CANVAS_WIDTH,
        y: Math.random() * CANVAS_HEIGHT,
        size: Math.random() * 2 + 0.5,
        speed: Math.random() * 3 + 0.5,
        brightness: Math.random(),
      });
    }
    starsRef.current = stars;
  };

  const startGame = () => {
    playerRef.current = { ...INITIAL_PLAYER };
    enemiesRef.current = [];
    projectilesRef.current = [];
    particlesRef.current = [];
    powerUpsRef.current = [];
    scoreRef.current = 0;
    frameCountRef.current = 0;
    
    gameStateRef.current = GameState.PLAYING;
    setUiState(GameState.PLAYING);
    setScoreDisplay(0);
    setHpDisplay(100);
    setBombDisplay(1);
    
    if (starsRef.current.length === 0) initStars();
  };

  const spawnEnemy = (difficulty: number) => {
    const roll = Math.random();
    let typeKey: keyof typeof ENEMY_TYPES = 'drone';
    
    if (roll > 0.95 && difficulty > 2) typeKey = 'battleship';
    else if (roll > 0.8 && difficulty > 1) typeKey = 'scout';

    const type = ENEMY_TYPES[typeKey];
    
    const enemy: Enemy = {
      id: generateId(),
      x: randomRange(type.width / 2, CANVAS_WIDTH - type.width / 2),
      y: -type.height,
      vx: randomRange(-0.5, 0.5),
      vy: type.speed + (difficulty * 0.1),
      ...type,
      type: typeKey,
      hp: type.hp * (1 + difficulty * 0.1),
      maxHp: type.hp * (1 + difficulty * 0.1),
      lastShot: 0,
      fireRate: typeKey === 'battleship' ? 1000 : typeKey === 'scout' ? 2000 : 0, // ms
      markedForDeletion: false,
      scoreValue: type.score,
    };
    enemiesRef.current.push(enemy);
  };

  const spawnExplosion = (x: number, y: number, color: string, count: number) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 3;
      particlesRef.current.push({
        id: generateId(),
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        width: randomRange(2, 6),
        height: randomRange(2, 6),
        color,
        life: 1.0,
        maxLife: 1.0,
        alpha: 1,
        markedForDeletion: false,
      });
    }
  };

  const spawnPowerUp = (x: number, y: number) => {
    if (Math.random() > 0.2) return; // 20% chance
    
    const types: PowerUp['type'][] = ['health', 'power', 'bomb'];
    const type = types[Math.floor(Math.random() * types.length)];
    
    powerUpsRef.current.push({
      id: generateId(),
      x, y,
      vx: 0,
      vy: 2,
      width: 20,
      height: 20,
      color: COLORS.powerUp,
      markedForDeletion: false,
      type
    });
  };

  const useBomb = useCallback(() => {
    if (gameStateRef.current !== GameState.PLAYING || playerRef.current.bombCount <= 0) return;

    playerRef.current.bombCount--;
    setBombDisplay(playerRef.current.bombCount);

    // Screen nuke effect
    spawnExplosion(CANVAS_WIDTH/2, CANVAS_HEIGHT/2, '#fff', 100);
    
    // Clear all enemies and bullets
    enemiesRef.current.forEach(e => {
      e.hp = 0;
      spawnExplosion(e.x, e.y, e.color, 10);
      scoreRef.current += e.scoreValue;
    });
    projectilesRef.current.forEach(p => p.markedForDeletion = true);
  }, []);

  const shoot = () => {
    const p = playerRef.current;
    const now = Date.now();
    
    const bulletSpeed = 10;
    
    // Center shot
    projectilesRef.current.push({
      id: generateId(),
      x: p.x,
      y: p.y - p.height / 2,
      width: 4,
      height: 15,
      vx: 0,
      vy: -bulletSpeed,
      color: COLORS.playerBullet,
      damage: 10,
      isEnemy: false,
      markedForDeletion: false,
    });

    if (p.powerLevel >= 2) {
      // Side shots
      projectilesRef.current.push({
        id: generateId(),
        x: p.x - 10,
        y: p.y - p.height / 2 + 5,
        width: 3,
        height: 12,
        vx: -1,
        vy: -bulletSpeed * 0.9,
        color: COLORS.playerBullet,
        damage: 8,
        isEnemy: false,
        markedForDeletion: false,
      });
      projectilesRef.current.push({
        id: generateId(),
        x: p.x + 10,
        y: p.y - p.height / 2 + 5,
        width: 3,
        height: 12,
        vx: 1,
        vy: -bulletSpeed * 0.9,
        color: COLORS.playerBullet,
        damage: 8,
        isEnemy: false,
        markedForDeletion: false,
      });
    }

    if (p.powerLevel >= 3) {
      // Spread shots
      [-0.3, 0.3].forEach(angle => {
         projectilesRef.current.push({
          id: generateId(),
          x: p.x,
          y: p.y - p.height / 2,
          width: 4,
          height: 10,
          vx: Math.sin(angle) * bulletSpeed,
          vy: -Math.cos(angle) * bulletSpeed,
          color: COLORS.playerBullet,
          damage: 10,
          isEnemy: false,
          markedForDeletion: false,
        });
      });
    }
  };

  const update = (dt: number) => {
    if (gameStateRef.current !== GameState.PLAYING) return;
    
    frameCountRef.current++;
    const difficulty = Math.floor(scoreRef.current / 5000) + 1;

    // --- Spawn Enemies ---
    // Spawn rate decreases as difficulty increases (more frequent)
    const spawnRate = Math.max(20, 100 - difficulty * 5); 
    if (frameCountRef.current % spawnRate === 0) {
      spawnEnemy(difficulty);
    }

    // --- Update Stars ---
    starsRef.current.forEach(star => {
      star.y += star.speed;
      if (star.y > CANVAS_HEIGHT) {
        star.y = 0;
        star.x = Math.random() * CANVAS_WIDTH;
      }
    });

    // --- Player Shooting ---
    if (frameCountRef.current % 10 === 0) {
      shoot();
    }

    // --- Update Projectiles ---
    projectilesRef.current.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.y < -50 || p.y > CANVAS_HEIGHT + 50 || p.x < -50 || p.x > CANVAS_WIDTH + 50) {
        p.markedForDeletion = true;
      }
    });

    // --- Update Enemies ---
    enemiesRef.current.forEach(enemy => {
      enemy.x += enemy.vx;
      enemy.y += enemy.vy;

      // Enemy Shooting
      const now = Date.now();
      if (enemy.fireRate > 0 && now - enemy.lastShot > enemy.fireRate) {
        // Aim at player
        const dx = playerRef.current.x - enemy.x;
        const dy = playerRef.current.y - enemy.y;
        const mag = Math.sqrt(dx*dx + dy*dy);
        const speed = 4;
        
        projectilesRef.current.push({
          id: generateId(),
          x: enemy.x,
          y: enemy.y + enemy.height/2,
          vx: (dx / mag) * speed,
          vy: (dy / mag) * speed,
          width: 8,
          height: 8,
          color: COLORS.enemyBullet,
          damage: 10,
          isEnemy: true,
          markedForDeletion: false,
        });
        enemy.lastShot = now;
      }

      if (enemy.y > CANVAS_HEIGHT + 50) enemy.markedForDeletion = true;
    });

    // --- Update PowerUps ---
    powerUpsRef.current.forEach(p => {
      p.y += p.vy;
      if (p.y > CANVAS_HEIGHT) p.markedForDeletion = true;
    });

    // --- Collision Detection ---
    
    // 1. Bullets hit Enemies
    projectilesRef.current.filter(p => !p.isEnemy).forEach(p => {
      enemiesRef.current.forEach(e => {
        if (!p.markedForDeletion && !e.markedForDeletion && checkCollision(p, e)) {
          p.markedForDeletion = true;
          e.hp -= p.damage;
          spawnExplosion(p.x, p.y, COLORS.playerBullet, 2);
          
          if (e.hp <= 0) {
            e.markedForDeletion = true;
            scoreRef.current += e.scoreValue;
            spawnExplosion(e.x, e.y, e.color, 15);
            spawnPowerUp(e.x, e.y);
          }
        }
      });
    });

    // 2. Player hits PowerUp
    powerUpsRef.current.forEach(pu => {
      if (!pu.markedForDeletion && checkCollision(playerRef.current, pu)) {
        pu.markedForDeletion = true;
        if (pu.type === 'health') {
          playerRef.current.hp = Math.min(playerRef.current.maxHp, playerRef.current.hp + 30);
        } else if (pu.type === 'power') {
          playerRef.current.powerLevel = Math.min(3, playerRef.current.powerLevel + 1);
        } else if (pu.type === 'bomb') {
          playerRef.current.bombCount++;
          setBombDisplay(playerRef.current.bombCount);
        }
        setHpDisplay(playerRef.current.hp);
      }
    });

    // 3. Enemy/Bullet hits Player
    if (playerRef.current.invulnerableUntil < Date.now()) {
      // Enemy bodies
      enemiesRef.current.forEach(e => {
        if (!e.markedForDeletion && checkCollision(playerRef.current, e, 0.5)) {
          e.markedForDeletion = true;
          spawnExplosion(e.x, e.y, e.color, 10);
          playerRef.current.hp -= 20;
          playerRef.current.invulnerableUntil = Date.now() + 1000;
          playerRef.current.powerLevel = Math.max(1, playerRef.current.powerLevel - 1);
          spawnExplosion(playerRef.current.x, playerRef.current.y, COLORS.primary, 10);
        }
      });

      // Enemy bullets
      projectilesRef.current.filter(p => p.isEnemy).forEach(p => {
        if (!p.markedForDeletion && checkCollision(playerRef.current, p, 0.5)) {
          p.markedForDeletion = true;
          playerRef.current.hp -= p.damage;
          playerRef.current.invulnerableUntil = Date.now() + 500;
          spawnExplosion(playerRef.current.x, playerRef.current.y, COLORS.accent, 5);
        }
      });
      
      setHpDisplay(playerRef.current.hp);
    }

    // --- Update Particles ---
    particlesRef.current.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.05;
      p.alpha = p.life;
      if (p.life <= 0) p.markedForDeletion = true;
    });

    // --- Cleanup ---
    enemiesRef.current = enemiesRef.current.filter(e => !e.markedForDeletion);
    projectilesRef.current = projectilesRef.current.filter(p => !p.markedForDeletion);
    particlesRef.current = particlesRef.current.filter(p => !p.markedForDeletion);
    powerUpsRef.current = powerUpsRef.current.filter(p => !p.markedForDeletion);

    // --- Game Over Check ---
    if (playerRef.current.hp <= 0) {
      gameStateRef.current = GameState.GAME_OVER;
      setUiState(GameState.GAME_OVER);
    }

    // Sync UI sparingly
    if (frameCountRef.current % 10 === 0) {
      setScoreDisplay(scoreRef.current);
    }
  };

  const draw = (renderer: GameRenderer) => {
    renderer.clear(CANVAS_WIDTH, CANVAS_HEIGHT);
    renderer.drawStars(starsRef.current, CANVAS_WIDTH, CANVAS_HEIGHT);
    
    // Draw entities
    powerUpsRef.current.forEach(p => renderer.drawPowerUp(p));
    projectilesRef.current.forEach(p => renderer.drawProjectile(p));
    enemiesRef.current.forEach(e => renderer.drawEnemy(e));
    
    if (gameStateRef.current === GameState.PLAYING) {
        renderer.drawPlayer(playerRef.current);
    }
    
    particlesRef.current.forEach(p => renderer.drawParticle(p));
  };

  const loop = (time: number) => {
    const dt = time - lastTimeRef.current;
    lastTimeRef.current = time;

    if (gameStateRef.current === GameState.PLAYING) {
      update(dt);
    }
    
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) {
        const renderer = new GameRenderer(ctx);
        draw(renderer);
      }
    }

    animationFrameId.current = requestAnimationFrame(loop);
  };

  // --- Input Handling ---
  const handlePointerMove = (e: React.PointerEvent) => {
    if (gameStateRef.current !== GameState.PLAYING) return;
    
    // Calculate position relative to canvas scaling
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    
    const scaleX = CANVAS_WIDTH / rect.width;
    const scaleY = CANVAS_HEIGHT / rect.height;
    
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    // Direct follow logic (standard for browser shmups)
    // Clamp to screen
    playerRef.current.x = Math.max(20, Math.min(CANVAS_WIDTH - 20, x));
    playerRef.current.y = Math.max(20, Math.min(CANVAS_HEIGHT - 50, y - 50)); // Offset slightly above finger
  };

  useEffect(() => {
    initStars();
    animationFrameId.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationFrameId.current);
  }, []);

  return (
    <div className="w-full h-screen bg-slate-900 flex justify-center items-center overflow-hidden">
        {/* Game Container */}
        <div 
            ref={containerRef}
            className="relative w-full max-w-md h-full max-h-[900px] shadow-2xl bg-slate-900 overflow-hidden"
        >
            <canvas
                ref={canvasRef}
                width={CANVAS_WIDTH}
                height={CANVAS_HEIGHT}
                className="w-full h-full touch-none cursor-crosshair block"
                onPointerMove={handlePointerMove}
                onPointerDown={handlePointerMove} // Allow tap-warp
            />

            {/* HUD */}
            {uiState === GameState.PLAYING && (
                <div className="absolute top-0 left-0 w-full p-4 pointer-events-none flex justify-between items-start z-10">
                    <div className="flex flex-col gap-1">
                        <div className="text-white font-bold text-xl drop-shadow-md">
                            SCORE: {scoreDisplay.toLocaleString()}
                        </div>
                        <div className="w-32 h-4 bg-gray-700 rounded-full border border-gray-500 overflow-hidden">
                            <div 
                                className={`h-full transition-all duration-200 ${hpDisplay > 50 ? 'bg-green-500' : hpDisplay > 25 ? 'bg-yellow-500' : 'bg-red-500'}`}
                                style={{ width: `${Math.max(0, hpDisplay)}%` }}
                            />
                        </div>
                    </div>
                    
                    {/* Bomb Button (Clickable) */}
                    <button 
                        className={`pointer-events-auto flex flex-col items-center justify-center w-16 h-16 rounded-full border-4 shadow-lg transition-transform active:scale-95 ${bombDisplay > 0 ? 'bg-red-600 border-red-400 animate-pulse' : 'bg-gray-600 border-gray-500 opacity-50'}`}
                        onClick={useBomb}
                        disabled={bombDisplay <= 0}
                    >
                        <span className="font-bold text-white text-lg">BOMB</span>
                        <span className="text-xs text-white">x{bombDisplay}</span>
                    </button>
                </div>
            )}

            {/* Menu Overlays */}
            {uiState === GameState.MENU && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 backdrop-blur-sm z-20">
                    <h1 className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-br from-cyan-400 to-blue-600 mb-8 tracking-tighter drop-shadow-[0_0_10px_rgba(34,211,238,0.5)]">
                        THUNDER FIGHTER
                    </h1>
                    <button 
                        onClick={startGame}
                        className="px-8 py-4 bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-bold rounded-lg text-xl shadow-[0_0_20px_rgba(6,182,212,0.6)] transform transition hover:scale-105 active:scale-95"
                    >
                        START MISSION
                    </button>
                    <p className="mt-4 text-cyan-200 text-sm opacity-80 animate-pulse">
                        Drag to Move • Collect Items
                    </p>
                </div>
            )}

            {/* Game Over Overlay */}
            {uiState === GameState.GAME_OVER && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-red-900/80 backdrop-blur-md z-20">
                    <h2 className="text-6xl font-black text-white mb-2 tracking-widest uppercase">DEFEAT</h2>
                    <p className="text-2xl text-red-200 mb-8 font-mono">SCORE: {scoreDisplay.toLocaleString()}</p>
                    <button 
                        onClick={startGame}
                        className="px-8 py-3 bg-white text-red-900 font-bold rounded-full text-xl hover:bg-gray-200 transition shadow-xl"
                    >
                        RETRY
                    </button>
                </div>
            )}
        </div>
    </div>
  );
};

export default Game;