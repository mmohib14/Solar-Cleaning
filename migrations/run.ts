import 'dotenv/config';
import { initDatabase } from '../models/database';
import { seedDatabase } from '../models/seedData';

async function main() {
  const dialect = await initDatabase();
  await seedDatabase();
  console.log(`Migrations and seed completed successfully using ${dialect}.`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
