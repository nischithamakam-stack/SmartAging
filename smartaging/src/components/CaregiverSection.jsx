import { CG_TABS, MOODS, PILL, medStatus, to12h, toMin, today } from '../data/appData';
import { MedForm } from './SeniorSection';

export default function CaregiverSection({
  user, db, ui, setUi, logout, onAddMed, onDeleteMed, onAckAlert, notify
}) {
  const senior = db.users.find((x) => String(x.id) === String(user.seniorId)) || user;
  const meds = db.reminders
    .filter((r) => String(r.seniorId) === String(senior.id))
    .sort((a, b) => toMin(a.time) - toMin(b.time));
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
              {meds.map((r) => {
                const st = medStatus(r), [cls, label] = PILL[st];
                return (
                  <li key={r.id}>
                    <span>💊 <b>{r.name}</b><br /><span className="muted">{to12h(r.time)}</span></span>
                    <span>
                      <span className={`pill ${cls}`}>{label}</span>{' '}
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => onDeleteMed(r.id)}
                      >
                        🗑
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
          <MedForm title="Add a reminder" onAdd={(name, time) => onAddMed(senior.id, name, time)} />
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