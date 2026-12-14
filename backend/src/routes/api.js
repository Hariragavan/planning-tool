import express from 'express';
import Line from '../models/Line.js';
import Order from '../models/Order.js';
import Schedule from '../models/Schedule.js';
import Holiday from '../models/Holiday.js';
import ColourWise from '../models/ColourWise.js';
import Invoice from '../models/Invoice.js';
import LockedDaily from '../models/LockedDaily.js';
import { resetDatabase } from '../utils/seedData.js';

const router = express.Router();

async function getHydratedState() {
  const [lines, orders, schedulesRaw, holidays, colourWise, invoices, lockedRaw] = await Promise.all([
    Line.find({}).sort({ id: 1 }).lean(),
    Order.find({}).sort({ createdAt: -1 }).lean(),
    Schedule.find({}).sort({ orderIndex: 1 }).lean(),
    Holiday.find({}).sort({ date: 1 }).lean(),
    ColourWise.find({}).sort({ createdAt: -1 }).lean(),
    Invoice.find({}).sort({ createdAt: -1 }).lean(),
    LockedDaily.find({}).lean()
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

  return { lines, orders, schedules, holidays, colourWise, invoices, lockedDaily };
}

router.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'ctc-planning-backend' });
});

router.get('/state', async (req, res, next) => {
  try {
    const state = await getHydratedState();
    res.json(state);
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

export default router;
