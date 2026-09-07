import { PrismaPg } from '@prisma/adapter-pg';
import * as argon2 from 'argon2';
import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { UserRole } from '../src/generated/prisma/enums.js';

config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });
if (process.env.NODE_ENV === 'production') throw new Error('Development seed is disabled in production');
const connectionString = process.env.DATABASE_URL;
const password = process.env.DEV_ADMIN_PASSWORD;
if (!connectionString) throw new Error('DATABASE_URL is required');
if (!password || password.length < 10 || password.length > 128) {
  throw new Error('DEV_ADMIN_PASSWORD must contain between 10 and 128 characters');
}

const username = (process.env.DEV_ADMIN_USERNAME ?? 'admin').toLowerCase();
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
try {
  await prisma.user.upsert({
    where: { username },
    update: {},
    create: {
      username,
      firstName: process.env.DEV_ADMIN_FIRST_NAME ?? 'Administrador',
      lastName: process.env.DEV_ADMIN_LAST_NAME ?? 'Local',
      role: UserRole.ADMIN,
      passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
    },
  });
  console.log(`Development administrator ensured: ${username}`);
} finally {
  await prisma.$disconnect();
}
