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

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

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

/**
 * The source rectangle the crop frame shows.
 *
 * At `zoom` 1 the window is the largest rectangle of `aspect` that fits the
 * picture, so a 16:9 hero takes the full width of a landscape photo. Zooming
 * shrinks the window; `centerX`/`centerY` (0–1) pick which part of the picture
 * it sits over, clamped so the frame never runs off the edge.
 */
export function cropRect(
  sourceWidth: number,
  sourceHeight: number,
  aspect: number,
  zoom = 1,
  centerX = 0.5,
  centerY = 0.5,
) {
  let width = sourceWidth;
  let height = sourceWidth / aspect;
  if (height > sourceHeight) {
    height = sourceHeight;
    width = sourceHeight * aspect;
  }
  const factor = Math.max(1, zoom);
  width /= factor;
  height /= factor;
  const x = clamp(centerX * sourceWidth - width / 2, 0, Math.max(0, sourceWidth - width));
  const y = clamp(centerY * sourceHeight - height / 2, 0, Math.max(0, sourceHeight - height));
  return { x, y, width, height };
}

export type Rect = { x: number; y: number; width: number; height: number };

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

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob((blob) => resolve(blob), type, quality));
}

export function rename(original: string, type: string) {
  const base = (original.replace(/\.[a-z0-9]+$/i, '') || 'photo').slice(0, 60);
  const extension = type === 'image/webp' ? 'webp' : type === 'image/png' ? 'png' : 'jpg';
  return `${base}.${extension}`;
}

/** WebP first, then JPEG, down a quality ladder until the blob fits `maxBytes`. */
async function encodeCanvas(canvas: HTMLCanvasElement, maxBytes: number): Promise<Blob> {
  let best: Blob | null = null;
  for (const type of ['image/webp', 'image/jpeg']) {
    for (const quality of QUALITY_STEPS) {
      const blob = await toBlob(canvas, type, quality);
      // `null` means the type is unsupported; a different type back means the
      // browser silently fell back to PNG, which would only get bigger.
      if (!blob || blob.type !== type) break;
      if (!best || blob.size < best.size) best = blob;
      if (blob.size <= maxBytes) return blob;
    }
  }
  if (!best) throw new Error('This browser could not compress the photo — upload a smaller one.');
  if (best.size > maxBytes) {
    throw new Error(`That photo is still ${Math.round(best.size / 1024)} KB after resizing — the limit is ${Math.round(maxBytes / 1024)} KB.`);
  }
  return best;
}

/** A canvas pre-matted white, so a transparent PNG saved as JPEG does not go black. */
function paint(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser could not resize the photo — upload a smaller one.');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, context };
}

export type LoadedImage = {
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  /** Releases the bitmap; call once the canvas has drawn. */
  close: () => void;
};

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

export async function loadImage(file: Blob): Promise<LoadedImage> {
  const source: ImageBitmap | HTMLImageElement = 'createImageBitmap' in window
    ? await createImageBitmap(file).catch(() => decodeWithImage(file))
    : await decodeWithImage(file);
  const width = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const height = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  if (!width || !height) throw new Error('That file could not be read as an image.');
  return {
    source,
    width,
    height,
    close: () => {
      if (!(source instanceof HTMLImageElement)) source.close();
    },
  };
}

export async function prepareImage(
  file: File,
  options: { maxEdge?: number; maxBytes?: number } = {},
): Promise<PreparedImage> {
  const maxEdge = options.maxEdge ?? MAX_EDGE;
  const maxBytes = options.maxBytes ?? MAX_UPLOAD_BYTES;
  const image = await loadImage(file);
  const target = fitWithin(image.width, image.height, maxEdge);
  const needsWork = target.width !== image.width || target.height !== image.height || file.size > maxBytes;

  if (!needsWork) {
    image.close();
    return { blob: file, name: file.name, type: file.type, width: image.width, height: image.height, originalBytes: file.size, shrunk: false };
  }

  const { canvas, context } = paint(target.width, target.height);
  context.drawImage(image.source, 0, 0, target.width, target.height);
  image.close();
  const blob = await encodeCanvas(canvas, maxBytes);
  return { blob, name: rename(file.name, blob.type), type: blob.type, width: target.width, height: target.height, originalBytes: file.size, shrunk: true };
}

/**
 * Cut `rect` out of the loaded picture and encode it for upload. The rectangle
 * keeps the frame's aspect, so what the cropper showed is what gets stored.
 */
export async function cropToFile(
  image: LoadedImage,
  rect: Rect,
  options: { name: string; maxEdge?: number; maxBytes?: number } = { name: 'photo' },
): Promise<PreparedImage> {
  const maxEdge = options.maxEdge ?? MAX_EDGE;
  const maxBytes = options.maxBytes ?? MAX_UPLOAD_BYTES;
  // Never upscale a crop back to the cap — a small selection stays small.
  const scale = Math.min(1, maxEdge / Math.max(rect.width, rect.height));
  const width = Math.max(1, Math.round(rect.width * scale));
  const height = Math.max(1, Math.round(rect.height * scale));

  const { canvas, context } = paint(width, height);
  context.drawImage(image.source, rect.x, rect.y, rect.width, rect.height, 0, 0, width, height);
  const blob = await encodeCanvas(canvas, maxBytes);
  return { blob, name: rename(options.name, blob.type), type: blob.type, width, height, originalBytes: 0, shrunk: true };
}
