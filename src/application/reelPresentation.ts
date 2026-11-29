import { PAYLINES } from '../../shared/protocol';
import type { Round } from '../../shared/protocol';

/** Presentation uses the server's awards; it does not evaluate or authorize payouts. */
export function landingHighlights(round: Round, reel: number) {
  const rows = new Set<number>();
  for (const win of round.wins) {
    const row = PAYLINES[win.line]?.[reel];
    if (reel < win.count && row !== undefined) rows.add(row);
  }
  const bonus = round.status === 'bonus';
  if (bonus) round.grid[reel]?.forEach((symbol, row) => { if (symbol === 'scatter') rows.add(row); });
  return { rows: [...rows], bonus };
}
