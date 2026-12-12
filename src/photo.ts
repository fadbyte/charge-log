export const PHOTO_EDGE = 240;
export const PHOTO_QUALITY = 0.8;

/** Source rectangle for a center square crop. Null when the image has no pixels. */
export function centerSquare(width: number, height: number): { sx: number; sy: number; side: number } | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
  const side = Math.min(width, height);
  return { sx: (width - side) / 2, sy: (height - side) / 2, side };
}

/**
 * Center-crop an image file to a square and resize it to a 240×240 JPEG.
 * Returns null when the file cannot be decoded, so the caller can keep the previous photo.
 */
export function squarePhotoDataUrl(file: Blob): Promise<string | null> {
  if (typeof document === "undefined" || typeof URL === "undefined" || !URL.createObjectURL) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    const finish = (value: string | null) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    image.onload = () => {
      try {
        const crop = centerSquare(image.naturalWidth, image.naturalHeight);
        if (!crop) {
          finish(null);
          return;
        }
        const canvas = document.createElement("canvas");
        canvas.width = PHOTO_EDGE;
        canvas.height = PHOTO_EDGE;
        const context = canvas.getContext("2d");
        if (!context) {
          finish(null);
          return;
        }
        context.drawImage(image, crop.sx, crop.sy, crop.side, crop.side, 0, 0, PHOTO_EDGE, PHOTO_EDGE);
        const data = canvas.toDataURL("image/jpeg", PHOTO_QUALITY);
        finish(data.startsWith("data:image/jpeg") ? data : null);
      } catch {
        finish(null);
      }
    };
    image.onerror = () => finish(null);
    image.src = url;
  });
}
