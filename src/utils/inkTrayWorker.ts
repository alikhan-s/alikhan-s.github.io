/// <reference lib="webworker" />
// Runs the ink tray fluid simulation off the main thread so scrolling, the cursor and
// animations never wait for it. Same class, same seed, same parameters as before.
import { InkTrayFluid } from './inkTrayFluid';
import { handleInkTrayRequest, type InkTrayRequest } from './inkTraySim';

const scope = self as unknown as DedicatedWorkerGlobalScope;
let fluid: InkTrayFluid | null = null;

scope.onmessage = (event: MessageEvent<InkTrayRequest>) => {
  const req = event.data;
  if (req.type === 'init') {
    const cfg = req.cols && req.rows ? { cols: req.cols, rows: req.rows } : undefined;
    fluid = new InkTrayFluid(cfg);
  } else if (!fluid) {
    fluid = new InkTrayFluid();
  }
  const res = handleInkTrayRequest(fluid, req);
  scope.postMessage(res, [res.buffer]);
};
