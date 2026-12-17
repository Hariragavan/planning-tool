import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectDB } from './config/db.js';
import { ensureSeeded } from './utils/seedData.js';
import { syncFromIoT } from './services/iotService.js';
import apiRouter from './routes/api.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.use('/api', apiRouter);

app.use((err, req, res, next) => {
  console.error(err);
  if (/MongooseServerSelectionError|MongoNetworkError|MongoNotConnectedError/.test(err?.name || '')) {
    return res.status(503).json({ error: 'Database unavailable. Verify MONGODB_URI and MongoDB network access.' });
  }
  res.status(500).json({ error: err.message || 'Internal Server Error' });
});

if (!process.env.VERCEL) {
  async function start() {
    await connectDB();
    await ensureSeeded();
    app.listen(PORT, () => {
      console.log(`CTC Planning Backend running on http://localhost:${PORT}`);
      syncFromIoT().catch((e) => console.error('Initial IoT sync:', e.message));
      setInterval(() => {
        syncFromIoT().catch((e) => console.error('Scheduled IoT sync:', e.message));
      }, 5 * 60 * 1000);
    });
  }

  start().catch((err) => {
    console.error('Backend startup failed:', err);
    process.exitCode = 1;
  });
}

export default app;
