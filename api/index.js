import app from '../backend/src/server.js';
import { connectDB } from '../backend/src/config/db.js';
import { ensureSeeded } from '../backend/src/utils/seedData.js';

let initialization;

export default async function handler(req, res) {
  if (!initialization) {
    initialization = connectDB().then(ensureSeeded).catch((error) => {
      initialization = undefined;
      throw error;
    });
  }

  try {
    await initialization;
  } catch (error) {
    console.error('Vercel API initialization failed:', error);
    return res.status(503).json({ error: 'API initialization failed' });
  }

  return app(req, res);
}
