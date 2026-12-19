import { createWriteStream } from "node:fs";
import { copyFile, mkdir, readdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "dist-native", "ocr");
const cacheDir = join(root, ".cache", "ocr");
const trainedName = "eng.traineddata.gz";
const trainedUrl = "https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz";

async function copyMatching(fromDir, predicate) {
  const names = await readdir(fromDir);
  for (const name of names) {
    if (!predicate(name)) continue;
    await copyFile(join(fromDir, name), join(outDir, name));
  }
}

async function ensureTraineddata() {
  const cached = join(cacheDir, trainedName);
  try {
    const info = await stat(cached);
    if (info.size > 1000) {
      await copyFile(cached, join(outDir, trainedName));
      return;
    }
  } catch {
    // Cache miss. Fetch once and keep it for later native builds.
  }
  await mkdir(cacheDir, { recursive: true });
  const response = await fetch(trainedUrl);
  if (!response.ok || !response.body) {
    throw new Error(`Could not download ${trainedName} (${response.status})`);
  }
  await pipeline(response.body, createWriteStream(cached));
  await copyFile(cached, join(outDir, trainedName));
}

await mkdir(outDir, { recursive: true });
await copyFile(join(root, "node_modules", "tesseract.js", "dist", "worker.min.js"), join(outDir, "worker.min.js"));
await copyMatching(join(root, "node_modules", "tesseract.js-core"), (name) => name.startsWith("tesseract-core"));
await ensureTraineddata();
console.log("bundled offline OCR into dist-native/ocr");
