import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDropletSvgPath,
  computeDropletDeformation,
  createInitialDropletState,
  DROPLET_VIEWBOX_SIZE,
  stepDropletPhysics,
} from './dropletPhysics';

test('stepDropletPhysics tracks target coordinates instantaneously with zero lag while deforming smoothly', () => {
  let state = createInitialDropletState(100, 100);

  state = stepDropletPhysics(state, {
    targetX: 400,
    targetY: 160,
    isHoveringClickable: false,
    isPressed: false,
    dt: 0.016,
  });

  // Zero positional lag: droplet locks 1:1 to exact cursor coordinates immediately
  assert.equal(state.x, 400, 'droplet X should track pointer with zero lag');
  assert.equal(state.y, 160, 'droplet Y should track pointer with zero lag');
  assert.ok(state.vx > 0 && state.vy > 0, 'droplet should capture velocity for liquid deformation');

  // When stationary, smoothed deformation velocity decays cleanly to zero while position stays locked
  for (let i = 0; i < 60; i += 1) {
    state = stepDropletPhysics(state, {
      targetX: 400,
      targetY: 160,
      isHoveringClickable: false,
      isPressed: false,
      dt: 0.016,
    });
  }

  assert.equal(state.x, 400);
  assert.equal(state.y, 160);
  assert.ok(Math.hypot(state.vx, state.vy) < 1, 'liquid velocity deformation should settle cleanly at rest');
});

test('stepDropletPhysics enlarges droplet smoothly when hovering clickable elements', () => {
  let state = createInitialDropletState(200, 200);

  for (let i = 0; i < 45; i += 1) {
    state = stepDropletPhysics(state, {
      targetX: 200,
      targetY: 200,
      isHoveringClickable: true,
      isPressed: false,
      dt: 0.016,
    });
  }

  assert.ok(state.scale > 2.2 && state.scale < 2.65, `expected enlarged scale ~2.45, got ${state.scale}`);
});

test('computeDropletDeformation and buildDropletSvgPath scale vector coordinates cleanly inside viewBox', () => {
  const fastState = {
    ...createInitialDropletState(0, 0),
    vx: 1000,
    vy: 0,
  };
  const def = computeDropletDeformation(fastState);

  assert.ok(def.stretchX > 1.25);
  assert.ok(def.squashY < 0.92);
  assert.ok(def.tailPull > 0.2);

  const restPath = buildDropletSvgPath(def, 0.5, 1);
  const hoveredPath = buildDropletSvgPath(def, 0.5, 2.45);

  assert.ok(restPath.startsWith('M '));
  assert.ok(restPath.includes(' Q '));
  assert.ok(restPath.endsWith(' Z'));
  assert.notEqual(restPath, hoveredPath, 'hover scale must expand native vector path coordinates');

  // Verify enlarged hovered points stay cleanly within the 144x144 viewBox with zero clipping
  const coords = hoveredPath.match(/-?\d+\.\d+/g)?.map(Number) ?? [];
  assert.ok(coords.length >= 48, 'high-precision 24-segment curve should have at least 48 numeric coords');
  for (const val of coords) {
    assert.ok(val >= 0 && val <= DROPLET_VIEWBOX_SIZE, `coord ${val} should stay inside viewBox`);
  }
});
