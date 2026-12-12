const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const salesOrders = [
  {
    number: 'SO-2026-0821',
    customerName: 'Acme Manufacturing',
    date: '2026-12-11T12:00:00.000Z',
    total: 48200,
    status: 'FULFILMENT'
  },
  {
    number: 'SO-2026-0820',
    customerName: 'Summit Retail Group',
    date: '2026-12-10T12:00:00.000Z',
    total: 19600,
    status: 'INVOICED'
  },
  {
    number: 'SO-2026-0819',
    customerName: 'Orion Systems',
    date: '2026-12-09T12:00:00.000Z',
    total: 32750,
    status: 'PAID'
  }
];

const invoices = [
  {
    number: 'INV-2026-0318',
    partyName: 'Acme Manufacturing',
    dueDate: '2026-12-22T12:00:00.000Z',
    total: 48200,
    status: 'DRAFT'
  },
  {
    number: 'INV-2026-0317',
    partyName: 'Summit Retail Group',
    dueDate: '2026-12-18T12:00:00.000Z',
    total: 19600,
    status: 'SENT'
  },
  {
    number: 'INV-2026-0316',
    partyName: 'Orion Systems',
    dueDate: '2026-12-14T12:00:00.000Z',
    total: 32750,
    status: 'PAID'
  }
];

async function main() {
  for (const order of salesOrders) {
    const saved = await prisma.salesOrder.upsert({
      where: { number: order.number },
      update: {},
      create: {
        number: order.number,
        customerName: order.customerName,
        total: order.total,
        status: order.status,
        createdAt: new Date(order.date)
      }
    });

    console.log(`SALES ORDER: ${saved.number} | ${saved.status}`);
  }

  for (const invoice of invoices) {
    const saved = await prisma.invoice.upsert({
      where: { number: invoice.number },
      update: {},
      create: {
        number: invoice.number,
        partyName: invoice.partyName,
        total: invoice.total,
        status: invoice.status,
        dueDate: new Date(invoice.dueDate)
      }
    });

    console.log(`INVOICE: ${saved.number} | ${saved.status}`);
  }

  console.log('\nSales Orders and Invoices seeding completed.');
}

main()
  .catch(error => {
    console.error('SALES_INVOICE_SEED_ERROR:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });