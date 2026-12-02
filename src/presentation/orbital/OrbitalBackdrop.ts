import { Container, Sprite, Texture } from 'pixi.js';
import type { OrbitalTheme } from '../../themes/OrbitalThemeLoader';

/** Bounded, prebuilt parallax layers; no filters or geometry allocation per frame. */
export class OrbitalBackdrop {
  readonly root = new Container();
  private readonly space: Sprite;
  private readonly planet: Sprite;
  private readonly stars: Sprite[] = [];
  private readonly streaks: Sprite[] = [];
  private height = 550;
  constructor(private readonly theme: OrbitalTheme) {
    this.space = Sprite.from(theme.assets.space); this.space.anchor.set(.5);
    this.planet = Sprite.from(theme.assets.planet); this.planet.anchor.set(.5);
    this.planet.width = this.planet.height = theme.visuals.planetDiameter;
    this.root.addChild(this.space);
    for (let index = 0; index < theme.visuals.starCount; index++) {
      const depth = index % 3;
      const star = new Sprite(Texture.WHITE); star.anchor.set(.5); star.tint = theme.colors.text;
      star.width = star.height = 1 + depth * .65; star.alpha = .2 + depth * .18;
      star.position.set((index * 157.31) % 1100, (index * 97.73) % this.height);
      this.stars.push(star); this.root.addChild(star);
    }
    this.root.addChild(this.planet);
    for (let index = 0; index < theme.visuals.speedLineCount; index++) {
      const streak = new Sprite(Texture.WHITE); streak.tint = theme.colors.accent;
      streak.position.set((index * 137.7) % 1100, (index * 83.17) % this.height);
      streak.height = 1; streak.visible = false;
      this.streaks.push(streak); this.root.addChild(streak);
    }
    this.resize(this.height);
  }
  resize(height: number): void {
    this.height = height;
    const scale = Math.max(1100 / this.space.texture.width, (height + 80) / this.space.texture.height);
    this.space.scale.set(scale);
    for (const star of this.stars) star.y %= height;
    for (const streak of this.streaks) streak.y %= height;
  }
  update(deltaSeconds: number, travel: number, flying: boolean, reduced: boolean): void {
    this.space.position.set(500 - travel * 22, this.height / 2 + travel * 12);
    this.planet.position.set(40 - travel * 150, this.height + 175 + travel * 85);
    this.planet.scale.set(this.theme.visuals.planetDiameter / this.planet.texture.width * (1 - travel * .18));
    if (!reduced) this.stars.forEach((star, index) => {
      star.x -= deltaSeconds * (index % 3 + 1) * (flying ? 32 + travel * 90 : 3);
      if (star.x < -20) star.x += 1100;
    });
    this.streaks.forEach((streak, index) => {
      streak.visible = flying && !reduced;
      if (!streak.visible) return;
      streak.width = 12 + travel * 50 + index % 3 * 10;
      streak.alpha = .08 + travel * .15;
      streak.x -= deltaSeconds * (320 + travel * 620 + index % 3 * 80);
      if (streak.x < -100) streak.x += 1200;
    });
  }
}
