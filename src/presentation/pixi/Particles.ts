import { Container, Sprite, Texture } from 'pixi.js';

export type ParticleStyle = 'spark' | 'confetti' | 'ring';
interface Spark { sprite: Sprite; vx: number; vy: number; life: number; total: number; size: number; style: ParticleStyle }

export class Particles {
  readonly root = new Container();
  private readonly pool: Spark[];
  private cursor = 0;
  private readonly glows = new Container();
  private readonly confetti = new Container();
  private textures: readonly Texture[] = [Texture.WHITE, Texture.WHITE];

  constructor(capacity = 180) {
    this.root.addChild(this.glows, this.confetti);
    this.pool = Array.from({ length: capacity }, () => {
      const sprite = new Sprite(Texture.WHITE);
      sprite.anchor.set(0.5);
      sprite.visible = false;
      this.glows.addChild(sprite);
      return { sprite, vx: 0, vy: 0, life: 0, total: 1, size: 1, style: 'spark' };
    });
  }

  setTextures(textures: readonly Texture[]): void { this.textures = textures; }

  burst(x: number, y: number, count: number, colors: readonly string[], style: ParticleStyle = 'spark'): void {
    for (let i = 0; i < Math.min(count, this.pool.length); i++) {
      const particle = this.pool[this.cursor++ % this.pool.length];
      if (!particle) continue;
      const angle = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 270;
      particle.vx = Math.cos(angle) * speed;
      particle.vy = Math.sin(angle) * speed - (style === 'confetti' ? 220 : 60);
      particle.style = style;
      particle.size = style === 'ring' ? 40 : style === 'confetti' ? 4 + Math.random() * 3 : 10 + Math.random() * 16;
      particle.life = particle.total = 0.5 + Math.random() * 0.8;
      particle.sprite.position.set(x, y);
      particle.sprite.texture = style === 'confetti' ? Texture.WHITE : this.textures[style === 'ring' ? 1 : 0] ?? Texture.WHITE;
      (style === 'confetti' ? this.confetti : this.glows).addChild(particle.sprite);
      particle.sprite.blendMode = style === 'confetti' ? 'normal' : 'add';
      particle.sprite.width = particle.size;
      particle.sprite.height = style === 'confetti' ? particle.size * 2.4 : particle.size;
      if (style === 'ring') { particle.vx = 0; particle.vy = 0; }
      particle.sprite.tint = colors[i % colors.length] ?? '#ffffff';
      particle.sprite.alpha = 1;
      particle.sprite.visible = true;
    }
  }

  update(deltaSeconds: number): void {
    for (const particle of this.pool) {
      if (particle.life <= 0) continue;
      particle.life -= deltaSeconds;
      particle.vy += (particle.style === 'confetti' ? 300 : particle.style === 'spark' ? 60 : 0) * deltaSeconds;
      particle.sprite.x += particle.vx * deltaSeconds;
      particle.sprite.y += particle.vy * deltaSeconds;
      particle.sprite.rotation += deltaSeconds * (particle.style === 'confetti' ? 5 : 1);
      const remaining = Math.max(0, particle.life / particle.total);
      particle.sprite.alpha = remaining * (particle.style === 'spark' ? 0.7 + Math.sin(particle.life * 35) * 0.3 : 1);
      if (particle.style === 'ring') particle.sprite.width = particle.sprite.height = particle.size + (1 - remaining) * 200;
      particle.sprite.visible = particle.life > 0;
    }
  }
  clear(): void { this.pool.forEach((particle) => { particle.life = 0; particle.sprite.visible = false; }); }
}
