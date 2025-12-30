
import { Enemy, Particle, Player, PowerUp, Projectile, Star, WeaponType, GoldItem, DamageText } from '../types';
import { COLORS } from '../constants';

export class GameRenderer {
  private ctx: CanvasRenderingContext2D;

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
  }

  clear(width: number, height: number) {
    this.ctx.fillStyle = '#0f172a';
    this.ctx.fillRect(0, 0, width, height);
  }

  drawStars(stars: Star[]) {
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
      if (Math.floor(Date.now() / 100) % 2 === 0) this.ctx.globalAlpha = 0.3;
    }

    if (player.invulnerableUntil > Date.now()) {
      this.ctx.strokeStyle = COLORS.primary;
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.arc(0, 0, player.width, 0, Math.PI * 2);
      this.ctx.stroke();
    }

    this.ctx.shadowBlur = 15;
    this.ctx.shadowColor = COLORS.primary;

    this.ctx.beginPath();
    this.ctx.fillStyle = COLORS.primary;
    this.ctx.moveTo(0, -player.height / 2);
    this.ctx.lineTo(player.width / 2, player.height / 2);
    this.ctx.lineTo(0, player.height / 3);
    this.ctx.lineTo(-player.width / 2, player.height / 2);
    this.ctx.closePath();
    this.ctx.fill();

    this.ctx.fillStyle = '#fff';
    this.ctx.beginPath();
    this.ctx.arc(0, 0, 4, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.restore();
  }

  drawEnemy(enemy: Enemy, currentLevel: number) {
    this.ctx.save();
    this.ctx.translate(enemy.x, enemy.y);
    
    const w = enemy.width;
    const h = enemy.height;

    if (enemy.type === 'boss') {
      const bossHue = (350 + currentLevel * 10) % 360; 
      const mainColor = `hsl(${bossHue}, 90%, 45%)`;
      const accentColor = `hsl(${bossHue}, 100%, 70%)`;

      this.ctx.shadowBlur = 30;
      this.ctx.shadowColor = mainColor;
      
      const rotation = Math.sin(Date.now() / 500) * 0.1;
      this.ctx.rotate(rotation);

      this.ctx.fillStyle = '#1e293b';
      this.ctx.fillRect(-w/3, h/3, w/1.5, h/4);
      
      this.ctx.fillStyle = mainColor;
      this.ctx.beginPath();
      this.ctx.moveTo(-w/2, -h/4);
      this.ctx.lineTo(-w*0.8, h/3);
      this.ctx.lineTo(-w/2, h/6);
      this.ctx.fill();
      
      this.ctx.beginPath();
      this.ctx.moveTo(w/2, -h/4);
      this.ctx.lineTo(w*0.8, h/3);
      this.ctx.lineTo(w/2, h/6);
      this.ctx.fill();

      if (currentLevel >= 2) {
        this.ctx.fillStyle = '#475569';
        this.ctx.fillRect(-w/4 - 10, -h/2 - 10, 8, 20);
        this.ctx.fillRect(w/4 + 2, -h/2 - 10, 8, 20);
        this.ctx.fillStyle = accentColor;
        this.ctx.fillRect(-w/4 - 8, -h/2 - 5, 4, 10);
        this.ctx.fillRect(w/4 + 4, -h/2 - 5, 4, 10);
      }

      const grad = this.ctx.createLinearGradient(0, -h/2, 0, h/2);
      grad.addColorStop(0, mainColor);
      grad.addColorStop(1, '#000');
      this.ctx.fillStyle = grad;
      
      this.ctx.beginPath();
      this.ctx.moveTo(0, -h/2);
      this.ctx.lineTo(w/2, 0);
      this.ctx.lineTo(w/3, h/2);
      this.ctx.lineTo(-w/3, h/2);
      this.ctx.lineTo(-w/2, 0);
      this.ctx.closePath();
      this.ctx.fill();
      
      this.ctx.strokeStyle = '#fff';
      this.ctx.lineWidth = 2;
      this.ctx.stroke();

      const pulse = Math.sin(Date.now() / 150) * 8;
      this.ctx.fillStyle = '#fff';
      this.ctx.shadowBlur = 20 + pulse;
      this.ctx.shadowColor = accentColor;
      this.ctx.beginPath();
      this.ctx.arc(0, -h/10, 8 + pulse/4, 0, Math.PI * 2);
      this.ctx.fill();

      if (currentLevel >= 3) {
        for (let i = 0; i < 2; i++) {
          const orbitAngle = (Date.now() / 400) + (i * Math.PI);
          const ox = Math.cos(orbitAngle) * (w * 0.7);
          const oy = Math.sin(orbitAngle) * (h * 0.3);
          this.ctx.fillStyle = accentColor;
          this.ctx.beginPath();
          this.ctx.arc(ox, oy, 6, 0, Math.PI * 2);
          this.ctx.fill();
          this.ctx.strokeStyle = '#fff';
          this.ctx.stroke();
        }
      }
    } else {
      this.ctx.shadowBlur = 10;
      this.ctx.shadowColor = enemy.color;
      this.ctx.fillStyle = enemy.color;

      switch (enemy.type) {
        case 'drone':
          this.ctx.beginPath();
          this.ctx.moveTo(0, -h/2);
          this.ctx.lineTo(w/2, 0);
          this.ctx.lineTo(0, h/2);
          this.ctx.lineTo(-w/2, 0);
          this.ctx.closePath();
          this.ctx.fill();
          break;
        case 'scout':
          this.ctx.beginPath();
          this.ctx.moveTo(0, -h/2);
          this.ctx.lineTo(w/2, h/2);
          this.ctx.lineTo(0, h/4);
          this.ctx.lineTo(-w/2, h/2);
          this.ctx.closePath();
          this.ctx.fill();
          break;
        case 'interceptor':
          this.ctx.rotate(Math.PI);
          this.ctx.beginPath();
          this.ctx.moveTo(0, -h/2);
          this.ctx.lineTo(w/2, -h/6);
          this.ctx.lineTo(w/4, h/2);
          this.ctx.lineTo(-w/4, h/2);
          this.ctx.lineTo(-w/2, -h/6);
          this.ctx.closePath();
          this.ctx.fill();
          break;
        case 'carrier':
          this.ctx.fillRect(-w/2, -h/2, w, h);
          this.ctx.fillStyle = '#fff';
          this.ctx.fillRect(-w/4, -h/4, w/2, h/2);
          break;
        case 'battleship':
          this.ctx.beginPath();
          this.ctx.arc(0, 0, w/2, 0, Math.PI * 2);
          this.ctx.fill();
          this.ctx.strokeStyle = '#fff';
          this.ctx.lineWidth = 3;
          this.ctx.stroke();
          break;
      }
    }

    if (enemy.hp < enemy.maxHp && enemy.type !== 'boss') {
      const hpPercent = Math.max(0, enemy.hp / enemy.maxHp);
      const barW = w * 0.9;
      const barH = 4;
      this.ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
      this.ctx.fillRect(-barW/2, -h/2 - 12, barW, barH);
      this.ctx.fillStyle = '#ef4444';
      this.ctx.fillRect(-barW/2, -h/2 - 12, barW * hpPercent, barH);
    }

    this.ctx.restore();
  }

  drawProjectile(p: Projectile) {
    this.ctx.save();
    this.ctx.translate(p.x, p.y);
    this.ctx.fillStyle = p.color;
    this.ctx.shadowBlur = 10;
    this.ctx.shadowColor = p.color;

    if (p.isEnemy) {
      this.ctx.beginPath();
      this.ctx.arc(0, 0, p.width / 2, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.fillStyle = '#fff';
      this.ctx.beginPath();
      this.ctx.arc(0, 0, p.width / 4, 0, Math.PI * 2);
      this.ctx.fill();
    } else {
      this.ctx.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
    }
    this.ctx.restore();
  }

  drawDamageText(dt: DamageText) {
    this.ctx.save();
    this.ctx.globalAlpha = dt.life;
    this.ctx.fillStyle = dt.color;
    this.ctx.shadowColor = 'black';
    this.ctx.shadowBlur = 6;
    this.ctx.font = 'bold 18px "Orbitron", sans-serif';
    this.ctx.textAlign = 'center';
    this.ctx.fillText(dt.text, dt.x, dt.y);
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
    const pulse = Math.sin(Date.now() / 150) * 4;
    const isHealth = p.type === 'health';
    
    // Health Packs are Red with a white cross, others are themed
    this.ctx.fillStyle = isHealth ? '#ef4444' : COLORS.powerUp;
    this.ctx.shadowBlur = 15;
    this.ctx.shadowColor = this.ctx.fillStyle;
    
    this.ctx.beginPath();
    this.ctx.arc(0, 0, p.width / 2 + pulse/2, 0, Math.PI * 2);
    this.ctx.fill();
    
    this.ctx.fillStyle = 'white';
    if (isHealth) {
      // Draw a cross for health pack
      const crossSize = 8;
      const crossThickness = 3;
      this.ctx.fillRect(-crossSize/2, -crossThickness/2, crossSize, crossThickness);
      this.ctx.fillRect(-crossThickness/2, -crossSize/2, crossThickness, crossSize);
    } else {
      this.ctx.font = 'bold 12px Arial';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      let label = p.type[0].toUpperCase();
      this.ctx.fillText(label, 0, 0);
    }
    this.ctx.restore();
  }

  drawGoldItem(g: GoldItem) {
    this.ctx.save();
    this.ctx.translate(g.x, g.y);
    this.ctx.rotate((Date.now() / 200) % (Math.PI * 2));
    this.ctx.fillStyle = COLORS.gold;
    this.ctx.shadowBlur = 10;
    this.ctx.shadowColor = COLORS.gold;
    this.ctx.beginPath();
    this.ctx.moveTo(0, -8);
    this.ctx.lineTo(6, 0);
    this.ctx.lineTo(0, 8);
    this.ctx.lineTo(-6, 0);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.restore();
  }

  drawBossHealth(boss: Enemy, currentLevel: number) {
    const width = 440;
    const height = 16;
    const x = (480 - width) / 2;
    const y = 40; 

    this.ctx.save();
    this.ctx.shadowBlur = 20;
    this.ctx.shadowColor = 'rgba(239, 68, 68, 0.7)';
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
    this.ctx.fillRect(x - 6, y - 24, width + 12, height + 40);
    this.ctx.restore();

    const hpPercent = Math.max(0, boss.hp / boss.maxHp);
    
    const grad = this.ctx.createLinearGradient(x, 0, x + width, 0);
    grad.addColorStop(0, '#991b1b'); 
    grad.addColorStop(0.5, '#ef4444'); 
    grad.addColorStop(1, '#7f1d1d'); 
    
    this.ctx.fillStyle = grad;
    this.ctx.fillRect(x, y, width * hpPercent, height);
    
    this.ctx.strokeStyle = '#fff';
    this.ctx.lineWidth = 2.5;
    this.ctx.strokeRect(x, y, width, height);
    
    this.ctx.fillStyle = '#ef4444';
    this.ctx.font = '900 12px "Arial Black", sans-serif';
    this.ctx.textAlign = 'left';
    this.ctx.letterSpacing = '2px';
    this.ctx.fillText('COMMANDER UNIT DETECTED', x, y - 10);

    this.ctx.textAlign = 'right';
    this.ctx.fillStyle = '#fff';
    this.ctx.fillText(`LV. ${currentLevel}`, x + width, y - 10);

    this.ctx.textAlign = 'center';
    this.ctx.font = 'bold 10px Arial';
    this.ctx.fillText(`${Math.floor(hpPercent * 100)}%`, 480/2, y + height + 12);
  }
}
