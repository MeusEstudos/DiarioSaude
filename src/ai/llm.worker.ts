/// <reference lib="webworker" />
// Web Worker do WebLLM: mantém o motor (WebGPU) fora da thread da interface.
import { WebWorkerMLCEngineHandler } from '@mlc-ai/web-llm';

const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (msg: MessageEvent) => handler.onmessage(msg);
