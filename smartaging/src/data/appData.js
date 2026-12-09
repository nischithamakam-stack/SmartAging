export const ALERT_MINS = 5;

export const START_DB = {
  users: [
    { id: 's1', role: 'senior', name: 'Asha', login: '9000000001', secret: '1234', linkCode: '482913' },
    { id: 'c1', role: 'caregiver', name: 'Rahul', login: 'rahul@example.com', secret: 'Demo@1234', relation: 'Son', seniorId: 's1' }
  ],
  reminders: [
    { id: 1, seniorId: 's1', name: 'Blood pressure tablet', time: '08:00' },
    { id: 2, seniorId: 's1', name: 'Diabetes tablet', time: '13:00' },
    { id: 3, seniorId: 's1', name: 'Evening vitamin', time: '20:00' }
  ],
  alerts: [],
  checkins: []
};

export const FEATURES = [
  ['🆘', 'One-touch SOS', "Sends an alert with the senior's location to family with a 5-second countdown."],
  ['💊', 'Medicine reminders', 'Reminders are spoken aloud. Missed ones alert the caregiver.'],
  ['🎤', 'Voice help', 'Read Aloud and Speak buttons on every page.'],
  ['📷', 'Prescription scan', 'Take a photo of a prescription and add the medicine easily.'],
  ['📹', 'Video call', 'One touch starts a private video room for family or doctors.'],
  ['😊', 'Daily check-in', 'Seniors tap how they feel; caregivers see updates and unwell alerts.'],
  ['🔠', 'Easy to see', 'Big buttons, A+ text sizing, and high-contrast mode.'],
  ['👨‍👩‍👧', 'Private family link', 'Each senior gets a private code so caregivers only see their linked senior.']
];

export const PILL = { done: ['ok', '✔ Done'], later: ['', 'Later'], due: ['warn', '⏰ Due now'], missed: ['crit', 'Missed'] };
export const MOODS = { well: '😊 Feeling well', soso: '😐 So-so', unwell: '😟 Not well' };

export const SENIOR_TABS = [
  ['home', '🏠 Home', 'home'],
  ['meds', '💊 Medicines', 'medicines tablets'],
  ['talk', '💬 Talk', 'talk'],
  ['scan', '📷 Scan', 'scan prescription'],
  ['me', '👤 Me', 'profile']
];

export const CG_TABS = [
  ['overview', '🏠 Overview', 'overview home'],
  ['alerts', '🔔 Alerts', 'alerts'],
  ['meds', '💊 Medicines', 'medicines tablets'],
  ['mood', '😊 Wellbeing', 'wellbeing mood']
];

const mem = {};
export function readStore(store, key) {
  try { return store.getItem(key); } catch { return mem[key] || null; }
}
export function writeStore(store, key, val) {
  try { store.setItem(key, val); } catch { mem[key] = val; }
}
export function removeStore(store, key) {
  try { store.removeItem(key); } catch { delete mem[key]; }
}
export function loadJson(key, fallback) {
  try { return JSON.parse(readStore(localStorage, key)) || fallback; } catch { return fallback; }
}

export const today = () => new Date().toLocaleDateString('en-CA');
export const toMin = (t) => { const [h, m] = t.split(':'); return Number(h) * 60 + Number(m); };
export const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
export const to12h = (t) => {
  const [h, m] = t.split(':');
  const n = Number(h);
  return `${n % 12 || 12}:${m}${n >= 12 ? ' PM' : ' AM'}`;
};
export const medStatus = (r) =>
  r.doneOn === today() ? 'done' : nowMin() < toMin(r.time) ? 'later' : nowMin() < toMin(r.time) + ALERT_MINS ? 'due' : 'missed';

export const makeCode = (users) => {
  let c;
  do { c = String(Math.floor(100000 + Math.random() * 900000)); } while (users.some((u) => u.linkCode === c));
  return c;
};
