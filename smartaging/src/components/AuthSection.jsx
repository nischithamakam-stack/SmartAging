import { useState } from 'react';
import { FEATURES } from '../data/appData';

function PwField({ id, label, value, onChange, numeric, hint }) {
  const [show, setShow] = useState(false);
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <div className="row nowrap">
        <input
          id={id}
          name={id}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          required
          inputMode={numeric ? 'numeric' : undefined}
          maxLength={numeric ? 4 : undefined}
        />
        <button type="button" className="btn ghost" onClick={() => setShow((s) => !s)}>
          {show ? 'Hide' : 'Show'}
        </button>
      </div>
      {hint && <p className="muted small">{hint}</p>}
    </>
  );
}

export default function AuthSection({ ui, setUi, onAuth }) {
  const setF = (k) => (e) => setUi((p) => ({ ...p, form: { ...p.form, [k]: e.target.value } }));
  const goRole = (mode) => setUi((p) => ({ ...p, page: 'role', mode, error: '', form: {} }));

  if (!ui.role && ui.page !== 'role') {
    return (
      <>
        <header className="row site">
          <div className="brand">🤍 SmartAging</div>
          <div className="row">
            <button type="button" className="btn ghost" data-say="signin login" onClick={() => goRole('login')}>
              Sign in
            </button>
            <button type="button" className="btn" data-say="create new register" onClick={() => goRole('register')}>
              Create account
            </button>
          </div>
        </header>
        <section className="hero">
          <h1>Independent at home.<br />Never out of reach.</h1>
          <p>
            An easy digital helper for senior citizens living on their own, with one-touch emergency help and medicine
            reminders, connected to their family.
          </p>
          <div className="row" style={{ justifyContent: 'flex-start' }}>
            <button type="button" className="btn" onClick={() => goRole('register')}>
              Create a free account
            </button>
            <button type="button" className="btn ghost" onClick={() => goRole('login')}>
              I already have an account
            </button>
          </div>
        </section>
        <h2>What SmartAging does</h2>
        <div className="features">
          {FEATURES.map(([icon, title, text]) => (
            <div className="card" key={title}>
              <div style={{ fontSize: '2.4rem' }}>{icon}</div>
              <h2>{title}</h2>
              <p className="muted">{text}</p>
            </div>
          ))}
        </div>
      </>
    );
  }

  if (!ui.role) {
    return (
      <div className="auth">
        <div>
          <h1>🤍 SmartAging</h1>
          <h2>{ui.mode === 'register' ? 'Create a new account' : 'Welcome back'}</h2>
          <p className="muted">Choose who you are. Seniors get big buttons and SOS. Caregivers get alerts and reminders.</p>
          <button
            type="button"
            className="btn ghost"
            data-say="home back"
            onClick={() => setUi((p) => ({ ...p, page: 'home', role: null, error: '', form: {} }))}
          >
            ← Home page
          </button>
        </div>
        <div className="card">
          <h2>{ui.mode === 'register' ? 'Who is creating the account?' : 'Who is signing in?'}</h2>
          <button
            type="button"
            className="role"
            data-say="senior elder"
            onClick={() => setUi((p) => ({ ...p, role: 'senior', error: '', form: {} }))}
          >
            <b>👵 I am a senior</b>
            <span className="muted">Big buttons, voice help and SOS</span>
          </button>
          <button
            type="button"
            className="role"
            data-say="caregiver caretaker family"
            onClick={() => setUi((p) => ({ ...p, role: 'caregiver', error: '', form: {} }))}
          >
            <b>🧑‍⚕️ I am a caregiver</b>
            <span className="muted">Alerts and reminders for my family member</span>
          </button>
          <p className="demo">
            <b>Demo accounts</b>
            <br />
            Senior: <code>9000000001</code> / PIN <code>1234</code>
            <br />
            Caregiver: <code>rahul@example.com</code> / <code>Demo@1234</code>
          </p>
        </div>
      </div>
    );
  }

  const senior = ui.role === 'senior';
  const reg = ui.mode === 'register';

  return (
    <div className="auth">
      <div>
        <h1>🤍 SmartAging</h1>
        <h2>{senior ? 'Senior' : 'Caregiver'} {reg ? 'new account' : 'sign in'}</h2>
      </div>
      <div className="card">
        <div className="seg">
          <button type="button" data-say="signin" aria-pressed={!reg} onClick={() => setUi((p) => ({ ...p, mode: 'login', error: '', form: {} }))}>
            Sign in
          </button>
          <button type="button" data-say="new register" aria-pressed={reg} onClick={() => setUi((p) => ({ ...p, mode: 'register', error: '', form: {} }))}>
            New account
          </button>
        </div>
        {ui.error && <p className="err" role="alert">{ui.error}</p>}
        <form onSubmit={onAuth}>
          {reg && (
            <>
              <label htmlFor="name">Your name</label>
              <input id="name" type="text" required value={ui.form.name || ''} onChange={setF('name')} />
            </>
          )}
          <label htmlFor="ident">{senior ? 'Phone number' : 'Email'}</label>
          <input
            id="ident"
            type={senior ? 'tel' : 'email'}
            inputMode={senior ? 'numeric' : undefined}
            placeholder={reg && senior ? '10 digits' : undefined}
            required
            value={ui.form.ident || ''}
            onChange={setF('ident')}
          />
          {reg && !senior && (
            <>
              <label htmlFor="relation">You are their</label>
              <select id="relation" value={ui.form.relation || 'Son'} onChange={setF('relation')}>
                {['Son', 'Daughter', 'Spouse', 'Relative', 'Nurse or carer'].map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </>
          )}
          <PwField
            id="secret"
            label={!reg ? (senior ? '4-digit PIN' : 'Password') : senior ? 'Choose a 4-digit PIN' : 'Password'}
            value={ui.form.secret || ''}
            onChange={setF('secret')}
            numeric={senior}
            hint={reg ? (senior ? '4 digits.' : '8+ chars with letters & numbers.') : ''}
          />
          {reg && (
            <PwField
              id="secret2"
              label={senior ? 'Repeat the PIN' : 'Repeat the password'}
              value={ui.form.secret2 || ''}
              onChange={setF('secret2')}
              numeric={senior}
            />
          )}
          {reg && !senior && (
            <>
              <label htmlFor="code">Senior&apos;s family link code</label>
              <input
                id="code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="6 digits"
                required
                value={ui.form.code || ''}
                onChange={setF('code')}
              />
              <p className="muted small">Demo code: 482913</p>
            </>
          )}
          <p>
            <button type="submit" className="btn block" data-say={reg ? 'create' : 'signin login'}>
              {reg ? (senior ? 'Create my account' : 'Create account and link') : 'Sign in'}
            </button>
          </p>
        </form>
        <button
          type="button"
          className="btn ghost block"
          data-say="back"
          onClick={() => setUi((p) => ({ ...p, role: null, error: '', form: {} }))}
        >
          ← Back
        </button>
      </div>
    </div>
  );
}