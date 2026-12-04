# AgriTwin AI – Intelligent Smart Agriculture Digital Twin Platform

AgriTwin AI is a full-stack **MERN (MongoDB, Express.js, React.js, Node.js)** Smart Agriculture Digital Twin Platform that connects agricultural telemetry with an interactive **3D Three.js Digital Twin**, **TensorFlow.js AI prediction models**, a **non-destructive What-If Simulation Lab**, **Smart Irrigation Management**, **IoT / MQTT + Sensor Simulator**, and dedicated **Farmer, Agriculture Expert, and Admin** panels.

> **100% JavaScript / MERN Stack**: Zero Python or FastAPI services. All backend APIs, TensorFlow.js ML models, disease spectral analysis, simulation math, and real-time Socket.IO / MQTT ingestion run inside Node.js and Express.js.

---

## Architecture Overview

```
Physical Farm (ESP32 / Arduino / MQTT) OR Development Sensor Simulator (SIMULATED)
  → Express Telemetry Pipeline (/api/sensors/:id/telemetry or MQTT subscriber)
  → MongoDB (24 Mongoose Collections)
  → TensorFlow.js & Agronomic Prediction / Simulation / Irrigation Services
  → Socket.IO Real-Time Synchronization (twin:zone_updated, notification:new)
  → React + Vite + Three.js 3D Digital Twin & Role-Based Dashboards
```

---

## Quick Start

### 1. Prerequisites
- **Node.js** >= 18.x
- **MongoDB** (local `mongod` on `127.0.0.1:27017` or MongoDB Atlas URI in `backend/.env`).
  - *Development Convenience*: If `USE_MEMORY_DB_FALLBACK=true` in `backend/.env` and no local `mongod` daemon is running, the backend automatically starts `mongodb-memory-server` and auto-seeds all 24 collections on boot.

### 2. Install Dependencies
```bash
npm install
npm run install:all
```

### 3. Configure Environment
Copy `.env.example` to `backend/.env` and customize values if needed:
- `MONGO_URI` – MongoDB connection string
- `JWT_SECRET` – Secret for signing JWT tokens
- `OPENWEATHER_API_KEY` *(optional)* – Live weather & 5-day forecast (shows explicit unavailable state if omitted)
- `OPENAI_API_KEY` & `AI_PROVIDER=openai` *(optional)* – External LLM reasoning (built-in farm-data-grounded JS assistant runs by default)
- `MQTT_BROKER_URL` *(optional)* – External MQTT broker for live ESP32/Arduino telemetry

### 4. Run Application (Frontend + Backend)
```bash
npm run dev
```
- **Frontend**: `http://localhost:5173`
- **Backend API**: `http://localhost:5000/api`

---

## Demo Account Credentials (Auto-Seeded)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Farmer** | `farmer@agritwin.ai` | `Farmer@123` |
| **Farmer 2** | `priya@agritwin.ai` | `Farmer@123` |
| **Agriculture Expert** | `expert@agritwin.ai` | `Expert@123` |
| **Admin** | `admin@agritwin.ai` | `Admin@123` |

---

## Core Modules Implemented

1. **Interactive 3D Farm Digital Twin** (`/farmer/digital-twin`): Three.js + React Three Fiber + Drei scene with terrain, zone field plots, crop-specific 3D geometries, irrigation pipelines, dynamic water tank fill level, IoT sensor beacons, 4 camera presets, and **6 visualization modes** (`Normal`, `Soil Moisture`, `Crop Health`, `Temperature`, `Irrigation`, `Risk Detection`) synchronized live via Socket.IO.
2. **AI Prediction Center** (`/farmer/predictions`): TensorFlow.js Sequential MLP regressors + statistical/FAO-56 models for Crop Yield, Soil Moisture (24h/48h/72h), Crop Health Stress, Irrigation Demand, Disease Risk, and Crop Growth Timeline.
3. **What-If Simulation Lab** (`/farmer/simulations`): Non-destructive virtual sandbox for testing 9 scenarios (`increase_irrigation`, `decrease_irrigation`, `increase_temperature`, `decrease_rainfall`, `change_soil_moisture`, `change_fertilizer`, `change_crop_variety`, `change_planting_date`, `compare_irrigation_schedules`) with before/after cards, daily charts, 3D twin preview, and multi-scenario comparison.
4. **AI Crop Disease Detection** (`/farmer/disease-detection`): Multer image upload + Jimp + TensorFlow.js leaf spectral analysis with explicit `inconclusive` handling for low-confidence samples and expert verification workflow.
5. **Smart Irrigation Management** (`/farmer/irrigation`): Moisture, crop stage, soil retention, rainfall, and tank-reserve recommendation engine requiring explicit farmer approval before logging/activating cycles.
6. **Soil, Nutrients, Crops, Weather, Assistant, Historical Replay, Sensors & Reports**: Complete CRUD, PDFKit & ExcelJS exports, Leaflet farm maps, grounded AI assistant, historical 3D replay, and ESP32/MQTT + Sensor Simulator.

---

## REST API Reference

- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PUT /api/auth/profile`, `PUT /api/auth/change-password`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`
- **Farms & Zones**: `GET /api/farms/dashboard/summary`, `GET/POST /api/farms`, `GET/PUT/DELETE /api/farms/:id`, `GET/POST /api/farms/:id/zones`, `PUT/DELETE /api/farms/zones/:zoneId`, `GET /api/farms/:id/replay`
- **Monitoring**: `GET/POST /api/crops`, `GET/PUT /api/crops/:id`, `POST /api/crops/:id/activities`, `GET /api/crop-varieties`, `GET/POST /api/soil/readings`, `GET /api/nutrients/analysis`, `POST /api/fertilizers`, `GET/POST /api/crop-health`, `GET/POST /api/irrigation`, `GET /api/irrigation/recommendations`, `GET/POST /api/sensors`, `POST /api/sensors/simulator`, `GET /api/sensors/:id/readings`, `POST /api/sensors/:id/telemetry`
- **AI & Simulation**: `GET/POST /api/ai/predictions`, `POST /api/ai/yield`, `POST /api/ai/soil-moisture`, `POST /api/ai/crop-health`, `POST /api/ai/irrigation-demand`, `POST /api/ai/disease-risk`, `POST /api/ai/crop-growth`, `GET/POST /api/ai/disease-detection`, `GET /api/ai/assistant/conversations`, `POST /api/ai/assistant/ask`, `GET/POST /api/simulations`, `POST /api/simulations/compare`, `GET /api/simulations/:id`
- **Weather, Reports, Notifications**: `GET /api/weather/current`, `GET /api/weather/forecast`, `GET /api/reports`, `GET /api/reports/export`, `GET /api/notifications`, `PUT /api/notifications/read-all`, `PUT /api/notifications/:id/read`, `GET /api/recommendations`, `PUT /api/recommendations/:id`
- **Expert & Admin**: `GET /api/expert/assigned-farms`, `GET/POST /api/expert/reviews`, `POST /api/expert/recommendations`, `GET /api/admin/dashboard`, `GET/POST /api/admin/users`, `PUT /api/admin/users/:id`, `GET /api/admin/farms`, `GET /api/admin/sensors`, `GET/PUT /api/admin/models`, `GET/PUT /api/admin/settings`, `POST/PUT /api/admin/varieties`, `GET /api/admin/audit-logs`
