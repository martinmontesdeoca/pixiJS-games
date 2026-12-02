import { z } from 'zod';
import { moneySchema, spinCommandSchema } from './protocol.js';
export const RACE_COUNTDOWN_MS = 3200;

/** Public odds include the stake. Probabilities are disclosure, never client authority. */
export const RACE_ENTRIES = [
  { id: 0, probabilityPercent: 32, multiplierHundredths: 300 },
  { id: 1, probabilityPercent: 24, multiplierHundredths: 400 },
  { id: 2, probabilityPercent: 16, multiplierHundredths: 600 },
  { id: 3, probabilityPercent: 12, multiplierHundredths: 800 },
  { id: 4, probabilityPercent: 10, multiplierHundredths: 960 },
  { id: 5, probabilityPercent: 6, multiplierHundredths: 1600 },
] as const;
export const raceEntrySchema = z.number().int().min(0).max(5);
export const raceBetSchema = spinCommandSchema.extend({ horseId: raceEntrySchema }).strict();
export const raceRoundSchema = z.object({ id: z.uuid(), requestId: z.uuid(), mathVersion: z.literal('race96-v1'),
  betMinor: spinCommandSchema.shape.betMinor, horseId: raceEntrySchema, payoutMinor: moneySchema,
  startsAtMs: z.number().int().nonnegative().safe(), endsAtMs: z.number().int().nonnegative().safe(),
  finishOrder: z.array(raceEntrySchema).length(6), finishTimesMs: z.array(z.number().int().min(6000).max(14000)).length(6),
  presentationSeed: z.number().int().nonnegative().max(2147483647),
}).strict().superRefine((round, ctx) => {
  if (new Set(round.finishOrder).size !== 6) ctx.addIssue({ code: 'custom', message: 'Invalid finishing order' });
  let previous = 0;
  for (const id of round.finishOrder) {
    const time = round.finishTimesMs[id];
    if (time === undefined || time <= previous) ctx.addIssue({ code: 'custom', message: 'Finish times disagree with order' });
    previous = time ?? previous;
  }
  if (round.endsAtMs !== round.startsAtMs + Math.max(...round.finishTimesMs)) ctx.addIssue({ code: 'custom', message: 'Invalid race deadline' });
});
export const raceSnapshotSchema = z.object({ version: z.literal(1), game: z.literal('racing'), serverNowMs: z.number().int().nonnegative().safe(),
  walletRef: z.string().regex(/^[a-f0-9]{64}$/), balanceMinor: moneySchema,
  round: raceRoundSchema.nullable(), history: z.array(raceRoundSchema).max(20), slotBonusPending: z.boolean(),
}).strict();
export type RaceBet = z.infer<typeof raceBetSchema>;
export type RaceRound = z.infer<typeof raceRoundSchema>;
export type RaceSnapshot = z.infer<typeof raceSnapshotSchema>;
