/** Lista utilizatorilor pentru panoul de administrare (fără hash-urile parolelor, evident). */
import { desc, eq } from 'drizzle-orm';
import type { Db } from './db/client.js';
import { users } from './db/schema.js';

export function listUsers(db: Db) {
  return db
    .select({ id: users.id, email: users.email, name: users.name, role: users.role, createdAt: users.createdAt, lastLoginAt: users.lastLoginAt })
    .from(users)
    .orderBy(desc(users.createdAt));
}

export async function setRole(db: Db, id: number, role: 'user' | 'admin') {
  const rows = await db.update(users).set({ role }).where(eq(users.id, id)).returning({ id: users.id });
  return rows.length > 0;
}
