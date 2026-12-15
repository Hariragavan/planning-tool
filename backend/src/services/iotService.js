import MasterSettings from '../models/MasterSettings.js';
import DailyProduction from '../models/DailyProduction.js';
import Order from '../models/Order.js';
import Schedule from '../models/Schedule.js';
import IntegrationSyncLog from '../models/IntegrationSyncLog.js';

const DEFAULT_IOT_BASE = 'http://182.71.80.9:5000/garments_settings/get_floor_wise_details';

export async function syncFromIoT(targetDate) {
  const settings = await MasterSettings.findOne({ key: 'default' }).lean();
  const iot = settings?.iotConfig;
  const dateStr = targetDate || new Date().toISOString().slice(0, 10);

  const baseUrl = (iot?.baseUrl && iot.baseUrl.trim()) ? iot.baseUrl.trim() : DEFAULT_IOT_BASE;
  const url = baseUrl.includes('?')
    ? baseUrl
    : `${baseUrl}?date=${dateStr}&unit_name=Esstee&floor_no=Unit-1%20Prepration&date2=${dateStr}`;

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (iot?.apiKey) headers['Authorization'] = `Bearer ${iot.apiKey}`;

    const res = await fetch(url, { headers });
    if (!res.ok) {
      throw new Error(`IoT API responded with HTTP ${res.status}`);
    }
    const payload = await res.json();

    if (payload['bw-api-status'] !== 'Success' || !payload.data_total) {
      throw new Error('Unexpected IoT API response format (missing data_total)');
    }

    const syncDate = (Array.isArray(payload.date_list) && payload.date_list[0]) || dateStr;
    const allOrders = await Order.find({}).lean();
    const norm = (s) => String(s || '').trim().replace(/\s+/g, '').toLowerCase();

    let synced = 0;
    for (const [lineKey, stylesObj] of Object.entries(payload.data_total)) {
      const lineId = Number(lineKey);
      if (!lineId || !stylesObj || typeof stylesObj !== 'object') continue;

      for (const [rawStyle, arr] of Object.entries(stylesObj)) {
        const style = String(rawStyle).trim();
        const entry = Array.isArray(arr) ? arr[0] : arr;
        const pcsCount = Number(entry?.pcs_count ?? entry?.pcs ?? 0);
        if (!style) continue;

        const matchedOrder = allOrders.find((o) => norm(o.style) === norm(style));
        const ocNo = matchedOrder ? matchedOrder.ocNo : style;

        // Extract h1..h10 hourly pcs from payload.data[lineKey][rawStyle][0]
        const hourlyObj = payload.data?.[lineKey]?.[rawStyle]?.[0] || {};
        const hourlyOutput = [];
        for (let h = 1; h <= 10; h++) {
          hourlyOutput.push(Number(hourlyObj[`h${h}`]?.pcs ?? 0));
        }

        await DailyProduction.findOneAndUpdate(
          { lineId, ocNo, date: syncDate },
          {
            lineId,
            ocNo,
            style,
            date: syncDate,
            actualQty: pcsCount,
            hourlyOutput,
            source: 'iot'
          },
          { upsert: true, new: true }
        );

        // Ensure the currently running IoT style is placed on its line in Visual & Dynamic Planning
        const alreadyOnLine = await Schedule.findOne({ process: 'Sewing', lineId, ocNo });
        if (!alreadyOnLine) {
          const count = await Schedule.countDocuments({ process: 'Sewing', lineId });
          await Schedule.create({
            process: 'Sewing',
            lineId,
            orderIndex: count,
            ocNo,
            startOverride: syncDate
          });
        }
        synced++;
      }
    }

    await IntegrationSyncLog.create({
      source: 'iot',
      status: 'SUCCESS',
      recordsSynced: synced,
      message: `Synchronized ${synced} style records from IoT (${syncDate}).`
    });

    return { ok: true, status: 'SUCCESS', recordsSynced: synced, date: syncDate };
  } catch (err) {
    await IntegrationSyncLog.create({
      source: 'iot',
      status: 'FAILED',
      recordsSynced: 0,
      message: `IoT sync failed: ${err.message}`
    });
    return { ok: false, status: 'FAILED', message: err.message, recordsSynced: 0 };
  }
}
