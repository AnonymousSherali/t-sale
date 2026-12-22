import mongoose from 'mongoose';

/**
 * One connection per server process, kept on `global` so hot reloads in
 * development and warm serverless invocations reuse it.
 */
const cached = (global.mongooseCache ??= { conn: null, promise: null });

export default async function dbConnect() {
  if (cached.conn) return cached.conn;

  // Checked here rather than at import so the project builds without secrets.
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI environment variable is not set');

  cached.promise ??= mongoose.connect(uri, {
    bufferCommands: false,
    maxPoolSize: 10,
    // Fail with a clear error instead of hanging for the default 30 seconds.
    serverSelectionTimeoutMS: 8000,
  });

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null;
    throw error;
  }
  return cached.conn;
}
