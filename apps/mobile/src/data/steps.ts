import steps from '../../modules/reset-steps';

/** Step counts from the phone. Android 14 and later; elsewhere walks are timed or added by hand. */
export const canCountSteps = (): boolean => steps?.isAvailable() ?? false;
export const hasStepAccess = (): boolean => steps?.hasPermission() ?? false;
export const askStepAccess = async (): Promise<boolean> => (steps ? steps.requestPermission() : false);
export const stepsBetween = async (from: Date, to: Date): Promise<number> => (steps ? steps.stepsBetween(from.getTime(), to.getTime()) : 0);
