import { z } from 'zod';
import { moneySchema, spinCommandSchema } from './protocol.js';

/** Integer coordinates in thousandths of the playable goal rectangle. */
export const penaltyAimSchema = z.object({ xPermille: z.number().int().min(0).max(1000), yPermille: z.number().int().min(0).max(1000) }).strict();
export type PenaltyAim = z.infer<typeof penaltyAimSchema>;
export function penaltyAimZone(aim: PenaltyAim): number {
  return Math.min(2, Math.floor(aim.xPermille * 3 / 1001)) + (aim.yPermille < 500 ? 0 : 3);
}
export const penaltyKickSchema = spinCommandSchema.extend({ zone: z.number().int().min(0).max(5), aim: penaltyAimSchema.optional() }).strict()
  .refine((command) => !command.aim || command.zone === penaltyAimZone(command.aim), 'Aim and animation zone must agree');
export type PenaltyKick = z.infer<typeof penaltyKickSchema>;
export const penaltyRoundSchema = z.object({
  id: z.string().uuid(), requestId: z.string().uuid(), mathVersion: z.literal('penalty96-v1'),
  betMinor: moneySchema, payoutMinor: moneySchema, zone: z.number().int().min(0).max(5),
  keeperZone: z.number().int().min(0).max(5), outcome: z.enum(['goal', 'save']), createdAt: z.string().datetime(),
  aim: penaltyAimSchema.optional(),
}).strict();
export type PenaltyRound = z.infer<typeof penaltyRoundSchema>;
export const penaltySnapshotSchema = z.object({
  version: z.literal(1), game: z.literal('penalties'), walletRef: z.string().regex(/^[a-f0-9]{64}$/),
  balanceMinor: moneySchema, round: penaltyRoundSchema.nullable(), history: z.array(penaltyRoundSchema).max(20),
  slotBonusPending: z.boolean(),
}).strict();
export type PenaltySnapshot = z.infer<typeof penaltySnapshotSchema>;
