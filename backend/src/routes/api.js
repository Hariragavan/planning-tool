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
import ThreadStandard from '../models/ThreadStandard.js';
import StyleThreadConsumption from '../models/StyleThreadConsumption.js';
import OperationBulletin from '../models/OperationBulletin.js';
import OperationMaster from '../models/OperationMaster.js';
import SamMaster from '../models/SamMaster.js';
import StyleMaster from '../models/StyleMaster.js';
import MonthlyProductionPlan from '../models/MonthlyProductionPlan.js';
import EfficiencyProfile from '../models/EfficiencyProfile.js';
import MaterialItem from '../models/MaterialItem.js';
import TnaActivity from '../models/TnaActivity.js';
import Unit from '../models/Unit.js';
import MachineMaster from '../models/MachineMaster.js';
import SmvMaster from '../models/SmvMaster.js';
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

    const [schedules, orders, lines] = await Promise.all([
      Schedule.find({ process: 'Sewing' }).sort({ lineId: 1, position: 1 }),
      Order.find({}).lean(),
      Line.find({}).lean()
    ]);
    const orderByOc = new Map(orders.map((o) => [o.ocNo, o]));
    const lineById = new Map(lines.map((l) => [l.id, l]));

    let updatedCount = 0;
    let createdCount = 0;
    const details = [];

    for (const row of rows) {
      const lineMatch = String(row.lineId || row.lineNo || '').match(/\d+/);
      const lineId = lineMatch ? Number(lineMatch[0]) : null;
      const styleRaw = String(row.style || row.styleNo || '').trim();
      const styleKey = styleRaw.toLowerCase();
      const actualPieces = Number(row.totalPcs ?? row.totalPieces ?? 0);
      if (!lineId || !styleKey) continue;

      let sched = schedules.find((s) => {
        if (s.lineId !== lineId) return false;
        const ord = orderByOc.get(s.ocNo);
        const sStyle = String(ord?.style || s.ocNo || '').trim().toLowerCase();
        return sStyle === styleKey || s.ocNo.toLowerCase() === styleKey;
      });

      if (!sched) {
        let ord = orderByOc.get(styleRaw);
        if (!ord) {
          ord = await Order.create({
            ocNo: styleRaw,
            style: styleRaw,
            buyer: 'LIVE',
            qty: 1000,
            ordQty: 1000,
            prodQty: 1000,
            bal: 1000,
            delDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
            status: 'Open'
          });
          orderByOc.set(styleRaw, ord);
        }
        const lineObj = lineById.get(lineId);
        const defaultDaily = lineObj?.cap?.Sewing || 1000;
        const pos = schedules.filter((s) => s.lineId === lineId).length;
        sched = await Schedule.create({
          process: 'Sewing',
          lineId,
          position: pos,
          ocNo: ord.ocNo,
          qty: 1000,
          daily: defaultDaily,
          mp: lineObj?.mp || 30,
          startDate: targetDate
        });
        schedules.push(sched);
        createdCount++;
      }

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

// Thread Consumption Standard Master
router.get('/thread-standards', async (req, res, next) => {
  try {
    const items = await ThreadStandard.find({}).sort({ stitchType: 1, machineType: 1, spi: 1 }).lean();
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.post('/thread-standards', async (req, res, next) => {
  try {
    const stitchType = String(req.body?.stitchType || '').trim();
    const machineType = String(req.body?.machineType || '').trim();
    const spi = Number(req.body?.spi);
    const needleRatio = Number(req.body?.needleRatio ?? 0);
    const bobbinRatio = Number(req.body?.bobbinRatio ?? 0);
    const looperRatio = Number(req.body?.looperRatio ?? 0);
    const wastagePct = Number(req.body?.wastagePct ?? 0);
    const unit = String(req.body?.unit || 'meters').trim();

    if (!stitchType || !machineType || Number.isNaN(spi) || spi < 1) {
      return res.status(400).json({ error: 'Stitch Type, Machine Type, and valid SPI (>= 1) are required' });
    }
    if ([needleRatio, bobbinRatio, looperRatio, wastagePct].some((v) => Number.isNaN(v) || v < 0)) {
      return res.status(400).json({ error: 'Ratios and wastage percentage cannot be negative' });
    }
    const existing = await ThreadStandard.findOne({ stitchType, machineType, spi });
    if (existing) {
      return res.status(409).json({ error: 'Duplicate standard record for this Stitch Type, Machine Type, and SPI' });
    }

    const created = await ThreadStandard.create({
      stitchType, machineType, spi, needleRatio, bobbinRatio, looperRatio, wastagePct, unit, isActive: true
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/thread-standards/:id', async (req, res, next) => {
  try {
    const stitchType = String(req.body?.stitchType || '').trim();
    const machineType = String(req.body?.machineType || '').trim();
    const spi = Number(req.body?.spi);
    const needleRatio = Number(req.body?.needleRatio ?? 0);
    const bobbinRatio = Number(req.body?.bobbinRatio ?? 0);
    const looperRatio = Number(req.body?.looperRatio ?? 0);
    const wastagePct = Number(req.body?.wastagePct ?? 0);
    const unit = String(req.body?.unit || 'meters').trim();

    if (!stitchType || !machineType || Number.isNaN(spi) || spi < 1) {
      return res.status(400).json({ error: 'Stitch Type, Machine Type, and valid SPI (>= 1) are required' });
    }
    if ([needleRatio, bobbinRatio, looperRatio, wastagePct].some((v) => Number.isNaN(v) || v < 0)) {
      return res.status(400).json({ error: 'Ratios and wastage percentage cannot be negative' });
    }

    const updated = await ThreadStandard.findByIdAndUpdate(
      req.params.id,
      { stitchType, machineType, spi, needleRatio, bobbinRatio, looperRatio, wastagePct, unit },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ error: 'Thread standard not found' });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.patch('/thread-standards/:id/toggle', async (req, res, next) => {
  try {
    const item = await ThreadStandard.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Thread standard not found' });
    item.isActive = !item.isActive;
    await item.save();
    res.json(item);
  } catch (err) {
    next(err);
  }
});

// Style-wise Thread Consumption
router.get('/style-thread-consumption', async (req, res, next) => {
  try {
    const items = await StyleThreadConsumption.find({}).sort({ styleNumber: 1, operationNumber: 1 }).lean();
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.post('/style-thread-consumption', async (req, res, next) => {
  try {
    const b = req.body || {};
    const styleNumber = String(b.styleNumber || '').trim();
    const operationNumber = String(b.operationNumber || '').trim();
    const operationName = String(b.operationName || '').trim();
    const machineType = String(b.machineType || '').trim();
    const stitchType = String(b.stitchType || '').trim();
    const seamLengthCm = Number(b.seamLengthCm);
    const spi = Number(b.spi);
    const wastagePct = Number(b.wastagePct ?? 0);
    const calculatedConsumption = Number(b.calculatedConsumption ?? 0);
    const approvedConsumption = Number(b.approvedConsumption ?? calculatedConsumption);

    if (!styleNumber || !operationNumber || !operationName || !machineType || !stitchType) {
      return res.status(400).json({ error: 'Style, Operation, Machine Type, and Stitch Type are required' });
    }
    if (Number.isNaN(seamLengthCm) || seamLengthCm <= 0 || Number.isNaN(spi) || spi < 1 || wastagePct < 0) {
      return res.status(400).json({ error: 'Invalid Seam Length, SPI, or Wastage %' });
    }
    if (calculatedConsumption < 0 || approvedConsumption < 0) {
      return res.status(400).json({ error: 'Consumption values cannot be negative' });
    }

    const created = await StyleThreadConsumption.create({
      styleNumber,
      operationNumber,
      operationName,
      machineType,
      stitchType,
      seamLengthCm,
      spi,
      wastagePct,
      threadType: b.threadType || 'All',
      needleConsumption: Number(b.needleConsumption ?? 0),
      bobbinConsumption: Number(b.bobbinConsumption ?? 0),
      looperConsumption: Number(b.looperConsumption ?? 0),
      calculatedConsumption,
      approvedConsumption,
      unit: b.unit || 'meters'
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/style-thread-consumption/:id', async (req, res, next) => {
  try {
    const b = req.body || {};
    const approvedConsumption = Number(b.approvedConsumption);
    if (Number.isNaN(approvedConsumption) || approvedConsumption < 0) {
      return res.status(400).json({ error: 'Approved consumption must be >= 0' });
    }
    const updated = await StyleThreadConsumption.findByIdAndUpdate(
      req.params.id,
      {
        styleNumber: String(b.styleNumber || '').trim(),
        operationNumber: String(b.operationNumber || '').trim(),
        operationName: String(b.operationName || '').trim(),
        machineType: String(b.machineType || '').trim(),
        stitchType: String(b.stitchType || '').trim(),
        seamLengthCm: Number(b.seamLengthCm),
        spi: Number(b.spi),
        wastagePct: Number(b.wastagePct ?? 0),
        threadType: b.threadType || 'All',
        needleConsumption: Number(b.needleConsumption ?? 0),
        bobbinConsumption: Number(b.bobbinConsumption ?? 0),
        looperConsumption: Number(b.looperConsumption ?? 0),
        calculatedConsumption: Number(b.calculatedConsumption ?? 0),
        approvedConsumption,
        unit: b.unit || 'meters'
      },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ error: 'Style thread consumption not found' });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/style-thread-consumption/:id', async (req, res, next) => {
  try {
    const deleted = await StyleThreadConsumption.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Record not found' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Thread Requirements integrated with Line Planning (Schedule + Order + StyleThreadConsumption)
router.get('/thread-requirements', async (req, res, next) => {
  try {
    const [schedules, orders, consumptions] = await Promise.all([
      Schedule.find({ process: 'Sewing' }).lean(),
      Order.find({}).lean(),
      StyleThreadConsumption.find({}).lean()
    ]);

    const orderByOc = new Map(orders.map((o) => [o.ocNo, o]));
    const consByStyle = new Map();
    for (const c of consumptions) {
      const key = String(c.styleNumber || '').trim().toLowerCase();
      if (!consByStyle.has(key)) {
        consByStyle.set(key, { totalPerGarment: 0, needle: 0, bobbin: 0, looper: 0 });
      }
      const entry = consByStyle.get(key);
      entry.totalPerGarment += Number(c.approvedConsumption || 0);
      entry.needle += Number(c.needleConsumption || 0);
      entry.bobbin += Number(c.bobbinConsumption || 0);
      entry.looper += Number(c.looperConsumption || 0);
    }

    const rows = schedules.map((s) => {
      const ord = orderByOc.get(s.ocNo);
      const styleNumber = String(ord?.style || s.ocNo || '').trim();
      const cons = consByStyle.get(styleNumber.toLowerCase()) || { totalPerGarment: 0, needle: 0, bobbin: 0, looper: 0 };
      const plannedQty = Number(s.qty || 0);
      const dailyQty = Number(s.daily || 0);
      return {
        date: s.startDate || '',
        lineId: s.lineId,
        ocNo: s.ocNo,
        styleNumber,
        plannedQty,
        dailyQty,
        approvedPerGarment: Number(cons.totalPerGarment.toFixed(4)),
        totalRequirement: Number((cons.totalPerGarment * plannedQty).toFixed(2)),
        dailyRequirement: Number((cons.totalPerGarment * dailyQty).toFixed(2)),
        needleRequirement: Number((cons.needle * plannedQty).toFixed(2)),
        bobbinRequirement: Number((cons.bobbin * plannedQty).toFixed(2)),
        looperRequirement: Number((cons.looper * plannedQty).toFixed(2))
      };
    });

    res.json({ rows });
  } catch (err) {
    next(err);
  }
});

// OB (Operation Bulletin) Master
function computeObTotals(operations = []) {
  const totalOperations = operations.length;
  const totalSam = Number(operations.reduce((s, op) => s + (Number(op.sam) || 0), 0).toFixed(4));
  const totalManpower = Number(operations.reduce((s, op) => s + (Number(op.manpower) || 0), 0).toFixed(2));
  return { totalOperations, totalSam, totalManpower };
}

router.get('/operation-bulletins', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query?.styleNumber) filter.styleNumber = new RegExp(String(req.query.styleNumber).trim(), 'i');
    if (req.query?.status && req.query.status !== 'ALL') filter.status = req.query.status;
    const items = await OperationBulletin.find(filter).sort({ updatedAt: -1 }).lean();
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.get('/operation-bulletins/suggest/:styleNumber', async (req, res, next) => {
  try {
    const styleNumber = String(req.params.styleNumber || '').trim();
    const productType = String(req.query?.productType || '').trim();
    const styleCategory = String(req.query?.styleCategory || '').trim();
    const escaped = styleNumber.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    const approvedOb = await OperationBulletin.findOne({
      styleNumber: new RegExp(`^${escaped}$`, 'i'),
      status: 'Approved'
    }).sort({ revisionNumber: -1 }).lean();

    let similarObs = [];
    if (!approvedOb && (productType || styleCategory)) {
      const orConds = [];
      if (productType) orConds.push({ productCategory: new RegExp(`^${productType.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
      if (styleCategory) orConds.push({ styleDescription: new RegExp(styleCategory.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') });
      if (orConds.length > 0) {
        const candidates = await OperationBulletin.find({ status: 'Approved', $or: orConds }).limit(5).lean();
        similarObs = candidates.map((c) => ({
          ...c,
          reason: productType && c.productCategory?.toLowerCase() === productType.toLowerCase()
            ? `Matching Product Type (${c.productCategory})`
            : `Matching Style Category`
        }));
      }
    }

    const [samOps, machines] = await Promise.all([
      ObMaster.find({}).lean(),
      MachineMatrix.find({}).lean()
    ]);

    res.json({
      approvedOb: approvedOb || null,
      similarObs,
      samSuggestions: samOps,
      machineSuggestions: Array.from(new Set(machines.map((m) => m.machineName).filter(Boolean)))
    });
  } catch (err) {
    next(err);
  }
});

router.post('/operation-bulletins/:id/duplicate', async (req, res, next) => {
  try {
    const src = await OperationBulletin.findById(req.params.id).lean();
    if (!src) return res.status(404).json({ error: 'Source OB not found' });
    const count = await OperationBulletin.countDocuments({});
    const obNumber = `OB-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(count + 1).padStart(4, '0')}`;
    const nextRev = (Number(src.revisionNumber) || 1) + 1;
    const created = await OperationBulletin.create({
      obNumber,
      styleNumber: src.styleNumber,
      styleDescription: src.styleDescription,
      buyer: src.buyer,
      productCategory: src.productCategory,
      obtc: src.obtc || {},
      revisionNumber: nextRev,
      effectiveDate: new Date().toISOString().slice(0, 10),
      status: 'Draft',
      operations: src.operations || [],
      totalOperations: src.totalOperations,
      totalSam: src.totalSam,
      totalManpower: src.totalManpower,
      createdBy: req.body?.createdBy || 'admin',
      modifiedBy: req.body?.createdBy || 'admin',
      revisionHistory: [{ revisionNumber: nextRev, status: 'Draft', changedBy: req.body?.createdBy || 'admin', note: `Duplicated from ${src.obNumber}` }]
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.post('/operation-bulletins', async (req, res, next) => {
  try {
    const b = req.body || {};
    const styleNumber = String(b.styleNumber || '').trim();
    if (!styleNumber) return res.status(400).json({ error: 'Style Number is required' });

    const operations = Array.isArray(b.operations) ? b.operations : [];
    const totals = computeObTotals(operations);
    const count = await OperationBulletin.countDocuments({});
    const obNumber = `OB-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(count + 1).padStart(4, '0')}`;
    const user = String(b.createdBy || 'admin');

    const created = await OperationBulletin.create({
      obNumber,
      styleNumber,
      styleDescription: String(b.styleDescription || '').trim(),
      buyer: String(b.buyer || '').trim(),
      productCategory: String(b.productCategory || '').trim(),
      obtc: b.obtc && typeof b.obtc === 'object' ? b.obtc : {},
      revisionNumber: Number(b.revisionNumber) || 1,
      effectiveDate: b.effectiveDate || new Date().toISOString().slice(0, 10),
      status: 'Draft',
      operations,
      ...totals,
      createdBy: user,
      modifiedBy: user,
      revisionHistory: [{ revisionNumber: Number(b.revisionNumber) || 1, status: 'Draft', changedBy: user, note: 'Created OB' }]
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/operation-bulletins/:id', async (req, res, next) => {
  try {
    const existing = await OperationBulletin.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'OB not found' });
    if (existing.status === 'Approved') {
      return res.status(400).json({ error: 'Approved OB cannot be overwritten. Create a new revision instead.' });
    }

    const b = req.body || {};
    const operations = Array.isArray(b.operations) ? b.operations : existing.operations;
    const totals = computeObTotals(operations);
    const user = String(b.modifiedBy || 'admin');

    existing.styleNumber = String(b.styleNumber || existing.styleNumber).trim();
    existing.styleDescription = String(b.styleDescription ?? existing.styleDescription).trim();
    existing.buyer = String(b.buyer ?? existing.buyer).trim();
    existing.productCategory = String(b.productCategory ?? existing.productCategory).trim();
    if (b.obtc && typeof b.obtc === 'object') existing.obtc = b.obtc;
    existing.effectiveDate = b.effectiveDate || existing.effectiveDate;
    existing.operations = operations;
    existing.totalOperations = totals.totalOperations;
    existing.totalSam = totals.totalSam;
    existing.totalManpower = totals.totalManpower;
    existing.modifiedBy = user;
    existing.revisionHistory.push({ revisionNumber: existing.revisionNumber, status: existing.status, changedBy: user, note: 'Updated OB' });

    await existing.save();
    res.json(existing);
  } catch (err) {
    next(err);
  }
});

router.patch('/operation-bulletins/:id/status', async (req, res, next) => {
  try {
    const ob = await OperationBulletin.findById(req.params.id);
    if (!ob) return res.status(404).json({ error: 'OB not found' });

    const nextStatus = String(req.body?.status || '').trim();
    const user = String(req.body?.changedBy || 'admin');
    const note = String(req.body?.note || '').trim();
    if (!['Draft', 'Pending Approval', 'Approved', 'Rejected', 'Inactive'].includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    ob.status = nextStatus;
    ob.modifiedBy = user;
    if (nextStatus === 'Approved') {
      ob.approvedBy = user;
      ob.approvedAt = new Date();
    }
    if (nextStatus === 'Rejected') {
      ob.rejectionReason = note;
    }
    ob.revisionHistory.push({ revisionNumber: ob.revisionNumber, status: nextStatus, changedBy: user, note: note || `Status changed to ${nextStatus}` });
    await ob.save();
    res.json(ob);
  } catch (err) {
    next(err);
  }
});

router.delete('/operation-bulletins/:id', async (req, res, next) => {
  try {
    const ob = await OperationBulletin.findById(req.params.id);
    if (!ob) return res.status(404).json({ error: 'OB not found' });
    if (ob.status === 'Approved') return res.status(400).json({ error: 'Cannot delete an Approved OB' });
    await ob.deleteOne();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Machine Master
router.get('/machine-master', async (req, res, next) => {
  try {
    res.json(await MachineMaster.find({}).sort({ machineName: 1 }).lean());
  } catch (err) { next(err); }
});

router.post('/machine-master', async (req, res, next) => {
  try {
    const machineName = String(req.body?.machineName || '').trim();
    if (!machineName) return res.status(400).json({ error: 'Machine name is required' });
    if (await MachineMaster.findOne({ machineName })) return res.status(409).json({ error: 'Machine name already exists' });
    res.status(201).json(await MachineMaster.create({ machineName }));
  } catch (err) { next(err); }
});

router.put('/machine-master/:id', async (req, res, next) => {
  try {
    const machineName = String(req.body?.machineName || '').trim();
    if (!machineName) return res.status(400).json({ error: 'Machine name is required' });
    if (await MachineMaster.findOne({ machineName, _id: { $ne: req.params.id } })) return res.status(409).json({ error: 'Machine name already exists' });
    const updated = await MachineMaster.findByIdAndUpdate(req.params.id, { machineName }, { new: true, runValidators: true });
    if (!updated) return res.status(404).json({ error: 'Machine not found' });
    await OperationMaster.updateMany({ machineRef: updated._id }, { $set: { defaultMachineType: machineName } });
    await SmvMaster.updateMany({ 'rows.machineRef': updated._id }, { $set: { 'rows.$[row].machineName': machineName } }, { arrayFilters: [{ 'row.machineRef': updated._id }] });
    res.json(updated);
  } catch (err) { next(err); }
});

router.delete('/machine-master/:id', async (req, res, next) => {
  try {
    const machine = await MachineMaster.findById(req.params.id);
    if (!machine) return res.status(404).json({ error: 'Machine not found' });
    if (await OperationMaster.exists({ $or: [{ machineRef: machine._id }, { defaultMachineType: machine.machineName }] })) {
      return res.status(409).json({ error: 'Machine is assigned to an operation. Reassign the operation first.' });
    }
    await machine.deleteOne();
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// Operation Master
router.get('/operation-master', async (req, res, next) => {
  try {
    const items = await OperationMaster.find({}).sort({ createdAt: -1 }).lean();
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.post('/operation-master', async (req, res, next) => {
  try {
    const b = req.body || {};
    const operationName = String(b.operationName || '').trim();
    const operationDescription = String(b.operationDescription || '').trim();
    const machine = b.machineRef
      ? await MachineMaster.findById(b.machineRef)
      : b.machineName
        ? await MachineMaster.findOne({ machineName: String(b.machineName).trim(), status: 'Active' })
        : null;
    if (!operationName || !machine) return res.status(400).json({ error: 'Operation name and an active machine are required' });
    let sequence = (await OperationMaster.countDocuments({})) + 1;
    let operationCode = String(b.operationCode || '').trim().toUpperCase();
    if (!operationCode) {
      do { operationCode = `OPM-${String(sequence++).padStart(4, '0')}`; }
      while (await OperationMaster.exists({ operationCode }));
    }
    if (await OperationMaster.exists({ operationCode })) return res.status(409).json({ error: `Operation Code "${operationCode}" already exists` });
    if (await OperationMaster.findOne({ operationName, machineRef: machine._id })) return res.status(409).json({ error: 'This operation and machine combination already exists' });

    const created = await OperationMaster.create({
      operationId: operationCode,
      operationCode,
      operationName,
      operationCategory: String(b.operationCategory || 'General').trim(),
      operationDescription,
      machineRef: machine._id,
      defaultMachineType: machine.machineName,
      status: 'Active'
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/operation-master/:id', async (req, res, next) => {
  try {
    const current = await OperationMaster.findById(req.params.id);
    if (!current) return res.status(404).json({ error: 'Operation not found' });
    const b = req.body || {};
    const operationCode = String(b.operationCode || current.operationCode).trim().toUpperCase();
    const operationName = String(b.operationName || '').trim();
    const operationCategory = String(b.operationCategory || current.operationCategory || 'General').trim();
    const operationDescription = String(b.operationDescription ?? current.operationDescription ?? '').trim();
    const machine = b.machineRef
      ? await MachineMaster.findById(b.machineRef)
      : b.machineName
        ? await MachineMaster.findOne({ machineName: String(b.machineName).trim(), status: 'Active' })
        : await MachineMaster.findById(current.machineRef);
    if (!operationName || !machine) return res.status(400).json({ error: 'Operation name and an active machine are required' });

    const dup = await OperationMaster.findOne({ operationCode, _id: { $ne: req.params.id } });
    if (dup) return res.status(409).json({ error: `Operation Code "${operationCode}" already exists` });

    const updated = await OperationMaster.findByIdAndUpdate(
      req.params.id,
      { operationId: operationCode, operationCode, operationName, operationCategory, operationDescription, machineRef: machine._id, defaultMachineType: machine.machineName },
      { new: true, runValidators: true }
    );
    await SmvMaster.updateMany({ 'rows.operationRef': updated._id }, { $set: { 'rows.$[row].operationId': updated.operationId, 'rows.$[row].operationName': updated.operationName, 'rows.$[row].machineRef': machine._id, 'rows.$[row].machineName': machine.machineName } }, { arrayFilters: [{ 'row.operationRef': updated._id }] });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/operation-master/:id', async (req, res, next) => {
  try {
    const operation = await OperationMaster.findById(req.params.id);
    if (!operation) return res.status(404).json({ error: 'Operation not found' });
    if (await SmvMaster.exists({ 'rows.operationRef': operation._id })) {
      return res.status(409).json({ error: 'Operation is used by an SMV type. Remove it from that type first.' });
    }
    if (await SamMaster.exists({ operationId: operation.operationId })) {
      return res.status(409).json({ error: 'Operation is used by a legacy SAM record. Remove that record first.' });
    }
    await operation.deleteOne();
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.patch('/operation-master/:id/status', async (req, res, next) => {
  try {
    const op = await OperationMaster.findById(req.params.id);
    if (!op) return res.status(404).json({ error: 'Operation not found' });
    op.status = op.status === 'Active' ? 'Inactive' : 'Active';
    await op.save();
    res.json(op);
  } catch (err) {
    next(err);
  }
});

// SMV Master: each type contains operation rows with category-specific SAM values.
async function normalizeSmvRows(rows = []) {
  if (!Array.isArray(rows)) throw new Error('SMV rows must be an array');
  const normalized = [];
  for (const [index, item] of rows.entries()) {
    const operation = await OperationMaster.findById(item.operationRef);
    if (!operation) throw new Error(`Row ${index + 1}: operation was not found`);
    const machine = item.machineRef
      ? await MachineMaster.findById(item.machineRef)
      : await MachineMaster.findOne({ machineName: String(item.machineName || '').trim(), status: 'Active' });
    if (!machine) throw new Error(`Row ${index + 1}: machine was not found`);
    const kidsSam = Number(item.kidsSam);
    const womensSam = Number(item.womensSam);
    const mensSam = Number(item.mensSam);
    if ([kidsSam, womensSam, mensSam].some((value) => !Number.isFinite(value) || value < 0) || kidsSam + womensSam + mensSam <= 0) {
      throw new Error(`Row ${index + 1}: enter a SAM value for at least one category`);
    }
    normalized.push({
      _id: item._id || undefined,
      operationRef: operation._id,
      operationId: operation.operationId,
      operationName: operation.operationName,
      machineRef: machine._id,
      machineName: machine.machineName,
      kidsSam,
      womensSam,
      mensSam
    });
  }
  return normalized;
}

function normalizeStyleColors(colors = []) {
  if (!Array.isArray(colors)) throw new Error('Colors must be an array');
  return colors.map((entry, index) => {
    const color = String(entry?.color || '').trim();
    const quantity = Number(entry?.quantity || 0);
    if (!Number.isFinite(quantity) || quantity < 0) throw new Error(`Color ${index + 1}: quantity must be zero or greater`);
    return { color, quantity };
  }).filter((entry) => entry.color);
}

router.get('/smv-master', async (req, res, next) => {
  try {
    const legacy = await SmvMaster.findOne({ smvType: 'Basic Style SMV' });
    const styleOneExists = await SmvMaster.exists({ smvType: 'Style 1' });
    if (legacy && !styleOneExists) { legacy.smvType = 'Style 1'; await legacy.save(); }
    res.json(await SmvMaster.find({}).sort({ createdAt: 1 }).lean());
  }
  catch (err) { next(err); }
});

router.get('/smv-master/resolve', async (req, res, next) => {
  try {
    const { operationId, smvType, category } = req.query;
    const field = ({ Kids: 'kidsSam', Womens: 'womensSam', Mens: 'mensSam' })[category];
    if (!operationId || !field) return res.status(400).json({ error: 'operationId and category (Kids, Womens, or Mens) are required' });
    const query = { rows: { $elemMatch: { operationId: String(operationId) } } };
    if (smvType) query.smvType = String(smvType);
    const masters = await SmvMaster.find(query).lean();
    const matches = masters.flatMap((master) => master.rows
      .filter((row) => row.operationId === String(operationId))
      .map((row) => ({ smvType: master.smvType, sam: row[field], machineName: row.machineName })));
    if (!matches.length) return res.json({ found: false });
    const preferred = matches.find((match) => match.smvType === smvType) || matches[0];
    res.json({ found: true, ...preferred });
  } catch (err) { next(err); }
});

router.post('/smv-master', async (req, res, next) => {
  try {
    const smvType = String(req.body?.smvType || '').trim();
    if (!smvType) return res.status(400).json({ error: 'SMV type name is required' });
    if (await SmvMaster.findOne({ smvType })) return res.status(409).json({ error: 'SMV type already exists' });
    const rows = await normalizeSmvRows(req.body.rows || []);
    res.status(201).json(await SmvMaster.create({ smvType, styleNumber: req.body.styleNumber || '', ioNumber: req.body.ioNumber || '', poNumber: req.body.poNumber || '', colors: normalizeStyleColors(req.body.colors || []), rows }));
  } catch (err) {
    if (err.message.startsWith('Row ') || err.message.startsWith('Color ') || err.message === 'Colors must be an array' || err.message === 'SMV rows must be an array') return res.status(400).json({ error: err.message });
    next(err);
  }
});

router.put('/smv-master/:id', async (req, res, next) => {
  try {
    const existing = await SmvMaster.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'SMV type not found' });
    const smvType = String(req.body?.smvType || existing.smvType).trim();
    if (await SmvMaster.findOne({ smvType, _id: { $ne: existing._id } })) return res.status(409).json({ error: 'SMV type already exists' });
    existing.smvType = smvType;
    existing.styleNumber = req.body.styleNumber ?? existing.styleNumber;
    existing.ioNumber = req.body.ioNumber ?? existing.ioNumber;
    existing.poNumber = req.body.poNumber ?? existing.poNumber;
    existing.colors = req.body.colors === undefined ? existing.colors : normalizeStyleColors(req.body.colors);
    existing.rows = await normalizeSmvRows(req.body.rows || []);
    await existing.save();
    res.json(existing);
  } catch (err) {
    if (err.message.startsWith('Row ') || err.message.startsWith('Color ') || err.message === 'Colors must be an array' || err.message === 'SMV rows must be an array') return res.status(400).json({ error: err.message });
    next(err);
  }
});

router.delete('/smv-master/:id', async (req, res, next) => {
  try {
    const deleted = await SmvMaster.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'SMV type not found' });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// Legacy SAM Master (kept for existing planning setup lookups)
function datesOverlap(fromA, toA, fromB, toB) {
  const endA = toA || '9999-12-31';
  const endB = toB || '9999-12-31';
  return fromA <= endB && fromB <= endA;
}

router.get('/sam-master', async (req, res, next) => {
  try {
    const items = await SamMaster.find({}).sort({ createdAt: -1 }).lean();
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.get('/sam-master/resolve', async (req, res, next) => {
  try {
    const operationId = String(req.query?.operationId || '').trim();
    const styleNumber = String(req.query?.styleNumber || '').trim();
    const productType = String(req.query?.productType || '').trim();
    const styleCategory = String(req.query?.styleCategory || '').trim();
    const date = String(req.query?.date || new Date().toISOString().slice(0, 10)).trim();

    if (!operationId) return res.status(400).json({ error: 'operationId is required' });

    const candidates = await SamMaster.find({
      operationId,
      status: 'Active',
      effectiveFrom: { $lte: date },
      $or: [{ effectiveTo: '' }, { effectiveTo: { $gte: date } }]
    }).lean();

    const pick = (fn, source) => {
      const matches = candidates.filter(fn);
      if (matches.length > 1) return { conflict: true, matches, source };
      if (matches.length === 1) return { conflict: false, record: matches[0], source };
      return null;
    };

    const result =
      (styleNumber && pick((c) => c.styleNumber.toLowerCase() === styleNumber.toLowerCase(), 'Style-Specific SAM')) ||
      (productType && pick((c) => !c.styleNumber && c.productType.toLowerCase() === productType.toLowerCase(), 'Product-Type SAM')) ||
      (styleCategory && pick((c) => !c.styleNumber && !c.productType && c.styleCategory.toLowerCase() === styleCategory.toLowerCase(), 'Style-Category SAM')) ||
      pick((c) => !c.styleNumber && !c.productType && !c.styleCategory, 'Generic Operation SAM');

    if (!result) return res.json({ found: false, record: null, source: null });
    if (result.conflict) return res.status(409).json({ error: `Conflicting active SAM records found for ${result.source}`, matches: result.matches });
    res.json({ found: true, record: result.record, source: result.source });
  } catch (err) {
    next(err);
  }
});

router.post('/sam-master', async (req, res, next) => {
  try {
    const b = req.body || {};
    const operationId = String(b.operationId || '').trim();
    const samValue = Number(b.samValue);
    const effectiveFrom = String(b.effectiveFrom || '').trim();
    const effectiveTo = String(b.effectiveTo || '').trim();
    const styleNumber = String(b.styleNumber || '').trim();
    const styleCategory = String(b.styleCategory || '').trim();
    const productType = String(b.productType || '').trim();

    if (!operationId || Number.isNaN(samValue) || samValue <= 0 || !effectiveFrom) {
      return res.status(400).json({ error: 'Operation, positive SAM Value, and Effective From Date are required' });
    }
    if (effectiveTo && effectiveTo < effectiveFrom) {
      return res.status(400).json({ error: 'Effective To Date cannot be before Effective From Date' });
    }

    const op = await OperationMaster.findOne({ operationId }).lean();
    if (!op) return res.status(404).json({ error: 'Selected Operation not found in Operation Master' });

    const existingSameScope = await SamMaster.find({
      operationId,
      styleNumber,
      styleCategory,
      productType,
      status: 'Active'
    }).lean();

    const overlap = existingSameScope.find((e) => datesOverlap(effectiveFrom, effectiveTo, e.effectiveFrom, e.effectiveTo));
    if (overlap) {
      return res.status(409).json({ error: `Overlapping active SAM record (${overlap.samId}) exists for this scope and date range` });
    }

    const count = await SamMaster.countDocuments({});
    const samId = `SAM-${String(count + 1).padStart(4, '0')}`;

    const created = await SamMaster.create({
      samId,
      operationRef: op._id,
      operationId: op.operationId,
      operationCode: op.operationCode,
      operationName: op.operationName,
      styleNumber,
      styleCategory,
      productType,
      samValue,
      effectiveFrom,
      effectiveTo,
      remarks: String(b.remarks || '').trim(),
      status: 'Active'
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/sam-master/:id', async (req, res, next) => {
  try {
    const b = req.body || {};
    const samValue = Number(b.samValue);
    const effectiveFrom = String(b.effectiveFrom || '').trim();
    const effectiveTo = String(b.effectiveTo || '').trim();
    if (Number.isNaN(samValue) || samValue <= 0 || !effectiveFrom) {
      return res.status(400).json({ error: 'Positive SAM Value and Effective From Date are required' });
    }
    if (effectiveTo && effectiveTo < effectiveFrom) {
      return res.status(400).json({ error: 'Effective To Date cannot be before Effective From Date' });
    }

    const updated = await SamMaster.findByIdAndUpdate(
      req.params.id,
      {
        styleNumber: String(b.styleNumber || '').trim(),
        styleCategory: String(b.styleCategory || '').trim(),
        productType: String(b.productType || '').trim(),
        samValue,
        effectiveFrom,
        effectiveTo,
        remarks: String(b.remarks || '').trim()
      },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ error: 'SAM record not found' });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.patch('/sam-master/:id/status', async (req, res, next) => {
  try {
    const item = await SamMaster.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'SAM record not found' });
    item.status = item.status === 'Active' ? 'Inactive' : 'Active';
    await item.save();
    res.json(item);
  } catch (err) {
    next(err);
  }
});

// Smart Production Setup Suggestion (Master-Data Driven)
router.get('/planning/smart-setup/:styleNumber', async (req, res, next) => {
  try {
    const styleNumber = String(req.params.styleNumber || '').trim();
    const lineId = req.query?.lineId ? Number(req.query.lineId) : null;
    const category = String(req.query?.category || '').trim();
    const difficulty = String(req.query?.difficulty || '').trim();
    if (!styleNumber) return res.status(400).json({ error: 'Style Number or Name is required' });

    const escaped = styleNumber.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const styleRegex = new RegExp(`^${escaped}$`, 'i');

    // 1. Check Style Master first (exact Style Name + Category + Difficulty, then Style Code + Category + Difficulty)
    let styleMasterMatch = null;
    if (category && difficulty) {
      styleMasterMatch =
        (await StyleMaster.findOne({ styleName: styleRegex, category: new RegExp(`^${category}$`, 'i'), difficultyLevel: new RegExp(`^${difficulty}$`, 'i'), status: 'Active' }).lean()) ||
        (await StyleMaster.findOne({ styleCode: styleRegex, category: new RegExp(`^${category}$`, 'i'), difficultyLevel: new RegExp(`^${difficulty}$`, 'i'), status: 'Active' }).lean());
    }

    const [order, obByStyle, obByRef, machines, threadConsumptions, lines] = await Promise.all([
      Order.findOne({ $or: [{ style: styleRegex }, { ocNo: styleRegex }] }).lean(),
      OperationBulletin.findOne({ styleNumber: styleRegex }).sort({ revisionNumber: -1 }).lean(),
      styleMasterMatch?.referenceObNumber
        ? OperationBulletin.findOne({ obNumber: styleMasterMatch.referenceObNumber }).lean()
        : Promise.resolve(null),
      MachineMatrix.find({}).lean(),
      StyleThreadConsumption.find({ styleNumber: styleRegex }).lean(),
      Line.find({}).lean()
    ]);

    const exactOb = obByRef || obByStyle;

    let obUsed = exactOb;
    let obSource = exactOb ? `Exact Style OB (${exactOb.obNumber} v${exactOb.revisionNumber})` : null;
    let isSimilarOb = false;

    if (!obUsed && order?.dept) {
      const similar = await OperationBulletin.findOne({
        productCategory: new RegExp(order.dept, 'i')
      }).sort({ revisionNumber: -1 }).lean();
      if (similar) {
        obUsed = similar;
        obSource = `Similar Style OB (${similar.styleNumber} - ${similar.obNumber})`;
        isSimilarOb = true;
      }
    }

    const lineObj = lineId ? lines.find((l) => l.id === lineId) : lines[0];
    const lineMachines = machines.filter((m) => !lineId || String(m.line).toLowerCase().includes(String(lineId)));

    // Machine requirements vs available
    const reqMachineCounts = new Map();
    const operations = (obUsed?.operations || []).map((op) => {
      const mType = op.machineType || '';
      if (mType) reqMachineCounts.set(mType, (reqMachineCounts.get(mType) || 0) + (Number(op.manpower) || 1));
      return {
        ...op,
        source: obSource || 'OB Master'
      };
    });

    const machineRequirements = Array.from(reqMachineCounts.entries()).map(([machineType, requiredQty]) => {
      const availableQty = lineMachines.filter((m) => m.machineName?.toLowerCase() === machineType.toLowerCase()).length;
      const shortage = Math.max(0, requiredQty - availableQty);
      return { machineType, requiredQty, availableQty, shortage, source: 'Machine Master' };
    });

    const requiredOperators = Number(operations.reduce((s, o) => s + (Number(o.manpower) || 0), 0).toFixed(2));
    const availableOperators = lineObj?.mp ?? null;

    const totalThreadPerGarment = Number(threadConsumptions.reduce((s, t) => s + (Number(t.approvedConsumption) || 0), 0).toFixed(4));

    const totalObSam = obUsed ? Number(obUsed.totalSam || 0) : null;
    const lineCapPerDay = lineObj?.cap?.Sewing ?? null;

    const missingData = [];
    if (!order && !styleMasterMatch) missingData.push('Style / Order Master record not found');
    if (!obUsed) missingData.push('OB not found for this style');
    if (threadConsumptions.length === 0) missingData.push('Thread Consumption Master not configured for this style');
    if (!lineObj) missingData.push('Line Capacity Master not configured');

    res.json({
      styleInfo: {
        styleNumber: styleMasterMatch?.styleCode || styleNumber,
        styleName: styleMasterMatch?.styleName || order?.style || obUsed?.styleDescription || '',
        productCategory: styleMasterMatch?.category || obUsed?.productCategory || order?.dept || '',
        productType: styleMasterMatch?.productType || order?.type || '',
        buyer: order?.buyer || obUsed?.buyer || '',
        orderQty: order?.ordQty || order?.qty || null,
        source: styleMasterMatch ? 'Style Master' : order ? 'Order/Style Master' : obUsed ? obSource : 'Missing'
      },
      obSource,
      isSimilarOb,
      operations,
      machineRequirements,
      manpower: {
        requiredOperators,
        availableOperators,
        shortage: availableOperators !== null ? Math.max(0, requiredOperators - availableOperators) : null,
        source: lineObj ? 'Line Capacity Master' : 'Missing'
      },
      threadRequirements: {
        items: threadConsumptions,
        totalPerGarment: totalThreadPerGarment,
        totalEstimated: order?.qty ? Number((totalThreadPerGarment * Number(order.qty)).toFixed(2)) : null,
        source: threadConsumptions.length > 0 ? 'Thread Consumption Master' : 'Missing'
      },
      attachments: {
        items: [],
        source: 'Attachment & Folder Master (Not Configured)'
      },
      capacity: {
        totalObSam,
        lineCapPerDay,
        source: obUsed ? 'Calculated from OB & Line Capacity' : 'Missing'
      },
      missingData
    });
  } catch (err) {
    next(err);
  }
});

// Style Master
router.get('/style-master', async (req, res, next) => {
  try {
    const items = await StyleMaster.find({}).sort({ styleName: 1, category: 1, difficultyLevel: 1 }).lean();
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.post('/style-master', async (req, res, next) => {
  try {
    const b = req.body || {};
    const styleName = String(b.styleName || '').trim();
    const styleCode = String(b.styleCode || '').trim();
    const category = String(b.category || '').trim();
    const difficultyLevel = String(b.difficultyLevel || 'Normal').trim();
    if (!styleName || !styleCode || !category) {
      return res.status(400).json({ error: 'Style Name, Style Code, and Category are required' });
    }
    const dup = await StyleMaster.findOne({ styleName, category, difficultyLevel });
    if (dup) {
      return res.status(409).json({ error: `Configuration already exists for ${styleName} (${category} / ${difficultyLevel})` });
    }
    const count = await StyleMaster.countDocuments({});
    const styleId = `STY-${String(count + 1).padStart(4, '0')}`;
    const created = await StyleMaster.create({
      styleId,
      styleName,
      styleCode,
      styleDescription: String(b.styleDescription || '').trim(),
      productType: String(b.productType || '').trim(),
      category,
      difficultyLevel,
      referenceObId: b.referenceObId || null,
      referenceObNumber: String(b.referenceObNumber || '').trim(),
      status: 'Active'
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/style-master/:id', async (req, res, next) => {
  try {
    const b = req.body || {};
    const updated = await StyleMaster.findByIdAndUpdate(
      req.params.id,
      {
        styleName: String(b.styleName || '').trim(),
        styleCode: String(b.styleCode || '').trim(),
        styleDescription: String(b.styleDescription || '').trim(),
        productType: String(b.productType || '').trim(),
        category: String(b.category || '').trim(),
        difficultyLevel: String(b.difficultyLevel || 'Normal').trim(),
        referenceObId: b.referenceObId || null,
        referenceObNumber: String(b.referenceObNumber || '').trim()
      },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ error: 'Style Master record not found' });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.patch('/style-master/:id/status', async (req, res, next) => {
  try {
    const item = await StyleMaster.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Style Master record not found' });
    item.status = item.status === 'Active' ? 'Inactive' : 'Active';
    await item.save();
    res.json(item);
  } catch (err) {
    next(err);
  }
});

// Monthly Production Planning Workspace
router.get('/monthly-plans', async (req, res, next) => {
  try {
    const plans = await MonthlyProductionPlan.find({}).sort({ createdAt: -1 }).lean();
    res.json(plans);
  } catch (err) {
    next(err);
  }
});

router.post('/monthly-plans', async (req, res, next) => {
  try {
    const b = req.body || {};
    const planName = String(b.planName || '').trim();
    const month = Number(b.month);
    const year = Number(b.year);
    const factory = String(b.factory || 'HO').trim();
    if (!planName || !month || !year || !b.startDate || !b.endDate) {
      return res.status(400).json({ error: 'Plan Name, Month, Year, Start Date, and End Date are required' });
    }
    const dup = await MonthlyProductionPlan.findOne({ month, year, factory, status: { $in: ['Confirmed', 'Active'] } });
    if (dup) {
      return res.status(409).json({ error: `An active/confirmed plan (${dup.planName}) already exists for ${month}/${year} (${factory})` });
    }
    const created = await MonthlyProductionPlan.create({
      planName,
      month,
      year,
      startDate: b.startDate,
      endDate: b.endDate,
      factory,
      floor: String(b.floor || 'Floor 1').trim(),
      status: 'Draft',
      createdBy: String(b.createdBy || 'admin'),
      allocations: Array.isArray(b.allocations) ? b.allocations : []
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/monthly-plans/:id', async (req, res, next) => {
  try {
    const plan = await MonthlyProductionPlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ error: 'Monthly plan not found' });
    const b = req.body || {};
    if (Array.isArray(b.allocations)) plan.allocations = b.allocations;
    if (b.status && ['Draft', 'Calculated'].includes(b.status)) plan.status = b.status;
    await plan.save();
    res.json(plan);
  } catch (err) {
    next(err);
  }
});

router.post('/monthly-plans/:id/confirm', async (req, res, next) => {
  try {
    const plan = await MonthlyProductionPlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ error: 'Monthly plan not found' });
    if (plan.baseline.length === 0) {
      plan.baseline = plan.allocations.map((a) => ({
        lineId: a.lineId,
        styleNumber: a.styleNumber,
        plannedQty: a.plannedQty,
        dailyTarget: a.dailyTarget,
        allocatedManpower: a.allocatedManpower,
        startDate: a.startDate,
        endDate: a.endDate
      }));
    }
    plan.status = 'Confirmed';
    await plan.save();
    res.json(plan);
  } catch (err) {
    next(err);
  }
});

router.post('/monthly-plans/:id/sync-iot', async (req, res, next) => {
  try {
    const plan = await MonthlyProductionPlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ error: 'Monthly plan not found' });

    const targetDate = req.body?.date || new Date().toISOString().slice(0, 10);
    const live = await getLiveProduction(targetDate);
    const rows = Array.isArray(live?.rows) ? live.rows : [];

    const unmatchedIot = [];
    for (const r of rows) {
      const lineId = Number(String(r.lineId || r.lineNo || '').match(/\d+/)?.[0] || 0);
      const styleKey = String(r.style || r.styleNo || '').trim().toLowerCase();
      const actual = Number(r.totalPcs ?? r.totalPieces ?? 0);
      if (!lineId || !styleKey) continue;

      const alloc = plan.allocations.find(
        (a) => a.lineId === lineId && a.styleNumber.toLowerCase() === styleKey
      );
      if (!alloc) {
        unmatchedIot.push({ lineId, style: r.style || r.styleNo, actual, status: 'Unplanned Production' });
        continue;
      }
      alloc.actualQty = actual;
      const target = Number(alloc.dailyTarget || 0);
      if (target > 0 && actual < target) {
        const remaining = Math.max(0, alloc.plannedQty - actual);
        const extraDays = Math.ceil(remaining / target);
        const suggestedEnd = new Date(new Date(alloc.startDate).getTime() + extraDays * 86400000).toISOString().slice(0, 10);
        if (suggestedEnd > alloc.endDate) {
          plan.rescheduleSuggestions.push({
            lineId: alloc.lineId,
            styleNumber: alloc.styleNumber,
            originalStart: alloc.startDate,
            originalEnd: alloc.endDate,
            suggestedStart: alloc.startDate,
            suggestedEnd,
            reason: `IoT actual (${actual}) < daily target (${target}); ${remaining} pcs remaining`,
            status: 'Pending'
          });
        }
      }
    }

    await plan.save();
    res.json({ plan, unmatchedIot, liveDate: targetDate });
  } catch (err) {
    next(err);
  }
});

router.patch('/monthly-plans/:id/suggestions/:sugId', async (req, res, next) => {
  try {
    const plan = await MonthlyProductionPlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ error: 'Monthly plan not found' });
    const sug = plan.rescheduleSuggestions.id(req.params.sugId);
    if (!sug) return res.status(404).json({ error: 'Suggestion not found' });

    const action = req.body?.status;
    if (!['Approved', 'Rejected'].includes(action)) return res.status(400).json({ error: 'Invalid status' });

    sug.status = action;
    sug.reviewedBy = String(req.body?.reviewedBy || 'admin');
    sug.reviewedAt = new Date();

    if (action === 'Approved') {
      const alloc = plan.allocations.find((a) => a.lineId === sug.lineId && a.styleNumber === sug.styleNumber);
      if (alloc) {
        const origEnd = alloc.endDate;
        alloc.endDate = req.body?.suggestedEnd || sug.suggestedEnd;
        plan.revisions.push({
          revisionNumber: plan.revisions.length + 1,
          styleNumber: sug.styleNumber,
          lineId: sug.lineId,
          originalValue: origEnd,
          revisedValue: alloc.endDate,
          reason: sug.reason,
          approvedBy: sug.reviewedBy
        });
      }
    }
    await plan.save();
    res.json(plan);
  } catch (err) {
    next(err);
  }
});

// Efficiency Profiles (Learning Curve & Changeover)
router.get('/efficiency-profiles', async (req, res, next) => {
  try {
    res.json(await EfficiencyProfile.find({}).sort({ profileName: 1 }).lean());
  } catch (err) {
    next(err);
  }
});

router.post('/efficiency-profiles', async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.profileName) return res.status(400).json({ error: 'Profile Name is required' });
    const created = await EfficiencyProfile.create(b);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// Material Master & Inventory
router.get('/materials', async (req, res, next) => {
  try {
    res.json(await MaterialItem.find({}).sort({ materialCode: 1 }).lean());
  } catch (err) {
    next(err);
  }
});

router.post('/materials', async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.materialCode || !b.materialName) return res.status(400).json({ error: 'Material Code and Name are required' });
    const created = await MaterialItem.create(b);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/materials/:id', async (req, res, next) => {
  try {
    const updated = await MaterialItem.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!updated) return res.status(404).json({ error: 'Material not found' });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// Phase 5: MRP (Material Requirements Planning)
router.get('/mrp/requirements', async (req, res, next) => {
  try {
    const [schedules, orders, materials, threadCons] = await Promise.all([
      Schedule.find({ process: 'Sewing' }).lean(),
      Order.find({}).lean(),
      MaterialItem.find({ status: 'Active' }).lean(),
      StyleThreadConsumption.find({}).lean()
    ]);

    const orderByOc = new Map(orders.map((o) => [o.ocNo, o]));
    const threadByStyle = new Map();
    for (const t of threadCons) {
      const k = String(t.styleNumber || '').trim().toLowerCase();
      threadByStyle.set(k, (threadByStyle.get(k) || 0) + (Number(t.approvedConsumption) || 0));
    }

    let totalThreadDemand = 0;
    for (const s of schedules) {
      const ord = orderByOc.get(s.ocNo);
      const st = String(ord?.style || s.ocNo || '').trim().toLowerCase();
      totalThreadDemand += (threadByStyle.get(st) || 0) * (Number(s.qty) || 0);
    }

    const rows = materials.map((m) => {
      const demand = m.category === 'Thread' ? Number(totalThreadDemand.toFixed(2)) : 0;
      const netAvailable = Math.max(0, (Number(m.availableStock) || 0) - (Number(m.reservedStock) || 0));
      const shortage = Math.max(0, demand - netAvailable);
      return {
        ...m,
        demand,
        netAvailable,
        shortage,
        readinessPct: demand > 0 ? Math.min(100, Math.round((netAvailable / demand) * 100)) : 100
      };
    });

    res.json({ totalThreadDemand: Number(totalThreadDemand.toFixed(2)), rows });
  } catch (err) {
    next(err);
  }
});

// Phase 5: Pre-Production Critical Path (T&A)
router.get('/tna-activities', async (req, res, next) => {
  try {
    res.json(await TnaActivity.find({}).sort({ plannedCompletion: 1 }).lean());
  } catch (err) {
    next(err);
  }
});

router.post('/tna-activities', async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.ocNo || !b.styleNumber || !b.activityName) {
      return res.status(400).json({ error: 'OC No, Style Number, and Activity Name are required' });
    }
    const created = await TnaActivity.create(b);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// Phase 8: What-If Scenario Simulator (Isolated, does not modify live plan)
router.post('/monthly-plans/:id/scenario', async (req, res, next) => {
  try {
    const plan = await MonthlyProductionPlan.findById(req.params.id).lean();
    if (!plan) return res.status(404).json({ error: 'Monthly plan not found' });

    const effDeltaPct = Number(req.body?.efficiencyDeltaPct || 0);
    const mpDeltaPct = Number(req.body?.manpowerDeltaPct || 0);

    const originalTotal = (plan.allocations || []).reduce((s, a) => s + (Number(a.plannedQty) || 0), 0);
    const simulatedAllocs = (plan.allocations || []).map((a) => {
      const simEff = Math.max(10, Math.min(100, (Number(a.efficiency) || 70) + effDeltaPct));
      const simMp = Math.max(1, Math.round((Number(a.allocatedManpower) || 15) * (1 + mpDeltaPct / 100)));
      const sam = Number(a.sam) || 1;
      const mins = Number(a.workingMinutes) || 480;
      const simDaily = Math.max(1, Math.round((simMp * mins * (simEff / 100)) / sam));
      const simDays = Math.max(1, Math.ceil((Number(a.plannedQty) || 0) / simDaily));
      return {
        lineId: a.lineId,
        styleNumber: a.styleNumber,
        originalDaily: a.dailyTarget,
        simulatedDaily: simDaily,
        simulatedDays: simDays
      };
    });

    res.json({
      planName: plan.planName,
      originalTotal,
      efficiencyDeltaPct: effDeltaPct,
      manpowerDeltaPct: mpDeltaPct,
      simulatedAllocs
    });
  } catch (err) {
    next(err);
  }
});

export default router;
