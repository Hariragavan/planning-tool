import Line from '../models/Line.js';
import Order from '../models/Order.js';
import Schedule from '../models/Schedule.js';
import Holiday from '../models/Holiday.js';
import ColourWise from '../models/ColourWise.js';
import Invoice from '../models/Invoice.js';
import LockedDaily from '../models/LockedDaily.js';
import DailyProduction from '../models/DailyProduction.js';
import Alert from '../models/Alert.js';

export const INITIAL_HOLIDAYS = [];
export const INITIAL_LINES = [];
export const INITIAL_ORDERS = [];
export const INITIAL_SCHEDULES = [];
export const INITIAL_COLOUR_WISE = [];
export const INITIAL_INVOICES = [];

export async function resetDatabase() {
  await Promise.all([
    Line.deleteMany({}),
    Order.deleteMany({}),
    Schedule.deleteMany({}),
    Holiday.deleteMany({}),
    ColourWise.deleteMany({}),
    Invoice.deleteMany({}),
    LockedDaily.deleteMany({}),
    DailyProduction.deleteMany({}),
    Alert.deleteMany({})
  ]);
}

export async function ensureSeeded() {
  // Seed data removed
}
