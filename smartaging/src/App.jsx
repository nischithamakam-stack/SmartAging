import { useEffect, useRef, useState } from 'react';
import './App.css';
import { api } from './api';
import {
  ALERT_MINS, loadJson, nowMin, removeStore, to12h, toMin, today, writeStore
} from './data/appData';
import { listen, readAloud, speak, stopSpeech } from './utils/voice';
import TopBar from './components/TopBar';
import AuthSection from './components/AuthSection';
import SeniorSection from './components/SeniorSection';
import CaregiverSection from './components/CaregiverSection';
import SosPopups from './components/SosPopups';

export default function App() {
  const [db, setDb] = useState({
    users: [],
    reminders: [],
    appointments: [],
    alerts: [],
    checkins: []
  });
  const [prefs, setPrefs] = useState(() => loadJson('sa.prefs', { size: 100, contrast: false }));
  const [user, setUser] = useState(() => loadJson('sa.userObj', null));
  const [ui, setUi] = useState({
    page: 'home', role: null, mode: 'login', error: '', form: {},
    tab: 'home', countdown: null, sent: null, reply: '', scan: null
  });
  const [toast, setToast] = useState('');
  const [reading, setReading] = useState(false);
  const toastTimer = useRef(null);

  const notify = (msg) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 3000);
  };

  const say = (text) => speak(text, notify, setReading);

  const refreshSeniorData = async (currentUser = user) => {
    if (!currentUser) return;
    const sid = currentUser.role === 'senior' ? currentUser.id : currentUser.seniorId;
    if (!sid) return;

    try {
      const [reminders, appointments, alerts, checkins, caregivers, seniorDoc] = await Promise.all([
        api.getReminders(sid),
        api.getAppointments(sid),
        api.getAlerts(sid),
        api.getCheckins(sid),
        api.getCaregivers(sid),
        currentUser.role === 'caregiver' ? api.getSenior(sid) : Promise.resolve(currentUser)
      ]);

      const usersList = [
        ...(seniorDoc ? [seniorDoc] : []),
        ...caregivers
      ].filter((u, idx, arr) => arr.findIndex((x) => String(x.id) === String(u.id)) === idx);

      setDb({ users: usersList, reminders, appointments, alerts, checkins });
    } catch (err) {
      notify(err.message || 'Could not sync with server');
    }
  };

  useEffect(() => {
    document.documentElement.style.fontSize = `${prefs.size}%`;
    document.documentElement.dataset.contrast = prefs.contrast ? 'high' : '';
    writeStore(localStorage, 'sa.prefs', JSON.stringify(prefs));
  }, [prefs]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [user?.id, ui.page, ui.role, ui.mode, ui.tab]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const load = async () => {
      if (cancelled) return;
      await refreshSeniorData(user);
    };
    load();
    const pollId = window.setInterval(load, 6000);
    return () => {
      cancelled = true;
      window.clearInterval(pollId);
    };
  }, [user?.id, user?.role, user?.seniorId]);

  const prevTopAlertId = useRef(null);
  useEffect(() => {
    const top = db.alerts[0];
    if (!top) return;
    if (
      user?.role === 'caregiver' &&
      prevTopAlertId.current &&
      top.id !== prevTopAlertId.current &&
      top.type === 'sos' &&
      String(top.seniorId) === String(user.seniorId)
    ) {
      say(`S O S alert. ${top.text}`);
    }
    prevTopAlertId.current = top.id;
  }, [db.alerts, user]);

  useEffect(() => {
    if (!user || user.role !== 'senior') return;
    const check = async () => {
      const n = nowMin(), d = today();
      for (const r of db.reminders) {
        if (String(r.seniorId) !== String(user.id) || r.doneOn === d) continue;
        const due = toMin(r.time);

        if (n >= due && n < due + ALERT_MINS && r.spokenOn !== d) {
          say(`Time to take your ${r.name}`);
          try {
            const updated = await api.patchReminder(r.id, { spokenOn: d });
            setDb((prev) => ({
              ...prev,
              reminders: prev.reminders.map((x) => (String(x.id) === String(r.id) ? updated : x))
            }));
          } catch {}
        }

        if (n >= due + ALERT_MINS && r.alertedOn !== d) {
          try {
            const updated = await api.patchReminder(r.id, { alertedOn: d });
            const createdAlert = await api.addAlert({
              seniorId: user.id,
              type: 'missed',
              text: `${user.name} has not taken ${r.name} (due ${to12h(r.time)}).`,
              link: '',
              linkText: ''
            });
            setDb((prev) => ({
              ...prev,
              reminders: prev.reminders.map((x) => (String(x.id) === String(r.id) ? updated : x)),
              alerts: [createdAlert, ...prev.alerts]
            }));
          } catch {}
        }
      }
    };
    check();
    const id = window.setInterval(check, 15000);
    return () => window.clearInterval(id);
  }, [user, db.reminders]);

  const sendSOS = () => {
    if (!user) return;
    setUi((p) => ({ ...p, countdown: null, sent: { wait: true } }));
    const done = async (coords) => {
      const map = coords ? `https://www.google.com/maps?q=${coords.latitude},${coords.longitude}` : '';
      try {
        const createdAlert = await api.addAlert({
          seniorId: user.id,
          type: 'sos',
          text: `${user.name} needs help!`,
          link: map,
          linkText: map ? '📍 Open map' : ''
        });
        setDb((p) => ({ ...p, alerts: [createdAlert, ...p.alerts] }));
      } catch {
        notify('Could not save SOS alert to server');
      }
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
        if (p.countdown <= 1) {
          window.clearInterval(id);
          sendSOS();
          return { ...p, countdown: null };
        }
        return { ...p, countdown: p.countdown - 1 };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [ui.countdown]);

  const signIn = async (u) => {
    writeStore(localStorage, 'sa.userObj', JSON.stringify(u));
    removeStore(sessionStorage, 'sa.user');
    setUser(u);
    setUi((p) => ({ ...p, error: '', form: {}, tab: u.role === 'senior' ? 'home' : 'overview' }));
    await refreshSeniorData(u);
    say(`Welcome ${u.name}`);
    notify(`Signed in as ${u.name}`);
  };

  const onAuth = async (e) => {
    e.preventDefault();
    const d = ui.form;
    const ident = (d.ident || '').replace(/\s/g, '').toLowerCase();
    const setErr = (error) => setUi((p) => ({ ...p, error }));

    if (ui.mode === 'login') {
      try {
        const { user: found } = await api.login({
          role: ui.role,
          ident,
          secret: d.secret
        });
        return signIn(found);
      } catch (err) {
        return setErr(err.message || 'Wrong details. Please try again.');
      }
    }

    const senior = ui.role === 'senior';
    if (senior) {
      if (!/^\d{10}$/.test(ident)) return setErr('Please enter a 10-digit phone number.');
      if (!/^\d{4}$/.test(d.secret || '')) return setErr('The PIN must be 4 digits.');
    } else {
      if (!/^\S+@\S+\.\S+$/.test(ident)) return setErr('Please enter a valid email.');
      if ((d.secret || '').length < 8 || !/[a-zA-Z]/.test(d.secret) || !/\d/.test(d.secret)) {
        return setErr('Password needs 8+ chars with letters and numbers.');
      }
    }
    if (d.secret !== d.secret2) return setErr('The two entries do not match.');

    try {
      const { user: created } = await api.register({
        role: ui.role,
        name: (d.name || '').trim(),
        ident,
        secret: d.secret,
        relation: d.relation || 'Son',
        code: (d.code || '').trim()
      });
      await signIn(created);
    } catch (err) {
      setErr(err.message || 'Could not create account.');
    }
  };

  const logout = () => {
    removeStore(localStorage, 'sa.userObj');
    removeStore(sessionStorage, 'sa.user');
    setUser(null);
    setDb({ users: [], reminders: [], appointments: [], alerts: [], checkins: [] });
    stopSpeech(setReading);
    setUi({ page: 'home', role: null, mode: 'login', error: '', form: {}, tab: 'home', countdown: null, sent: null, reply: '', scan: null });
  };

  const addMed = async (seniorId, name, time) => {
    try {
      const created = await api.addReminder({ seniorId, name, time });
      setDb((p) => ({ ...p, reminders: [...p.reminders, created] }));
      notify('Medicine added');
    } catch (err) {
      notify(err.message || 'Could not add medicine');
    }
  };

  const markMedDone = async (id) => {
    try {
      const updated = await api.patchReminder(id, { doneOn: today() });
      setDb((p) => ({
        ...p,
        reminders: p.reminders.map((x) => (String(x.id) === String(id) ? updated : x))
      }));
      stopSpeech(setReading);
      notify('Well done!');
    } catch (err) {
      notify(err.message || 'Could not update medicine');
    }
  };

  const deleteMed = async (id) => {
    try {
      await api.deleteReminder(id);
      setDb((p) => ({
        ...p,
        reminders: p.reminders.filter((x) => String(x.id) !== String(id))
      }));
      notify('Medicine deleted');
    } catch (err) {
      notify(err.message || 'Could not delete medicine');
    }
  };

  const addAppt = async (seniorId, payload) => {
    try {
      const created = await api.addAppointment({ seniorId, ...payload });
      setDb((p) => ({ ...p, appointments: [...p.appointments, created] }));
      notify('Doctor appointment added');
    } catch (err) {
      notify(err.message || 'Could not add appointment');
    }
  };

  const deleteAppt = async (id) => {
    try {
      await api.deleteAppointment(id);
      setDb((p) => ({
        ...p,
        appointments: p.appointments.filter((x) => String(x.id) !== String(id))
      }));
      notify('Appointment deleted');
    } catch (err) {
      notify(err.message || 'Could not delete appointment');
    }
  };

  const pushAlert = async (seniorId, type, text, link = '', linkText = '') => {
    try {
      const created = await api.addAlert({ seniorId, type, text, link, linkText });
      setDb((p) => ({ ...p, alerts: [created, ...p.alerts] }));
    } catch (err) {
      notify(err.message || 'Could not send alert');
    }
  };

  const ackAlert = async (id, ackBy) => {
    try {
      const updated = await api.ackAlert(id, ackBy);
      setDb((p) => ({
        ...p,
        alerts: p.alerts.map((x) => (String(x.id) === String(id) ? updated : x))
      }));
      notify('Marked as responding');
    } catch (err) {
      notify(err.message || 'Could not acknowledge alert');
    }
  };

  const pushMood = async (seniorId, mood) => {
    try {
      const created = await api.addCheckin({ seniorId, mood });
      setDb((p) => ({ ...p, checkins: [created, ...p.checkins] }));
      if (mood === 'unwell') {
        await refreshSeniorData(user);
      }
      notify('Thank you!');
    } catch (err) {
      notify(err.message || 'Could not save check-in');
    }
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
            user={user} db={db} ui={ui} setUi={setUi} logout={logout}
            onStartSos={() => { say('Sending S O S in five seconds. Press cancel to stop.'); setUi((p) => ({ ...p, countdown: 5 })); }}
            onPushMood={pushMood} onPushAlert={pushAlert} onAddMed={addMed}
            onMarkMedDone={markMedDone}
            onScanFile={scanFile} onSpeak={say} notify={notify}
          />
        ) : (
          <CaregiverSection
            user={user} db={db} ui={ui} setUi={setUi} logout={logout}
            onAddMed={addMed} onDeleteMed={deleteMed} onAckAlert={ackAlert}
            onAddAppt={addAppt} onDeleteAppt={deleteAppt}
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