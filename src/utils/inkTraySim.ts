import { InkTrayFluid } from './inkTrayFluid';

/**
 * Input events recorded on the main thread between two simulation steps. They are replayed in
 * order right before the next step, exactly as the direct calls used to run between frames.
 */
export type InkTrayOp =
  | { kind: 'stir'; x: number; y: number; vx: number; vy: number; radius: number; trail: number }
  | { kind: 'drop'; x: number; y: number; radius: number; strength: number; tint: number }
  | { kind: 'scroll'; delta: number };

export type InkTrayRequest =
  | { type: 'init'; cols?: number; rows?: number }
  | { type: 'frame'; dt: number; step: boolean; ops: InkTrayOp[]; buffer: ArrayBuffer };

export type InkTrayResponse =
  | { type: 'ready'; cols: number; rows: number; buffer: ArrayBuffer }
  | { type: 'frame'; buffer: ArrayBuffer };

export function applyInkTrayOps(fluid: InkTrayFluid, ops: InkTrayOp[]): void {
  for (const op of ops) {
    if (op.kind === 'stir') fluid.stir(op.x, op.y, op.vx, op.vy, op.radius, op.trail);
    else if (op.kind === 'drop') fluid.dropInk(op.x, op.y, op.radius, op.strength, op.tint);
    else fluid.applyScrollCurrent(op.delta);
  }
}

/** Runs one request against a fluid instance; shared by the worker and the main-thread fallback. */
export function handleInkTrayRequest(
  fluid: InkTrayFluid,
  req: InkTrayRequest
): InkTrayResponse {
  if (req.type === 'init') {
    fluid.seedInitialPlumes();
    return { type: 'ready', cols: fluid.cols, rows: fluid.rows, buffer: fluid.rgbaData.slice().buffer };
  }
  applyInkTrayOps(fluid, req.ops);
  const out = new Uint8Array(req.buffer);
  if (req.step) {
    fluid.step(req.dt, { autoSpawn: true });
    out.set(fluid.packRgbaTexture());
  } else {
    out.set(fluid.rgbaData);
  }
  return { type: 'frame', buffer: req.buffer };
}
