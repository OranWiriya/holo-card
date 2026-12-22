import { OEM, createWorker, type Worker } from "tesseract.js";

let workerPromise: Promise<Worker> | null = null;

/**
 * One Tesseract worker for the whole page.
 * Creating a worker per upload re-downloads the wasm core and re-reads the
 * language data from IndexedDB, which costs seconds on every ticket.
 */
export function getOcrWorker(): Promise<Worker> {
  workerPromise ??= createWorker("eng+tha", OEM.LSTM_ONLY, {
    logger: (message) => {
      if (message.status === "recognizing text") return;
      console.log(
        "[holo-card] OCR",
        message.status,
        `${Math.round(message.progress * 100)}%`,
      );
    },
  }).catch((error: unknown) => {
    workerPromise = null;
    throw error;
  });
  return workerPromise;
}

/** Drops the worker so the next call builds a fresh one. */
export async function releaseOcrWorker(): Promise<void> {
  const pending = workerPromise;
  workerPromise = null;
  if (!pending) return;
  try {
    const worker = await pending;
    await worker.terminate();
  } catch {
    // The worker never started; nothing to terminate.
  }
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    void releaseOcrWorker();
  });
}
