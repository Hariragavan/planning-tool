import app from '../backend/src/server.js';
import { connectDB } from '../backend/src/config/db.js';
import { ensureSeeded } from '../backend/src/utils/seedData.js';

let initialization;

export default async function handler(req, res) {
  // Vercel rewrites nested API URLs to this single function. Restore the
  // original Express path so routes mounted at /api continue to match.
  const requestUrl = new URL(req.url, 'http://localhost');
  const apiPath = requestUrl.searchParams.get('__vercel_api_path');
  if (apiPath !== null) {
    requestUrl.searchParams.delete('__vercel_api_path');
    const suffix = apiPath ? `/${apiPath.replace(/^\/+/, '')}` : '';
    req.url = `/api${suffix}${requestUrl.search}`;
  }

  if (!initialization) {
    initialization = connectDB().then(ensureSeeded).catch((error) => {
      initialization = undefined;
      throw error;
    });
  }

  try {
    await initialization;
  } catch (error) {
    console.error('Vercel API initialization failed:', error.message);
    const message = error.message.includes('MONGODB_URI is required')
      ? error.message
      : 'Database connection failed. Verify MONGODB_URI and MongoDB network access.';
    return res.status(503).json({ error: message });
  }

  return app(req, res);
}
