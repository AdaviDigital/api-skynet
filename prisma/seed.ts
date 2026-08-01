import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const pricing: { serviceSlug: string; providerName: string; retailPrice: number; resellerPrice: number }[] = [
  // Data (SME 1GB reference price per network — real catalog would have many plans)
  { serviceSlug: "data", providerName: "MTN", retailPrice: 350, resellerPrice: 320 },
  { serviceSlug: "data", providerName: "Airtel", retailPrice: 340, resellerPrice: 310 },
  { serviceSlug: "data", providerName: "Glo", retailPrice: 300, resellerPrice: 270 },
  { serviceSlug: "data", providerName: "9mobile", retailPrice: 320, resellerPrice: 290 },
  // Airtime — discount expressed as % of face value credited as fee, kept simple as face value here
  { serviceSlug: "airtime", providerName: "MTN", retailPrice: 100, resellerPrice: 97 },
  { serviceSlug: "airtime", providerName: "Airtel", retailPrice: 100, resellerPrice: 97 },
  { serviceSlug: "airtime", providerName: "Glo", retailPrice: 100, resellerPrice: 96 },
  { serviceSlug: "airtime", providerName: "9mobile", retailPrice: 100, resellerPrice: 97 },
  // Cable TV (reference package price)
  { serviceSlug: "cable-tv", providerName: "DStv Compact", retailPrice: 19000, resellerPrice: 18700 },
  { serviceSlug: "cable-tv", providerName: "GOtv Max", retailPrice: 6300, resellerPrice: 6100 },
  { serviceSlug: "cable-tv", providerName: "Startimes Basic", retailPrice: 3700, resellerPrice: 3500 },
];

async function main() {
  for (const item of pricing) {
    await prisma.servicePricing.upsert({
      where: { serviceSlug_providerName: { serviceSlug: item.serviceSlug, providerName: item.providerName } },
      update: { retailPrice: item.retailPrice, resellerPrice: item.resellerPrice },
      create: item,
    });
  }
  // eslint-disable-next-line no-console
  console.log(`Seeded ${pricing.length} pricing rows.`);
}

main()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
