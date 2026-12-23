/**
 * Walking. Steps come from the phone where it can count them, and walks can always be timed or
 * added by hand. Distance is an estimate from the stride.
 * Each walk is stored as its own record, so two phones adding walks never overwrite each other.
 */

export interface WalkSettings {
  /** Steps a day. Null until the person sets one. */
  goal: number | null;
  /** The person's own stride, if they measured it. */
  strideCm: number | null;
}

export const DEFAULT_WALK_SETTINGS: WalkSettings = { goal: null, strideCm: null };

export const mergeWalkSettings = (saved: Partial<WalkSettings> | null | undefined): WalkSettings => ({ ...DEFAULT_WALK_SETTINGS, ...(saved ?? {}) });

export const USUAL_GOAL = 6000;
const USUAL_STRIDE_CM = 70;
const STRIDE_PER_HEIGHT = 0.414;
/** A rough walking pace, for a walk with no step count. */
export const STEPS_PER_MIN = 100;

export const stepGoal = (s: WalkSettings) => s.goal ?? USUAL_GOAL;

export function stride(s: WalkSettings, heightCm: number | null): { cm: number; from: 'own' | 'height' | 'usual' } {
  if (s.strideCm) return { cm: s.strideCm, from: 'own' };
  if (heightCm) return { cm: Math.round(heightCm * STRIDE_PER_HEIGHT), from: 'height' };
  return { cm: USUAL_STRIDE_CM, from: 'usual' };
}

/** Roughly how long these steps took, when nothing timed them. */
export const walkingMin = (steps: number) => Math.round(steps / STEPS_PER_MIN);
export const distanceM = (steps: number, strideCm: number) => Math.round((steps * strideCm) / 100);

/** "850 m", "2.4 km". */
export const distanceLabel = (m: number) => (m < 1000 ? `${m} m` : `${Math.round(m / 100) / 10} km`);

export interface Walk {
  id: string;
  /** When it started, ISO. */
  at: string;
  minutes: number;
  /** Null when nothing counted them. */
  steps: number | null;
}

export const walkKey = (day: string, id: string) => `walk:${day}:${id}`;
/** The steps the phone counted on one day. */
export const stepsKey = (day: string) => `steps:${day}`;

/** The walks on one day, oldest first. A removed walk is kept with 0 minutes. */
export function walksOn(settings: Record<string, unknown>, day: string): Walk[] {
  const prefix = `walk:${day}:`;
  const out: Walk[] = [];
  for (const [key, value] of Object.entries(settings)) {
    if (!key.startsWith(prefix)) continue;
    const w = value as Partial<Walk> | null;
    if (w && typeof w.minutes === 'number' && w.minutes > 0 && typeof w.at === 'string') {
      out.push({ id: key.slice(prefix.length), at: w.at, minutes: w.minutes, steps: typeof w.steps === 'number' ? w.steps : null });
    }
  }
  return out.sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
}

export const walkedMin = (walks: Walk[]) => walks.reduce((sum, w) => sum + w.minutes, 0);
export const walkSteps = (walks: Walk[]) => walks.reduce((sum, w) => sum + (w.steps ?? w.minutes * STEPS_PER_MIN), 0);

/**
 * The day's steps. The phone's count already includes the walks, so the two are never added:
 * the larger one stands, which covers a walk taken without the phone.
 */
export function daySteps(counted: number | null | undefined, walks: Walk[]): { steps: number; from: 'phone' | 'walks' } {
  const own = walkSteps(walks);
  return typeof counted === 'number' && counted > 0 && counted >= own ? { steps: counted, from: 'phone' } : { steps: own, from: 'walks' };
}

/** A little more than a usual day, once there are three days to go by. */
export function suggestedGoal(pastDays: number[]): number | null {
  const walked = pastDays.filter((n) => n > 0);
  if (walked.length < 3) return null;
  return Math.round((walked.reduce((a, b) => a + b, 0) / walked.length + 500) / 100) * 100;
}
