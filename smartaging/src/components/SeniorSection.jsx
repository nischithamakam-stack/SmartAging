import { useState } from 'react';
import { PILL, SENIOR_TABS, formatDate, medStatus, nowMin, to12h, toMin, today } from '../data/appData';

export function MedForm({ title = 'Add a medicine', initialName = '', onAdd }) {
  const [name, setName] = useState(initialName);
  const [time, setTime] = useState('');

  const submit = (e) => {
    e.preventDefault();
    if (!name.trim() || !time) return;
    onAdd(name.trim(), time);
    if (!initialName) setName('');
    setTime('');
  };

  return (
    <form className="card" onSubmit={submit}>
      <h2>{title}</h2>
      <label htmlFor={`mn-${title}`}>Medicine name</label>
      <input id={`mn-${title}`} type="text" required value={name} onChange={(e) => setName(e.target.value)} />
      <label htmlFor={`mt-${title}`}>Time</label>
      <input id={`mt-${title}`} type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
      <p><button type="submit" className="btn block">➕ Add</button></p>
    </form>
  );
}

export default function SeniorSection({
  user, db, ui, setUi, logout, onStartSos, onPushMood, onPushAlert,
  onAddMed, onMarkMedDone, onScanFile, onSpeak, notify
}) {
  const meds = db.reminders
    .filter((r) => String(r.seniorId) === String(user.id))
    .sort((a, b) => toMin(a.time) - toMin(b.time));
  const nextMed = meds.find((r) => r.doneOn !== today());

  const appointments = (db.appointments || [])
    .filter((a) => String(a.seniorId) === String(user.id))
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  const nextAppt = appointments.find((a) => a.date >= today());

  const ask = (q) => {
    const m = meds.find((r) => r.doneOn !== today() && toMin(r.time) >= nowMin());
    const left = meds.filter((r) => r.doneOn !== today()).length;
    const reply = q === 'next'
      ? (m ? `Your next medicine is ${m.name} at ${to12h(m.time)}.` : 'You have no more medicines to take today.')
      : q === 'left'
      ? (left ? `You have ${left} medicine${left > 1 ? 's' : ''} left today.` : 'You have taken all your medicines today.')
      : q === 'doctor'
      ? (nextAppt
          ? `Your next doctor appointment is with Dr. ${nextAppt.doctor} on ${formatDate(nextAppt.date)} at ${to12h(nextAppt.time)}.`
          : 'You have no upcoming doctor appointments.')
      : `It is ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}, ${new Date().toDateString()}.`;
    setUi((p) => ({ ...p, reply }));
    onSpeak(reply);
  };

  return (
    <>
      <div className="row">
        <h1>Hello, {user.name}</h1>
        <button type="button" className="btn ghost" data-say="logout exit goodbye" onClick={logout}>Log out</button>
      </div>

      <div className="tabs" role="navigation">
        {SENIOR_TABS.map(([id, label, say]) => (
          <button
            key={id}
            type="button"
            className="tab"
            data-say={say}
            aria-current={ui.tab === id ? 'page' : undefined}
            onClick={() => setUi((p) => ({ ...p, tab: id }))}
          >
            {label}
          </button>
        ))}
      </div>

      {ui.tab === 'home' && (
        <>
          <button type="button" className="sos" data-say="sos help emergency" onClick={onStartSos}>🆘 SOS</button>
          <section className="card">
            <h2>Next medicine</h2>
            <p>{nextMed ? <>💊 <b>{nextMed.name}</b> at {to12h(nextMed.time)}</> : '✔ All medicines taken today. Well done!'}</p>
          </section>
          <section className="card">
            <h2>Next doctor appointment</h2>
            {nextAppt ? (
              <p>
                🩺 <b>Dr. {nextAppt.doctor}</b>{nextAppt.specialty ? ` (${nextAppt.specialty})` : ''}<br />
                <span className="muted">{formatDate(nextAppt.date)} at {to12h(nextAppt.time)}{nextAppt.clinic ? ` • ${nextAppt.clinic}` : ''}</span>
              </p>
            ) : (
              <p className="muted">No upcoming doctor appointments scheduled.</p>
            )}
          </section>
          <section className="card">
            <h2>How are you feeling?</h2>
            <div className="row">
              <button type="button" className="btn ok" data-say="good fine happy" onClick={() => onPushMood(user.id, 'well')}>😊 Good</button>
              <button type="button" className="btn ghost" data-say="okay soso" onClick={() => onPushMood(user.id, 'soso')}>😐 Okay</button>
              <button type="button" className="btn danger" data-say="not sick unwell bad" onClick={() => onPushMood(user.id, 'unwell')}>😟 Not well</button>
            </div>
          </section>
        </>
      )}

      {ui.tab === 'meds' && (
        <>
          <section className="card">
            <h2>Today&apos;s medicines</h2>
            <ul className="list">
              {meds.length ? meds.map((r) => {
                const st = medStatus(r), [cls, label] = PILL[st];
                return (
                  <li key={r.id}>
                    <span>💊 <b>{r.name}</b><br /><span className="muted">{to12h(r.time)}</span></span>
                    <span>
                      <span className={`pill ${cls}`}>{label}</span>{' '}
                      {r.doneOn !== today() && (
                        <button
                          type="button"
                          className="btn ok"
                          data-say="done taken took"
                          onClick={() => onMarkMedDone(r.id)}
                        >
                          ✔ I took it
                        </button>
                      )}
                    </span>
                  </li>
                );
              }) : <li>No medicines yet.</li>}
            </ul>
          </section>
          <MedForm onAdd={(name, time) => onAddMed(user.id, name, time)} />
        </>
      )}

      {ui.tab === 'doctor' && (
        <section className="card">
          <h2>Doctor appointments</h2>
          <ul className="list">
            {appointments.length ? appointments.map((a) => (
              <li key={a.id}>
                <span>
                  🩺 <b>Dr. {a.doctor}</b> {a.specialty ? `(${a.specialty})` : ''}
                  <br />
                  <span className="muted">{formatDate(a.date)} at {to12h(a.time)}</span>
                  {a.clinic && <><br /><span>🏥 {a.clinic}</span></>}
                  {a.notes && <><br /><span className="muted small">Note: {a.notes}</span></>}
                </span>
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() =>
                    onSpeak(`Appointment with Doctor ${a.doctor} on ${formatDate(a.date)} at ${to12h(a.time)}. ${a.clinic || ''}`)
                  }
                >
                  🔊 Hear details
                </button>
              </li>
            )) : <li>No doctor appointments scheduled yet. Your caregiver can add one for you.</li>}
          </ul>
        </section>
      )}

      {ui.tab === 'talk' && (
        <>
          <section className="card">
            <h2>Ask me</h2>
            <div className="row">
              <button type="button" className="btn" data-say="next" onClick={() => ask('next')}>What is next?</button>
              <button type="button" className="btn" data-say="left remaining" onClick={() => ask('left')}>What is left today?</button>
              <button type="button" className="btn" data-say="doctor appointment" onClick={() => ask('doctor')}>Next doctor visit?</button>
              <button type="button" className="btn" data-say="time date day" onClick={() => ask('time')}>What time is it?</button>
            </div>
            {ui.reply && <p style={{ fontSize: '1.3rem', fontWeight: 700 }}>{ui.reply}</p>}
          </section>
          <section className="card">
            <h2>Video call</h2>
            <button
              type="button"
              className="btn ok block"
              data-say="video call"
              onClick={() => {
                const url = `https://meet.jit.si/SmartAging-${Math.random().toString(36).slice(2, 10)}`;
                onPushAlert(user.id, 'call', `${user.name} started a video call.`, url, '📹 Join the call');
                window.open(url, '_blank', 'noopener,noreferrer');
                notify('Call started. Your family was told.');
              }}
            >
              📹 Start video call
            </button>
          </section>
        </>
      )}

      {ui.tab === 'scan' && (
        <section className="card">
          <h2>Scan a prescription</h2>
          <label htmlFor="rxfile">📷 Take or choose a photo</label>
          <input id="rxfile" type="file" accept="image/*" onChange={(e) => onScanFile(e.target.files?.[0])} />
          {ui.scan && (
            <>
              <img className="preview" src={ui.scan.url} alt="Prescription preview" />
              {ui.scan.stage === 'reading' && <p className="muted">Reading the photo…</p>}
              {ui.scan.stage === 'error' && <p className="err">Could not read the photo. Try again.</p>}
              {ui.scan.stage === 'done' && (
                <>
                  <h2>Text found</h2>
                  <pre>{ui.scan.text || 'Nothing found.'}</pre>
                  <MedForm
                    title="Add scanned medicine"
                    initialName={(ui.scan.text || '').split('\n').map((s) => s.trim()).filter(Boolean)[0]?.slice(0, 60) || ''}
                    onAdd={(name, time) => {
                      onAddMed(user.id, name, time);
                      setUi((p) => ({ ...p, scan: null, tab: 'meds' }));
                    }}
                  />
                </>
              )}
            </>
          )}
        </section>
      )}

      {ui.tab === 'me' && (
        <>
          <section className="card">
            <h2>My details</h2>
            <p><b>{user.name}</b><br />Phone: {user.login}</p>
          </section>
          <section className="card">
            <h2>My family link code</h2>
            <p className="code">{user.linkCode}</p>
            <button
              type="button"
              className="btn ghost"
              onClick={() =>
                navigator.clipboard
                  ?.writeText(user.linkCode)
                  .then(() => notify('Copied'))
                  .catch(() => notify(`Code: ${user.linkCode}`))
              }
            >
              Copy code
            </button>
          </section>
          <section className="card">
            <h2>My caregivers</h2>
            <ul className="list">
              {db.users.filter((u) => String(u.seniorId) === String(user.id)).map((c) => (
                <li key={c.id}><span><b>{c.name}</b> ({c.relation})<br /><span className="muted">{c.login}</span></span></li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}