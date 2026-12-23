require('./local.cjs');
const db = new (require('@prisma/client').PrismaClient)();
async function seed() {
  const id = '00000000-0000-4000-8000-000000000001';
  await db.user.upsert({ where:{ id }, update:{},
    create:{ id,email:'dev@example.test',passwordHash:'!DISABLED!' } });
  await db.product.upsert({ where:{ sku:'TEA-01' }, update:{},
    create:{ sku:'TEA-01',title:'乌龙茶',priceCents:2500,stock:10 } });
}
seed().finally(()=>db.$disconnect());
