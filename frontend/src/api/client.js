const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  getState: () => request('/state'),
  resetDemo: () => request('/reset', { method: 'POST' }),
  updateLineCap: (id, process, cap) =>
    request(`/lines/${id}`, { method: 'PUT', body: JSON.stringify({ process, cap }) }),
  createOrder: (order) =>
    request('/orders', { method: 'POST', body: JSON.stringify(order) }),
  bulkOrders: (rows) =>
    request('/orders/bulk', { method: 'POST', body: JSON.stringify({ rows }) }),
  assignSchedule: (payload) =>
    request('/schedules/assign', { method: 'POST', body: JSON.stringify(payload) }),
  updateSchedule: (process, lineId, index, payload) =>
    request(`/schedules/${process}/${lineId}/${index}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteSchedule: (process, lineId, index) =>
    request(`/schedules/${process}/${lineId}/${index}`, { method: 'DELETE' }),
  applyAIPlan: (process, assignments) =>
    request('/schedules/ai-apply', { method: 'POST', body: JSON.stringify({ process, assignments }) }),
  addHoliday: (date, name) =>
    request('/holidays', { method: 'POST', body: JSON.stringify({ date, name }) }),
  deleteHoliday: (date) =>
    request(`/holidays/${date}`, { method: 'DELETE' }),
  createColourWise: (row) =>
    request('/colour-wise', { method: 'POST', body: JSON.stringify(row) }),
  bulkColourWise: (rows) =>
    request('/colour-wise/bulk', { method: 'POST', body: JSON.stringify({ rows }) }),
  createInvoice: (row) =>
    request('/invoices', { method: 'POST', body: JSON.stringify(row) }),
  bulkInvoices: (rows) =>
    request('/invoices/bulk', { method: 'POST', body: JSON.stringify({ rows }) }),
  upsertLockedDaily: (lockKey, qty, locked = true) =>
    request('/locked-daily', { method: 'PUT', body: JSON.stringify({ lockKey, qty, locked }) }),
  deleteLockedDaily: (lockKey) =>
    request(`/locked-daily/${encodeURIComponent(lockKey)}`, { method: 'DELETE' }),
  login: (username, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  syncIoT: () =>
    request('/iot/sync', { method: 'POST' }),
  getLiveProduction: (date) =>
    request(`/production/live${date ? `?date=${encodeURIComponent(date)}` : ''}`),
  recordDailyProduction: (payload) =>
    request('/production/daily', { method: 'POST', body: JSON.stringify(payload) }),
  syncAlerts: (alerts) =>
    request('/alerts/sync', { method: 'POST', body: JSON.stringify({ alerts }) }),
  resolveAlert: (id, resolvedBy) =>
    request(`/alerts/${id}/resolve`, { method: 'PUT', body: JSON.stringify({ resolvedBy }) }),
  updateSettings: (payload) =>
    request('/settings', { method: 'PUT', body: JSON.stringify(payload) }),
  createUser: (payload) =>
    request('/users', { method: 'POST', body: JSON.stringify(payload) }),
  getTnaStatus: (ocNo) =>
    request(`/tna/${encodeURIComponent(ocNo)}`),
  getMachineMatrix: () =>
    request('/machine-matrix'),
  createMachineMatrix: (payload) =>
    request('/machine-matrix', { method: 'POST', body: JSON.stringify(payload) }),
  updateMachineMatrix: (id, payload) =>
    request(`/machine-matrix/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteMachineMatrix: (id) =>
    request(`/machine-matrix/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  bulkImportMachineMatrix: (payload) =>
    request('/machine-matrix/bulk', { method: 'POST', body: JSON.stringify(payload) }),
  getObMaster: () =>
    request('/ob-master'),
  createObMaster: (payload) =>
    request('/ob-master', { method: 'POST', body: JSON.stringify(payload) }),
  updateObMaster: (id, payload) =>
    request(`/ob-master/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteObMaster: (id) =>
    request(`/ob-master/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  bulkImportObMaster: (payload) =>
    request('/ob-master/bulk', { method: 'POST', body: JSON.stringify(payload) }),
  syncLiveRollover: (date) =>
    request('/production/sync-rollover', { method: 'POST', body: JSON.stringify({ date }) }),
  autoScheduleStyle: (payload) =>
    request('/schedules/auto-schedule-style', { method: 'POST', body: JSON.stringify(payload) }),
  getUnits: () => request('/units'),
  createUnit: (payload) => request('/units', { method: 'POST', body: JSON.stringify(payload) }),
  updateUnit: (id, payload) => request(`/units/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteUnit: (id) => request(`/units/${encodeURIComponent(id)}`, { method: 'DELETE' })
};
