#!/usr/bin/env node
/**
 * Generate every brand raster asset from the single source logo.
 *
 *   resources/branding/logo-source.jpg  (the supplied SUSHI CHEF lockup)
 *
 * The source is a JPEG on a white background, so the generator does not crop
 * by hand: it finds the emblem's ink box, turns "distance from white" into
 * alpha, and repaints the mask in the brand colour. That keeps the strokes
 * clean at every size instead of resampling a grey halo.
 *
 * Outputs
 *   frontend/public/branding/logo-emblem.png   wine emblem, transparent
 *   frontend/public/branding/logo-lockup.png   emblem + wordmark, transparent
 *   frontend/public/favicon-32.png             white emblem on plum
 *   frontend/public/favicon-192.png
 *   frontend/public/apple-touch-icon.png
 *   mobile-app/assets/branding/logo-lockup.png store-listing / docs art
 *
 * The Android/iOS artwork (app icon, adaptive foreground, notification glyph,
 * splash, and the in-app emblem) is owned by `mobile-app/tool/make_app_icon.dart`
 * — same source image, different platform.
 *
 * Run: node scripts/gen-brand-assets.mjs
 */
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'resources/branding/logo-source.jpg');

// SUSHI_CHEF_BRANDING.md — the supplied palette is authoritative.
const PLUM = [0x7a, 0x34, 0x5e];
const INK = [0x1f, 0x1f, 0x1f];
const WHITE = [0xff, 0xff, 0xff];

// --------------------------------------------------------------------------
// JPEG -> pixels (sips decodes; BMP is trivial to read without a dependency)
// --------------------------------------------------------------------------
function readBmp(file) {
  const b = fs.readFileSync(file);
  const dataOffset = b.readUInt32LE(10);
  const width = b.readInt32LE(18);
  const rawHeight = b.readInt32LE(22);
  const bpp = b.readUInt16LE(28);
  const topDown = rawHeight < 0;
  const height = Math.abs(rawHeight);
  const rowSize = Math.ceil((bpp * width) / 8 / 4) * 4;
  const bytes = bpp / 8;
  return {
    width,
    height,
    get(x, y) {
      const row = topDown ? y : height - 1 - y;
      const i = dataOffset + row * rowSize + x * bytes;
      return [b[i + 2], b[i + 1], b[i]];
    },
  };
}

function decodeJpeg(file) {
  const tmp = path.join(os.tmpdir(), `brand-${process.pid}.bmp`);
  execFileSync('sips', ['-s', 'format', 'bmp', file, '--out', tmp], {
    stdio: 'ignore',
  });
  const img = readBmp(tmp);
  fs.rmSync(tmp, {force: true});
  return img;
}

// --------------------------------------------------------------------------
// Alpha mask helpers
// --------------------------------------------------------------------------
const alphaFromMax = (max, coreMax) =>
  Math.max(0, Math.min(1, (255 - max) / (255 - coreMax)));

/** Remap so faint JPEG noise on the white paper does not become grey haze. */
const smoothstep = (a) => (a < 0.06 ? 0 : Math.min(1, (a - 0.06) / 0.94));

function bilinear(src, sw, sh, dw, dh) {
  const out = new Float32Array(dw * dh);
  for (let y = 0; y < dh; y += 1) {
    const sy = ((y + 0.5) * sh) / dh - 0.5;
    const y0 = Math.max(0, Math.min(sh - 1, Math.floor(sy)));
    const y1 = Math.min(sh - 1, y0 + 1);
    const fy = Math.min(1, Math.max(0, sy - y0));
    for (let x = 0; x < dw; x += 1) {
      const sx = ((x + 0.5) * sw) / dw - 0.5;
      const x0 = Math.max(0, Math.min(sw - 1, Math.floor(sx)));
      const x1 = Math.min(sw - 1, x0 + 1);
      const fx = Math.min(1, Math.max(0, sx - x0));
      const a = src[y0 * sw + x0] * (1 - fx) + src[y0 * sw + x1] * fx;
      const b = src[y1 * sw + x0] * (1 - fx) + src[y1 * sw + x1] * fx;
      out[y * dw + x] = a * (1 - fy) + b * fy;
    }
  }
  return out;
}

/** Ink box of the emblem (the circle above the wordmark), squared. */
function emblemBounds(img) {
  // The wordmark sits in the bottom fifth; ignore it so the box is the circle.
  const limit = Math.round(img.height * 0.79);
  let left = img.width;
  let right = -1;
  let top = img.height;
  let bottom = -1;
  for (let y = 0; y < limit; y += 1) {
    for (let x = 0; x < img.width; x += 1) {
      const [r, g, b] = img.get(x, y);
      const colored = r - g > 18 && b - g > 8;
      if (colored) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  if (right < 0) throw new Error('emblem not found in source art');
  const side = Math.max(right - left + 1, bottom - top + 1);
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  const x0 = Math.max(0, Math.round(cx - side / 2));
  const y0 = Math.max(0, Math.round(cy - side / 2));
  return {x0, y0, side: Math.min(side, img.width - x0, img.height - y0)};
}

/** Union box of everything that is not paper — emblem plus wordmark. */
function lockupBounds(img) {
  let left = img.width;
  let right = -1;
  let top = img.height;
  let bottom = -1;
  for (let y = 0; y < img.height; y += 1) {
    for (let x = 0; x < img.width; x += 1) {
      const [r, g, b] = img.get(x, y);
      if (255 - Math.max(r, g, b) > 24) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  const pad = 4;
  return {
    x0: Math.max(0, left - pad),
    y0: Math.max(0, top - pad),
    x1: Math.min(img.width, right + 1 + pad),
    y1: Math.min(img.height, bottom + 1 + pad),
  };
}

// --------------------------------------------------------------------------
// PNG encoder (RGBA, no dependencies)
// --------------------------------------------------------------------------
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function writePng(file, width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(
      raw,
      y * (stride + 1) + 1,
    );
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(
    file,
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', ihdr),
      chunk('IDAT', zlib.deflateSync(raw, {level: 9})),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
  console.log(
    `wrote ${path.relative(root, file)} (${width}x${height}, ${(
      fs.statSync(file).size / 1024
    ).toFixed(1)} KB)`,
  );
}

// --------------------------------------------------------------------------
// Painters
// --------------------------------------------------------------------------
function paintMask(size, mask, color, background) {
  const rgba = new Uint8Array(size * size * 4);
  const [cr, cg, cb] = color;
  const [br, bg, bb] = background ?? color;
  for (let i = 0; i < size * size; i += 1) {
    const a = mask[i];
    const alpha = a <= 0 ? 0 : Math.round(a * 255);
    const mix = (fg, bgc) => Math.round(fg * a + bgc * (1 - a));
    rgba[i * 4] = background ? mix(cr, br) : cr;
    rgba[i * 4 + 1] = background ? mix(cg, bg) : cg;
    rgba[i * 4 + 2] = background ? mix(cb, bb) : cb;
    rgba[i * 4 + 3] = background ? 255 : alpha;
  }
  return rgba;
}

/** Centre a square mask inside a larger square canvas. */
function insetMask(mask, side, canvas, scale) {
  const target = Math.round(canvas * scale);
  const scaled = bilinear(mask, side, side, target, target);
  const offset = Math.round((canvas - target) / 2);
  const out = new Float32Array(canvas * canvas);
  for (let y = 0; y < target; y += 1) {
    for (let x = 0; x < target; x += 1) {
      out[(y + offset) * canvas + (x + offset)] = scaled[y * target + x];
    }
  }
  return out;
}

/** Full-colour lockup: wine ink stays wine, the wordmark stays black. */
function paintLockup(img, box) {
  const w = box.x1 - box.x0;
  const h = box.y1 - box.y0;
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const [r, g, b] = img.get(box.x0 + x, box.y0 + y);
      const colored = r - g > 18 && b - g > 8;
      const alpha = smoothstep(alphaFromMax(Math.max(r, g, b), colored ? 122 : 8));
      if (alpha <= 0) continue;
      const [cr, cg, cb] = colored ? PLUM : INK;
      const i = (y * w + x) * 4;
      rgba[i] = cr;
      rgba[i + 1] = cg;
      rgba[i + 2] = cb;
      rgba[i + 3] = Math.round(alpha * 255);
    }
  }
  return {width: w, height: h, rgba};
}

// --------------------------------------------------------------------------
// Main
// --------------------------------------------------------------------------
const img = decodeJpeg(source);
console.log(`source ${path.relative(root, source)} ${img.width}x${img.height}`);

const emblemBox = emblemBounds(img);
console.log(
  `emblem box ${emblemBox.x0},${emblemBox.y0} ${emblemBox.side}px; lockup ${JSON.stringify(lockupBounds(img))}`,
);

// High-resolution emblem mask (700px square) — the single mask every size uses.
const HQ = 700;
const srcMask = new Float32Array(emblemBox.side * emblemBox.side);
for (let y = 0; y < emblemBox.side; y += 1) {
  for (let x = 0; x < emblemBox.side; x += 1) {
    const [r, g, b] = img.get(emblemBox.x0 + x, emblemBox.y0 + y);
    srcMask[y * emblemBox.side + x] = smoothstep(alphaFromMax(Math.max(r, g, b), 122));
  }
}
const emblemMask = bilinear(srcMask, emblemBox.side, emblemBox.side, HQ, HQ);

const FE = path.join(root, 'frontend/public');
const MOB = path.join(root, 'mobile-app');

// Web emblem + lockup
writePng(
  path.join(FE, 'branding/logo-emblem.png'),
  HQ,
  HQ,
  paintMask(HQ, emblemMask, PLUM),
);

const lockup = paintLockup(img, lockupBounds(img));
writePng(
  path.join(FE, 'branding/logo-lockup.png'),
  lockup.width,
  lockup.height,
  lockup.rgba,
);
writePng(
  path.join(MOB, 'assets/branding/logo-lockup.png'),
  lockup.width,
  lockup.height,
  lockup.rgba,
);

// Tabs / home screen: white emblem on plum, same treatment as the app icon.
for (const [size, file] of [
  [32, path.join(FE, 'favicon-32.png')],
  [192, path.join(FE, 'favicon-192.png')],
  [180, path.join(FE, 'apple-touch-icon.png')],
]) {
  const mask = insetMask(emblemMask, HQ, size, 0.86);
  writePng(file, size, size, paintMask(size, mask, WHITE, PLUM));
}
