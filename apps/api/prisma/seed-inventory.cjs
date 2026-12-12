const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const warehouses = [
  { code: "CENTRAL", name: "Central" },
  { code: "NORTH", name: "North" },
  { code: "SOUTH", name: "South" }
];

const items = [
  {
    sku: "EL-2048",
    name: "Industrial Sensor Module",
    category: "Electronics",
    warehouseCode: "CENTRAL",
    quantity: 248,
    reorder: 80,
    unitCost: 82.5
  },
  {
    sku: "OF-1102",
    name: "Ergonomic Workstation Kit",
    category: "Office",
    warehouseCode: "CENTRAL",
    quantity: 64,
    reorder: 30,
    unitCost: 215
  },
  {
    sku: "PK-3320",
    name: "Protective Packaging Set",
    category: "Packaging",
    warehouseCode: "NORTH",
    quantity: 18,
    reorder: 50,
    unitCost: 12.8
  },
  {
    sku: "EL-2091",
    name: "Control Interface Board",
    category: "Electronics",
    warehouseCode: "SOUTH",
    quantity: 132,
    reorder: 40,
    unitCost: 146
  }
];

async function main() {
  await prisma.$transaction(async (tx) => {
    for (const warehouse of warehouses) {
      await tx.warehouse.upsert({
        where: { code: warehouse.code },
        create: warehouse,
        update: { name: warehouse.name }
      });
    }

    for (const item of items) {
      const warehouse = await tx.warehouse.findUniqueOrThrow({
        where: { code: item.warehouseCode }
      });

      await tx.inventoryItem.upsert({
        where: { sku: item.sku },
        create: {
          sku: item.sku,
          name: item.name,
          category: item.category,
          warehouseId: warehouse.id,
          quantity: item.quantity,
          reorder: item.reorder,
          unitCost: item.unitCost
        },
        update: {
          name: item.name,
          category: item.category,
          warehouseId: warehouse.id,
          reorder: item.reorder,
          unitCost: item.unitCost
        }
      });
    }
  });

  const result = await prisma.inventoryItem.findMany({
    include: { warehouse: true },
    orderBy: { sku: "asc" }
  });

  console.log("\n========== SEEDED INVENTORY ==========");
  console.table(result.map(item => ({
    SKU: item.sku,
    Name: item.name,
    Warehouse: item.warehouse.name,
    Quantity: Number(item.quantity),
    Reorder: Number(item.reorder),
    UnitCost: Number(item.unitCost)
  })));
}

main()
  .catch(error => {
    console.error("Inventory seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });