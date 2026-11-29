import { createRuntime } from '../../server/netlify/runtime.js';

let runtime: ReturnType<typeof createRuntime> | undefined;
export default async function game(request: Request, context: { ip?: string }): Promise<Response> {
  try {
    runtime ??= createRuntime(process.env);
    return await runtime.handler(request, context.ip ?? 'unknown');
  } catch {
    console.error('Game function configuration unavailable');
    return Response.json({ error: { code: 'SERVICE_UNAVAILABLE', message: 'El servicio no está disponible.' } },
      { status: 503, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  }
}
export const config = { path: '/api/*' };
