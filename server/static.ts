import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import type { ServerResponse } from 'node:http';
import { GameError } from './game/RoundService.js';

const MIME: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
export async function serveStatic(pathname: string, response: ServerResponse): Promise<void> {
  const root = resolve('dist');
  let decoded: string;
  try { decoded = decodeURIComponent(pathname); }
  catch { throw new GameError('INVALID_PATH', 'Ruta inválida.', 400); }
  const path = resolve(root, `.${decoded === '/' ? '/index.html' : decoded}`);
  if (!path.startsWith(`${root}${sep}`) || !MIME[extname(path)]) throw new GameError('NOT_FOUND', 'Recurso no disponible.', 404);
  try {
    const content = await readFile(path);
    response.writeHead(200, { 'Content-Type': `${MIME[extname(path)]}; charset=utf-8`, 'Cache-Control': 'no-cache' });
    response.end(content);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') throw new GameError('NOT_FOUND', 'Recurso no disponible.', 404);
    throw error;
  }
}
