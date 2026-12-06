/**
 * Shrink a photo in the browser before it is uploaded.
 *
 * A phone camera writes 4–8 MB files that the API rejects at 4 MB, and a
 * 4000px JPEG is far more resolution than a menu card or a 1440px hero needs.
 * Re-encoding to WebP at 2000px typically lands at 150–400 KB, which also makes
 * the back office usable on a café's uplink.
 */

/** Longest side kept when a photo is downscaled. */
export const MAX_EDGE = 2000;
/** The API's hard cap; re-encoding aims well under it. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
/** Quality ladder tried in order: first encoding that fits the cap wins. */
const QUALITY_STEPS = [0.9, 0.8, 0.68, 0.55];

/**
 * Scale a picture down to fit a square of `maxEdge`, never up.
 *
 * Pure, so the arithmetic is covered by `tests/image.test.mjs` without a canvas.
 */
export function fitWithin(width: number, height: number, maxEdge: number = MAX_EDGE) {
  const longest = Math.max(width, height);
  if (!Number.isFinite(longest) || longest <= maxEdge) return { width, height };
  const scale = maxEdge / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export type PreparedImage = {
  /** What to send to the API — the original file when it was already small. */
  blob: Blob;
  name: string;
  type: string;
  width: number;
  height: number;
  originalBytes: number;
  /** True when the bytes were re-encoded (and so differ from the picked file). */
  shrunk: boolean;
};

function rename(original: string, type: string) {
  const base = (original.replace(/\.[a-z0-9]+$/i, '') || 'photo').slice(0, 60);
  const extension = type === 'image/webp' ? 'webp' : type === 'image/png' ? 'png' : 'jpg';
  return `${base}.${extension}`;
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob((blob) => resolve(blob), type, quality));
}

function decodeWithImage(file: Blob) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That file could not be read as an image.'));
    };
    image.src = url;
  });
}

export async function prepareImage(
  file: File,
  options: { maxEdge?: number; maxBytes?: number } = {},
): Promise<PreparedImage> {
  const maxEdge = options.maxEdge ?? MAX_EDGE;
  const maxBytes = options.maxBytes ?? MAX_UPLOAD_BYTES;

  const source: ImageBitmap | HTMLImageElement = 'createImageBitmap' in window
    ? await createImageBitmap(file).catch(() => decodeWithImage(file))
    : await decodeWithImage(file);

  const sourceWidth = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const sourceHeight = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  if (!sourceWidth || !sourceHeight) throw new Error('That file could not be read as an image.');

  const target = fitWithin(sourceWidth, sourceHeight, maxEdge);
  const needsWork = target.width !== sourceWidth || target.height !== sourceHeight || file.size > maxBytes;
  const close = () => {
    if (!(source instanceof HTMLImageElement)) source.close();
  };

  if (!needsWork) {
    close();
    return { blob: file, name: file.name, type: file.type, width: sourceWidth, height: sourceHeight, originalBytes: file.size, shrunk: false };
  }

  const canvas = document.createElement('canvas');
  canvas.width = target.width;
  canvas.height = target.height;
  const context = canvas.getContext('2d');
  if (!context) {
    close();
    throw new Error('This browser could not resize the photo — upload a smaller one.');
  }
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  // Matting a transparent PNG onto white: JPEG has no alpha and would go black.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, target.width, target.height);
  context.drawImage(source, 0, 0, target.width, target.height);
  close();

  let best: Blob | null = null;
  for (const type of ['image/webp', 'image/jpeg']) {
    for (const quality of QUALITY_STEPS) {
      const blob = await toBlob(canvas, type, quality);
      // `null` means the type is unsupported; a different type back means the
      // browser silently fell back to PNG, which would only get bigger.
      if (!blob || blob.type !== type) break;
      if (!best || blob.size < best.size) best = blob;
      if (blob.size <= maxBytes) {
        return { blob, name: rename(file.name, blob.type), type: blob.type, width: target.width, height: target.height, originalBytes: file.size, shrunk: true };
      }
    }
  }

  if (!best) {
    throw new Error('This browser could not compress the photo — upload a smaller one.');
  }
  if (best.size > maxBytes) {
    throw new Error(`That photo is still ${Math.round(best.size / 1024)} KB after resizing — the limit is ${Math.round(maxBytes / 1024)} KB.`);
  }
  return { blob: best, name: rename(file.name, best.type), type: best.type, width: target.width, height: target.height, originalBytes: file.size, shrunk: true };
}
