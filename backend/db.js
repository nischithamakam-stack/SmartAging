import { MongoClient } from 'mongodb';

const client = new MongoClient(process.env.MONGO_URI);
let db;

export async function connectDb() {
  if (db) return db;
  await client.connect();
  db = client.db(process.env.DB_NAME || 'smartaging');

  await db.collection('users').createIndex({ login: 1 }, { unique: true });
  await db.collection('users').createIndex({ linkCode: 1 }, { unique: true, sparse: true });
  await db.collection('appointments').createIndex({ seniorId: 1, date: 1, time: 1 });

  return db;
}