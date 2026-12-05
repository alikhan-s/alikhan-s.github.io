/// <reference lib="webworker" />
// Runs the ink tray fluid simulation off the main thread so scrolling, the cursor and
// animations never wait for it. Same class, same seed, same parameters as before.
import { InkTrayFluid } from './inkTrayFluid';
import { handleInkTrayRequest, type InkTrayRequest } from './inkTraySim';

const scope = self as unknown as DedicatedWorkerGlobalScope;
const fluid = new InkTrayFluid();

scope.onmessage = (event: MessageEvent<InkTrayRequest>) => {
  const res = handleInkTrayRequest(fluid, event.data);
  scope.postMessage(res, [res.buffer]);
};
