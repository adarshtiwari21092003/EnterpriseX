const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const orders = [
  {
    number: 'PO-2026-0148',
    vendorName: 'Northstar Components',
    date: '2026-12-10T12:00:00.000Z',
    total: 28400,
    items: 4,
    status: 'PENDING_APPROVAL'
  },
  {
    number: 'PO-2026-0147',
    vendorName: 'Apex Office Supply',
    date: '2026-12-09T12:00:00.000Z',
    total: 12650,
    items: 8,
    status: 'APPROVED'
  },
  {
    number: 'PO-2026-0146',
    vendorName: 'BluePeak Logistics',
    date: '2026-12-08T12:00:00.000Z',
    total: 8900,
    items: 2,
    status: 'RECEIVED'
  },
  {
    number: 'PO-2026-0145',
    vendorName: 'Vertex Industrial',
    date: '2026-12-07T12:00:00.000Z',
    total: 41200,
    items: 6,
    status: 'APPROVED'
  }
];

async function main() {
  for (const order of orders) {
    const vendor = await prisma.vendor.findFirst({
      where: { name: order.vendorName }
    });

    if (!vendor) {
      throw new Error(`Vendor not found: ${order.vendorName}`);
    }

    const saved = await prisma.purchaseOrder.upsert({
      where: { number: order.number },
      update: {
        vendorId: vendor.id,
        total: order.total,
        items: order.items,
        status: order.status,
        createdAt: new Date(order.date)
      },
      create: {
        number: order.number,
        vendorId: vendor.id,
        total: order.total,
        items: order.items,
        status: order.status,
        createdAt: new Date(order.date)
      }
    });

    console.log(`SEEDED: ${saved.number} | ${saved.status}`);
  }

  console.log('\nPurchase Order seeding completed.');
}

main()
  .catch(error => {
    console.error('PURCHASE_ORDER_SEED_ERROR:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });