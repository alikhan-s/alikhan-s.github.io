import assert from 'node:assert/strict';
import test from 'node:test';
import { lockPageScroll } from './scrollLock';

interface FakeRoot {
  classList: {
    add: (name: string) => void;
    remove: (name: string) => void;
    contains: (name: string) => boolean;
  };
  style: {
    setProperty: (name: string, value: string) => void;
    getPropertyValue: (name: string) => string;
    removeProperty: (name: string) => void;
  };
  readonly clientWidth: number;
  getBoundingClientRect: () => { width: number };
}

interface FakeViewportBehavior {
  layoutCollapsesBy: number;
  clientWidthCollapsesBy?: number;
  baseLayoutWidth?: number;
}

function withFakeDocument(
  { layoutCollapsesBy, clientWidthCollapsesBy = layoutCollapsesBy, baseLayoutWidth = 1360 }: FakeViewportBehavior,
  run: (root: FakeRoot) => void,
) {
  const classes = new Set<string>();
  const props = new Map<string, string>();

  const root: FakeRoot = {
    classList: {
      add(name: string) {
        classes.add(name);
      },
      remove(name: string) {
        classes.delete(name);
      },
      contains(name: string) {
        return classes.has(name);
      },
    },
    style: {
      setProperty(name: string, value: string) {
        props.set(name, value);
      },
      getPropertyValue(name: string) {
        return props.get(name) ?? '';
      },
      removeProperty(name: string) {
        props.delete(name);
      },
    },
    get clientWidth() {
      const base = Math.round(baseLayoutWidth);
      return classes.has('scroll-locked') ? base + clientWidthCollapsesBy : base;
    },
    getBoundingClientRect() {
      return {
        width: classes.has('scroll-locked') ? baseLayoutWidth + layoutCollapsesBy : baseLayoutWidth,
      };
    },
  };

  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    writable: true,
    value: { documentElement: root },
  });

  try {
    run(root);
  } finally {
    if (descriptor) {
      Object.defineProperty(globalThis, 'document', descriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'document');
    }
  }
}

test('lockPageScroll sets 0px compensation when scrollbar-gutter holds layout width even if clientWidth jumps', () => {
  withFakeDocument({ baseLayoutWidth: 1360.8, layoutCollapsesBy: 0, clientWidthCollapsesBy: 5 }, (root) => {
    const unlock = lockPageScroll();
    assert.equal(root.classList.contains('scroll-locked'), true);
    assert.equal(root.style.getPropertyValue('--scrollbar-comp'), '0px');

    unlock();
    assert.equal(root.classList.contains('scroll-locked'), false);
    assert.equal(root.style.getPropertyValue('--scrollbar-comp'), '');
  });
});

test('lockPageScroll measures exact and fractional pixel deltas when overflow:hidden collapses scrollbar', () => {
  withFakeDocument({ layoutCollapsesBy: 6 }, (root) => {
    const unlock = lockPageScroll();
    assert.equal(root.classList.contains('scroll-locked'), true);
    assert.equal(root.style.getPropertyValue('--scrollbar-comp'), '6px');
    unlock();
  });

  withFakeDocument({ baseLayoutWidth: 1360.8, layoutCollapsesBy: 5.2 }, (root) => {
    const unlock = lockPageScroll();
    assert.equal(root.style.getPropertyValue('--scrollbar-comp'), '5.2px');
    unlock();
  });
});

test('lockPageScroll ref-counts overlapping locks and modal backdrop separately', () => {
  withFakeDocument({ layoutCollapsesBy: 6 }, (root) => {
    const unlockMenu = lockPageScroll();
    const unlockModal = lockPageScroll({ dimBackdrop: true });

    assert.equal(root.classList.contains('scroll-locked'), true);
    assert.equal(root.classList.contains('modal-backdrop-open'), true);
    assert.equal(root.style.getPropertyValue('--scrollbar-comp'), '6px');

    unlockModal();
    assert.equal(root.classList.contains('modal-backdrop-open'), false);
    assert.equal(root.classList.contains('scroll-locked'), true);
    assert.equal(root.style.getPropertyValue('--scrollbar-comp'), '6px');

    unlockMenu();
    assert.equal(root.classList.contains('scroll-locked'), false);
    assert.equal(root.style.getPropertyValue('--scrollbar-comp'), '');
  });
});

test('lockPageScroll cleanup is idempotent and never breaks active locks', () => {
  withFakeDocument({ layoutCollapsesBy: 6 }, (root) => {
    const unlockFirst = lockPageScroll({ dimBackdrop: true });
    const unlockSecond = lockPageScroll({ dimBackdrop: true });

    unlockFirst();
    unlockFirst();
    assert.equal(root.classList.contains('scroll-locked'), true);
    assert.equal(root.classList.contains('modal-backdrop-open'), true);

    unlockSecond();
    assert.equal(root.classList.contains('scroll-locked'), false);
    assert.equal(root.classList.contains('modal-backdrop-open'), false);
    assert.equal(root.style.getPropertyValue('--scrollbar-comp'), '');
  });
});
