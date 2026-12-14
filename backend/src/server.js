import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectDB } from './config/db.js';
import { ensureSeeded } from './utils/seedData.js';
import apiRouter from './routes/api.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.use('/api', apiRouter);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal Server Error' });
});

async function start() {
  await connectDB();
  await ensureSeeded();
  app.listen(PORT, () => {
    console.log(`CTC Planning Backend running on http://localhost:${PORT}`);
  });
}

start();
