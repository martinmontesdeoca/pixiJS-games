import { Assets, Texture, Rectangle } from 'pixi.js';
import { penaltyArtSchema, penaltyStyleCatalogSchema } from './penaltyArt';
import type { PenaltyArt } from './penaltyArt';

export interface LoadedPenaltyArt { manifest: PenaltyArt; frames: ReadonlyMap<string, Texture>; background: Texture; net: Texture;
  crowd: Texture | undefined; foreground: Texture | undefined; paths: readonly string[] }
interface PenaltyAssetCache { load(path: string): Promise<unknown>; unload(paths: string[]): Promise<void> }

export class PenaltyArtLoader {
  private readonly references = new Map<string, number>();
  constructor(private readonly cache: PenaltyAssetCache = { load: (path) => Assets.load(path), unload: (paths) => Assets.unload(paths) }) {}
  async catalog() {
    const response = await fetch('/themes/penalties.json');
    if (!response.ok) throw new Error('Penalty styles unavailable');
    return penaltyStyleCatalogSchema.parse(await response.json());
  }
  async load(path: string): Promise<LoadedPenaltyArt> {
    if (!/^\/themes\/[a-z0-9-]+\/art\.json$/.test(path)) throw new Error('Invalid penalty art path');
    const response = await fetch(path);
    if (!response.ok) throw new Error('Penalty art unavailable');
    const manifest = penaltyArtSchema.parse(await response.json());
    const paths = [...new Set([manifest.background, manifest.net, ...manifest.pages,
      ...(manifest.crowd ? [manifest.crowd.image] : []), ...(manifest.foreground ? [manifest.foreground] : [])])];
    const textures = new Map<string, Texture>();
    const frames = new Map<string, Texture>();
    try {
      const results = await Promise.allSettled(paths.map(async (asset) => {
        const texture: unknown = await this.cache.load(asset);
        if (!(texture instanceof Texture)) throw new Error('Expected an image texture');
        textures.set(asset, texture);
      }));
      const failure = results.find((result) => result.status === 'rejected');
      if (failure?.status === 'rejected') throw failure.reason;
      for (const [name, frame] of Object.entries(manifest.frames)) {
        const pagePath = manifest.pages[frame.page], page = pagePath ? textures.get(pagePath) : undefined;
        if (!page || frame.x + frame.width > page.width || frame.y + frame.height > page.height) throw new Error('Frame exceeds loaded atlas');
        frames.set(name, new Texture({ source: page.source, frame: new Rectangle(frame.x, frame.y, frame.width, frame.height) }));
      }
      const background = textures.get(manifest.background), net = textures.get(manifest.net);
      if (!background || !net) throw new Error('Missing stadium assets');
      const crowd = manifest.crowd ? textures.get(manifest.crowd.image) : undefined;
      const foreground = manifest.foreground ? textures.get(manifest.foreground) : undefined;
      if ((manifest.crowd && !crowd) || (manifest.foreground && !foreground)) throw new Error('Missing audience assets');
      if (manifest.crowd && crowd) for (const frame of [manifest.crowd.idle, manifest.crowd.cheer]) {
        if (frame.x + frame.width > crowd.width || frame.y + frame.height > crowd.height) throw new Error('Audience frame exceeds loaded atlas');
      }
      for (const asset of paths) this.references.set(asset, (this.references.get(asset) ?? 0) + 1);
      return { manifest, frames, background, net, crowd, foreground, paths };
    } catch (error) {
      frames.forEach((texture) => texture.destroy(false));
      await this.cache.unload([...textures.keys()].filter((asset) => !this.references.has(asset))); throw error;
    }
  }
  async release(art: LoadedPenaltyArt): Promise<void> {
    art.frames.forEach((texture) => texture.destroy(false));
    const unused: string[] = [];
    for (const path of art.paths) {
      const count = this.references.get(path);
      if (count === undefined) throw new Error('Penalty art released without ownership');
      if (count > 1) this.references.set(path, count - 1);
      else { this.references.delete(path); unused.push(path); }
    }
    if (unused.length) await this.cache.unload(unused);
  }
}
