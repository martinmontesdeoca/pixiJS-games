interface Point { readonly x: number; readonly y: number }

/** In-place local impulse and travelling wave; the border remains tied to the posts. */
export function deformNet(rest: Float32Array, output: Float32Array, width: number, height: number, impact: Point, elapsedMs: number, reduced: boolean): void {
  if (reduced || elapsedMs <= 0 || elapsedMs >= 1100) { output.set(rest); return; }
  const time = elapsedMs / 1000, decay = Math.exp(-time * 4.6), onset = 1 - Math.exp(-time * 35);
  for (let index = 0; index < rest.length; index += 2) {
    const x = rest[index] ?? 0, y = rest[index + 1] ?? 0;
    const dx = x - impact.x, dy = y - impact.y, distance = Math.hypot(dx, dy);
    const edge = Math.sqrt(Math.max(0, Math.sin(Math.PI * x / width) * Math.sin(Math.PI * y / height)));
    const local = Math.exp(-((distance / 100) ** 2));
    const ring = Math.exp(-(((distance - time * 270) / 75) ** 2));
    const wave = Math.sin(distance * .065 - time * 29) * ring;
    const force = onset * decay * edge;
    output[index] = x + force * (38 * local * (width / 2 - impact.x) / width + 16 * wave * dx / Math.max(1, distance));
    output[index + 1] = y + force * (36 * local + 16 * wave * dy / Math.max(1, distance));
  }
}
