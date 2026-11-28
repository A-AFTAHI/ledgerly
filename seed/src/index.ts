import { PrismaClient } from '@prisma/client';
import { MongoClient } from 'mongodb';

const prisma = new PrismaClient();
const mongoUrl =
  process.env.MONGO_URL ||
  'mongodb://ledgerly:mongo_dev_pw@mongodb:27017/ledgerly?authSource=admin';

async function main(): Promise<void> {
  const orgCount = await prisma.organization.count();
  if (orgCount === 0) {
    await prisma.organization.create({ data: { name: 'Acme Inc' } });
    console.log('seed: created placeholder organization');
  } else {
    console.log(`seed: ${orgCount} organization(s) already present, skipping Postgres seed`);
  }

  const mongo = new MongoClient(mongoUrl);
  await mongo.connect();
  await mongo
    .db()
    .collection('activity_logs')
    .updateOne(
      { marker: 'seed' },
      { $set: { marker: 'seed', seededAt: new Date() } },
      { upsert: true }
    );
  await mongo.close();
  console.log('seed: done');
}

main()
  .then(() => prisma.$disconnect())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('seed failed:', err);
    process.exit(1);
  });
