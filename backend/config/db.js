const mongoose = require('mongoose');

let memoryServer = null;

const connectDB = async () => {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/agritwin_ai';
  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 1500,
    });
    console.log(`[MongoDB] Connected: ${conn.connection.host}/${conn.connection.name}`);
    return { mode: 'persistent', uri };
  } catch (err) {
    console.warn(`[MongoDB] Primary connection failed (${err.message}).`);
    if (process.env.USE_MEMORY_DB_FALLBACK === 'true' && process.env.NODE_ENV !== 'production') {
      try {
        const { MongoMemoryServer } = require('mongodb-memory-server');
        memoryServer = await MongoMemoryServer.create({
          instance: { dbName: 'agritwin_ai' },
        });
        const memUri = memoryServer.getUri();
        const conn = await mongoose.connect(memUri);
        console.log(`[MongoDB] Connected via MongoMemoryServer fallback: ${conn.connection.host}/${conn.connection.name}`);
        return { mode: 'memory', uri: memUri };
      } catch (memErr) {
        console.error('[MongoDB] Memory fallback failed:', memErr.message);
        throw memErr;
      }
    }
    throw err;
  }
};

const disconnectDB = async () => {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
};

module.exports = { connectDB, disconnectDB };
