export const PLAN_START_ISO = new Date().toISOString().slice(0, 10);
export const GANTT_DAYS = 28;

export function isoToDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function dateToISO(dt) {
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function isoToDDMMYYYY(iso) {
  if (!iso || !iso.includes('-')) return iso || '';
  const [y, m, d] = iso.split('-');
  return `${d}-${m}-${y}`;
}

export function isoToShortLabel(iso) {
  const dt = isoToDate(iso);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return { day: days[dt.getDay()], num: dt.getDate(), mon: months[dt.getMonth()], isSun: dt.getDay() === 0 };
}

export function ddmmyyyyToISO(str) {
  if (!str) return PLAN_START_ISO;
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const parts = str.trim().split(/[-/]/);
  if (parts.length === 3) {
    const [d, m, y] = parts;
    return `${y.length === 2 ? '20' + y : y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return PLAN_START_ISO;
}

export function addDaysISO(iso, days) {
  const dt = isoToDate(iso);
  dt.setDate(dt.getDate() + days);
  return dateToISO(dt);
}

export function diffDaysISO(isoA, isoB) {
  return Math.round((isoToDate(isoB) - isoToDate(isoA)) / (1000 * 60 * 60 * 24));
}

export function getHolidayName(iso, holidays = []) {
  const h = holidays.find((x) => x.date === iso);
  return h ? h.name : null;
}

export function isWorkingDay(iso, holidays = []) {
  if (isoToDate(iso).getDay() === 0) return false;
  if (getHolidayName(iso, holidays)) return false;
  return true;
}

export function nextWorkingDay(iso, holidays = []) {
  let cur = iso;
  while (!isWorkingDay(cur, holidays)) cur = addDaysISO(cur, 1);
  return cur;
}

export function formatNum(n) {
  return (Number(n) || 0).toLocaleString('en-IN');
}

export function formatINR(n) {
  return '₹' + (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

export function formatINRLakhsCrores(n) {
  const val = Number(n) || 0;
  if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`;
  if (val >= 100000) return `₹${(val / 100000).toFixed(2)} L`;
  return formatINR(val);
}

export function computeLineSchedule(state, lineId, process, customQueue = null) {
  const line = state.lines.find((l) => l.id === lineId);
  if (!line) return { line: null, items: [], allOnTime: true, nextFreeDate: PLAN_START_ISO };

  const queue = customQueue !== null ? customQueue : (state.schedules[process]?.[lineId] || []);
  const firstStart = queue[0]?.startOverride;
  let cursorDate = nextWorkingDay(firstStart || PLAN_START_ISO, state.holidays);
  const items = [];
  let allOnTime = true;

  for (let i = 0; i < queue.length; i++) {
    const entry = queue[i];
    const order = state.orders.find((o) => o.ocNo === entry.ocNo);
    if (!order) continue;

    const qty = Number(order.prodQty) || Number(order.ordQty) || 1000;
    const dailyCap = Number(entry.dailyCapOverride) || Number(line.cap[process]) || 800;
    const mpDay = Number(entry.mpOverride) || Number(line.mp) || 30;
    const requestedStart = entry.startOverride && entry.startOverride > cursorDate ? entry.startOverride : cursorDate;
    const startDate = nextWorkingDay(requestedStart, state.holidays);

    let remaining = qty;
    let carryOverShortage = 0;
    let cur = startDate;
    let endDate = startDate;
    const dailyBreakdown = [];
    let safety = 0;

    while (remaining > 0 && safety < 365) {
      if (isWorkingDay(cur, state.holidays)) {
        const lockKey = `${process}|${lineId}|${order.ocNo}|${cur}`;
        const locked = state.lockedDaily?.[lockKey];
        const iotRec = (state.dailyProduction || []).find(
          (d) => Number(d.lineId) === Number(lineId) && d.date === cur && (d.ocNo === order.ocNo || d.style === order.style)
        );
        const dayTarget = Math.min(remaining, dailyCap + carryOverShortage);
        const actualDayQty = locked
          ? Math.max(0, Number(locked.qty))
          : iotRec
          ? Math.max(0, Number(iotRec.actualQty))
          : dayTarget;
        const shortage = Math.max(0, dayTarget - actualDayQty);
        dailyBreakdown.push({
          date: cur,
          targetQty: dayTarget,
          qty: actualDayQty,
          shortage,
          carryOverApplied: carryOverShortage,
          locked: !!locked,
          fromIoT: !locked && !!iotRec,
          lockKey
        });
        carryOverShortage = shortage;
        remaining -= actualDayQty;
        endDate = cur;
        if (remaining <= 0) break;
      }
      cur = addDaysISO(cur, 1);
      safety++;
    }

    const bufferDays = diffDaysISO(endDate, order.delDate);
    const isDelayed = bufferDays < 0;
    if (isDelayed) allOnTime = false;

    items.push({
      index: i,
      ocNo: order.ocNo,
      style: order.style,
      buyer: order.buyer,
      qty,
      dailyCap,
      mpDay,
      delDate: order.delDate,
      startDate,
      endDate,
      workingDays: dailyBreakdown.length,
      bufferDays,
      isDelayed,
      dailyBreakdown
    });

    cursorDate = nextWorkingDay(addDaysISO(endDate, 1), state.holidays);
  }

  return { line, items, allOnTime, nextFreeDate: cursorDate };
}

export function simulateDropOnLine(state, lineId, ocNo, process) {
  const existing = state.schedules[process]?.[lineId] || [];
  const testQueue = [...existing, { ocNo, dailyCapOverride: null, startOverride: null, mpOverride: null }];
  const result = computeLineSchedule(state, lineId, process, testQueue);
  const droppedItem = result.items[result.items.length - 1];
  return { result, droppedItem, fits: result.allOnTime };
}

export function findBestAlternativeLine(state, ocNo, process, excludeLineId = null) {
  let best = null;
  for (const line of state.lines) {
    if (line.id === excludeLineId) continue;
    const sim = simulateDropOnLine(state, line.id, ocNo, process);
    if (sim.fits) {
      if (!best || sim.droppedItem.bufferDays > best.bufferDays) {
        best = { lineId: line.id, lineName: line.name, ...sim.droppedItem };
      }
    }
  }
  return best;
}

export function computeAIRecommendations(state, process) {
  const assignedSet = new Set();
  state.lines.forEach((l) => (state.schedules[process]?.[l.id] || []).forEach((e) => assignedSet.add(e.ocNo)));
  const unplanned = state.orders
    .filter((o) => o.status === 'Open' && !assignedSet.has(o.ocNo))
    .sort((a, b) => a.delDate.localeCompare(b.delDate));

  const tempQueues = {};
  state.lines.forEach((l) => {
    tempQueues[l.id] = [...(state.schedules[process]?.[l.id] || [])];
  });

  const recommendations = [];
  let fitCount = 0;

  for (const order of unplanned) {
    let bestChoice = null;
    for (const line of state.lines) {
      const testQ = [...tempQueues[line.id], { ocNo: order.ocNo, dailyCapOverride: null, startOverride: null, mpOverride: null }];
      const res = computeLineSchedule(state, line.id, process, testQ);
      const item = res.items[res.items.length - 1];
      if (res.allOnTime && (!bestChoice || item.bufferDays > bestChoice.bufferDays)) {
        bestChoice = { lineId: line.id, lineName: line.name, item };
      }
    }

    if (bestChoice) {
      tempQueues[bestChoice.lineId].push({ ocNo: order.ocNo, dailyCapOverride: null, startOverride: null, mpOverride: null });
      fitCount++;
      recommendations.push({
        ocNo: order.ocNo,
        style: order.style,
        qty: order.prodQty || order.ordQty,
        lineId: bestChoice.lineId,
        lineName: bestChoice.lineName,
        startDate: bestChoice.item.startDate,
        endDate: bestChoice.item.endDate,
        delDate: order.delDate,
        bufferDays: bestChoice.item.bufferDays,
        status: 'ON-TIME'
      });
    } else {
      const fastest = [...state.lines].sort((a, b) => b.cap[process] - a.cap[process])[0];
      const testQ = [...tempQueues[fastest.id], { ocNo: order.ocNo, dailyCapOverride: null, startOverride: null, mpOverride: null }];
      const res = computeLineSchedule(state, fastest.id, process, testQ);
      const item = res.items[res.items.length - 1];
      recommendations.push({
        ocNo: order.ocNo,
        style: order.style,
        qty: order.prodQty || order.ordQty,
        lineId: null,
        lineName: 'Boost / Split Needed',
        startDate: item.startDate,
        endDate: item.endDate,
        delDate: order.delDate,
        bufferDays: item.bufferDays,
        status: 'TIGHT'
      });
    }
  }

  return { unplannedCount: unplanned.length, fitCount, recommendations };
}
