// The writer's engine runs in this worker so the page stays usable while the
// model downloads, compiles and writes. Routed by @mlc-ai/web-llm's handler.
import { WebWorkerMLCEngineHandler } from "@mlc-ai/web-llm";

const handler = new WebWorkerMLCEngineHandler();
self.addEventListener("message", (event) => handler.onmessage(event));
