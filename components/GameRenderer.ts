import { Enemy, Particle, Player, PowerUp, Projectile, Star } from '../types';
import { COLORS } from '../constants';

export class GameRenderer {
  private ctx: CanvasRenderingContext2D;

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
  }

  clear(width: number, height: number) {
    this.ctx.fillStyle = '#0f172a'; // Dark slate background
    this.ctx.fillRect(0, 0, width, height);
  }

  drawStars(stars: Star[], width: number, height: number) {
    stars.forEach(star => {
      this.ctx.fillStyle = `rgba(255, 255, 255, ${star.brightness})`;
      this.ctx.beginPath();
      this.ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      this.ctx.fill();
    });
  }

  drawPlayer(player: Player) {
    this.ctx.save();
    this.ctx.translate(player.x, player.y);

    if (player.invulnerableUntil > Date.now()) {
      if (Math.floor(Date.now() / 100) % 2 === 0) {
        this.ctx.globalAlpha = 0.5;
      }
    }

    // Shadow/Glow
    this.ctx.shadowBlur = 15;
    this.ctx.shadowColor = COLORS.primary;

    // Main Body (Triangle)
    this.ctx.beginPath();
    this.ctx.fillStyle = COLORS.primary;
    this.ctx.moveTo(0, -player.height / 2);
    this.ctx.lineTo(player.width / 2, player.height / 2);
    this.ctx.lineTo(0, player.height / 3);
    this.ctx.lineTo(-player.width / 2, player.height / 2);
    this.ctx.closePath();
    this.ctx.fill();

    // Cockpit
    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.arc(0, 0, 4, 0, Math.PI * 2);
    this.ctx.fill();

    // Wings accents
    this.ctx.strokeStyle = '#38bdf8';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.moveTo(0, -player.height / 2);
    this.ctx.lineTo(0, player.height / 2);
    this.ctx.stroke();

    this.ctx.restore();
  }

  drawEnemy(enemy: Enemy) {
    this.ctx.save();
    this.ctx.translate(enemy.x, enemy.y);
    this.ctx.shadowBlur = 10;
    this.ctx.shadowColor = enemy.color;
    this.ctx.fillStyle = enemy.color;

    if (enemy.type === 'drone') {
      // Diamond shape
      this.ctx.beginPath();
      this.ctx.moveTo(0, -enemy.height / 2);
      this.ctx.lineTo(enemy.width / 2, 0);
      this.ctx.lineTo(0, enemy.height / 2);
      this.ctx.lineTo(-enemy.width / 2, 0);
      this.ctx.closePath();
      this.ctx.fill();
    } else if (enemy.type === 'scout') {
      // Dart shape
      this.ctx.beginPath();
      this.ctx.moveTo(0, -enemy.height / 2);
      this.ctx.lineTo(enemy.width / 2, -enemy.height / 4);
      this.ctx.lineTo(0, enemy.height / 2);
      this.ctx.lineTo(-enemy.width / 2, -enemy.height / 4);
      this.ctx.closePath();
      this.ctx.fill();
    } else if (enemy.type === 'battleship') {
      // Complex shape
      this.ctx.beginPath();
      this.ctx.moveTo(-enemy.width / 4, -enemy.height / 2);
      this.ctx.lineTo(enemy.width / 4, -enemy.height / 2);
      this.ctx.lineTo(enemy.width / 2, -enemy.height / 4);
      this.ctx.lineTo(enemy.width / 2, enemy.height / 4);
      this.ctx.lineTo(0, enemy.height / 2);
      this.ctx.lineTo(-enemy.width / 2, enemy.height / 4);
      this.ctx.lineTo(-enemy.width / 2, -enemy.height / 4);
      this.ctx.closePath();
      this.ctx.fill();
      
      // Core
      this.ctx.fillStyle = '#fff';
      this.ctx.beginPath();
      this.ctx.arc(0, 0, 10, 0, Math.PI * 2);
      this.ctx.fill();
    }

    // HP Bar for battleship
    if (enemy.type === 'battleship') {
      const hpPercent = enemy.hp / enemy.maxHp;
      this.ctx.fillStyle = '#444';
      this.ctx.fillRect(-20, -enemy.height/2 - 10, 40, 5);
      this.ctx.fillStyle = '#0f0';
      this.ctx.fillRect(-20, -enemy.height/2 - 10, 40 * hpPercent, 5);
    }

    this.ctx.restore();
  }

  drawProjectile(p: Projectile) {
    this.ctx.save();
    this.ctx.translate(p.x, p.y);
    this.ctx.fillStyle = p.color;
    this.ctx.shadowBlur = 5;
    this.ctx.shadowColor = p.color;

    if (p.isEnemy) {
      this.ctx.beginPath();
      this.ctx.arc(0, 0, p.width / 2, 0, Math.PI * 2);
      this.ctx.fill();
    } else {
      // Player laser - elongated
      this.ctx.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
    }
    this.ctx.restore();
  }

  drawParticle(p: Particle) {
    this.ctx.save();
    this.ctx.globalAlpha = p.alpha;
    this.ctx.fillStyle = p.color;
    this.ctx.translate(p.x, p.y);
    this.ctx.beginPath();
    this.ctx.arc(0, 0, p.width / 2, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();
  }

  drawPowerUp(p: PowerUp) {
    this.ctx.save();
    this.ctx.translate(p.x, p.y);
    
    // Floating effect
    const offset = Math.sin(Date.now() / 200) * 3;
    
    this.ctx.fillStyle = COLORS.powerUp;
    this.ctx.shadowBlur = 10;
    this.ctx.shadowColor = COLORS.powerUp;
    
    this.ctx.beginPath();
    this.ctx.arc(0, offset, p.width / 2, 0, Math.PI * 2);
    this.ctx.fill();
    
    // Text
    this.ctx.fillStyle = 'white';
    this.ctx.font = 'bold 12px Arial';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    
    let label = '';
    if (p.type === 'health') label = 'H';
    if (p.type === 'power') label = 'S';
    if (p.type === 'bomb') label = 'B';
    
    this.ctx.fillText(label, 0, offset);
    
    this.ctx.restore();
  }
}