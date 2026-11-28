/**
 * The Reduced_Motion_Preference right now, read straight from `matchMedia`.
 * False when `matchMedia` is missing. Client only: the Viewer calls it when it
 * creates a controller, which happens after hydration.
 */
export function readReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
