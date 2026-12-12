const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const accounts = [
  { code: '1000', name: 'Cash & Cash Equivalents', type: 'ASSET' },
  { code: '1200', name: 'Accounts Receivable', type: 'ASSET' },
  { code: '2000', name: 'Accounts Payable', type: 'LIABILITY' },
  { code: '4000', name: 'Sales Revenue', type: 'REVENUE' },
  { code: '5100', name: 'Cost of Goods Sold', type: 'EXPENSE' }
];

async function main() {
  for (const account of accounts) {
    await prisma.account.upsert({
      where: { code: account.code },
      update: {
        name: account.name,
        type: account.type,
        active: true
      },
      create: {
        ...account,
        active: true
      }
    });

    console.log(`Account ready: ${account.code} - ${account.name}`);
  }

  const count = await prisma.account.count();
  console.log(`Total accounts in database: ${count}`);
}

main()
  .catch(error => {
    console.error('ACCOUNT_SEED_FAILED', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });