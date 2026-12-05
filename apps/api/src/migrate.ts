/**
 * Aplică migrațiile din ./drizzle pe baza de date din DATABASE_URL.
 * Serverul le aplică singur la pornire; scriptul e util când vrei să le rulezi separat
 * (ex: înainte de un deploy). Drizzle ține evidența migrațiilor deja aplicate, deci e sigur
 * să-l rulezi de mai multe ori.
 */
import { connectPostgres } from './db/client.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Setează DATABASE_URL.');
const database = connectPostgres(url);
await database.migrate();
await database.close();
console.log('Migrațiile au fost aplicate.');
