/** Browsers cannot count steps. Phones use steps.ts. */
export const canCountSteps = (): boolean => false;
export const hasStepAccess = (): boolean => false;
export const askStepAccess = async (): Promise<boolean> => false;
export const stepsBetween = async (_from: Date, _to: Date): Promise<number> => 0;
