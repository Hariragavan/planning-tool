import mongoose from 'mongoose';

let connectionPromise;

export async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose;
  if (connectionPromise) return connectionPromise;

  const uri = process.env.MONGODB_URI || (process.env.VERCEL ? '' : 'mongodb://127.0.0.1:27017/ctc_planning_tool');
  if (!uri) {
    throw new Error('MONGODB_URI is required on Vercel. Add it in Project Settings > Environment Variables.');
  }

  connectionPromise = mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 })
    .then(() => {
      console.log(`MongoDB connected: ${mongoose.connection.host}`);
      return mongoose;
    })
    .catch((err) => {
      connectionPromise = undefined;
      console.error('MongoDB connection error:', err.message);
      throw err;
    });

  return connectionPromise;
}
