import { useState } from 'react';
import { CG_TABS, MOODS, PILL, formatDate, medStatus, to12h, toMin, today } from '../data/appData';
import { MedForm } from './SeniorSection';

function AppointmentForm({ onAdd }) {
  const [doctor, setDoctor] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [clinic, setClinic] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [notes, setNotes] = useState('');

  const submit = (e) => {
    e.preventDefault();
    if (!doctor.trim() || !date || !time) return;
    onAdd({
      doctor: doctor.trim(),
      specialty: specialty.trim(),
      clinic: clinic.trim(),
      date,
      time,
      notes: notes.trim()
    });
    setDoctor('');
    setSpecialty('');
    setClinic('');
    setDate('');
    setTime('');
    setNotes('');
  };

  return (
    <form className="card" onSubmit={submit}>
      <h2>Schedule doctor appointment</h2>
      <label htmlFor="doc-name">Doctor&apos;s name</label>
      <input id="doc-name" type="text" placeholder="e.g. Sharma" required value={doctor} onChange={(e) => setDoctor(e.target.value)} />
      <label htmlFor="doc-spec">Specialty (optional)</label>
      <input id="doc-spec" type="text" placeholder="e.g. Cardiologist" value={specialty} onChange={(e) => setSpecialty(e.target.value)} />
      <label htmlFor="doc-clinic">Hospital / Clinic</label>
      <input id="doc-clinic" type="text" placeholder="e.g. Apollo Clinic" value={clinic} onChange={(e) => setClinic(e.target.value)} />
      <label htmlFor="doc-date">Date</label>
      <input id="doc-date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
      <label htmlFor="doc-time">Time</label>
      <input id="doc-time" type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
      <label htmlFor="doc-notes">Notes (optional)</label>
      <input id="doc-notes" type="text" placeholder="e.g. Bring blood test reports" value={notes} onChange={(e) => setNotes(e.target.value)} />
      <p><button type="submit" className="btn block">🩺 Add appointment</button></p>
    </form>
  );
}

export default function CaregiverSection({
  user, db, ui, setUi, logout,
  onAddMed, onDeleteMed, onAckAlert, onAddAppt, onDeleteAppt
}) {
  const senior = db.users.find((x) => String(x.id) === String(user.seniorId)) || user;
  const meds = db.reminders
    .filter((r) => String(r.seniorId) === String(senior.id))
    .sort((a, b) => toMin(a.time) - toMin(b.time));
  const appointments = (db.appointments || [])
    .filter((a) => String(a.seniorId) === String(senior.id))
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  const nextAppt = appointments.find((a) => a.date >= today());
  const alerts = db.alerts.filter((a) => String(a.seniorId) === String(senior.id));
  const moods = db.checkins.filter((c) => String(c.seniorId) === String(senior.id));
  const tab = CG_TABS.some(([id]) => id === ui.tab) ? ui.tab : 'overview';

  const AlertList = ({ list }) => (
    <ul className="list">
      {list.length ? list.map((a) => (
        <li key={a.id}>
          <span>
            <span className={`pill ${a.type === 'missed' ? 'warn' : a.type === 'call' ? '' : 'crit'}`}>{a.type.toUpperCase()}</span>{' '}
            <b>{a.text}</b><br /><span className="muted">{a.time}</span>
            {a.link && <><br /><a href={a.link} target="_blank" rel="noopener noreferrer">{a.linkText}</a></>}
          </span>
          {a.ackBy
            ? <span className="pill ok">Seen by {a.ackBy}</span>
            : (
              <button
                type="button"
                className="btn sm"
                data-say="responding seen"
                onClick={() => onAckAlert(a.id, user.name)}
              >
                I&apos;m responding
              </button>
            )}
        </li>
      )) : <li>No alerts. All is well.</li>}
    </ul>
  );

  return (
    <>
      <div className="row">
        <h1>Caring for {senior.name}</h1>
        <button type="button" className="btn ghost" data-say="logout exit goodbye" onClick={logout}>Log out</button>
      </div>

      <div className="tabs" role="navigation">
        {CG_TABS.map(([id, label, say]) => (
          <button
            key={id}
            type="button"
            className="tab"
            data-say={say}
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => setUi((p) => ({ ...p, tab: id }))}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <section className="card">
            <h2>Today</h2>
            <p><b>{meds.filter((r) => r.doneOn === today()).length} of {meds.length}</b> medicines taken.</p>
            <p>Latest check-in: <b>{moods[0] ? `${MOODS[moods[0].mood]} (${moods[0].time})` : 'none yet'}</b></p>
            <p>Next doctor visit: <b>{nextAppt ? `Dr. ${nextAppt.doctor} on ${formatDate(nextAppt.date)} at ${to12h(nextAppt.time)}` : 'none scheduled'}</b></p>
            <p>Alerts waiting: <b>{alerts.filter((a) => !a.ackBy).length}</b></p>
          </section>
          <section className="card">
            <h2>Latest alerts</h2>
            <AlertList list={alerts.slice(0, 3)} />
          </section>
        </>
      )}

      {tab === 'alerts' && (
        <section className="card">
          <h2>All alerts</h2>
          <AlertList list={alerts} />
        </section>
      )}

      {tab === 'meds' && (
        <div className="two">
          <section className="card">
            <h2>Medicines</h2>
            <ul className="list">
              {meds.length ? meds.map((r) => {
                const st = medStatus(r), [cls, label] = PILL[st];
                return (
                  <li key={r.id}>
                    <span>💊 <b>{r.name}</b><br /><span className="muted">{to12h(r.time)}</span></span>
                    <span>
                      <span className={`pill ${cls}`}>{label}</span>{' '}
                      <button
                        type="button"
                        className="btn ghost sm"
                        aria-label={`Delete ${r.name}`}
                        onClick={() => onDeleteMed(r.id)}
                      >
                        🗑 Delete
                      </button>
                    </span>
                  </li>
                );
              }) : <li>No medicines added yet.</li>}
            </ul>
          </section>
          <MedForm title="Add a reminder" onAdd={(name, time) => onAddMed(senior.id, name, time)} />
        </div>
      )}

      {tab === 'doctor' && (
        <div className="two">
          <section className="card">
            <h2>Doctor appointments</h2>
            <ul className="list">
              {appointments.length ? appointments.map((a) => (
                <li key={a.id}>
                  <span>
                    🩺 <b>Dr. {a.doctor}</b>{a.specialty ? ` (${a.specialty})` : ''}
                    <br />
                    <span className="muted">{formatDate(a.date)} at {to12h(a.time)}</span>
                    {a.clinic && <><br /><span>🏥 {a.clinic}</span></>}
                    {a.notes && <><br /><span className="muted small">Note: {a.notes}</span></>}
                  </span>
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => onDeleteAppt(a.id)}
                  >
                    🗑 Delete
                  </button>
                </li>
              )) : <li>No appointments scheduled yet.</li>}
            </ul>
          </section>
          <AppointmentForm onAdd={(payload) => onAddAppt(senior.id, payload)} />
        </div>
      )}

      {tab === 'mood' && (
        <section className="card">
          <h2>Check-ins</h2>
          <ul className="list">
            {moods.length
              ? moods.slice(0, 14).map((c, i) => <li key={`${c.time}-${i}`}><span>{MOODS[c.mood]}</span><span className="muted">{c.time}</span></li>)
              : <li>No check-ins yet.</li>}
          </ul>
        </section>
      )}
    </>
  );
}