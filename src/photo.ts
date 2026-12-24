export const PHOTO_EDGE = 240;
export const PHOTO_QUALITY = 0.8;
/** Garage / profile photos stay this wide so they fit local storage. */
export const CAR_PHOTO_MAX_WIDTH = 800;
export const CAR_PHOTO_QUALITY = 0.82;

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

/** Target size that keeps aspect ratio and never exceeds maxWidth. */
export function fitPhotoSize(
  width: number,
  height: number,
  maxWidth = CAR_PHOTO_MAX_WIDTH,
): { width: number; height: number } | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
  if (!Number.isFinite(maxWidth) || maxWidth <= 0) return null;
  if (width <= maxWidth) return { width: Math.round(width), height: Math.round(height) };
  const scale = maxWidth / width;
  return { width: Math.round(maxWidth), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * Resize a car photo to at most ~800px wide and compress it as JPEG.
 * Returns null when the file cannot be decoded.
 */
export function carPhotoDataUrl(file: Blob): Promise<string | null> {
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
        const size = fitPhotoSize(image.naturalWidth, image.naturalHeight);
        if (!size) {
          finish(null);
          return;
        }
        const canvas = document.createElement("canvas");
        canvas.width = size.width;
        canvas.height = size.height;
        const context = canvas.getContext("2d");
        if (!context) {
          finish(null);
          return;
        }
        context.drawImage(image, 0, 0, size.width, size.height);
        const data = canvas.toDataURL("image/jpeg", CAR_PHOTO_QUALITY);
        finish(data.startsWith("data:image/jpeg") ? data : null);
      } catch {
        finish(null);
      }
    };
    image.onerror = () => finish(null);
    image.src = url;
  });
}
