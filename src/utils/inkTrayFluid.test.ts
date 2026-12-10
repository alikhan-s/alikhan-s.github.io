import test from 'node:test';
import assert from 'node:assert/strict';
import { InkTrayFluid } from './inkTrayFluid';
import { handleInkTrayRequest } from './inkTraySim';

test('InkTrayFluid blooms gradually over multiple frames as a slicing ribbon and evaporates cleanly', () => {
  const fluid = new InkTrayFluid({ cols: 48, rows: 32 });
  assert.equal(fluid.getMeanInkDensity(), 0);

  // Schedule a 2-second gradual slicing bloom — should not stamp full density in 1 frame
  fluid.scheduleBloom(0.5, 0.5, 0.1, 0.9, 0.35, 2.0);
  assert.equal(fluid.getMeanInkDensity(), 0, 'scheduled bloom should not stamp abruptly before stepping');

  fluid.step(0.033, { autoSpawn: false });
  const afterOneFrame = fluid.getMeanInkDensity();

  for (let i = 0; i < 45; i += 1) {
    fluid.step(0.033, { autoSpawn: false });
  }
  const peakDensity = fluid.getMeanInkDensity();
  assert.ok(
    peakDensity > afterOneFrame * 8,
    `expected gradual multi-frame development (${afterOneFrame} -> ${peakDensity})`
  );

  // After blooming finishes, density should dissolve smoothly without lingering forever
  for (let i = 0; i < 120; i += 1) {
    fluid.step(0.033, { autoSpawn: false });
  }
  const fadedDensity = fluid.getMeanInkDensity();
  assert.ok(
    fadedDensity < peakDensity * 0.65 && fadedDensity >= 0,
    `expected smooth evaporation after bloom completes (${peakDensity} -> ${fadedDensity})`
  );
});

test('InkTrayFluid fast cursor sweeps immediately slice and disperse ink within the tighter halved zone', () => {
  const stirred = new InkTrayFluid({ cols: 48, rows: 32 }, 4242);
  const control = new InkTrayFluid({ cols: 48, rows: 32 }, 4242);
  stirred.seedInitialPlumes();
  control.seedInitialPlumes();

  // Sweep rapidly across the tray using the tighter halved cursor zone (0.058)
  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = 0; i < 18; i += 1) {
      const t = i / 17;
      const x = pass % 2 === 0 ? 0.1 + t * 0.8 : 0.9 - t * 0.8;
      const y = 0.25 + pass * 0.24;
      const vx = pass % 2 === 0 ? 1.8 : -1.8;
      stirred.stir(x, y, vx, 0.15, 0.058, 0);
      stirred.step(0.025, { autoSpawn: false });
      control.step(0.025, { autoSpawn: false });
    }
  }

  for (let i = 0; i < 24; i += 1) {
    stirred.step(0.025, { autoSpawn: false });
    control.step(0.025, { autoSpawn: false });
  }

  const stirredMean = stirred.getMeanInkDensity();
  const controlMean = control.getMeanInkDensity();
  assert.ok(
    stirredMean < controlMean * 0.9,
    `expected halved cursor blade sweeps to cleave & disperse ink vs unstirred control (${controlMean} -> ${stirredMean})`
  );
});

test('InkTrayFluid auto-spawns frequent ambient slicing blooms with zero cursor input', () => {
  const fluid = new InkTrayFluid({ cols: 48, rows: 32 });

  // Advance ~3.5 seconds with ZERO cursor movement — spontaneous slicing shadows must emerge clearly
  for (let i = 0; i < 105; i += 1) {
    fluid.step(0.033, { autoSpawn: true });
  }

  const mean = fluid.getMeanInkDensity();
  assert.ok(mean > 0.012 && mean < 0.45, `expected rich spontaneous ambient ink density, got ${mean}`);

  const bytes = fluid.packRgbaTexture();
  assert.equal(bytes.length, 48 * 32 * 4);
  let nonZeroR = 0;
  for (let i = 0; i < bytes.length; i += 4) {
    assert.equal(bytes[i + 3], 255);
    if (bytes[i] > 18) nonZeroR += 1;
  }
  assert.ok(nonZeroR > 35, `packed texture should contain rich spontaneous ink ribbons, got ${nonZeroR}`);
});

test('handleInkTrayRequest supports configurable mobile 96x60 fluid grid', () => {
  const fluid = new InkTrayFluid({ cols: 96, rows: 60 });
  const initRes = handleInkTrayRequest(fluid, { type: 'init', cols: 96, rows: 60 });
  assert.equal(initRes.type, 'ready');
  if (initRes.type !== 'ready') throw new Error('expected ready response');
  assert.equal(initRes.cols, 96);
  assert.equal(initRes.rows, 60);
  assert.equal(initRes.buffer.byteLength, 96 * 60 * 4);

  const frameRes = handleInkTrayRequest(fluid, {
    type: 'frame',
    dt: 1 / 35,
    step: true,
    ops: [],
    buffer: new ArrayBuffer(96 * 60 * 4),
  });
  assert.equal(frameRes.type, 'frame');
  assert.equal(frameRes.buffer.byteLength, 96 * 60 * 4);
  const bytes = new Uint8Array(frameRes.buffer);
  assert.equal(bytes[3], 255);
});
