export function checkDemoModeForDestructiveAction(action?: string) {
  if (action) return null;
  return { allowed: true, error: null };
}
