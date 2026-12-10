export interface ScrollLockOptions {
  dimBackdrop?: boolean;
}

let lockCount = 0;
let dimCount = 0;

function measureRootLayoutWidth(root: HTMLElement): number {
  if (typeof root.getBoundingClientRect === 'function') {
    return root.getBoundingClientRect().width;
  }
  return root.clientWidth;
}

/**
 * Acquires a ref-counted scroll lock on the root element and measures whether locking
 * expanded the layout box width, exporting any delta as `--scrollbar-comp`.
 */
export function lockPageScroll(options: ScrollLockOptions = {}): () => void {
  if (typeof document === 'undefined') {
    return () => {};
  }

  const root = document.documentElement;
  const dimBackdrop = Boolean(options.dimBackdrop);

  if (lockCount === 0) {
    const widthBefore = measureRootLayoutWidth(root);
    root.classList.add('scroll-locked');
    const widthAfter = measureRootLayoutWidth(root);
    const rawShift = Math.max(0, widthAfter - widthBefore);
    const shift = rawShift < 0.25 ? 0 : Number(rawShift.toFixed(2));
    root.style.setProperty('--scrollbar-comp', `${shift}px`);
  }
  lockCount += 1;

  if (dimBackdrop) {
    if (dimCount === 0) {
      root.classList.add('modal-backdrop-open');
    }
    dimCount += 1;
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;

    if (dimBackdrop) {
      dimCount = Math.max(0, dimCount - 1);
      if (dimCount === 0) {
        root.classList.remove('modal-backdrop-open');
      }
    }

    lockCount = Math.max(0, lockCount - 1);
    if (lockCount === 0) {
      root.classList.remove('scroll-locked');
      root.style.removeProperty('--scrollbar-comp');
    }
  };
}
