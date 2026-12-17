import { createTestDb, resetDb } from './factories.js';

const db = createTestDb();
try {
  await resetDb(db);
} finally {
  await db.$disconnect();
}
