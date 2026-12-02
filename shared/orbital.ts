import { z } from 'zod';
import { moneySchema, spinCommandSchema } from './protocol.js';

export const ORBITAL = { mathVersion: 'orbital96-v1', countdownMs: 1800, growthPerSecond: .14, maxMultiplierHundredths: 2000 } as const;
const timestamp = z.number().int().nonnegative().safe();
export const orbitalLaunchSchema = spinCommandSchema.extend({ autoCashoutHundredths: z.number().int().min(110).max(2000).nullable() }).strict();
export const orbitalCashoutSchema = z.object({ requestId: z.uuid(), roundId: z.uuid() }).strict();
export const orbitalRoundSchema = z.object({
  id: z.uuid(), requestId: z.uuid(), mathVersion: z.literal('orbital96-v1'), betMinor: moneySchema,
  startsAtMs: timestamp, autoCashoutHundredths: z.number().int().min(110).max(2000).nullable(),
  status: z.enum(['flying', 'cashed', 'crashed']), multiplierHundredths: z.number().int().min(100).max(2000),
  payoutMinor: moneySchema, endedAtMs: timestamp.nullable(),
}).strict();
export const orbitalSnapshotSchema = z.object({ version: z.literal(1), game: z.literal('orbital'), serverNowMs: timestamp,
  walletRef: z.string().regex(/^[a-f0-9]{64}$/), balanceMinor: moneySchema, round: orbitalRoundSchema.nullable(), history: z.array(orbitalRoundSchema).max(20), slotBonusPending: z.boolean(),
}).strict();
export type OrbitalLaunch = z.infer<typeof orbitalLaunchSchema>;
export type OrbitalCashout = z.infer<typeof orbitalCashoutSchema>;
export type OrbitalRound = z.infer<typeof orbitalRoundSchema>;
export type OrbitalSnapshot = z.infer<typeof orbitalSnapshotSchema>;

/** Presentation curve only. The server alone authorizes cash-outs and payouts. */
export function orbitalMultiplier(elapsedMs: number): number {
  return Math.min(ORBITAL.maxMultiplierHundredths, Math.max(100, Math.floor(100 * Math.exp(Math.max(0, elapsedMs) * ORBITAL.growthPerSecond / 1000))));
}
export function orbitalDuration(multiplierHundredths: number): number {
  return Math.ceil(Math.log(multiplierHundredths / 100) / ORBITAL.growthPerSecond * 1000);
}
