const API_BASE = import.meta.env.VITE_API_URL || 'https://smartaging-1.onrender.com/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  login: (payload) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  register: (payload) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  getSenior: (seniorId) =>
    request(`/auth/senior/${encodeURIComponent(seniorId)}`),
  getCaregivers: (seniorId) =>
    request(`/auth/caregivers/${encodeURIComponent(seniorId)}`),
  getReminders: (seniorId) =>
    request(`/reminders?seniorId=${encodeURIComponent(seniorId)}`),
  addReminder: (payload) =>
    request('/reminders', { method: 'POST', body: JSON.stringify(payload) }),
  patchReminder: (id, patch) =>
    request(`/reminders/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteReminder: (id) =>
    request(`/reminders/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getAppointments: (seniorId) =>
    request(`/appointments?seniorId=${encodeURIComponent(seniorId)}`),
  addAppointment: (payload) =>
    request('/appointments', { method: 'POST', body: JSON.stringify(payload) }),
  deleteAppointment: (id) =>
    request(`/appointments/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getAlerts: (seniorId) =>
    request(`/alerts?seniorId=${encodeURIComponent(seniorId)}`),
  addAlert: (payload) =>
    request('/alerts', { method: 'POST', body: JSON.stringify(payload) }),
  ackAlert: (id, ackBy) =>
    request(`/alerts/${encodeURIComponent(id)}/ack`, { method: 'PATCH', body: JSON.stringify({ ackBy }) }),
  getCheckins: (seniorId) =>
    request(`/checkins?seniorId=${encodeURIComponent(seniorId)}`),
  addCheckin: (payload) =>
    request('/checkins', { method: 'POST', body: JSON.stringify(payload) })
};