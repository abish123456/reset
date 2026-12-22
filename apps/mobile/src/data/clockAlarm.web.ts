/** Browsers have no clock app to ask. */
export const canUseClockApp = false;

export async function setClockAlarm(_time: string, _label: string): Promise<boolean> {
  return false;
}
