import Line from '../models/Line.js';
import Order from '../models/Order.js';
import Schedule from '../models/Schedule.js';
import Holiday from '../models/Holiday.js';
import ColourWise from '../models/ColourWise.js';
import Invoice from '../models/Invoice.js';
import LockedDaily from '../models/LockedDaily.js';
import User from '../models/User.js';
import MasterSettings from '../models/MasterSettings.js';

export const INITIAL_HOLIDAYS = [
  { date: '2026-12-25', name: 'Christmas' },
  { date: '2027-01-01', name: 'New Year Day' },
  { date: '2027-01-14', name: 'Pongal Festival' },
  { date: '2027-01-26', name: 'Republic Day' }
];

export const INITIAL_LINES = [
  { id: 1,  name: 'Line 1',  cap: { Cutting: 1200, Sewing: 1000, Checking: 1100 }, mp: 36 },
  { id: 2,  name: 'Line 2',  cap: { Cutting: 1100, Sewing: 900,  Checking: 1000 }, mp: 32 },
  { id: 3,  name: 'Line 3',  cap: { Cutting: 1000, Sewing: 850,  Checking: 950  }, mp: 30 },
  { id: 4,  name: 'Line 4',  cap: { Cutting: 1250, Sewing: 1100, Checking: 1200 }, mp: 38 },
  { id: 5,  name: 'Line 5',  cap: { Cutting: 950,  Sewing: 800,  Checking: 900  }, mp: 28 },
  { id: 6,  name: 'Line 6',  cap: { Cutting: 1100, Sewing: 950,  Checking: 1050 }, mp: 34 },
  { id: 7,  name: 'Line 7',  cap: { Cutting: 900,  Sewing: 750,  Checking: 850  }, mp: 26 },
  { id: 8,  name: 'Line 8',  cap: { Cutting: 1300, Sewing: 1200, Checking: 1250 }, mp: 40 },
  { id: 9,  name: 'Line 9',  cap: { Cutting: 850,  Sewing: 700,  Checking: 800  }, mp: 25 },
  { id: 10, name: 'Line 10', cap: { Cutting: 1050, Sewing: 900,  Checking: 1000 }, mp: 32 }
];

export const INITIAL_ORDERS = [
  { buyer: 'MB',  dept: 'BOYS',   merch: 'JUSTIN',         type: 'EXPORT ORDER',   ocNo: 'CTC/25-26/E/115', style: 'B3260',          po: 'B3260 NAV',    ordDate: '2026-11-12', delDate: '2026-12-26', ordQty: 9500,  prodQty: 10000, uom: 'PCS',        shipped: 0,    bal: 9500,  unit: 'HO', shipStatus: 'PENDING', status: 'Open' },
  { buyer: 'MB',  dept: 'BOYS',   merch: 'JUSTIN',         type: 'EXPORT ORDER',   ocNo: 'CTC/25-26/E/117', style: 'B3260 RED',      po: 'B3260 RED',    ordDate: '2026-11-12', delDate: '2026-12-29', ordQty: 5000,  prodQty: 5300,  uom: 'PCS',        shipped: 0,    bal: 5000,  unit: 'HO', shipStatus: 'PENDING', status: 'Open' },
  { buyer: 'MB',  dept: 'BABIES', merch: 'JUSTIN',         type: 'EXPORT ORDER',   ocNo: 'CTC/25-26/E/119', style: 'Y2859',          po: 'Y2859 MNT',    ordDate: '2026-11-15', delDate: '2026-12-28', ordQty: 6000,  prodQty: 6300,  uom: '3 PCS PACK', shipped: 0,    bal: 6000,  unit: 'HO', shipStatus: 'PENDING', status: 'Open' },
  { buyer: 'GLO', dept: 'BABIES', merch: 'MOHANRAJ K',     type: 'DOMESTIC ORDER', ocNo: 'CTC/25-26/D/62',  style: 'AY36201',        po: 'AY36201',      ordDate: '2026-11-16', delDate: '2026-12-30', ordQty: 4200,  prodQty: 4400,  uom: '2 PCS SET',  shipped: 0,    bal: 4200,  unit: 'HO', shipStatus: 'PENDING', status: 'Open' },
  { buyer: 'RVA', dept: 'MENS',   merch: 'JUSTIN',         type: 'DOMESTIC ORDER', ocNo: 'CTC/25-26/D/69',  style: 'SA2042A',        po: '5052',         ordDate: '2026-11-18', delDate: '2027-01-04', ordQty: 4000,  prodQty: 4200,  uom: 'PCS',        shipped: 0,    bal: 4000,  unit: 'HO', shipStatus: 'PENDING', status: 'Open' },
  { buyer: 'GLO', dept: 'GIRLS',  merch: 'MOHANRAJ K',     type: 'DOMESTIC ORDER', ocNo: 'CTC/25-26/D/34',  style: 'AX67501',        po: 'AX67501',      ordDate: '2026-11-20', delDate: '2026-12-29', ordQty: 3540,  prodQty: 3720,  uom: '3 PCS PACK', shipped: 0,    bal: 3540,  unit: 'HO', shipStatus: 'PENDING', status: 'Open' },
  { buyer: 'FK',  dept: 'MEN',    merch: 'SADHAM HUSSAIN', type: 'EXPORT ORDER',   ocNo: 'CTC/25-26/E/112', style: 'M1273-A',        po: 'M1273-A',      ordDate: '2026-11-24', delDate: '2027-01-07', ordQty: 7200,  prodQty: 7500,  uom: 'PCS',        shipped: 0,    bal: 7200,  unit: 'HO', shipStatus: 'PENDING', status: 'Open' },
  { buyer: 'FK',  dept: 'BOYS',   merch: 'SADHAM HUSSAIN', type: 'EXPORT ORDER',   ocNo: 'CTC/25-26/E/100', style: 'B1853',          po: 'B1853',        ordDate: '2026-11-23', delDate: '2026-12-24', ordQty: 4000,  prodQty: 4200,  uom: 'PCS',        shipped: 0,    bal: 4000,  unit: 'HO', shipStatus: 'PENDING', status: 'Open' },
  { buyer: 'MB',  dept: 'BABIES', merch: 'KRISHNA KUMAR',  type: 'EXPORT ORDER',   ocNo: 'CTC/25-26/E/91',  style: 'Y2885',          po: 'Y2885',        ordDate: '2026-11-15', delDate: '2027-01-02', ordQty: 5200,  prodQty: 5500,  uom: '2 PCS SET',  shipped: 0,    bal: 5200,  unit: 'HO', shipStatus: 'PENDING', status: 'Open' },
  { buyer: 'GLO', dept: 'GIRLS',  merch: 'MOHANRAJ K',     type: 'DOMESTIC ORDER', ocNo: 'CTC/25-26/D/42',  style: 'AY88301',        po: 'AY88301',      ordDate: '2026-12-01', delDate: '2027-01-05', ordQty: 4800,  prodQty: 5000,  uom: '3 PCS PACK', shipped: 0,    bal: 4800,  unit: 'HO', shipStatus: 'PENDING', status: 'Open' },
  { buyer: 'GLO', dept: 'BOYS',   merch: 'MOHANRAJ K',     type: 'DOMESTIC ORDER', ocNo: 'CTC/25-26/D/46',  style: 'AY88601',        po: 'AY88601',      ordDate: '2026-12-02', delDate: '2026-12-26', ordQty: 6200,  prodQty: 6500,  uom: '4 PCS PACK', shipped: 0,    bal: 6200,  unit: 'HO', shipStatus: 'PENDING', status: 'Open' },
  { buyer: 'RVA', dept: 'BABIES', merch: 'MOHANRAJ K',     type: 'DOMESTIC ORDER', ocNo: 'CTC/25-26/D/68',  style: 'GG25473',        po: 'GG25473',      ordDate: '2026-12-05', delDate: '2027-01-08', ordQty: 9600,  prodQty: 10000, uom: '6 PCS PACK', shipped: 0,    bal: 9600,  unit: 'HO', shipStatus: 'PENDING', status: 'Open' },
  { buyer: 'FK',  dept: 'BOYS',   merch: 'SANGEERTHANA',   type: 'EXPORT ORDER',   ocNo: 'CTC/25-26/E/39',  style: 'FV-PLST-0037',   po: 'FV-PLST-0037', ordDate: '2026-12-06', delDate: '2026-12-22', ordQty: 3000,  prodQty: 3200,  uom: 'PCS',        shipped: 0,    bal: 3000,  unit: 'HO', shipStatus: 'PENDING', status: 'Open' },
  { buyer: 'FK',  dept: 'BOYS',   merch: 'SANGEERTHANA',   type: 'EXPORT ORDER',   ocNo: 'CTC/25-26/E/40',  style: 'AM-KURO-0003',   po: 'AM-KURO-0003', ordDate: '2026-10-03', delDate: '2026-11-10', ordQty: 1275,  prodQty: 1341,  uom: 'PCS',        shipped: 1275, bal: 0,     unit: 'HO', shipStatus: 'SHIPPED', status: 'Closed' }
];

export const INITIAL_SCHEDULES = [
  // Cutting
  { process: 'Cutting', lineId: 1, orderIndex: 0, ocNo: 'CTC/25-26/E/115' },
  { process: 'Cutting', lineId: 2, orderIndex: 0, ocNo: 'CTC/25-26/E/117' },
  { process: 'Cutting', lineId: 3, orderIndex: 0, ocNo: 'CTC/25-26/E/119' },
  { process: 'Cutting', lineId: 5, orderIndex: 0, ocNo: 'CTC/25-26/D/62' },
  { process: 'Cutting', lineId: 6, orderIndex: 0, ocNo: 'CTC/25-26/D/34' },
  { process: 'Cutting', lineId: 7, orderIndex: 0, ocNo: 'CTC/25-26/E/112' },
  { process: 'Cutting', lineId: 9, orderIndex: 0, ocNo: 'CTC/25-26/E/100' },
  { process: 'Cutting', lineId: 10, orderIndex: 0, ocNo: 'CTC/25-26/E/91' },
  // Sewing
  { process: 'Sewing', lineId: 1, orderIndex: 0, ocNo: 'CTC/25-26/E/115', dailyCapOverride: 1000 },
  { process: 'Sewing', lineId: 2, orderIndex: 0, ocNo: 'CTC/25-26/E/117' },
  { process: 'Sewing', lineId: 3, orderIndex: 0, ocNo: 'CTC/25-26/E/119' },
  { process: 'Sewing', lineId: 5, orderIndex: 0, ocNo: 'CTC/25-26/D/62' },
  { process: 'Sewing', lineId: 6, orderIndex: 0, ocNo: 'CTC/25-26/D/34' },
  { process: 'Sewing', lineId: 7, orderIndex: 0, ocNo: 'CTC/25-26/E/112' },
  { process: 'Sewing', lineId: 9, orderIndex: 0, ocNo: 'CTC/25-26/E/100' },
  { process: 'Sewing', lineId: 10, orderIndex: 0, ocNo: 'CTC/25-26/E/91' },
  // Checking
  { process: 'Checking', lineId: 1, orderIndex: 0, ocNo: 'CTC/25-26/E/115' },
  { process: 'Checking', lineId: 2, orderIndex: 0, ocNo: 'CTC/25-26/E/117' },
  { process: 'Checking', lineId: 4, orderIndex: 0, ocNo: 'CTC/25-26/E/119' },
  { process: 'Checking', lineId: 6, orderIndex: 0, ocNo: 'CTC/25-26/D/34' },
  { process: 'Checking', lineId: 8, orderIndex: 0, ocNo: 'CTC/25-26/E/112' },
  { process: 'Checking', lineId: 9, orderIndex: 0, ocNo: 'CTC/25-26/E/100' },
  { process: 'Checking', lineId: 10, orderIndex: 0, ocNo: 'CTC/25-26/E/91' }
];

export const INITIAL_COLOUR_WISE = [
  { factory: 'HO', ocNo: 'CTC/25-26/E/115', style: 'B3260',   process: 'CUTTING', desc: 'BOYS KNIT T-SHIRT',       mp: 'YES', combo: 'NAVY BLUE',     color: '19-4024 TCX NAVY',      sizes: '2-8Y',  ordQty: 4500, prodQty: 4725, rate: '145' },
  { factory: 'HO', ocNo: 'CTC/25-26/E/117', style: 'B3260 R', process: 'CUTTING', desc: 'BOYS KNIT T-SHIRT',       mp: 'YES', combo: 'CHILI RED',     color: '19-1557 TCX CHILI',     sizes: '2-8Y',  ordQty: 5000, prodQty: 5300, rate: '145' },
  { factory: 'HO', ocNo: 'CTC/25-26/E/119', style: 'Y2859',   process: 'CUTTING', desc: 'PRINTED JERSEY DUNGAREE', mp: 'YES', combo: 'MINT MELANGE',  color: '14-4211 TCX MINT',      sizes: '0-24M', ordQty: 6000, prodQty: 6300, rate: '210' },
  { factory: 'HO', ocNo: 'CTC/25-26/D/34',  style: 'AX67501', process: 'CUTTING', desc: 'GIRLS LEGGINGS 3-PACK',   mp: 'YES', combo: 'SUGAR SWIZZLE', color: '11-0607 SUGAR SWIZZLE', sizes: '4-12Y', ordQty: 3540, prodQty: 3720, rate: '180' },
  { factory: 'HO', ocNo: 'CTC/25-26/D/42',  style: 'AY88301', process: 'CUTTING', desc: 'GIRLS GRAPHIC TEE',       mp: 'YES', combo: 'AZURE BLUE',    color: '17-4139 TCX AZURE',     sizes: '4-12Y', ordQty: 4800, prodQty: 5000, rate: '165' }
];

export const INITIAL_INVOICES = [
  { invNo: 'CTC/2526/EX052', invDate: '2026-12-04', buyer: 'FK',  gst: '33ANSPR3067K1ZE', consignee: 'APPAREL TRADING CO',  ocNo: 'CTC/25-26/E/47', uom: 'PCS', ordQty: 1534, qtyPcs: 1534, currency: 'USD', rateFc: 2.85, exRate: 85,  amount: 4371.9,  cgst: 0, sgst: 0, igst: 0,     netAmt: 4371.9,  netInr: 371611.5 },
  { invNo: 'CTC/25-26/EX053',invDate: '2026-12-06', buyer: 'MB',  gst: '33ANSPR3067K1ZE', consignee: 'APPAREL LLC',         ocNo: 'CTC/25-26/E/51', uom: 'PCS', ordQty: 2906, qtyPcs: 2906, currency: 'USD', rateFc: 3.10, exRate: 85,  amount: 9008.6,  cgst: 0, sgst: 0, igst: 0,     netAmt: 9008.6,  netInr: 765731.0 },
  { invNo: 'CTC/25-26/EX051',invDate: '2026-12-08', buyer: 'FK',  gst: '---',             consignee: 'BRANDO OY',           ocNo: 'CTC/25-26/E/43', uom: 'PCS', ordQty: 3350, qtyPcs: 3350, currency: 'EUR', rateFc: 2.60, exRate: 106, amount: 8710.0,  cgst: 0, sgst: 0, igst: 0,     netAmt: 8710.0,  netInr: 923260.0 },
  { invNo: 'CTC/LS/073',     invDate: '2026-12-09', buyer: 'GLO', gst: '06AADCR7395F1Z4', consignee: 'RELIANCE BRANDS LTD', ocNo: 'CTC/25-26/D/52', uom: 'PCS', ordQty: 2774, qtyPcs: 2774, currency: 'INR', rateFc: 225,  exRate: 1,   amount: 624150,  cgst: 0, sgst: 0, igst: 31207, netAmt: 655357,  netInr: 655357.0 }
];

export async function resetDatabase() {
  await Promise.all([
    Line.deleteMany({}),
    Order.deleteMany({}),
    Schedule.deleteMany({}),
    Holiday.deleteMany({}),
    ColourWise.deleteMany({}),
    Invoice.deleteMany({}),
    LockedDaily.deleteMany({})
  ]);

  await Promise.all([
    Line.insertMany(INITIAL_LINES)
  ]);
}

export async function ensureSeeded() {
  const lineCount = await Line.countDocuments();
  if (lineCount === 0) {
    console.log('Empty database detected. Seeding initial CTC Planning Tool data...');
    await resetDatabase();
  }
  const userCount = await User.countDocuments();
  if (userCount === 0) {
    await User.create({
      username: 'admin',
      passwordHash: 'admin123',
      fullName: 'Production Manager',
      role: 'admin',
      active: true
    });
  }
  const settingsCount = await MasterSettings.countDocuments({ key: 'default' });
  if (settingsCount === 0) {
    await MasterSettings.create({ key: 'default' });
  }
}
