/**
 * Touch-first device (phones and tablets): the primary pointer is a finger, with no hover.
 * Such devices start with motion off and run the ink tray only around the hero and the
 * "Let's Connect" section, to keep scrolling smooth and save battery.
 */
export function isTouchDevice(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(hover: none) and (pointer: coarse)').matches;
}
