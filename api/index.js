import 'dotenv/config';
import app from '../backend/src/server.js';
import { connectDB } from '../backend/src/config/db.js';
import { ensureSeeded } from '../backend/src/utils/seedData.js';

let initialized = false;

export default async function handler(req, res) {
  if (!initialized) {
    await connectDB();
    await ensureSeeded();
    initialized = true;
  }
  return app(req, res);
}
