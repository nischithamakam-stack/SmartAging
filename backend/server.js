import 'dotenv/config';
import http from 'node:http';
import { ObjectId } from 'mongodb';
import bcrypt from 'bcryptjs';
import { connectDb } from './db.js';

const sendJson = (res, status, data) => {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(JSON.stringify(data));
};

const readBody = (req) =>
  new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) reject(new Error('Payload too large'));
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });

const toObjectId = (id) => {
  try {
    return new ObjectId(String(id));
  } catch {
    return null;
  }
};

const sanitizeUser = (u) => {
  if (!u) return null;
  const { secret, ...safe } = u;
  return { ...safe, id: String(u._id) };
};

const formatDoc = (doc) => ({ ...doc, id: String(doc._id) });

async function generateLinkCode(usersCol) {
  let code;
  do {
    code = String(Math.floor(100000 + Math.random() * 900000));
  } while (await usersCol.findOne({ linkCode: code }, { projection: { _id: 1 } }));
  return code;
}

const db = await connectDb();
const usersCol = db.collection('users');
const remindersCol = db.collection('reminders');
const alertsCol = db.collection('alerts');
const checkinsCol = db.collection('checkins');

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    return res.end();
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;
  const method = req.method;

  try {
    // ----- AUTH -----
    if (method === 'POST' && pathname === '/api/auth/login') {
      const { role, ident, secret } = await readBody(req);
      const cleanIdent = String(ident || '').replace(/\s/g, '').toLowerCase();
      const user = await usersCol.findOne({ role, login: cleanIdent });
      if (!user) return sendJson(res, 401, { error: 'Wrong details. Please try again.' });

      const valid = await bcrypt.compare(String(secret || ''), user.secret);
      if (!valid) return sendJson(res, 401, { error: 'Wrong details. Please try again.' });

      return sendJson(res, 200, { user: sanitizeUser(user) });
    }

    if (method === 'POST' && pathname === '/api/auth/register') {
      const { role, name, ident, secret, relation, code } = await readBody(req);
      const cleanIdent = String(ident || '').replace(/\s/g, '').toLowerCase();

      const exists = await usersCol.findOne({ login: cleanIdent }, { projection: { _id: 1 } });
      if (exists) {
        return sendJson(res, 409, {
          error: `This ${role === 'senior' ? 'phone number' : 'email'} already has an account. Please sign in.`
        });
      }

      const doc = {
        role,
        name: String(name || '').trim(),
        login: cleanIdent,
        secret: await bcrypt.hash(String(secret || ''), 10),
        createdAt: new Date()
      };

      if (role === 'senior') {
        doc.linkCode = await generateLinkCode(usersCol);
      } else {
        const senior = await usersCol.findOne({ role: 'senior', linkCode: String(code || '').trim() });
        if (!senior) {
          return sendJson(res, 400, {
            error: 'That family link code was not found. Ask the senior to check the Me page.'
          });
        }
        doc.relation = relation || 'Son';
        doc.seniorId = senior._id;
      }

      const inserted = await usersCol.insertOne(doc);
      const created = await usersCol.findOne({ _id: inserted.insertedId });
      return sendJson(res, 201, { user: sanitizeUser(created) });
    }

    if (method === 'GET' && pathname.startsWith('/api/auth/caregivers/')) {
      const seniorId = toObjectId(pathname.split('/').pop());
      if (!seniorId) return sendJson(res, 400, { error: 'Invalid seniorId' });
      const list = await usersCol.find({ seniorId }, { projection: { secret: 0 } }).toArray();
      return sendJson(res, 200, list.map(sanitizeUser));
    }

    if (method === 'GET' && pathname.startsWith('/api/auth/senior/')) {
      const seniorId = toObjectId(pathname.split('/').pop());
      if (!seniorId) return sendJson(res, 400, { error: 'Invalid seniorId' });
      const senior = await usersCol.findOne({ _id: seniorId }, { projection: { secret: 0 } });
      if (!senior) return sendJson(res, 404, { error: 'Senior not found' });
      return sendJson(res, 200, sanitizeUser(senior));
    }

    // ----- REMINDERS -----
    if (method === 'GET' && pathname === '/api/reminders') {
      const sid = url.searchParams.get('seniorId');
      const filter = sid ? { seniorId: toObjectId(sid) || sid } : {};
      const list = await remindersCol.find(filter).sort({ time: 1 }).toArray();
      return sendJson(res, 200, list.map(formatDoc));
    }

    if (method === 'POST' && pathname === '/api/reminders') {
      const { seniorId, name, time } = await readBody(req);
      const doc = {
        seniorId: toObjectId(seniorId) || seniorId,
        name: String(name || '').trim(),
        time,
        doneOn: '',
        spokenOn: '',
        alertedOn: '',
        createdAt: new Date()
      };
      const inserted = await remindersCol.insertOne(doc);
      return sendJson(res, 201, formatDoc({ ...doc, _id: inserted.insertedId }));
    }

    if (method === 'PATCH' && pathname.startsWith('/api/reminders/')) {
      const id = toObjectId(pathname.split('/').pop());
      if (!id) return sendJson(res, 400, { error: 'Invalid id' });
      const patch = await readBody(req);
      const updated = await remindersCol.findOneAndUpdate(
        { _id: id },
        { $set: patch },
        { returnDocument: 'after' }
      );
      if (!updated) return sendJson(res, 404, { error: 'Reminder not found' });
      return sendJson(res, 200, formatDoc(updated));
    }

    if (method === 'DELETE' && pathname.startsWith('/api/reminders/')) {
      const id = toObjectId(pathname.split('/').pop());
      if (!id) return sendJson(res, 400, { error: 'Invalid id' });
      await remindersCol.deleteOne({ _id: id });
      return sendJson(res, 200, { deleted: true });
    }

    // ----- ALERTS -----
    if (method === 'GET' && pathname === '/api/alerts') {
      const sid = url.searchParams.get('seniorId');
      const filter = sid ? { seniorId: toObjectId(sid) || sid } : {};
      const list = await alertsCol.find(filter).sort({ createdAt: -1 }).toArray();
      return sendJson(res, 200, list.map(formatDoc));
    }

    if (method === 'POST' && pathname === '/api/alerts') {
      const { seniorId, type, text, link = '', linkText = '' } = await readBody(req);
      const doc = {
        seniorId: toObjectId(seniorId) || seniorId,
        type,
        text,
        link,
        linkText,
        time: new Date().toLocaleString(),
        ackBy: '',
        createdAt: new Date()
      };
      const inserted = await alertsCol.insertOne(doc);
      return sendJson(res, 201, formatDoc({ ...doc, _id: inserted.insertedId }));
    }

    if (method === 'PATCH' && pathname.endsWith('/ack') && pathname.startsWith('/api/alerts/')) {
      const parts = pathname.split('/');
      const id = toObjectId(parts[parts.length - 2]);
      if (!id) return sendJson(res, 400, { error: 'Invalid id' });
      const { ackBy } = await readBody(req);
      const updated = await alertsCol.findOneAndUpdate(
        { _id: id },
        { $set: { ackBy: ackBy || 'Caregiver' } },
        { returnDocument: 'after' }
      );
      if (!updated) return sendJson(res, 404, { error: 'Alert not found' });
      return sendJson(res, 200, formatDoc(updated));
    }

    // ----- CHECK-INS -----
    if (method === 'GET' && pathname === '/api/checkins') {
      const sid = url.searchParams.get('seniorId');
      const filter = sid ? { seniorId: toObjectId(sid) || sid } : {};
      const list = await checkinsCol.find(filter).sort({ createdAt: -1 }).limit(30).toArray();
      return sendJson(res, 200, list.map(formatDoc));
    }

    if (method === 'POST' && pathname === '/api/checkins') {
      const { seniorId, mood } = await readBody(req);
      const sid = toObjectId(seniorId) || seniorId;
      const doc = {
        seniorId: sid,
        mood,
        time: new Date().toLocaleString(),
        createdAt: new Date()
      };
      const inserted = await checkinsCol.insertOne(doc);

      if (mood === 'unwell') {
        const senior = await usersCol.findOne({ _id: sid });
        await alertsCol.insertOne({
          seniorId: sid,
          type: 'unwell',
          text: `${senior?.name || 'Senior'} is not feeling well.`,
          link: '',
          linkText: '',
          time: new Date().toLocaleString(),
          ackBy: '',
          createdAt: new Date()
        });
      }

      return sendJson(res, 201, formatDoc({ ...doc, _id: inserted.insertedId }));
    }

    return sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    return sendJson(res, 500, { error: err.message || 'Server error' });
  }
});

const PORT = Number(process.env.PORT || 5000);
server.listen(PORT, () => {
  console.log(`SmartAging Node + MongoDB server running at http://localhost:${PORT}`);
});