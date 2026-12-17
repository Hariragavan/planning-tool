import express from 'express';
import Line from '../models/Line.js';
import Order from '../models/Order.js';
import Schedule from '../models/Schedule.js';
import Holiday from '../models/Holiday.js';
import ColourWise from '../models/ColourWise.js';
import Invoice from '../models/Invoice.js';
import LockedDaily from '../models/LockedDaily.js';
import User from '../models/User.js';
import DailyProduction from '../models/DailyProduction.js';
import ScheduleVersion from '../models/ScheduleVersion.js';
import Alert from '../models/Alert.js';
import MasterSettings from '../models/MasterSettings.js';
import IntegrationSyncLog from '../models/IntegrationSyncLog.js';
import MachineMatrix from '../models/MachineMatrix.js';
import ObMaster from '../models/ObMaster.js';
import Unit from '../models/Unit.js';
import { syncFromIoT } from '../services/iotService.js';
import { getTnaReadinessStatus } from '../services/tnaService.js';
import { resetDatabase } from '../utils/seedData.js';
import { getQualityData } from '../services/qualityService.js';
import { getLiveProduction } from '../services/iotService.js';

const router = express.Router();

async function recordScheduleVersion({ changeType, changedBy = 'planner', reason = '', affectedOcNo = '', affectedLineId = null, summary = '' }) {
  const latest = await ScheduleVersion.findOne({}).sort({ version: -1 }).lean();
  const nextVer = (latest?.version || 0) + 1;
  await ScheduleVersion.create({
    version: nextVer,
    changeType,
    changedBy,
    reason,
    affectedOcNo,
    affectedLineId,
    summary
  });
}

async function getHydratedState() {
  const [lines, orders, schedulesRaw, holidays, colourWise, invoices, lockedRaw, dailyProduction, scheduleVersions, alerts, settings, syncLogs, users] = await Promise.all([
    Line.find({}).sort({ id: 1 }).lean(),
    Order.find({}).sort({ createdAt: -1 }).lean(),
    Schedule.find({}).sort({ orderIndex: 1 }).lean(),
    Holiday.find({}).sort({ date: 1 }).lean(),
    ColourWise.find({}).sort({ createdAt: -1 }).lean(),
    Invoice.find({}).sort({ createdAt: -1 }).lean(),
    LockedDaily.find({}).lean(),
    DailyProduction.find({}).sort({ date: -1 }).lean(),
    ScheduleVersion.find({}).sort({ version: -1 }).limit(50).lean(),
    Alert.find({}).sort({ createdAt: -1 }).lean(),
    MasterSettings.findOne({ key: 'default' }).lean(),
    IntegrationSyncLog.find({}).sort({ createdAt: -1 }).limit(20).lean(),
    User.find({}, { passwordHash: 0 }).sort({ createdAt: 1 }).lean()
  ]);

  const schedules = { Cutting: {}, Sewing: {}, Checking: {} };
  for (const proc of ['Cutting', 'Sewing', 'Checking']) {
    for (let id = 1; id <= 10; id++) schedules[proc][id] = [];
  }
  for (const s of schedulesRaw) {
    if (schedules[s.process] && schedules[s.process][s.lineId]) {
      schedules[s.process][s.lineId].push({
        ocNo: s.ocNo,
        dailyCapOverride: s.dailyCapOverride ?? null,
        startOverride: s.startOverride ?? null,
        mpOverride: s.mpOverride ?? null
      });
    }
  }

  const lockedDaily = {};
  for (const l of lockedRaw) {
    lockedDaily[l.lockKey] = { qty: l.qty, locked: l.locked };
  }

  return {
    lines,
    orders,
    schedules,
    holidays,
    colourWise,
    invoices,
    lockedDaily,
    dailyProduction,
    scheduleVersions,
    alerts,
    settings,
    syncLogs,
    users
  };
}

router.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'ctc-planning-backend' });
});

router.get('/quality/data', async (req, res, next) => {
  try {
    const date = req.query.date ? String(req.query.date) : undefined;
    const data = await getQualityData(date);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/production/live', async (req, res, next) => {
  try {
    const date = req.query.date ? String(req.query.date) : undefined;
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'date must use YYYY-MM-DD format' });
    }
    res.json(await getLiveProduction(date));
  } catch (err) {
    next(err);
  }
});

router.get('/state', async (req, res, next) => {
  try {
    const state = await getHydratedState();
    res.json(state);
  } catch (err) {
    next(err);
  }
});

// Manufacturing unit master
function normalizeUnitPayload(body = {}) {
  const shifts = Array.isArray(body.shifts) ? body.shifts : [];
  const zones = Array.isArray(body.zones) ? body.zones : [];
  return {
    name: String(body.name || '').trim(),
    createdBy: String(body.createdBy || '').trim(),
    effectiveDate: String(body.effectiveDate || '').trim(),
    shifts: shifts.map((shift, index) => ({
      number: index + 1,
      startTime: String(shift.startTime || '').trim(),
      endTime: String(shift.endTime || '').trim(),
      breaks: (Array.isArray(shift.breaks) ? shift.breaks : []).map((item) => ({
        name: String(item.name || '').trim(),
        startTime: String(item.startTime || '').trim(),
        endTime: String(item.endTime || '').trim()
      })).filter((item) => item.name || item.startTime || item.endTime)
    })),
    zones: zones.map((zone) => ({
      name: String(zone.name || '').trim(),
      lineNames: [...new Set((Array.isArray(zone.lineNames) ? zone.lineNames : [])
        .map((line) => String(line || '').trim())
        .filter(Boolean))]
    }))
  };
}

function validateUnitPayload(unit) {
  if (!unit.name) return 'Unit name is required';
  if (!unit.createdBy) return 'Created by is required';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(unit.effectiveDate)) return 'A valid effective date is required';
  if (unit.zones.length === 0 || unit.zones.some((zone) => !zone.name)) return 'Add at least one named zone';
  if (unit.shifts.length < 1 || unit.shifts.length > 3) return 'Choose between one and three shifts';
  const validTime = (time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  if (unit.shifts.some((shift) => !validTime(shift.startTime) || !validTime(shift.endTime))) {
    return 'Enter a start and end time for every shift';
  }
  if (unit.shifts.some((shift) => shift.breaks.some((item) => !item.name || !validTime(item.startTime) || !validTime(item.endTime)))) {
    return 'Each break needs a name, start time, and end time';
  }
  return null;
}

router.get('/units', async (req, res, next) => {
  try {
    res.json(await Unit.find({}).sort({ createdAt: 1 }).lean());
  } catch (err) {
    next(err);
  }
});

router.post('/units', async (req, res, next) => {
  try {
    const payload = normalizeUnitPayload(req.body);
    const validationError = validateUnitPayload(payload);
    if (validationError) return res.status(400).json({ error: validationError });
    res.status(201).json(await Unit.create(payload));
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'A unit with this name already exists' });
    next(err);
  }
});

router.put('/units/:id', async (req, res, next) => {
  try {
    const payload = normalizeUnitPayload(req.body);
    const validationError = validateUnitPayload(payload);
    if (validationError) return res.status(400).json({ error: validationError });
    const updated = await Unit.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
    if (!updated) return res.status(404).json({ error: 'Unit not found' });
    res.json(updated);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'A unit with this name already exists' });
    next(err);
  }
});

router.delete('/units/:id', async (req, res, next) => {
  try {
    const deleted = await Unit.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Unit not found' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/reset', async (req, res, next) => {
  try {
    await resetDatabase();
    const state = await getHydratedState();
    res.json(state);
  } catch (err) {
    next(err);
  }
});

// Lines
router.put('/lines/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { process, cap } = req.body;
    const line = await Line.findOne({ id });
    if (!line) return res.status(404).json({ error: 'Line not found' });
    if (process && cap !== undefined) {
      line.cap[process] = Number(cap);
      await line.save();
    }
    res.json(line);
  } catch (err) {
    next(err);
  }
});

// Orders
router.post('/orders', async (req, res, next) => {
  try {
    const order = await Order.create(req.body);
    res.status(201).json(order);
  } catch (err) {
    next(err);
  }
});

router.post('/orders/bulk', async (req, res, next) => {
  try {
    const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
    const inserted = await Order.insertMany(rows, { ordered: false });
    res.status(201).json({ count: inserted.length });
  } catch (err) {
    next(err);
  }
});

// Schedules
router.post('/schedules/assign', async (req, res, next) => {
  try {
    const { process, lineId, ocNo, dailyCapOverride = null, startOverride = null, mpOverride = null } = req.body;
    const count = await Schedule.countDocuments({ process, lineId: Number(lineId) });
    const entry = await Schedule.create({
      process,
      lineId: Number(lineId),
      orderIndex: count,
      ocNo,
      dailyCapOverride,
      startOverride,
      mpOverride
    });
    res.status(201).json(entry);
  } catch (err) {
    next(err);
  }
});

router.put('/schedules/:process/:lineId/:index', async (req, res, next) => {
  try {
    const { process, lineId, index } = req.params;
    const { dailyCapOverride, startOverride, mpOverride } = req.body;
    const updated = await Schedule.findOneAndUpdate(
      { process, lineId: Number(lineId), orderIndex: Number(index) },
      { dailyCapOverride, startOverride, mpOverride },
      { new: true }
    );
    if (!updated) return res.status(404).json({ error: 'Schedule entry not found' });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/schedules/:process/:lineId/:index', async (req, res, next) => {
  try {
    const { process, lineId, index } = req.params;
    const lid = Number(lineId);
    const idx = Number(index);
    await Schedule.deleteOne({ process, lineId: lid, orderIndex: idx });
    const remaining = await Schedule.find({ process, lineId: lid }).sort({ orderIndex: 1 });
    await Promise.all(
      remaining.map((doc, i) => {
        doc.orderIndex = i;
        return doc.save();
      })
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/schedules/ai-apply', async (req, res, next) => {
  try {
    const { process, assignments } = req.body;
    for (const a of assignments || []) {
      const count = await Schedule.countDocuments({ process, lineId: Number(a.lineId) });
      await Schedule.create({
        process,
        lineId: Number(a.lineId),
        orderIndex: count,
        ocNo: a.ocNo
      });
    }
    res.json({ ok: true, applied: (assignments || []).length });
  } catch (err) {
    next(err);
  }
});

// Holidays
router.post('/holidays', async (req, res, next) => {
  try {
    const { date, name } = req.body;
    const existing = await Holiday.findOne({ date });
    if (existing) return res.json(existing);
    const holiday = await Holiday.create({ date, name: name || 'Factory Holiday' });
    res.status(201).json(holiday);
  } catch (err) {
    next(err);
  }
});

router.delete('/holidays/:date', async (req, res, next) => {
  try {
    await Holiday.deleteOne({ date: req.params.date });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Colour Wise
router.post('/colour-wise', async (req, res, next) => {
  try {
    const doc = await ColourWise.create(req.body);
    res.status(201).json(doc);
  } catch (err) {
    next(err);
  }
});

router.post('/colour-wise/bulk', async (req, res, next) => {
  try {
    const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
    const inserted = await ColourWise.insertMany(rows);
    res.status(201).json({ count: inserted.length });
  } catch (err) {
    next(err);
  }
});

// Invoices
router.post('/invoices', async (req, res, next) => {
  try {
    const doc = await Invoice.create(req.body);
    res.status(201).json(doc);
  } catch (err) {
    next(err);
  }
});

router.post('/invoices/bulk', async (req, res, next) => {
  try {
    const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
    const inserted = await Invoice.insertMany(rows);
    res.status(201).json({ count: inserted.length });
  } catch (err) {
    next(err);
  }
});

// Locked Daily
router.put('/locked-daily', async (req, res, next) => {
  try {
    const { lockKey, qty, locked = true } = req.body;
    const doc = await LockedDaily.findOneAndUpdate(
      { lockKey },
      { lockKey, qty: Number(qty), locked },
      { upsert: true, new: true }
    );
    res.json(doc);
  } catch (err) {
    next(err);
  }
});

router.delete('/locked-daily/:lockKey', async (req, res, next) => {
  try {
    await LockedDaily.deleteOne({ lockKey: decodeURIComponent(req.params.lockKey) });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Auth (Single Login)
router.post('/auth/login', async (req, res, next) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username: String(username || '').trim(), active: true }).lean();
    if (!user || user.passwordHash !== String(password || '')) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }
    res.json({
      user: {
        id: user._id,
        username: user.username,
        fullName: user.fullName,
        role: user.role
      }
    });
  } catch (err) {
    next(err);
  }
});

// Excel Import with history & audit
router.post('/imports/excel', async (req, res, next) => {
  try {
    const { fileName, sheetName, importedBy = 'admin', totalRows, validRows, skippedRows, columnMapping, unrecognizedColumns, rows } = req.body;
    const importRecord = await PlanningImport.create({
      fileName: fileName || 'upload.xlsx',
      sheetName: sheetName || 'Sheet1',
      importedBy,
      totalRows: Number(totalRows) || 0,
      validRows: Number(validRows) || 0,
      skippedRows: Number(skippedRows) || 0,
      columnMapping: columnMapping || {},
      unrecognizedColumns: unrecognizedColumns || [],
      rowsPreview: (rows || []).slice(0, 50)
    });

    let insertedCount = 0;
    for (const r of rows || []) {
      const existing = await Order.findOne({ ocNo: r.ocNo });
      if (!existing) {
        await Order.create(r);
        insertedCount++;
      }
      if (r.lineId && Number(r.lineId) >= 1 && Number(r.lineId) <= 10) {
        const alreadyScheduled = await Schedule.findOne({ process: 'Sewing', ocNo: r.ocNo });
        if (!alreadyScheduled) {
          const count = await Schedule.countDocuments({ process: 'Sewing', lineId: Number(r.lineId) });
          await Schedule.create({
            process: 'Sewing',
            lineId: Number(r.lineId),
            orderIndex: count,
            ocNo: r.ocNo,
            dailyCapOverride: r.dailyPlannedQty ? Number(r.dailyPlannedQty) : null,
            startOverride: r.plannedStartDate || null
          });
        }
      }
    }

    await recordScheduleVersion({
      changeType: 'excel_import',
      changedBy: importedBy,
      reason: `Excel import: ${fileName}`,
      summary: `Imported ${insertedCount} new orders from ${fileName}`
    });

    res.status(201).json({ importRecord, insertedCount });
  } catch (err) {
    next(err);
  }
});

// IoT Sync & Actual Daily Production
router.post('/iot/sync', async (req, res, next) => {
  try {
    const result = await syncFromIoT();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/production/daily', async (req, res, next) => {
  try {
    const { lineId, ocNo, style, date, actualQty, hourlyOutput = [] } = req.body;
    const doc = await DailyProduction.findOneAndUpdate(
      { lineId: Number(lineId), ocNo: String(ocNo), date: String(date) },
      {
        lineId: Number(lineId),
        ocNo: String(ocNo),
        style: String(style || ''),
        date: String(date),
        actualQty: Number(actualQty) || 0,
        hourlyOutput,
        source: 'manual'
      },
      { upsert: true, new: true }
    );
    await recordScheduleVersion({
      changeType: 'auto_recalc',
      changedBy: req.body.changedBy || 'supervisor',
      reason: `Actual production recorded: ${actualQty} pcs on ${date}`,
      affectedOcNo: ocNo,
      affectedLineId: Number(lineId),
      summary: `Recorded ${actualQty} pcs for ${ocNo} on Line ${lineId} (${date})`
    });
    res.status(201).json(doc);
  } catch (err) {
    next(err);
  }
});

// Alerts
router.post('/alerts/sync', async (req, res, next) => {
  try {
    const items = Array.isArray(req.body.alerts) ? req.body.alerts : [];
    for (const a of items) {
      await Alert.findOneAndUpdate(
        { fingerprint: a.fingerprint },
        { $setOnInsert: a },
        { upsert: true, new: true }
      );
    }
    res.json({ ok: true, count: items.length });
  } catch (err) {
    next(err);
  }
});

router.put('/alerts/:id/resolve', async (req, res, next) => {
  try {
    const updated = await Alert.findByIdAndUpdate(
      req.params.id,
      { resolved: true, resolvedBy: req.body.resolvedBy || 'admin', resolvedAt: new Date() },
      { new: true }
    );
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// Master Settings & Users
router.put('/settings', async (req, res, next) => {
  try {
    const updated = await MasterSettings.findOneAndUpdate(
      { key: 'default' },
      { $set: req.body },
      { upsert: true, new: true }
    );
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.post('/users', async (req, res, next) => {
  try {
    const { username, password, fullName, role } = req.body;
    const created = await User.create({
      username,
      passwordHash: password || 'changeme123',
      fullName: fullName || username,
      role: role || 'planner'
    });
    res.status(201).json({ _id: created._id, username: created.username, fullName: created.fullName, role: created.role });
  } catch (err) {
    next(err);
  }
});

// Future T&A Adapter
router.get('/tna/:ocNo', async (req, res, next) => {
  try {
    const status = await getTnaReadinessStatus(req.params.ocNo);
    res.json(status);
  } catch (err) {
    next(err);
  }
});

// Machine Matrix (Masters)
router.get('/machine-matrix', async (req, res, next) => {
  try {
    const items = await MachineMatrix.find({}).sort({ line: 1, machineName: 1 }).lean();
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.post('/machine-matrix', async (req, res, next) => {
  try {
    const line = String(req.body?.line || '').trim();
    const machineName = String(req.body?.machineName || '').trim();
    if (!line || !machineName) {
      return res.status(400).json({ error: 'Line and Machine Name are required' });
    }
    const created = await MachineMatrix.create({ line, machineName });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/machine-matrix/:id', async (req, res, next) => {
  try {
    const line = String(req.body?.line || '').trim();
    const machineName = String(req.body?.machineName || '').trim();
    if (!line || !machineName) {
      return res.status(400).json({ error: 'Line and Machine Name are required' });
    }
    const updated = await MachineMatrix.findByIdAndUpdate(
      req.params.id,
      { line, machineName },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ error: 'Machine matrix entry not found' });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/machine-matrix/:id', async (req, res, next) => {
  try {
    const deleted = await MachineMatrix.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Machine matrix entry not found' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/machine-matrix/bulk', async (req, res, next) => {
  try {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const items = rawItems
      .map((item) => ({
        line: String(item?.line || '').trim(),
        machineName: String(item?.machineName || '').trim()
      }))
      .filter((item) => item.line && item.machineName);

    if (items.length === 0) {
      return res.status(400).json({ error: 'No valid rows with Line and Machine Name found' });
    }

    if (req.body?.replaceAll) {
      await MachineMatrix.deleteMany({});
    }

    const inserted = await MachineMatrix.insertMany(items);
    const allItems = await MachineMatrix.find({}).sort({ line: 1, machineName: 1 }).lean();
    res.status(201).json({ insertedCount: inserted.length, items: allItems });
  } catch (err) {
    next(err);
  }
});

function normalizeObType(val) {
  const s = String(val || '').trim().toLowerCase();
  if (s === 'medium') return 'Medium';
  if (s === 'hard') return 'Hard';
  return 'Normal';
}

// OB Master (Masters)
router.get('/ob-master', async (req, res, next) => {
  try {
    const items = await ObMaster.find({}).sort({ styleName: 1, operation: 1 }).lean();
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.post('/ob-master', async (req, res, next) => {
  try {
    const operation = String(req.body?.operation || '').trim();
    const styleName = String(req.body?.styleName || '').trim();
    const smv = Number(req.body?.smv);
    const type = normalizeObType(req.body?.type);
    if (!operation || !styleName || Number.isNaN(smv) || smv < 0) {
      return res.status(400).json({ error: 'Operation, Style Name, and valid SMV are required' });
    }
    const created = await ObMaster.create({ operation, smv, styleName, type });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/ob-master/:id', async (req, res, next) => {
  try {
    const operation = String(req.body?.operation || '').trim();
    const styleName = String(req.body?.styleName || '').trim();
    const smv = Number(req.body?.smv);
    const type = normalizeObType(req.body?.type);
    if (!operation || !styleName || Number.isNaN(smv) || smv < 0) {
      return res.status(400).json({ error: 'Operation, Style Name, and valid SMV are required' });
    }
    const updated = await ObMaster.findByIdAndUpdate(
      req.params.id,
      { operation, smv, styleName, type },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ error: 'OB Master entry not found' });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/ob-master/:id', async (req, res, next) => {
  try {
    const deleted = await ObMaster.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'OB Master entry not found' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/ob-master/bulk', async (req, res, next) => {
  try {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const items = rawItems
      .map((item) => ({
        operation: String(item?.operation || '').trim(),
        styleName: String(item?.styleName || '').trim(),
        smv: Number(item?.smv),
        type: normalizeObType(item?.type)
      }))
      .filter((item) => item.operation && item.styleName && !Number.isNaN(item.smv) && item.smv >= 0);

    if (items.length === 0) {
      return res.status(400).json({ error: 'No valid rows with Operation, SMV, and Style Name found' });
    }

    if (req.body?.replaceAll) {
      await ObMaster.deleteMany({});
    }

    const inserted = await ObMaster.insertMany(items);
    const allItems = await ObMaster.find({}).sort({ styleName: 1, operation: 1 }).lean();
    res.status(201).json({ insertedCount: inserted.length, items: allItems });
  } catch (err) {
    next(err);
  }
});

// Live IoT -> Visual & Dynamic Planning Rollover
router.post('/production/sync-rollover', async (req, res, next) => {
  try {
    const targetDate = req.body?.date || new Date().toISOString().slice(0, 10);
    const live = await getLiveProduction(targetDate);
    const rows = Array.isArray(live?.rows) ? live.rows : [];

    const schedules = await Schedule.find({ process: 'Sewing' }).sort({ lineId: 1, position: 1 });
    const orders = await Order.find({}).lean();
    const orderByOc = new Map(orders.map((o) => [o.ocNo, o]));

    let updatedCount = 0;
    const details = [];

    for (const row of rows) {
      const lineMatch = String(row.lineNo || '').match(/\d+/);
      const lineId = lineMatch ? Number(lineMatch[0]) : null;
      const styleKey = String(row.styleNo || '').trim().toLowerCase();
      const actualPieces = Number(row.totalPieces || 0);
      if (!lineId || !styleKey) continue;

      const sched = schedules.find((s) => {
        if (s.lineId !== lineId) return false;
        const ord = orderByOc.get(s.ocNo);
        const sStyle = String(ord?.style || s.ocNo || '').trim().toLowerCase();
        return sStyle === styleKey || s.ocNo.toLowerCase() === styleKey;
      });
      if (!sched) continue;

      const dailyTarget = Number(sched.daily || 0);
      if (dailyTarget <= 0) continue;

      if (actualPieces < dailyTarget) {
        const remaining = dailyTarget - actualPieces;
        await DailyProduction.findOneAndUpdate(
          { date: targetDate, lineId, ocNo: sched.ocNo },
          { date: targetDate, lineId, ocNo: sched.ocNo, planned: dailyTarget, actual: actualPieces, remaining },
          { upsert: true, new: true }
        );
        // Roll over remaining pieces into schedule qty so next working day absorbs it
        sched.qty = Number(sched.qty || 0) + remaining;
        await sched.save();
        updatedCount++;
        details.push({ lineId, ocNo: sched.ocNo, planned: dailyTarget, actual: actualPieces, rolledOver: remaining });
      } else {
        // Completed today + remaining: do not change dynamically
        details.push({ lineId, ocNo: sched.ocNo, planned: dailyTarget, actual: actualPieces, rolledOver: 0 });
      }
    }

    res.json({ liveDate: targetDate, updatedCount, details });
  } catch (err) {
    next(err);
  }
});

// Auto-schedule an upcoming style based on previous daily actual output + delivery date
router.post('/schedules/auto-schedule-style', async (req, res, next) => {
  try {
    const ocNo = String(req.body?.ocNo || '').trim();
    const process = String(req.body?.process || 'Sewing').trim();
    if (!ocNo) return res.status(400).json({ error: 'ocNo is required' });

    const order = await Order.findOne({ ocNo }).lean();
    if (!order) return res.status(404).json({ error: 'Order not found' });

    const lines = await Line.find({}).sort({ id: 1 }).lean();
    if (lines.length === 0) return res.status(400).json({ error: 'No lines configured' });

    const recentProd = await DailyProduction.find({}).sort({ date: -1 }).limit(100).lean();
    const avgByLine = new Map();
    for (const p of recentProd) {
      if (!avgByLine.has(p.lineId)) avgByLine.set(p.lineId, []);
      if (Number(p.actual) > 0) avgByLine.get(p.lineId).push(Number(p.actual));
    }

    const existingSchedules = await Schedule.find({ process }).lean();
    let bestLine = lines[0];
    let bestScore = Infinity;
    let bestDaily = lines[0]?.cap?.[process] || 800;

    for (const line of lines) {
      const actuals = avgByLine.get(line.id) || [];
      const avgActual = actuals.length > 0
        ? Math.round(actuals.reduce((a, b) => a + b, 0) / actuals.length)
        : (line.cap?.[process] || 800);
      const lineLoadDays = existingSchedules
        .filter((s) => s.lineId === line.id)
        .reduce((sum, s) => sum + Math.ceil((s.qty || 0) / Math.max(1, s.daily || avgActual)), 0);
      const newDays = Math.ceil((order.qty || 0) / Math.max(1, avgActual));
      const score = lineLoadDays + newDays;
      if (score < bestScore) {
        bestScore = score;
        bestLine = line;
        bestDaily = avgActual;
      }
    }

    const maxPos = existingSchedules
      .filter((s) => s.lineId === bestLine.id)
      .reduce((m, s) => Math.max(m, s.position ?? -1), -1);

    const created = await Schedule.create({
      process,
      lineId: bestLine.id,
      position: maxPos + 1,
      ocNo: order.ocNo,
      qty: order.qty,
      daily: bestDaily,
      mp: bestLine.mp || 30,
      startDate: new Date().toISOString().slice(0, 10)
    });

    res.status(201).json({ schedule: created, lineId: bestLine.id, daily: bestDaily });
  } catch (err) {
    next(err);
  }
});

export default router;
