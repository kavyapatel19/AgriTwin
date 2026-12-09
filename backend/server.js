require('dotenv').config();
const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { Server } = require('socket.io');

const { connectDB } = require('./config/db');
const { seedDatabase } = require('./utils/seed');
const { initTFModels } = require('./services/ai/tfModelsService');
const { setupSockets } = require('./sockets/socketManager');
const { initMQTT, getMQTTStatus } = require('./mqtt/mqttClient');
const sensorSimulator = require('./services/sensorSimulator');
const { startCronJobs } = require('./utils/cronJobs');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const farmRoutes = require('./routes/farmRoutes');
const monitoringRoutes = require('./routes/monitoringRoutes');
const aiRoutes = require('./routes/aiRoutes');
const opsRoutes = require('./routes/opsRoutes');

const app = express();
const server = http.createServer(app);

const allowedOrigin = process.env.CLIENT_URL || 'http://localhost:5173';
const io = new Server(server, {
  cors: {
    origin: [allowedOrigin, 'http://127.0.0.1:5173'],
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true,
  },
});

app.set('io', io);
setupSockets(io);
sensorSimulator.attachIO(io);

// Security & Core Middleware
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: [allowedOrigin, 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json({ limit: '4mb' }));
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again shortly.' },
});
app.use('/api', apiLimiter);

// Static uploads (images)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

let isDbReady = false;
let dbMode = 'initializing';

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    ready: isDbReady,
    dbMode,
    service: 'AgriTwin AI Backend (MERN)',
    uptimeSec: Math.round(process.uptime()),
    mqtt: getMQTTStatus(),
    simulator: sensorSimulator.getStatus(),
    timestamp: new Date().toISOString(),
  });
});

// Readiness gate while DB/seed warms up
app.use('/api', (req, res, next) => {
  if (!isDbReady && req.path !== '/health') {
    res.setHeader('Retry-After', '2');
    return res.status(503).json({
      success: false,
      message: 'AgriTwin AI backend is initializing the database. Retrying shortly...',
    });
  }
  return next();
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/farms', farmRoutes);
app.use('/api', monitoringRoutes);
app.use('/api', aiRoutes);
app.use('/api', opsRoutes);

// Error Handling
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // Open HTTP + Socket.IO port immediately so Vite proxy never gets ECONNREFUSED during DB warmup
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(PORT, '0.0.0.0', () => {
        console.log(`[AgriTwin AI] Express + Socket.IO listening on port ${PORT}`);
        resolve();
      });
    });

    const dbInfo = await connectDB();
    dbMode = dbInfo.mode;
    // Auto-seed initial demo data if database is empty
    await seedDatabase();
    isDbReady = true;
    console.log(`[AgriTwin AI] Database ready (DB mode: ${dbInfo.mode})`);

    // Initialize TensorFlow.js models in background
    initTFModels().catch((e) => console.warn('[TF.js] Warmup warning:', e.message));
    // Optional MQTT listener
    initMQTT(io);
    // Daily Digital Twin snapshot cron
    startCronJobs();
  } catch (err) {
    console.error('[AgriTwin AI] Failed to start backend:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { app, server, startServer };
