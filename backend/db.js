import { MongoClient } from 'mongodb';
import bcrypt from 'bcryptjs';

const client = new MongoClient(process.env.MONGO_URI);
let db;

export async function connectDb() {
  if (db) return db;
  await client.connect();
  db = client.db(process.env.DB_NAME || 'smartaging');

  await db.collection('users').createIndex({ login: 1 }, { unique: true });
  await db.collection('users').createIndex({ linkCode: 1 }, { unique: true, sparse: true });

  await seedDemoData(db);
  return db;
}

async function seedDemoData(database) {
  const usersCol = database.collection('users');
  const count = await usersCol.countDocuments();
  if (count > 0) return;

  const seniorRes = await usersCol.insertOne({
    role: 'senior',
    name: 'Asha',
    login: '9000000001',
    secret: await bcrypt.hash('1234', 10),
    linkCode: '482913',
    createdAt: new Date()
  });

  await usersCol.insertOne({
    role: 'caregiver',
    name: 'Rahul',
    login: 'rahul@example.com',
    secret: await bcrypt.hash('Demo@1234', 10),
    relation: 'Son',
    seniorId: seniorRes.insertedId,
    createdAt: new Date()
  });

  await database.collection('reminders').insertMany([
    { seniorId: seniorRes.insertedId, name: 'Blood pressure tablet', time: '08:00', doneOn: '', spokenOn: '', alertedOn: '', createdAt: new Date() },
    { seniorId: seniorRes.insertedId, name: 'Diabetes tablet', time: '13:00', doneOn: '', spokenOn: '', alertedOn: '', createdAt: new Date() },
    { seniorId: seniorRes.insertedId, name: 'Evening vitamin', time: '20:00', doneOn: '', spokenOn: '', alertedOn: '', createdAt: new Date() }
  ]);

  console.log('Seeded demo Senior (9000000001 / 1234) and Caregiver (rahul@example.com / Demo@1234)');
}