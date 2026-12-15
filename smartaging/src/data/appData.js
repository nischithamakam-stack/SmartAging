export const ALERT_MINS = 15;

export const FEATURES = [
  ['🆘', 'One-touch SOS', "Sends an alert with the senior's location to family with a 5-second countdown."],
  ['💊', 'Medicine reminders', 'Reminders are spoken aloud. Missed ones alert the caregiver.'],
  ['🩺', 'Doctor appointments', 'Caregivers schedule visits and seniors see upcoming doctor details clearly.'],
  ['🎤', 'Voice help', 'Read Aloud and Speak buttons on every page.'],
  ['📷', 'Prescription scan', 'Take a photo of a prescription and add the medicine easily.'],
  ['📹', 'Video call', 'One touch starts a private video room for family or doctors.'],
  ['😊', 'Daily check-in', 'Seniors tap how they feel; caregivers see updates and unwell alerts.'],
  ['🔒', 'Private family link', 'Each senior gets a private code so caregivers only see their linked senior.']
];

export const SENIOR_TABS = [
  ['home', '🏠 Home', 'home main'],
  ['meds', '💊 Meds', 'meds medicine'],
  ['doctor', '🩺 Doctor', 'doctor appointment'],
  ['talk', '🗣 Talk', 'talk ask'],
  ['scan', '📷 Scan', 'scan camera'],
  ['me', '👤 Me', 'me code']
];

export const CG_TABS = [
  ['overview', '📊 Overview', 'overview'],
  ['alerts', '🚨 Alerts', 'alerts'],
  ['meds', '💊 Medicines', 'meds medicine'],
  ['doctor', '🩺 Doctor', 'doctor appointment'],
  ['mood', '😊 Wellbeing', 'wellbeing']
];

export const MOODS = { well: '😊 Good', soso: '😐 Okay', unwell: '😟 Not well' };
export const PILL = { done: ['ok', '✔ Taken'], due: ['warn', '⏰ Due'], missed: ['crit', '❗ Missed'], later: ['', 'Upcoming'] };

export const today = () => new Date().toISOString().slice(0, 10);
export const toMin = (hhmm) => {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return h * 60 + m;
};
export const nowMin = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};
export const to12h = (hhmm) => {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};
export const formatDate = (isoDate) => {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00`);
  return Number.isNaN(d.getTime())
    ? isoDate
    : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
};
export const medStatus = (r) =>
  r.doneOn === today() ? 'done' : nowMin() < toMin(r.time) ? 'later' : nowMin() - toMin(r.time) < ALERT_MINS ? 'due' : 'missed';

export const readStore = (s, k) => { try { return s.getItem(k); } catch { return null; } };
export const writeStore = (s, k, v) => { try { s.setItem(k, v); } catch {} };
export const removeStore = (s, k) => { try { s.removeItem(k); } catch {} };
export const loadJson = (k, fb) => {
  try {
    const raw = readStore(localStorage, k);
    return raw ? JSON.parse(raw) : fb;
  } catch {
    return fb;
  }
};