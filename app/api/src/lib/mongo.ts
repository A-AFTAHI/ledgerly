import { MongoClient } from 'mongodb';

const url =
  process.env.MONGO_URL ||
  'mongodb://ledgerly:mongo_dev_pw@mongodb:27017/ledgerly?authSource=admin';

export const mongo = new MongoClient(url);

export async function connectMongo(): Promise<void> {
  await mongo.connect();
}
