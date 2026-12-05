/**
 * Touch-first device (phones and tablets). Such devices start with motion off, run the ink tray
 * only around the hero and "Let's Connect", and offer a background switch.
 * Some Android phones report a hover-capable pointer, so a coarse primary pointer or a touch
 * screen on a phone/tablet-sized display also counts.
 */
export function isTouchDevice(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  if (window.matchMedia('(hover: none) and (pointer: coarse)').matches) return true;
  if (window.matchMedia('(pointer: coarse)').matches) return true;
  const touchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
  const shortSide = Math.min(window.screen?.width || Infinity, window.screen?.height || Infinity);
  return touchPoints > 0 && shortSide <= 820;
}
