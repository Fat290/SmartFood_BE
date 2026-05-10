import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

/**
 * Category mặc định + gợi ý HSD + vị trí lưu trữ
 * Tên phải khớp với "categoryHint" Gemini trả về trong receipt parse.
 */
const DEFAULT_CATEGORIES = [
  {
    name: 'Thịt cá',
    defaultShelfLifeDays: 3,
    defaultStorageLocation: 'REFRIGERATOR' as const,
  },
  {
    name: 'Rau củ',
    defaultShelfLifeDays: 5,
    defaultStorageLocation: 'REFRIGERATOR' as const,
  },
  {
    name: 'Trái cây',
    defaultShelfLifeDays: 7,
    defaultStorageLocation: 'REFRIGERATOR' as const,
  },
  {
    name: 'Sữa',
    defaultShelfLifeDays: 7,
    defaultStorageLocation: 'REFRIGERATOR' as const,
  },
  {
    name: 'Đồ khô',
    defaultShelfLifeDays: 180,
    defaultStorageLocation: 'PANTRY' as const,
  },
  {
    name: 'Đông lạnh',
    defaultShelfLifeDays: 30,
    defaultStorageLocation: 'FREEZER' as const,
  },
  {
    name: 'Đồ uống',
    defaultShelfLifeDays: 90,
    defaultStorageLocation: 'REFRIGERATOR' as const,
  },
  {
    name: 'Gia vị',
    defaultShelfLifeDays: 365,
    defaultStorageLocation: 'PANTRY' as const,
  },
  {
    name: 'Khác',
    defaultShelfLifeDays: 7,
    defaultStorageLocation: 'REFRIGERATOR' as const,
  },
];

async function main() {
  console.log('Seeding categories...');
  for (const cat of DEFAULT_CATEGORIES) {
    await prisma.category.upsert({
      where: { name: cat.name },
      update: cat,
      create: cat,
    });
    console.log(`  ✓ ${cat.name}`);
  }
  console.log('Done.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
