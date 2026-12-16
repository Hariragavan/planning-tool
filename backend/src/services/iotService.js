import MasterSettings from '../models/MasterSettings.js';
import DailyProduction from '../models/DailyProduction.js';
import Order from '../models/Order.js';
import Schedule from '../models/Schedule.js';
import IntegrationSyncLog from '../models/IntegrationSyncLog.js';
import { fetchAuthenticatedMesJson } from './mesClient.js';
import { buildProductionSnapshot } from './productionSnapshot.js';

const DEFAULT_IOT_URL = 'http://182.71.80.9:5000/garments_settings/get_floor_wise_details';

async function fetchFloorProductionPayload(targetDate, configuredBaseUrl = '') {
  const date = targetDate || new Date().toISOString().slice(0, 10);
  const baseUrl = process.env.IOT_API_URL || configuredBaseUrl || DEFAULT_IOT_URL;
  const url = new URL(baseUrl);
  url.searchParams.set('date', date);
  url.searchParams.set('date2', date);
  url.searchParams.set('unit_name', process.env.IOT_API_UNIT_NAME || 'Esstee Unit-1');
  url.searchParams.set('floor_no', process.env.IOT_API_FLOOR_NO || 'floor1');

  const payload = await fetchAuthenticatedMesJson(url);
  if (payload['bw-api-status'] !== 'Success' || !payload.data_total) {
    throw new Error('Unexpected IoT API response (missing successful data_total)');
  }
  return { payload, date };
}

export async function getLiveProduction(targetDate) {
  const { payload } = await fetchFloorProductionPayload(targetDate);
  return buildProductionSnapshot(payload);
}

export async function syncFromIoT(targetDate) {
  try {
    const settings = await MasterSettings.findOne({ key: 'default' }).lean();
    const { payload, date } = await fetchFloorProductionPayload(targetDate, settings?.iotConfig?.baseUrl);
    const snapshot = buildProductionSnapshot(payload);
    const allOrders = await Order.find({}).lean();
    const normalize = (value) => String(value || '').trim().replace(/\s+/g, '').toLowerCase();

    for (const row of snapshot.rows) {
      const lineId = Number(row.lineId);
      const style = row.style;
      const order = allOrders.find((candidate) => normalize(candidate.style) === normalize(style));
      const ocNo = order ? order.ocNo : style;
      const hourlyOutput = snapshot.hours.map((hour) => row.hourly[hour] || 0);

      await DailyProduction.findOneAndUpdate(
        { lineId, ocNo, date },
        { lineId, ocNo, style, date, actualQty: row.totalPcs, hourlyOutput, source: 'iot' },
        { upsert: true, new: true }
      );

      const alreadyOnLine = await Schedule.findOne({ process: 'Sewing', lineId, ocNo });
      if (!alreadyOnLine) {
        const count = await Schedule.countDocuments({ process: 'Sewing', lineId });
        await Schedule.create({ process: 'Sewing', lineId, orderIndex: count, ocNo, startOverride: date });
      }
    }

    await IntegrationSyncLog.create({
      source: 'iot',
      status: 'SUCCESS',
      recordsSynced: snapshot.rows.length,
      message: `Synchronized ${snapshot.rows.length} style records from IoT (${date}).`
    });
    return { ok: true, status: 'SUCCESS', recordsSynced: snapshot.rows.length, date };
  } catch (err) {
    await IntegrationSyncLog.create({ source: 'iot', status: 'FAILED', recordsSynced: 0, message: `IoT sync failed: ${err.message}` });
    return { ok: false, status: 'FAILED', message: err.message, recordsSynced: 0 };
  }
}
