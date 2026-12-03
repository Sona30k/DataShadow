import { handleWorkerMessage } from "../workerProtocol";
self.onmessage = (event: MessageEvent<unknown>) => {
  self.postMessage(handleWorkerMessage(event.data));
};
self.postMessage({ type: "ready" });
