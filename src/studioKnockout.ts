const cache = new Map<string, Promise<string>>();

function colorDist(data: Uint8ClampedArray, index: number, r: number, g: number, b: number): number {
  const i = index * 4;
  const dr = data[i] - r;
  const dg = data[i + 1] - g;
  const db = data[i + 2] - b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/** Flood-fill the studio backdrop from the image edges so the car can sit on the garage card. */
export function knockoutStudioBackdrop(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  tolerance?: number,
): void {
  if (width < 2 || height < 2) return;
  const corners = [0, width - 1, (height - 1) * width, height * width - 1];
  let r = 0;
  let g = 0;
  let b = 0;
  for (const corner of corners) {
    r += data[corner * 4];
    g += data[corner * 4 + 1];
    b += data[corner * 4 + 2];
  }
  r = Math.round(r / 4);
  g = Math.round(g / 4);
  b = Math.round(b / 4);
  // Dark studio floors sit close to tire rubber, so a wide fill would eat the wheels.
  const limit = tolerance ?? (0.2126 * r + 0.7152 * g + 0.0722 * b < 64 ? 22 : 34);

  const seen = new Uint8Array(width * height);
  const stack: number[] = [];
  const push = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const index = y * width + x;
    if (seen[index]) return;
    seen[index] = 1;
    if (colorDist(data, index, r, g, b) > limit) return;
    stack.push(index);
  };
  for (let x = 0; x < width; x += 1) {
    push(x, 0);
    push(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    push(0, y);
    push(width - 1, y);
  }
  while (stack.length) {
    const index = stack.pop()!;
    data[index * 4 + 3] = 0;
    const x = index % width;
    const y = (index - x) / width;
    push(x + 1, y);
    push(x - 1, y);
    push(x, y + 1);
    push(x, y - 1);
  }
}

export function blendedStudioRender(src: string): Promise<string> {
  const hit = cache.get(src);
  if (hit) return hit;
  const job = new Promise<string>((resolve) => {
    if (typeof document === "undefined") {
      resolve(src);
      return;
    }
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext("2d");
        if (!context) {
          resolve(src);
          return;
        }
        context.drawImage(image, 0, 0);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        knockoutStudioBackdrop(pixels.data, canvas.width, canvas.height);
        context.putImageData(pixels, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve(src);
      }
    };
    image.onerror = () => resolve(src);
    image.src = src;
  });
  cache.set(src, job);
  return job;
}
