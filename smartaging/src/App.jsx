import { useEffect, useRef, useState } from 'react';
import './index.css';
import './App.css';
import {
  ALERT_MINS, START_DB, loadJson, makeCode, nowMin, readStore,
  removeStore, to12h, toMin, today, writeStore
} from './data/appData';
import { listen, readAloud, speak, stopSpeech } from './utils/voice';
import TopBar from './components/TopBar';
import AuthSection from './components/AuthSection';
import SeniorSection from './components/SeniorSection';
import CaregiverSection from './components/CaregiverSection';
import SosPopups from './components/SosPopups';

export default function App() {
  const [db, setDb] = useState(() => loadJson('sa.db2', START_DB));
  const [prefs, setPrefs] = useState(() => loadJson('sa.prefs', { size: 100, contrast: false }));
  const [userId, setUserId] = useState(() => readStore(sessionStorage, 'sa.user') || null);
  const [ui, setUi] = useState({
    page: 'home', role: null, mode: 'login', error: '', form: {},
    tab: 'home', countdown: null, sent: null, reply: '', scan: null
  });
  const [toast, setToast] = useState('');
  const [reading, setReading] = useState(false);
  const toastTimer = useRef(null);

  const user = db.users.find((u) => u.id === userId) || null;

  const notify = (msg) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 3000);
  };

  const say = (text) => speak(text, notify, setReading);

  useEffect(() => { writeStore(localStorage, 'sa.db2', JSON.stringify(db)); }, [db]);

  useEffect(() => {
    document.documentElement.style.fontSize = `${prefs.size}%`;
    document.documentElement.dataset.contrast = prefs.contrast ? 'high' : '';
    writeStore(localStorage, 'sa.prefs', JSON.stringify(prefs));
  }, [prefs]);

  useEffect(() => { window.scrollTo(0, 0); }, [userId, ui.page, ui.role, ui.mode, ui.tab]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== 'sa.db2' || !e.newValue) return;
      const next = JSON.parse(e.newValue);
      setDb((prev) => {
        if (
          user?.role === 'caregiver' &&
          next.alerts.length > prev.alerts.length &&
          next.alerts[0]?.type === 'sos' &&
          next.alerts[0]?.seniorId === user.seniorId
        ) {
          say(`S O S alert. ${next.alerts[0].text}`);
        }
        return next;
      });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [user]);

  useEffect(() => {
    if (!user || user.role !== 'senior') return;
    const check = () => {
      const n = nowMin(), d = today();
      let changed = false;
      const newAlerts = [];
      const reminders = db.reminders.map((r) => {
        if (r.seniorId !== user.id || r.doneOn === d) return r;
        const due = toMin(r.time);
        let item = r;
        if (n >= due && n < due + ALERT_MINS && r.spokenOn !== d) {
          item = { ...item, spokenOn: d }; changed = true;
          say(`Time to take your ${r.name}`);
        }
        if (n >= due + ALERT_MINS && r.alertedOn !== d) {
          item = { ...item, alertedOn: d }; changed = true;
          newAlerts.push({
            id: Date.now() + Math.random(),
            seniorId: user.id,
            type: 'missed',
            text: `${user.name} has not taken ${r.name} (due ${to12h(r.time)}).`,
            link: '', linkText: '', time: new Date().toLocaleString(), ackBy: ''
          });
        }
        return item;
      });
      if (changed) setDb((prev) => ({ ...prev, reminders, alerts: [...newAlerts, ...prev.alerts] }));
    };
    check();
    const id = window.setInterval(check, 15000);
    return () => window.clearInterval(id);
  }, [user, db.reminders]);

  const sendSOS = () => {
    if (!user) return;
    setUi((p) => ({ ...p, countdown: null, sent: { wait: true } }));
    const done = (coords) => {
      const map = coords ? `https://www.google.com/maps?q=${coords.latitude},${coords.longitude}` : '';
      setDb((p) => ({
        ...p,
        alerts: [{
          id: Date.now(), seniorId: user.id, type: 'sos',
          text: `${user.name} needs help!`, link: map,
          linkText: map ? '📍 Open map' : '', time: new Date().toLocaleString(), ackBy: ''
        }, ...p.alerts]
      }));
      setUi((p) => ({ ...p, sent: { map } }));
      say('Your family has been alerted.');
    };
    if (!navigator.geolocation) return done(null);
    navigator.geolocation.getCurrentPosition((pos) => done(pos.coords), () => done(null), { timeout: 10000 });
  };

  useEffect(() => {
    if (ui.countdown === null) return;
    const id = window.setInterval(() => {
      setUi((p) => {
        if (p.countdown === null) return p;
        if (p.countdown <= 1) { window.clearInterval(id); sendSOS(); return { ...p, countdown: null }; }
        return { ...p, countdown: p.countdown - 1 };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [ui.countdown]);

  const signIn = (u) => {
    writeStore(sessionStorage, 'sa.user', u.id);
    setUserId(u.id);
    setUi((p) => ({ ...p, error: '', form: {}, tab: u.role === 'senior' ? 'home' : 'overview' }));
    say(`Welcome ${u.name}`);
    notify(`Signed in as ${u.name}`);
  };

  const onAuth = (e) => {
    e.preventDefault();
    const d = ui.form;
    const ident = (d.ident || '').replace(/\s/g, '').toLowerCase();
    const setErr = (error) => setUi((p) => ({ ...p, error }));

    if (ui.mode === 'login') {
      const found = db.users.find((x) => x.role === ui.role && x.login === ident && x.secret === d.secret);
      return found ? signIn(found) : setErr('Wrong details. Please try again.');
    }

    const senior = ui.role === 'senior';
    if (db.users.some((u) => u.login === ident)) return setErr(`This ${senior ? 'phone number' : 'email'} already has an account.`);
    if (senior) {
      if (!/^\d{10}$/.test(ident)) return setErr('Please enter a 10-digit phone number.');
      if (!/^\d{4}$/.test(d.secret || '')) return setErr('The PIN must be 4 digits.');
    } else {
      if (!/^\S+@\S+\.\S+$/.test(ident)) return setErr('Please enter a valid email.');
      if ((d.secret || '').length < 8 || !/[a-zA-Z]/.test(d.secret) || !/\d/.test(d.secret)) return setErr('Password needs 8+ chars with letters and numbers.');
    }
    if (d.secret !== d.secret2) return setErr('The two entries do not match.');

    const person = { id: `u${Date.now()}`, role: ui.role, name: (d.name || '').trim(), login: ident, secret: d.secret };
    if (senior) {
      person.linkCode = makeCode(db.users);
    } else {
      const s = db.users.find((u) => u.role === 'senior' && u.linkCode === (d.code || '').trim());
      if (!s) return setErr('Family link code not found.');
      person.relation = d.relation || 'Son';
      person.seniorId = s.id;
    }
    setDb((p) => ({ ...p, users: [...p.users, person] }));
    signIn(person);
  };

  const logout = () => {
    removeStore(sessionStorage, 'sa.user');
    setUserId(null);
    stopSpeech(setReading);
    setUi({ page: 'home', role: null, mode: 'login', error: '', form: {}, tab: 'home', countdown: null, sent: null, reply: '', scan: null });
  };

  const addMed = (seniorId, name, time) => {
    setDb((p) => ({ ...p, reminders: [...p.reminders, { id: Date.now(), seniorId, name, time }] }));
    notify('Added');
  };

  const pushAlert = (seniorId, type, text, link = '', linkText = '') =>
    setDb((p) => ({
      ...p,
      alerts: [{ id: Date.now(), seniorId, type, text, link, linkText, time: new Date().toLocaleString(), ackBy: '' }, ...p.alerts]
    }));

  const pushMood = (seniorId, mood) => {
    setDb((p) => ({ ...p, checkins: [{ seniorId, mood, time: new Date().toLocaleString() }, ...p.checkins] }));
    if (mood === 'unwell') pushAlert(seniorId, 'unwell', `${user.name} is not feeling well.`);
    notify('Thank you!');
  };

  const scanFile = async (file) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setUi((p) => ({ ...p, scan: { url, stage: 'reading', text: '' } }));
    try {
      if (!window.Tesseract) {
        await new Promise((ok, fail) => {
          const s = document.createElement('script');
          s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
          s.onload = ok; s.onerror = fail; document.head.appendChild(s);
        });
      }
      const res = await window.Tesseract.recognize(file, 'eng');
      setUi((p) => ({ ...p, scan: { ...p.scan, text: res.data.text.trim(), stage: 'done' } }));
    } catch {
      setUi((p) => ({ ...p, scan: { ...p.scan, stage: 'error' } }));
    }
  };

  return (
    <>
      <TopBar
        reading={reading}
        onReadAloud={() => readAloud(reading, setReading, notify)}
        onListen={() => listen(notify, say)}
        onSmaller={() => setPrefs((p) => ({ ...p, size: Math.max(80, p.size - 10) }))}
        onBigger={() => setPrefs((p) => ({ ...p, size: Math.min(160, p.size + 10) }))}
        onContrast={() => setPrefs((p) => ({ ...p, contrast: !p.contrast }))}
      />

      <main>
        {!user ? (
          <AuthSection ui={ui} setUi={setUi} onAuth={onAuth} />
        ) : user.role === 'senior' ? (
          <SeniorSection
            user={user} db={db} setDb={setDb} ui={ui} setUi={setUi} logout={logout}
            onStartSos={() => { say('Sending S O S in five seconds. Press cancel to stop.'); setUi((p) => ({ ...p, countdown: 5 })); }}
            onPushMood={pushMood} onPushAlert={pushAlert} onAddMed={addMed}
            onScanFile={scanFile} onSpeak={say} onStopSpeech={() => stopSpeech(setReading)} notify={notify}
          />
        ) : (
          <CaregiverSection
            user={user} db={db} setDb={setDb} ui={ui} setUi={setUi} logout={logout}
            onAddMed={addMed} notify={notify}
          />
        )}
      </main>

      <SosPopups
        countdown={ui.countdown}
        sent={ui.sent}
        toast={toast}
        onSendSos={sendSOS}
        onCancelSos={() => { stopSpeech(setReading); setUi((p) => ({ ...p, countdown: null })); }}
        onCloseSent={() => setUi((p) => ({ ...p, sent: null }))}
      />
    </>
  );
}