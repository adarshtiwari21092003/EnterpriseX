const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const rows = await prisma.purchaseOrder.findMany({
    include: { vendor: true },
    orderBy: { number: 'desc' }
  });

  console.log('\nDATABASE PURCHASE ORDERS:');
  console.log(JSON.stringify(rows.map(x => ({
    id: x.number,
    vendor: x.vendor.name,
    amount: Number(x.total),
    items: x.items,
    status: x.status
  })), null, 2));

  if (rows.length < 4) {
    throw new Error(`Expected at least 4 records, found ${rows.length}`);
  }

  console.log('\nVERIFICATION PASSED');
}

main()
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });