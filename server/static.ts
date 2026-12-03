import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import type { ServerResponse } from 'node:http';
import { GameError } from './game/RoundService.js';

const MIME: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
};

/** Serves allowlisted assets inside the build directory, including stadium audio. */
export async function serveStatic(pathname: string, response: ServerResponse, directory = 'dist'): Promise<void> {
  const root = resolve(directory);
  let decoded: string;
  try { decoded = decodeURIComponent(pathname); }
  catch { throw new GameError('INVALID_PATH', 'Ruta inválida.', 400); }
  if (decoded.includes('\0')) throw new GameError('INVALID_PATH', 'Ruta inválida.', 400);
  const documentPath = ['/', '/integration/', '/embedded/'].includes(decoded) ? `${decoded}index.html` : decoded;
  const path = resolve(root, `.${documentPath}`);
  if (!path.startsWith(`${root}${sep}`) || !MIME[extname(path)]) throw new GameError('NOT_FOUND', 'Recurso no disponible.', 404);
  try {
    const content = await readFile(path);
    response.writeHead(200, { 'Content-Type': MIME[extname(path)], 'Cache-Control': 'no-cache' });
    response.end(content);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') throw new GameError('NOT_FOUND', 'Recurso no disponible.', 404);
    throw error;
  }
}
