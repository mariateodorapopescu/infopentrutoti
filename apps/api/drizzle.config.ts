import { defineConfig } from 'drizzle-kit';

// drizzle-kit compară schema din cod cu migrațiile existente și generează SQL nou în ./drizzle.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL ?? 'postgres://localhost/infopentrutoti' },
});
