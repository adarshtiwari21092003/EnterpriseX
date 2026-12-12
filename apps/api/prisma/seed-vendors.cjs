const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const vendors = [
  {
    id: "v-1001",
    code: "V-1001",
    name: "Northstar Components",
    category: "Electronics",
    email: "ops@northstar.example",
    status: "ACTIVE",
    rating: 4.8,
    spend: 128400
  },
  {
    id: "v-1002",
    code: "V-1002",
    name: "Apex Office Supply",
    category: "Office",
    email: "hello@apex.example",
    status: "ACTIVE",
    rating: 4.6,
    spend: 76200
  },
  {
    id: "v-1003",
    code: "V-1003",
    name: "BluePeak Logistics",
    category: "Logistics",
    email: "team@bluepeak.example",
    status: "ACTIVE",
    rating: 4.7,
    spend: 51900
  },
  {
    id: "v-1004",
    code: "V-1004",
    name: "Vertex Industrial",
    category: "Manufacturing",
    email: "sales@vertex.example",
    status: "REVIEW",
    rating: 4.2,
    spend: 33800
  }
];

async function main() {
  for (const vendor of vendors) {
    const { code, ...data } = vendor;

    await prisma.vendor.upsert({
      where: { code },
      update: data,
      create: { ...data, code }
    });

    console.log(`Seeded: ${vendor.name}`);
  }

  const saved = await prisma.vendor.findMany({
    orderBy: { code: "asc" }
  });

  console.log("\nDATABASE VENDORS:");
  console.log(JSON.stringify(saved, null, 2));
}

main()
  .catch((error) => {
    console.error("VENDOR_SEED_ERROR", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
