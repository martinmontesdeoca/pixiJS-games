import { themeSchema } from './schema';

/** Football has its own manifest; reel symbols, bonus covers and slot animation are excluded. */
export const penaltyThemeSchema = themeSchema.pick({ version: true, id: true, name: true, title: true,
  subtitle: true, background: true, backgroundLayers: true, colors: true, sound: true, penalties: true })
  .required({ penalties: true }).strict().refine((theme) => !!theme.sound.penalties && !!theme.sound.stadium?.save && !!theme.sound.stadium.net && !!theme.sound.stadium.kick,
    'Football requires its own cues and stadium samples');
export type PenaltyTheme = ReturnType<typeof penaltyThemeSchema.parse>;
