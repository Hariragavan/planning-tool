function firstRecord(value) {
  return Array.isArray(value) ? (value[0] || {}) : (value || {});
}

function hourOutput(value) {
  if (typeof value === 'number') return value;
  if (value && typeof value === 'object') {
    for (const field of ['npcs', 'pcs', 'pcs_count', 'output', 'count']) {
      if (value[field] !== undefined && value[field] !== null) return Number(value[field]) || 0;
    }
  }
  return 0;
}

export function buildProductionSnapshot(payload) {
  const hours = new Set();
  const rows = [];
  const totalsByLine = payload.data_total || {};

  for (const [lineId, styles] of Object.entries(totalsByLine)) {
    if (!styles || typeof styles !== 'object') continue;
    for (const [styleKey, totalValue] of Object.entries(styles)) {
      const total = firstRecord(totalValue);
      const hourlyRecord = firstRecord(payload.data?.[lineId]?.[styleKey]);
      const hourly = {};
      for (const [hour, value] of Object.entries(hourlyRecord)) {
        if (!/^h\d+$/i.test(hour)) continue;
        hours.add(hour.toLowerCase());
        hourly[hour.toLowerCase()] = hourOutput(value);
      }
      const hourlyTotal = Object.values(hourly).reduce((sum, count) => sum + count, 0);
      rows.push({
        lineId: String(lineId),
        style: String(styleKey).trim(),
        totalPcs: Number(total.pcs_count ?? total.pcs ?? total.total_pcs ?? hourlyTotal) || 0,
        hourly
      });
    }
  }

  const orderedHours = [...hours].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  rows.sort((a, b) => Number(a.lineId) - Number(b.lineId) || a.style.localeCompare(b.style));
  return {
    status: payload['bw-api-status'],
    date: payload.date_list?.[0] || '',
    hours: orderedHours,
    rows,
    totalPcs: Number(payload.final_total?.pcs_count ?? payload.final_total?.pcs ?? rows.reduce((sum, row) => sum + row.totalPcs, 0)) || 0,
    minutes: Number(payload.minutes) || 0,
    fetchedAt: new Date().toISOString()
  };
}
