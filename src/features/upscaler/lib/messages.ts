import type { ModelKey, Provider } from "./engine";

export type RunRequest = {
  type: "run";
  id: number;
  rgba: ArrayBuffer;
  srcW: number;
  srcH: number;
  passes: number;
  tile: number;
  overlap: number;
  ultra: boolean;
  preferred: Provider;
  denoise: number;
  sharpen: number;
};

export type WorkerEvent =
  | { type: "ready"; id: number; provider: Provider; model: ModelKey }
  | { type: "progress"; id: number; done: number; total: number }
  | {
      type: "done";
      id: number;
      rgba: ArrayBuffer;
      width: number;
      height: number;
      provider: Provider;
      model: ModelKey;
      ms: number;
    }
  | { type: "error"; id: number; message: string };
