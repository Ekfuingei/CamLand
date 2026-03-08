/**
 * Database seed script
 * Seeds pilot region data for MVP
 * Default password for all seeded users: password123
 */

import bcrypt from 'bcryptjs';
import { prisma } from './index';

const DEFAULT_PASSWORD = 'password123';

async function main() {
  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, 12);

  const admin = await prisma.user.upsert({
    where: { nationalId: 'ADMIN-001' },
    update: { passwordHash },
    create: {
      nationalId: 'ADMIN-001',
      email: 'admin@camland.cm',
      phone: '+237690000001',
      firstName: 'System',
      lastName: 'Admin',
      role: 'admin',
      passwordHash,
    },
  });
  console.log('Seeded admin:', admin.email);

  const officer = await prisma.user.upsert({
    where: { nationalId: 'MINDCAF-001' },
    update: { passwordHash },
    create: {
      nationalId: 'MINDCAF-001',
      email: 'officer@mindcaf.cm',
      phone: '+237690000002',
      firstName: 'Ministry',
      lastName: 'Officer',
      role: 'ministry_officer',
      passwordHash,
    },
  });
  console.log('Seeded ministry officer:', officer.email);

  const citizen = await prisma.user.upsert({
    where: { nationalId: '123456789012' },
    update: { passwordHash },
    create: {
      nationalId: '123456789012',
      email: 'citizen@example.com',
      phone: '+237690000003',
      firstName: 'Jean',
      lastName: 'Mbarga',
      role: 'citizen',
      walletAddress: '0x0000000000000000000000000000000000000001',
      passwordHash,
    },
  });
  console.log('Seeded citizen:', citizen.email);
  console.log('Default password for all: ', DEFAULT_PASSWORD);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
