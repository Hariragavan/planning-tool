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
  deleteUnit: (id) => request(`/units/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getThreadStandards: () => request('/thread-standards'),
  createThreadStandard: (payload) => request('/thread-standards', { method: 'POST', body: JSON.stringify(payload) }),
  updateThreadStandard: (id, payload) => request(`/thread-standards/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  toggleThreadStandard: (id) => request(`/thread-standards/${encodeURIComponent(id)}/toggle`, { method: 'PATCH' }),
  getStyleThreadConsumptions: () => request('/style-thread-consumption'),
  createStyleThreadConsumption: (payload) => request('/style-thread-consumption', { method: 'POST', body: JSON.stringify(payload) }),
  updateStyleThreadConsumption: (id, payload) => request(`/style-thread-consumption/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteStyleThreadConsumption: (id) => request(`/style-thread-consumption/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getThreadRequirements: () => request('/thread-requirements'),
  getOperationBulletins: (params = '') => request(`/operation-bulletins${params}`),
  suggestOperationBulletin: (styleNumber) => request(`/operation-bulletins/suggest/${encodeURIComponent(styleNumber)}`),
  createOperationBulletin: (payload) => request('/operation-bulletins', { method: 'POST', body: JSON.stringify(payload) }),
  updateOperationBulletin: (id, payload) => request(`/operation-bulletins/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  updateOperationBulletinStatus: (id, payload) => request(`/operation-bulletins/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify(payload) }),
  duplicateOperationBulletin: (id) => request(`/operation-bulletins/${encodeURIComponent(id)}/duplicate`, { method: 'POST' }),
  deleteOperationBulletin: (id) => request(`/operation-bulletins/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getMachineMaster: () => request('/machine-master'),
  createMachineMaster: (payload) => request('/machine-master', { method: 'POST', body: JSON.stringify(payload) }),
  updateMachineMaster: (id, payload) => request(`/machine-master/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteMachineMaster: (id) => request(`/machine-master/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getOperationMaster: () => request('/operation-master'),
  createOperationMaster: (payload) => request('/operation-master', { method: 'POST', body: JSON.stringify(payload) }),
  updateOperationMaster: (id, payload) => request(`/operation-master/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteOperationMaster: (id) => request(`/operation-master/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  toggleOperationMasterStatus: (id) => request(`/operation-master/${encodeURIComponent(id)}/status`, { method: 'PATCH' }),
  getSmvMaster: () => request('/smv-master'),
  resolveSmvMaster: (params) => request(`/smv-master/resolve?${new URLSearchParams(params).toString()}`),
  createSmvMaster: (payload) => request('/smv-master', { method: 'POST', body: JSON.stringify(payload) }),
  updateSmvMaster: (id, payload) => request(`/smv-master/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteSmvMaster: (id) => request(`/smv-master/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getSamMaster: () => request('/sam-master'),
  resolveSamMaster: (params) => request(`/sam-master/resolve?${new URLSearchParams(params).toString()}`),
  createSamMaster: (payload) => request('/sam-master', { method: 'POST', body: JSON.stringify(payload) }),
  updateSamMaster: (id, payload) => request(`/sam-master/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  toggleSamMasterStatus: (id) => request(`/sam-master/${encodeURIComponent(id)}/status`, { method: 'PATCH' }),
  getSmartSetup: (styleNumber, lineId, category, difficulty) => {
    const p = new URLSearchParams();
    if (lineId) p.set('lineId', lineId);
    if (category) p.set('category', category);
    if (difficulty) p.set('difficulty', difficulty);
    const qs = p.toString();
    return request(`/planning/smart-setup/${encodeURIComponent(styleNumber)}${qs ? `?${qs}` : ''}`);
  },
  getStyleMaster: () => request('/style-master'),
  createStyleMaster: (payload) => request('/style-master', { method: 'POST', body: JSON.stringify(payload) }),
  updateStyleMaster: (id, payload) => request(`/style-master/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  toggleStyleMasterStatus: (id) => request(`/style-master/${encodeURIComponent(id)}/status`, { method: 'PATCH' }),
  getMonthlyPlans: () => request('/monthly-plans'),
  createMonthlyPlan: (payload) => request('/monthly-plans', { method: 'POST', body: JSON.stringify(payload) }),
  updateMonthlyPlan: (id, payload) => request(`/monthly-plans/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  confirmMonthlyPlan: (id) => request(`/monthly-plans/${encodeURIComponent(id)}/confirm`, { method: 'POST' }),
  syncMonthlyPlanIot: (id, date) => request(`/monthly-plans/${encodeURIComponent(id)}/sync-iot`, { method: 'POST', body: JSON.stringify({ date }) }),
  reviewMonthlySuggestion: (id, sugId, payload) => request(`/monthly-plans/${encodeURIComponent(id)}/suggestions/${encodeURIComponent(sugId)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  getEfficiencyProfiles: () => request('/efficiency-profiles'),
  createEfficiencyProfile: (payload) => request('/efficiency-profiles', { method: 'POST', body: JSON.stringify(payload) }),
  getMaterials: () => request('/materials'),
  createMaterial: (payload) => request('/materials', { method: 'POST', body: JSON.stringify(payload) }),
  updateMaterial: (id, payload) => request(`/materials/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  getMrpRequirements: () => request('/mrp/requirements'),
  getTnaActivities: () => request('/tna-activities'),
  createTnaActivity: (payload) => request('/tna-activities', { method: 'POST', body: JSON.stringify(payload) }),
  simulateMonthlyScenario: (id, payload) => request(`/monthly-plans/${encodeURIComponent(id)}/scenario`, { method: 'POST', body: JSON.stringify(payload) })
};
