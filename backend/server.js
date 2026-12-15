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
  if (!id) return null;
  const s = String(id).trim();
  if (/^[0-9a-fA-F]{24}$/.test(s)) {
    return new ObjectId(s);
  }
  return null;
};

const idFilter = (id) => {
  const oid = toObjectId(id);
  return oid ? { $or: [{ _id: oid }, { _id: String(id) }] } : { _id: String(id) };
};

const seniorFilter = (sid) => {
  if (!sid) return {};
  const oid = toObjectId(sid);
  return oid ? { $or: [{ seniorId: oid }, { seniorId: String(sid) }] } : { seniorId: String(sid) };
};

const sanitizeUser = (u) => {
  if (!u) return null;
  const { secret, ...safe } = u;
  return {
    ...safe,
    id: String(u._id),
    seniorId: u.seniorId ? String(u.seniorId) : null
  };
};

const formatDoc = (doc) => ({
  ...doc,
  id: String(doc._id),
  seniorId: doc.seniorId ? String(doc.seniorId) : doc.seniorId
});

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
const appointmentsCol = db.collection('appointments');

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
      const sid = pathname.split('/').pop();
      const list = await usersCol.find(seniorFilter(sid), { projection: { secret: 0 } }).toArray();
      return sendJson(res, 200, list.map(sanitizeUser));
    }

    if (method === 'GET' && pathname.startsWith('/api/auth/senior/')) {
      const sid = pathname.split('/').pop();
      const senior = await usersCol.findOne(idFilter(sid), { projection: { secret: 0 } });
      if (!senior) return sendJson(res, 404, { error: 'Senior not found' });
      return sendJson(res, 200, sanitizeUser(senior));
    }

    // ----- REMINDERS -----
    if (method === 'GET' && pathname === '/api/reminders') {
      const sid = url.searchParams.get('seniorId');
      const list = await remindersCol.find(seniorFilter(sid)).sort({ time: 1 }).toArray();
      return sendJson(res, 200, list.map(formatDoc));
    }

    if (method === 'POST' && pathname === '/api/reminders') {
      const { seniorId, name, time } = await readBody(req);
      const doc = {
        seniorId: toObjectId(seniorId) || String(seniorId),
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
      const id = pathname.split('/').pop();
      const patch = await readBody(req);
      delete patch._id;
      delete patch.id;

      const filter = idFilter(id);
      const result = await remindersCol.updateOne(filter, { $set: patch });
      if (result.matchedCount === 0) return sendJson(res, 404, { error: 'Reminder not found' });

      const updated = await remindersCol.findOne(filter);
      return sendJson(res, 200, formatDoc(updated));
    }

    if (method === 'DELETE' && pathname.startsWith('/api/reminders/')) {
      const id = pathname.split('/').pop();
      const result = await remindersCol.deleteOne(idFilter(id));
      if (result.deletedCount === 0) return sendJson(res, 404, { error: 'Reminder not found' });
      return sendJson(res, 200, { deleted: true, id });
    }

    // ----- DOCTOR APPOINTMENTS -----
    if (method === 'GET' && pathname === '/api/appointments') {
      const sid = url.searchParams.get('seniorId');
      const list = await appointmentsCol.find(seniorFilter(sid)).sort({ date: 1, time: 1 }).toArray();
      return sendJson(res, 200, list.map(formatDoc));
    }

    if (method === 'POST' && pathname === '/api/appointments') {
      const { seniorId, doctor, specialty = '', clinic = '', date, time, notes = '' } = await readBody(req);
      const doc = {
        seniorId: toObjectId(seniorId) || String(seniorId),
        doctor: String(doctor || '').trim(),
        specialty: String(specialty || '').trim(),
        clinic: String(clinic || '').trim(),
        date: String(date || '').trim(),
        time: String(time || '').trim(),
        notes: String(notes || '').trim(),
        createdAt: new Date()
      };
      const inserted = await appointmentsCol.insertOne(doc);
      return sendJson(res, 201, formatDoc({ ...doc, _id: inserted.insertedId }));
    }

    if (method === 'DELETE' && pathname.startsWith('/api/appointments/')) {
      const id = pathname.split('/').pop();
      const result = await appointmentsCol.deleteOne(idFilter(id));
      if (result.deletedCount === 0) return sendJson(res, 404, { error: 'Appointment not found' });
      return sendJson(res, 200, { deleted: true, id });
    }

    // ----- ALERTS -----
    if (method === 'GET' && pathname === '/api/alerts') {
      const sid = url.searchParams.get('seniorId');
      const list = await alertsCol.find(seniorFilter(sid)).sort({ createdAt: -1 }).toArray();
      return sendJson(res, 200, list.map(formatDoc));
    }

    if (method === 'POST' && pathname === '/api/alerts') {
      const { seniorId, type, text, link = '', linkText = '' } = await readBody(req);
      const doc = {
        seniorId: toObjectId(seniorId) || String(seniorId),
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
      const id = parts[parts.length - 2];
      const { ackBy } = await readBody(req);

      const filter = idFilter(id);
      const result = await alertsCol.updateOne(filter, { $set: { ackBy: ackBy || 'Caregiver' } });
      if (result.matchedCount === 0) return sendJson(res, 404, { error: 'Alert not found' });

      const updated = await alertsCol.findOne(filter);
      return sendJson(res, 200, formatDoc(updated));
    }

    // ----- CHECK-INS -----
    if (method === 'GET' && pathname === '/api/checkins') {
      const sid = url.searchParams.get('seniorId');
      const list = await checkinsCol.find(seniorFilter(sid)).sort({ createdAt: -1 }).limit(30).toArray();
      return sendJson(res, 200, list.map(formatDoc));
    }

    if (method === 'POST' && pathname === '/api/checkins') {
      const { seniorId, mood } = await readBody(req);
      const sid = toObjectId(seniorId) || String(seniorId);
      const doc = {
        seniorId: sid,
        mood,
        time: new Date().toLocaleString(),
        createdAt: new Date()
      };
      const inserted = await checkinsCol.insertOne(doc);

      if (mood === 'unwell') {
        const senior = await usersCol.findOne(idFilter(seniorId));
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
server.listen(PORT, '0.0.0.0', () => {
  console.log(`SmartAging Node + MongoDB server running at http://localhost:${PORT}`);
});