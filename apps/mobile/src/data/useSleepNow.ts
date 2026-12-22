import { addDays, bedtimeBefore, clockLabel, durationLabel, sleptMin } from '@reset/core';
import { useStore } from './store';

/** Where tonight stands, for Home and the Health tab: one line, and the tap that fits the hour. */
export function useSleepNow(onFix: () => void) {
  const store = useStore();
  const hour = new Date().getHours();
  const night = store.nights[store.today];
  const tonight = bedtimeBefore(addDays(store.today, 1), store.sleepSettings, store.leaveDays, store.details.officeDays);
  // From early evening until the small hours the next thing is going to bed.
  const action = store.inBedSince ? { label: "I'm up", run: async () => { if (!(await store.wakeUp())) onFix(); } }
    : hour >= 20 || hour < 4 ? { label: 'Going to bed', run: async () => { await store.goToBed(); } }
    : null;
  const bedBy = `Bed by ${clockLabel(tonight.toISOString())}`;
  const line = store.inBedSince ? `In bed since ${clockLabel(store.inBedSince)}` : action || !night ? bedBy : `${durationLabel(sleptMin(night))} last night`;
  return { line, action, bedBy, night, tonight };
}
