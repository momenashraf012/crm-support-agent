import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // فاضي وقت npm install، لأن prisma generate مش محتاج اتصال بالـ DB.
    url: process.env.DATABASE_URL ?? '',
  },
});
