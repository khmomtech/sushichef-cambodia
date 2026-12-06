import type { FastifyPluginAsync } from 'fastify';
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { requireGlobalManager } from '../adminAuth';

/**
 * Photo upload for dishes and hero slides.
 *
 * JSON + base64 rather than multipart: the API has no multipart plugin, and the
 * panel is the only client — a `fetch` with a `FileReader` result avoids adding
 * a dependency (and a second body-size limit) for one screen.
 *
 * The stored value is a **path** (`/uploads/<file>`), never an absolute URL, so
 * the same record works on localhost, staging and production. The storefront
 * resolves it through `mediaUrl()`.
 */

const MAX_BYTES = 4 * 1024 * 1024;

const uploadBody = z.object({
  filename: z.string().trim().min(1).max(120),
  contentType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
  dataBase64: z.string().min(1),
});

/**
 * Check the bytes, not the claim. A file named `.png` that is really a script
 * must not land in a directory the API serves.
 */
function sniff(buffer: Buffer): 'png' | 'jpg' | 'webp' | null {
  if (buffer.length > 8 && buffer[0] === 0x89 && buffer.toString('latin1', 1, 4) === 'PNG') return 'png';
  if (buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.length > 12 && buffer.toString('latin1', 0, 4) === 'RIFF' && buffer.toString('latin1', 8, 12) === 'WEBP') {
    return 'webp';
  }
  return null;
}

const MEDIA_TYPES = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' } as const;

/** `Salmon Nigiri.png` → `salmon-nigiri`. */
const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/, '')
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'photo';

const uploadRoutes: FastifyPluginAsync = async (app) => {
  // The default body limit is 1 MB; a 4 MB photo is ~5.4 MB once base64-encoded.
  app.post('/admin/uploads', { preHandler: requireGlobalManager, bodyLimit: 7 * 1024 * 1024 }, async (request, reply) => {
    const parsed = uploadBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const buffer = Buffer.from(parsed.data.dataBase64, 'base64');
    if (!buffer.length) return reply.code(400).send({ error: 'empty_file' });
    if (buffer.length > MAX_BYTES) return reply.code(413).send({ error: 'file_too_large', maxBytes: MAX_BYTES });

    const kind = sniff(buffer);
    if (!kind) return reply.code(415).send({ error: 'unsupported_image', accepted: Object.keys(MEDIA_TYPES) });
    // The declared type and the bytes have to agree; otherwise a JPEG could be
    // stored as .png and every browser would guess wrong.
    if (MEDIA_TYPES[kind] !== parsed.data.contentType) {
      return reply.code(415).send({ error: 'content_type_mismatch', detected: MEDIA_TYPES[kind] });
    }

    const directory = path.join(process.cwd(), 'public', 'uploads');
    await mkdir(directory, { recursive: true });
    const name = `${slug(parsed.data.filename)}-${randomBytes(4).toString('hex')}.${kind}`;
    await writeFile(path.join(directory, name), buffer);

    return reply.code(201).send({ url: `/uploads/${name}`, bytes: buffer.length });
  });
};

export default uploadRoutes;
