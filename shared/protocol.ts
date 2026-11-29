import { z } from 'zod';
import { PAYLINES } from './paylines.js';
export { PAYLINES } from './paylines.js';

export const SYMBOLS = ['gem', 'orb', 'bolt', 'prism', 'crown', 'scatter'] as const;
export const symbolSchema = z.enum(SYMBOLS);
export type SymbolId = z.infer<typeof symbolSchema>;
export type DemoMode = boolean | 'big' | 'mega';
export const newSessionSchema = z.object({}).strict();
/** Integer minor units: 100 units display as 1.00 demo credit; no floating-point settlement. */
export const moneySchema = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const BETS = [100, 200, 500, 1000] as const;
export const PAYOUT_SCALE = 100;
// Hundredths of the TOTAL stake. Only display formatting uses decimal division.
export const PAYTABLE: Record<Exclude<SymbolId, 'scatter'>, readonly [number, number, number]> = {
  gem: [50, 75, 100], orb: [100, 150, 300], bolt: [150, 300, 800], prism: [200, 500, 1500], crown: [400, 1000, 3000],
};
export const gridSchema = z.array(z.array(symbolSchema).length(3)).length(5);
export const pickSchema = z.object({ index: z.number().int().min(0).max(8), amountMinor: moneySchema }).strict();
export const winSchema = z.object({
  line: z.number().int().min(0).max(PAYLINES.length - 1), count: z.number().int().min(3).max(5), amountMinor: moneySchema,
}).strict();
export const roundSchema = z.object({
  id: z.string().uuid(), betMinor: moneySchema, grid: gridSchema,
  mathVersion: z.enum(['demo-v0', 'nv96-v1', 'nv96-v2', 'nv96-v3']).default('demo-v0'),
  wins: z.array(winSchema).max(PAYLINES.length), baseWinMinor: moneySchema,
  bonusWinMinor: moneySchema, status: z.enum(['bonus', 'settled']), picks: z.array(pickSchema).max(3),
  createdAt: z.string().datetime(),
}).strict().superRefine((round, context) => {
  const lineCount = round.mathVersion === 'nv96-v2' || round.mathVersion === 'nv96-v3' ? PAYLINES.length : 5;
  if (round.wins.some((win) => win.line >= lineCount))
    context.addIssue({ code: 'custom', message: 'Line is incompatible with round math version' });
  if (new Set(round.wins.map((win) => win.line)).size !== round.wins.length)
    context.addIssue({ code: 'custom', message: 'Duplicate winning line' });
  if (new Set(round.picks.map((pick) => pick.index)).size !== round.picks.length)
    context.addIssue({ code: 'custom', message: 'Duplicate bonus selection' });
  if (round.status === 'bonus' && round.picks.length >= 3)
    context.addIssue({ code: 'custom', message: 'Completed bonus cannot remain pending' });
});
export type Round = z.infer<typeof roundSchema>;
export const snapshotSchema = z.object({
  version: z.literal(1), balanceMinor: moneySchema, round: roundSchema.nullable(),
  history: z.array(roundSchema).max(20), demoTools: z.boolean(),
}).strict();
export type Snapshot = z.infer<typeof snapshotSchema>;
export const spinCommandSchema = z.object({ requestId: z.string().uuid(), betMinor: z.number().refine((value) => BETS.some((bet) => bet === value)) }).strict();
export const pickCommandSchema = z.object({ requestId: z.string().uuid(), roundId: z.string().uuid(), index: z.number().int().min(0).max(8) }).strict();
export const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }).strict() }).strict();
export type SpinCommand = z.infer<typeof spinCommandSchema>;
export type PickCommand = z.infer<typeof pickCommandSchema>;
