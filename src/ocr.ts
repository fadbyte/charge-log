import { ocrWorkerOptions } from "./native";
import { parseReceipt, type ParsedReceipt } from "./parseReceipt";

type OcrWorker = {
  recognize: (image: Blob) => Promise<{ data: { text?: string } }>;
  setParameters: (params: Record<string, string>) => Promise<void>;
  terminate: () => Promise<void>;
};

let workerPromise: Promise<OcrWorker> | null = null;
let statusListener: (message: string) => void = () => {};
let chain: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = chain.then(task, task);
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function getWorker(): Promise<OcrWorker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import("tesseract.js");
      const local = ocrWorkerOptions();
      const worker = await createWorker("eng", 1, {
        ...(local ?? {}),
        logger: (message: { status?: string; progress?: number }) => {
          if (message.status === "recognizing text") {
            const percent = Math.round((message.progress ?? 0) * 100);
            statusListener(`Reading photo… ${percent}%`);
          } else {
            statusListener("Getting the reader ready…");
          }
        },
      });
      await worker.setParameters({
        tessedit_pageseg_mode: "6" as import("tesseract.js").PSM,
      });
      return worker as unknown as OcrWorker;
    })().catch((error: unknown) => {
      workerPromise = null;
      throw error;
    });
  }
  return workerPromise;
}

async function prepareImage(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const longest = Math.max(bitmap.width, bitmap.height);
    let scale = 1;
    if (longest < 1400) scale = 1600 / longest;
    else if (longest > 2200) scale = 2000 / longest;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return file;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height);
    const data = pixels.data;
    for (let index = 0; index < data.length; index += 4) {
      let gray = 0.299 * data[index] + 0.587 * data[index + 1] + 0.114 * data[index + 2];
      gray = (gray - 128) * 1.15 + 128;
      const channel = Math.max(0, Math.min(255, gray));
      data[index] = channel;
      data[index + 1] = channel;
      data[index + 2] = channel;
    }
    context.putImageData(pixels, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    return blob ?? file;
  } finally {
    bitmap.close();
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("The photo took too long to read")), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        window.clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export async function readReceipt(file: Blob, onStatus: (message: string) => void): Promise<ParsedReceipt> {
  return enqueue(async () => {
    statusListener = onStatus;
    onStatus("Getting the reader ready…");
    let image = file;
    try {
      image = await prepareImage(file);
    } catch {
      image = file;
    }
    const worker = await getWorker();
    const result = await withTimeout(worker.recognize(image), 60000);
    return parseReceipt(result.data.text ?? "");
  });
}
