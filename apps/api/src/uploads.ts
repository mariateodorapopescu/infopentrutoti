/**
 * Încărcarea imaginilor din panoul de administrare.
 *
 * Reguli de siguranță:
 *  - Tipul fișierului se verifică după primii octeți („magic bytes”), NU după extensie sau
 *    după ce spune browserul (ambele se pot falsifica). Acceptăm doar JPEG, PNG, WebP și GIF.
 *  - SVG e refuzat: poate conține JavaScript.
 *  - Numele pe disc e aleator (UUID): nimeni nu poate suprascrie un fișier existent sau
 *    strecura „../../” în cale.
 *  - Maximum 5 MB pe fișier.
 */
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { desc, eq } from 'drizzle-orm';
import type { Db } from './db/client.js';
import { uploads } from './db/schema.js';

export const MAX_UPLOAD = 5 * 1024 * 1024;
export const SAFE_NAME = /^[a-z0-9][a-z0-9._-]{0,79}$/i;

export function sniffImage(b: Uint8Array): { mime: string; ext: string } | null {
  const at = (i: number, ...bytes: number[]) => bytes.every((x, j) => b[i + j] === x);
  if (at(0, 0xff, 0xd8, 0xff)) return { mime: 'image/jpeg', ext: 'jpg' };
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { mime: 'image/png', ext: 'png' };
  if (at(0, 0x47, 0x49, 0x46, 0x38)) return { mime: 'image/gif', ext: 'gif' };
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return { mime: 'image/webp', ext: 'webp' };
  return null;
}

export function createUploads(db: Db, dir: string) {
  return {
    dir,
    async save(file: File, userId: number) {
      if (file.size > MAX_UPLOAD) return { error: 'Fișierul depășește 5 MB.' } as const;
      const bytes = new Uint8Array(await file.arrayBuffer());
      const kind = sniffImage(bytes);
      if (!kind) return { error: 'Sunt acceptate doar imagini JPEG, PNG, WebP sau GIF.' } as const;
      const filename = `${randomUUID()}.${kind.ext}`;
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, filename), bytes, { flag: 'wx' });
      const [row] = await db
        .insert(uploads)
        .values({ filename, originalName: file.name.slice(0, 200) || filename, mime: kind.mime, size: bytes.length, uploadedBy: userId })
        .returning();
      return { upload: { ...row!, url: `/uploads/${filename}` } } as const;
    },
    async list() {
      const rows = await db.select().from(uploads).orderBy(desc(uploads.createdAt), desc(uploads.id));
      return rows.map((r) => ({ ...r, url: `/uploads/${r.filename}` }));
    },
    async remove(id: number) {
      const [row] = await db.delete(uploads).where(eq(uploads.id, id)).returning();
      if (!row) return false;
      await unlink(join(dir, row.filename)).catch(() => {});
      return true;
    },
  };
}
export type Uploads = ReturnType<typeof createUploads>;
