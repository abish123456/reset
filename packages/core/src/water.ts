/**
 * Water in millilitres. The target figures are starting rules of thumb, not an official standard.
 * Each drink is stored as its own record, so two phones adding drinks never overwrite each other.
 */

/** One "glass" counted before the app used millilitres. */
export const GLASS_ML = 250;
export const CUP_CHOICES = [150, 200, 250, 300, 500] as const;

export interface WaterSettings {
  weightKg: number | null;
  /** Usual minutes of exercise or brisk walking a day. */
  exerciseMin: number;
  /** The day marked as 35 °C or hotter (YYYY-MM-DD). */
  hotDay: string | null;
  /** A target the person set themselves. Wins over the calculation. */
  ownTargetMl: number | null;
  cupMl: number;
}

export const DEFAULT_WATER_SETTINGS: WaterSettings = { weightKg: null, exerciseMin: 0, hotDay: null, ownTargetMl: null, cupMl: 250 };

export const mergeWaterSettings = (saved: Partial<WaterSettings> | null | undefined): WaterSettings => ({ ...DEFAULT_WATER_SETTINGS, ...(saved ?? {}) });

export interface Drink {
  id: string;
  at: string; // ISO
  ml: number;
}

export const drinkKey = (day: string, id: string) => `drink:${day}:${id}`;

/** The drinks on one day, oldest first, from the stored settings. A removed drink is kept with 0 ml. */
export function drinksOn(settings: Record<string, unknown>, day: string): Drink[] {
  const prefix = `drink:${day}:`;
  const out: Drink[] = [];
  // Counted in glasses before millilitres.
  const glasses = settings[`water:${day}`];
  if (typeof glasses === 'number' && glasses > 0) out.push({ id: 'earlier', at: new Date(`${day}T00:00:00`).toISOString(), ml: glasses * GLASS_ML });
  for (const [key, value] of Object.entries(settings)) {
    if (!key.startsWith(prefix)) continue;
    const d = value as Partial<Drink> | null;
    if (d && typeof d.ml === 'number' && d.ml > 0 && typeof d.at === 'string') out.push({ id: key.slice(prefix.length), at: d.at, ml: d.ml });
  }
  return out.sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
}

export const totalMl = (drinks: Drink[]) => drinks.reduce((sum, d) => sum + d.ml, 0);

export interface WaterTarget {
  ml: number;
  /** How the number was reached, for the screen. */
  lines: Array<{ label: string; ml: number }>;
  from: 'own' | 'weight' | 'usual';
  /** The calculation was held inside 1,500 to 4,000 ml. */
  limited: boolean;
}

export const TARGET_MIN_ML = 1500;
export const TARGET_MAX_ML = 4000;
const USUAL_ML = 8 * GLASS_ML;

export function waterTarget(s: WaterSettings, day: string, walkedMin = 0): WaterTarget {
  if (s.ownTargetMl) return { ml: s.ownTargetMl, lines: [{ label: 'Your own target', ml: s.ownTargetMl }], from: 'own', limited: false };
  const lines = [s.weightKg ? { label: `${s.weightKg} kg × 33 ml`, ml: Math.round(s.weightKg * 33) } : { label: 'Usual start, until you add your weight', ml: USUAL_ML }];
  // Walks timed today count instead of the usual figure when they come to more, never on top of it.
  const exercise = Math.max(s.exerciseMin, walkedMin);
  if (exercise > 0) lines.push({ label: `${exercise} min of ${walkedMin > s.exerciseMin ? 'walking' : 'exercise'}`, ml: Math.round((exercise / 30) * 350) });
  if (s.hotDay === day) lines.push({ label: 'Hot day', ml: 500 });
  const sum = lines.reduce((n, l) => n + l.ml, 0);
  const ml = Math.min(TARGET_MAX_ML, Math.max(TARGET_MIN_ML, sum));
  return { ml, lines, from: s.weightKg ? 'weight' : 'usual', limited: ml !== sum };
}

/** "750 ml", "2.3 L". */
export function volumeLabel(ml: number): string {
  if (ml < 1000) return `${ml} ml`;
  return `${Math.round(ml / 10) / 100} L`;
}

/** The closest two water reminders may be. */
export const MIN_GAP_MIN = 45;

/**
 * The minutes of the day to remind at. With a fixed interval they run from `from` to `to`.
 * With 0 ("auto") the cups still to drink are spread over the time left, counted from the last drink,
 * so the times stay put until something is drunk.
 */
export function waterMinutes(o: {
  from: number; to: number; everyHours: 0 | 1 | 2 | 3;
  targetMl: number; drunkMl: number; cupMl: number;
  /** Minute of the day of the latest drink, or null if none today. */
  lastDrinkMin: number | null;
}): number[] {
  if (o.drunkMl >= o.targetMl) return [];
  const out: number[] = [];
  if (o.everyHours > 0) {
    for (let m = o.from; m <= o.to; m += o.everyHours * 60) {
      // A drink just logged pushes the next reminder back.
      if (o.lastDrinkMin !== null && m >= o.lastDrinkMin && m < o.lastDrinkMin + MIN_GAP_MIN) continue;
      out.push(m);
    }
    return out;
  }
  const anchored = o.lastDrinkMin !== null && o.lastDrinkMin > o.from;
  const anchor = anchored ? o.lastDrinkMin! : o.from;
  const cups = Math.max(1, Math.ceil((o.targetMl - o.drunkMl) / Math.max(1, o.cupMl)));
  const gap = Math.max(MIN_GAP_MIN, Math.floor((o.to - anchor) / cups / 5) * 5);
  for (let m = anchored ? anchor + gap : anchor; m <= o.to; m += gap) out.push(m);
  return out;
}
