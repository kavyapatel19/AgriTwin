require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Farm = require('../models/Farm');
const FarmZone = require('../models/FarmZone');
const CropVariety = require('../models/CropVariety');
const Crop = require('../models/Crop');
const SoilReading = require('../models/SoilReading');
const SensorDevice = require('../models/SensorDevice');
const SensorReading = require('../models/SensorReading');
const CropHealthRecord = require('../models/CropHealthRecord');
const CropActivity = require('../models/CropActivity');
const WeatherRecord = require('../models/WeatherRecord');
const IrrigationRecord = require('../models/IrrigationRecord');
const FertilizerRecord = require('../models/FertilizerRecord');
const DiseaseReport = require('../models/DiseaseReport');
const Prediction = require('../models/Prediction');
const Simulation = require('../models/Simulation');
const Recommendation = require('../models/Recommendation');
const Notification = require('../models/Notification');
const ExpertReview = require('../models/ExpertReview');
const HistoricalSnapshot = require('../models/HistoricalSnapshot');
const AuditLog = require('../models/AuditLog');
const SystemSetting = require('../models/SystemSetting');

const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

async function seedDatabase({ closeOnFinish = false } = {}) {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0) {
    console.log('[Seed] Database already contains data. Skipping seed.');
    return { seeded: false };
  }

  console.log('[Seed] Populating AgriTwin AI MongoDB collections...');

  // 1. System Settings
  await SystemSetting.create({
    key: 'global_config',
    notificationsEnabled: true,
    simulatorDefaultIntervalSec: 8,
    aiModels: [
      {
        name: 'TensorFlow.js Crop Yield Regressor',
        key: 'tfjs_crop_yield_v1',
        version: '1.0.0',
        engine: 'TensorFlow.js Sequential MLP (4-16-8-1)',
        status: 'active',
        notes: 'Trained at runtime on agronomic yield response curves; falls back to statistical linear model if tensor init fails.',
        validatedMetrics: {
          metricName: 'Synthetic Calibration R²',
          metricValue: 'Not benchmarked on external field trials (agronomic baseline calibration)',
          evaluationNote: 'Displays explicit range estimates rather than fabricated live accuracy.',
        },
      },
      {
        name: 'TensorFlow.js Soil Moisture Predictor',
        key: 'tfjs_soil_moisture_v1',
        version: '1.0.0',
        engine: 'TensorFlow.js Time-Series + Evapotranspiration Balance',
        status: 'active',
        notes: 'Combines recent soil moisture trend with temperature, humidity, and rainfall evapotranspiration.',
        validatedMetrics: {
          metricName: 'Calibration Error',
          metricValue: '±4.5% estimated volumetric range',
          evaluationNote: 'Derived from FAO-56 evapotranspiration sensitivity bounds.',
        },
      },
      {
        name: 'Leaf Spectral Disease Classifier',
        key: 'tfjs_leaf_spectral_v1',
        version: '1.0.0',
        engine: 'Jimp + TensorFlow.js Color-Lesion Spectral Analyzer',
        status: 'active',
        notes: 'Analyzes uploaded leaf pixel RGB/chlorophyll/necrotic lesion distribution. Flags low-confidence samples as Inconclusive. No pretrained PlantVillage weights bundled unless configured.',
        validatedMetrics: {
          metricName: 'Model Status',
          metricValue: 'Heuristic Spectral + Optional External AI',
          evaluationNote: 'Requires expert verification for clinical diagnosis.',
        },
      },
    ],
  });

  // 2. Users
  const farmer1 = await User.create({
    name: 'Rajesh Patel',
    email: 'farmer@agritwin.ai',
    password: 'Farmer@123',
    role: 'farmer',
    phone: '+91 98765 43210',
    location: 'Rajkot, Gujarat',
  });

  const farmer2 = await User.create({
    name: 'Priya Nair',
    email: 'priya@agritwin.ai',
    password: 'Farmer@123',
    role: 'farmer',
    phone: '+91 98220 11456',
    location: 'Hyderabad, Telangana',
  });

  const expert = await User.create({
    name: 'Dr. Ananya Verma',
    email: 'expert@agritwin.ai',
    password: 'Expert@123',
    role: 'expert',
    phone: '+91 98111 77889',
    location: 'Pune Agronomic Institute',
    specialization: 'Precision Irrigation & Plant Pathology',
  });

  const admin = await User.create({
    name: 'Vikram Singh',
    email: 'admin@agritwin.ai',
    password: 'Admin@123',
    role: 'admin',
    phone: '+91 99000 11223',
    location: 'AgriTwin HQ',
  });

  // 3. Crop Varieties
  const varieties = await CropVariety.insertMany([
    {
      name: 'Cotton',
      category: 'Cash Crop',
      varietyCode: 'BT-RCH2',
      optimalMoistureMin: 42,
      optimalMoistureMax: 68,
      optimalTempMin: 21,
      optimalTempMax: 35,
      optimalPHMin: 6.0,
      optimalPHMax: 7.8,
      npkRequirement: { nitrogen: 90, phosphorus: 45, potassium: 55 },
      waterRequirementMmPerDay: 5.8,
      growthDurationDays: 150,
      baselineYieldTonsPerAcre: 1.65,
      description: 'High-yielding Bt Cotton hybrid suited for Black Cotton soils.',
    },
    {
      name: 'Wheat',
      category: 'Cereal',
      varietyCode: 'HD-2967',
      optimalMoistureMin: 40,
      optimalMoistureMax: 65,
      optimalTempMin: 14,
      optimalTempMax: 28,
      optimalPHMin: 6.0,
      optimalPHMax: 7.5,
      npkRequirement: { nitrogen: 100, phosphorus: 50, potassium: 45 },
      waterRequirementMmPerDay: 4.5,
      growthDurationDays: 125,
      baselineYieldTonsPerAcre: 2.4,
      description: 'Rust-tolerant irrigated bread wheat variety.',
    },
    {
      name: 'Groundnut',
      category: 'Oilseed',
      varietyCode: 'GG-20',
      optimalMoistureMin: 45,
      optimalMoistureMax: 70,
      optimalTempMin: 22,
      optimalTempMax: 34,
      optimalPHMin: 6.0,
      optimalPHMax: 7.2,
      npkRequirement: { nitrogen: 35, phosphorus: 55, potassium: 50 },
      waterRequirementMmPerDay: 4.8,
      growthDurationDays: 115,
      baselineYieldTonsPerAcre: 1.45,
      description: 'Semi-spreading groundnut variety with strong pod filling.',
    },
    {
      name: 'Vegetables (Tomato)',
      category: 'Vegetable',
      varietyCode: 'ARKA-RAKSHAK',
      optimalMoistureMin: 50,
      optimalMoistureMax: 75,
      optimalTempMin: 18,
      optimalTempMax: 30,
      optimalPHMin: 6.0,
      optimalPHMax: 7.0,
      npkRequirement: { nitrogen: 110, phosphorus: 60, potassium: 90 },
      waterRequirementMmPerDay: 6.2,
      growthDurationDays: 105,
      baselineYieldTonsPerAcre: 14.5,
      description: 'Triple disease resistant hybrid tomato.',
    },
    {
      name: 'Maize',
      category: 'Cereal',
      varietyCode: 'DHM-117',
      optimalMoistureMin: 45,
      optimalMoistureMax: 70,
      optimalTempMin: 18,
      optimalTempMax: 33,
      optimalPHMin: 5.8,
      optimalPHMax: 7.2,
      npkRequirement: { nitrogen: 120, phosphorus: 55, potassium: 60 },
      waterRequirementMmPerDay: 5.4,
      growthDurationDays: 110,
      baselineYieldTonsPerAcre: 3.1,
      description: 'Single-cross hybrid maize for high grain output.',
    },
  ]);

  // 4. Farms
  const farm1 = await Farm.create({
    owner: farmer1._id,
    assignedExperts: [expert._id],
    name: 'GreenValley Smart Farm',
    location: 'Rajkot, Gujarat',
    coordinates: { lat: 22.3039, lng: 70.8022 },
    totalArea: 24,
    areaUnit: 'acres',
    soilType: 'Black Cotton',
    irrigationMethod: 'Drip',
    description: 'Flagship multi-zone Digital Twin farm growing Cotton, Wheat, Groundnut, and Vegetables under precision drip irrigation.',
    waterTankCapacityLiters: 80000,
    waterTankLevelPct: 76,
    lastTwinSyncAt: new Date(),
  });

  const farm2 = await Farm.create({
    owner: farmer1._id,
    assignedExperts: [expert._id],
    name: 'SunRidge Precision Estate',
    location: 'Nashik, Maharashtra',
    coordinates: { lat: 19.9975, lng: 73.7898 },
    totalArea: 14,
    areaUnit: 'acres',
    soilType: 'Red Loam',
    irrigationMethod: 'Sprinkler',
    description: 'High-value horticulture and maize estate equipped with ESP32 multi-depth moisture telemetry.',
    waterTankCapacityLiters: 50000,
    waterTankLevelPct: 68,
    lastTwinSyncAt: new Date(),
  });

  const farm3 = await Farm.create({
    owner: farmer2._id,
    assignedExperts: [],
    name: 'Deccan Eco Farm',
    location: 'Hyderabad, Telangana',
    coordinates: { lat: 17.385, lng: 78.4867 },
    totalArea: 18,
    areaUnit: 'acres',
    soilType: 'Loamy',
    irrigationMethod: 'Drip',
    description: 'Sustainable cereal and pulse farm.',
    waterTankCapacityLiters: 60000,
    waterTankLevelPct: 82,
    lastTwinSyncAt: new Date(),
  });

  expert.assignedFarms = [farm1._id, farm2._id];
  await expert.save();

  // 5. Farm Zones
  const zoneSpecs = [
    {
      farm: farm1._id,
      owner: farmer1._id,
      name: 'Zone A – Cotton',
      code: 'ZA',
      area: 8,
      cropType: 'Cotton',
      soilType: 'Black Cotton',
      plantingDate: daysAgo(72),
      growthStage: 'Flowering',
      irrigationConfig: { method: 'Drip', valveOpen: false, targetMoisturePct: 55, flowRateLpm: 50 },
      twinState: {
        soilMoisture: 54,
        soilTemperature: 25.4,
        airTemperature: 30.2,
        humidity: 56,
        soilPH: 6.8,
        nitrogen: 78,
        phosphorus: 48,
        potassium: 62,
        cropHealthScore: 89,
        riskLevel: 'low',
        dataSource: 'SEEDED',
        lastSyncedAt: new Date(),
      },
      layout3D: { positionX: -6, positionZ: -6, width: 10, depth: 10 },
      variety: varieties[0],
    },
    {
      farm: farm1._id,
      owner: farmer1._id,
      name: 'Zone B – Wheat',
      code: 'ZB',
      area: 6,
      cropType: 'Wheat',
      soilType: 'Black Cotton',
      plantingDate: daysAgo(45),
      growthStage: 'Vegetative growth',
      irrigationConfig: { method: 'Drip', valveOpen: false, targetMoisturePct: 52, flowRateLpm: 42 },
      twinState: {
        soilMoisture: 31,
        soilTemperature: 27.8,
        airTemperature: 31.5,
        humidity: 48,
        soilPH: 6.9,
        nitrogen: 60,
        phosphorus: 41,
        potassium: 50,
        cropHealthScore: 73,
        riskLevel: 'moderate',
        dataSource: 'SEEDED',
        lastSyncedAt: new Date(),
      },
      layout3D: { positionX: 6, positionZ: -6, width: 10, depth: 10 },
      variety: varieties[1],
    },
    {
      farm: farm1._id,
      owner: farmer1._id,
      name: 'Zone C – Groundnut',
      code: 'ZC',
      area: 5,
      cropType: 'Groundnut',
      soilType: 'Loamy',
      plantingDate: daysAgo(80),
      growthStage: 'Fruit or grain development',
      irrigationConfig: { method: 'Drip', valveOpen: false, targetMoisturePct: 56, flowRateLpm: 40 },
      twinState: {
        soilMoisture: 59,
        soilTemperature: 24.6,
        airTemperature: 29.8,
        humidity: 60,
        soilPH: 6.5,
        nitrogen: 52,
        phosphorus: 54,
        potassium: 58,
        cropHealthScore: 92,
        riskLevel: 'low',
        dataSource: 'SEEDED',
        lastSyncedAt: new Date(),
      },
      layout3D: { positionX: -6, positionZ: 6, width: 10, depth: 10 },
      variety: varieties[2],
    },
    {
      farm: farm1._id,
      owner: farmer1._id,
      name: 'Zone D – Vegetables',
      code: 'ZD',
      area: 5,
      cropType: 'Vegetables (Tomato)',
      soilType: 'Loamy',
      plantingDate: daysAgo(24),
      growthStage: 'Seedling',
      irrigationConfig: { method: 'Drip', valveOpen: true, targetMoisturePct: 62, flowRateLpm: 55 },
      twinState: {
        soilMoisture: 22,
        soilTemperature: 29.5,
        airTemperature: 33.4,
        humidity: 43,
        soilPH: 6.4,
        nitrogen: 68,
        phosphorus: 44,
        potassium: 61,
        cropHealthScore: 60,
        riskLevel: 'high',
        dataSource: 'SEEDED',
        lastSyncedAt: new Date(),
      },
      layout3D: { positionX: 6, positionZ: 6, width: 10, depth: 10 },
      variety: varieties[3],
    },
    {
      farm: farm2._id,
      owner: farmer1._id,
      name: 'Zone E – Tomato',
      code: 'ZE',
      area: 7,
      cropType: 'Vegetables (Tomato)',
      soilType: 'Red Loam',
      plantingDate: daysAgo(52),
      growthStage: 'Flowering',
      irrigationConfig: { method: 'Sprinkler', valveOpen: false, targetMoisturePct: 60, flowRateLpm: 48 },
      twinState: {
        soilMoisture: 56,
        soilTemperature: 24.2,
        airTemperature: 28.0,
        humidity: 62,
        soilPH: 6.6,
        nitrogen: 82,
        phosphorus: 52,
        potassium: 74,
        cropHealthScore: 87,
        riskLevel: 'low',
        dataSource: 'SEEDED',
        lastSyncedAt: new Date(),
      },
      layout3D: { positionX: -6, positionZ: 0, width: 10, depth: 12 },
      variety: varieties[3],
    },
    {
      farm: farm2._id,
      owner: farmer1._id,
      name: 'Zone F – Maize',
      code: 'ZF',
      area: 7,
      cropType: 'Maize',
      soilType: 'Red Loam',
      plantingDate: daysAgo(38),
      growthStage: 'Vegetative growth',
      irrigationConfig: { method: 'Sprinkler', valveOpen: false, targetMoisturePct: 54, flowRateLpm: 45 },
      twinState: {
        soilMoisture: 49,
        soilTemperature: 25.0,
        airTemperature: 28.4,
        humidity: 58,
        soilPH: 6.7,
        nitrogen: 88,
        phosphorus: 49,
        potassium: 60,
        cropHealthScore: 85,
        riskLevel: 'low',
        dataSource: 'SEEDED',
        lastSyncedAt: new Date(),
      },
      layout3D: { positionX: 6, positionZ: 0, width: 10, depth: 12 },
      variety: varieties[4],
    },
    {
      farm: farm3._id,
      owner: farmer2._id,
      name: 'Zone G – Maize Block',
      code: 'ZG',
      area: 18,
      cropType: 'Maize',
      soilType: 'Loamy',
      plantingDate: daysAgo(40),
      growthStage: 'Vegetative growth',
      irrigationConfig: { method: 'Drip', valveOpen: false, targetMoisturePct: 55, flowRateLpm: 50 },
      twinState: {
        soilMoisture: 52,
        soilTemperature: 25.8,
        airTemperature: 29.5,
        humidity: 55,
        soilPH: 6.6,
        nitrogen: 80,
        phosphorus: 46,
        potassium: 58,
        cropHealthScore: 86,
        riskLevel: 'low',
        dataSource: 'SEEDED',
        lastSyncedAt: new Date(),
      },
      layout3D: { positionX: 0, positionZ: 0, width: 14, depth: 14 },
      variety: varieties[4],
    },
  ];

  const createdZones = [];
  const createdCrops = [];
  const createdSensors = [];

  for (let idx = 0; idx < zoneSpecs.length; idx++) {
    const spec = zoneSpecs[idx];
    const { variety, ...zoneDoc } = spec;
    const zone = await FarmZone.create(zoneDoc);
    createdZones.push(zone);

    const crop = await Crop.create({
      farm: zone.farm,
      zone: zone._id,
      owner: zone.owner,
      variety: variety._id,
      name: zone.cropType,
      varietyName: variety.varietyCode,
      category: variety.category,
      plantingDate: zone.plantingDate,
      expectedHarvestDate: new Date(zone.plantingDate.getTime() + variety.growthDurationDays * 86400000),
      growthStage: zone.growthStage,
      healthScore: zone.twinState.cropHealthScore,
      healthStatus:
        zone.twinState.cropHealthScore >= 75
          ? 'Healthy'
          : zone.twinState.cropHealthScore >= 55
          ? 'Moderate Stress'
          : 'Critical',
    });
    createdCrops.push(crop);

    const sensor = await SensorDevice.create({
      farm: zone.farm,
      zone: zone._id,
      owner: zone.owner,
      deviceId: `ESP32-${zone.code}-0${idx + 1}`,
      name: `${zone.name} Multi-Sensor Node`,
      type: 'ESP32 Multi-Node',
      hardwareModel: 'ESP32-WROOM-32 + Capacitive Soil + DHT22',
      protocol: 'SIMULATED',
      mqttTopic: `agritwin/sensors/${zone.farm}/${zone._id}`,
      status: idx === 3 ? 'warning' : 'online',
      batteryLevel: 95 - idx * 4,
      signalStrengthDbm: -58 - idx * 3,
      isSimulated: true,
      connectionHistory: [{ status: 'online', timestamp: daysAgo(5), note: 'Initial telemetry handshake' }],
    });
    createdSensors.push(sensor);

    // Historical Soil Readings & Sensor Readings (last 10 days)
    const soilDocs = [];
    const sensorReadingDocs = [];
    const healthDocs = [];
    for (let d = 9; d >= 0; d--) {
      const wave = Math.sin(d * 0.7 + idx) * 4;
      const moist = Math.max(18, Math.min(82, Math.round((zone.twinState.soilMoisture + (d === 0 ? 0 : wave + d * 0.4)) * 10) / 10));
      const temp = Math.round((zone.twinState.soilTemperature + Math.cos(d) * 1.4) * 10) / 10;
      const health = Math.max(45, Math.min(98, Math.round(zone.twinState.cropHealthScore + (d === 0 ? 0 : Math.sin(d) * 3))));

      soilDocs.push({
        farm: zone.farm,
        zone: zone._id,
        owner: zone.owner,
        moisture: moist,
        temperature: temp,
        ph: zone.twinState.soilPH,
        nitrogen: zone.twinState.nitrogen,
        phosphorus: zone.twinState.phosphorus,
        potassium: zone.twinState.potassium,
        fertilityScore: Math.round((zone.twinState.nitrogen + zone.twinState.phosphorus + zone.twinState.potassium) / 2.2),
        source: 'SEEDED',
        sensorDevice: sensor._id,
        recordedAt: daysAgo(d),
      });

      sensorReadingDocs.push({
        sensor: sensor._id,
        farm: zone.farm,
        zone: zone._id,
        soilMoisture: moist,
        soilTemperature: temp,
        airTemperature: zone.twinState.airTemperature + Math.cos(d) * 1.6,
        humidity: zone.twinState.humidity + Math.sin(d) * 4,
        soilPH: zone.twinState.soilPH,
        nitrogen: zone.twinState.nitrogen,
        phosphorus: zone.twinState.phosphorus,
        potassium: zone.twinState.potassium,
        waterFlowLiters: d % 2 === 0 ? 320 + idx * 40 : 0,
        source: 'SEEDED',
        recordedAt: daysAgo(d),
      });

      healthDocs.push({
        farm: zone.farm,
        zone: zone._id,
        crop: crop._id,
        owner: zone.owner,
        healthScore: health,
        ndviEstimate: Number((0.35 + (health / 100) * 0.52).toFixed(2)),
        chlorophyllIndex: Math.round(health * 0.82),
        stressLevel: health >= 80 ? 'None' : health >= 65 ? 'Mild' : 'Moderate',
        stressFactors: moist < 34 ? ['Low soil moisture'] : [],
        source: 'SEEDED',
        recordedAt: daysAgo(d),
      });
    }

    await SoilReading.insertMany(soilDocs);
    await SensorReading.insertMany(sensorReadingDocs);
    await CropHealthRecord.insertMany(healthDocs);

    await CropActivity.create({
      farm: zone.farm,
      zone: zone._id,
      crop: crop._id,
      performedBy: zone.owner,
      activityType: 'Scouting',
      description: `Routine canopy & soil check completed for ${zone.name}.`,
      activityDate: daysAgo(2),
    });

    await IrrigationRecord.create({
      farm: zone.farm,
      zone: zone._id,
      owner: zone.owner,
      method: zone.irrigationConfig.method,
      waterVolumeLiters: 1400 + idx * 250,
      durationMinutes: 45,
      status: 'Completed',
      executedAt: daysAgo(2),
      moistureBefore: Math.max(20, zone.twinState.soilMoisture - 12),
      moistureAfter: zone.twinState.soilMoisture,
      efficiencyScore: 88,
      triggerSource: 'MANUAL',
    });

    await FertilizerRecord.create({
      farm: zone.farm,
      zone: zone._id,
      owner: zone.owner,
      fertilizerName: 'NPK 19-19-19 Water Soluble',
      type: 'NPK Complex',
      npkRatio: '19-19-19',
      quantityKg: 18 + idx * 3,
      applicationMethod: 'Fertigation',
      appliedAt: daysAgo(6),
    });
  }

  // 6. Weather Records & Historical Snapshots (last 10 days for Farm 1 & Farm 2)
  const farm1Zones = createdZones.filter((z) => String(z.farm) === String(farm1._id));
  const farm2Zones = createdZones.filter((z) => String(z.farm) === String(farm2._id));

  for (let d = 9; d >= 0; d--) {
    const temp1 = 29 + Math.sin(d * 0.8) * 3.2;
    const hum1 = 55 + Math.cos(d * 0.6) * 8;
    const rain1 = d === 5 ? 11.4 : d === 8 ? 4.2 : 0;

    await WeatherRecord.create({
      farm: farm1._id,
      temperature: Number(temp1.toFixed(1)),
      feelsLike: Number((temp1 + 1.5).toFixed(1)),
      humidity: Math.round(hum1),
      rainfallMm: rain1,
      windSpeedKmh: 12 + (d % 5),
      condition: rain1 > 0 ? 'Light Rain' : temp1 > 31 ? 'Sunny & Warm' : 'Partly Cloudy',
      source: 'SEEDED',
      recordedAt: daysAgo(d),
    });

    await HistoricalSnapshot.create({
      farm: farm1._id,
      owner: farmer1._id,
      snapshotDate: daysAgo(d),
      weatherSummary: {
        temperature: Number(temp1.toFixed(1)),
        humidity: Math.round(hum1),
        rainfallMm: rain1,
        condition: rain1 > 0 ? 'Light Rain' : 'Partly Cloudy',
      },
      zoneStates: farm1Zones.map((z, idx) => ({
        zone: z._id,
        zoneName: z.name,
        cropType: z.cropType,
        growthStage: z.growthStage,
        soilMoisture: Math.max(18, Math.min(82, Math.round(z.twinState.soilMoisture + (d === 0 ? 0 : Math.sin(d + idx) * 6)))),
        soilTemperature: Number((z.twinState.soilTemperature + Math.cos(d) * 1.2).toFixed(1)),
        soilPH: z.twinState.soilPH,
        nitrogen: z.twinState.nitrogen,
        phosphorus: z.twinState.phosphorus,
        potassium: z.twinState.potassium,
        cropHealthScore: Math.max(50, Math.min(96, Math.round(z.twinState.cropHealthScore + (d === 0 ? 0 : Math.sin(d) * 4)))),
        riskLevel: z.twinState.riskLevel,
        irrigationLiters: d % 2 === 0 ? 1250 : 0,
      })),
      source: 'SEEDED',
    });

    await HistoricalSnapshot.create({
      farm: farm2._id,
      owner: farmer1._id,
      snapshotDate: daysAgo(d),
      weatherSummary: { temperature: 27.5, humidity: 62, rainfallMm: d === 4 ? 6.5 : 0, condition: 'Clear' },
      zoneStates: farm2Zones.map((z) => ({
        zone: z._id,
        zoneName: z.name,
        cropType: z.cropType,
        growthStage: z.growthStage,
        soilMoisture: Math.round(z.twinState.soilMoisture + Math.sin(d) * 4),
        soilTemperature: z.twinState.soilTemperature,
        soilPH: z.twinState.soilPH,
        nitrogen: z.twinState.nitrogen,
        phosphorus: z.twinState.phosphorus,
        potassium: z.twinState.potassium,
        cropHealthScore: z.twinState.cropHealthScore,
        riskLevel: z.twinState.riskLevel,
        irrigationLiters: d % 3 === 0 ? 980 : 0,
      })),
      source: 'SEEDED',
    });
  }

  // 7. Notifications & Recommendations for Farmer 1
  await Notification.insertMany([
    {
      user: farmer1._id,
      farm: farm1._id,
      zone: farm1Zones[3]._id,
      type: 'low_moisture',
      severity: 'critical',
      title: 'Critical Low Soil Moisture in Zone D – Vegetables',
      message: 'Soil moisture dropped to 22% (below critical threshold 25%). Immediate drip irrigation review recommended.',
      conditionKey: `low_moisture_${farm1Zones[3]._id}`,
      isRead: false,
      resolved: false,
    },
    {
      user: farmer1._id,
      farm: farm1._id,
      zone: farm1Zones[1]._id,
      type: 'irrigation_reminder',
      severity: 'warning',
      title: 'Moderate Moisture Deficit in Zone B – Wheat',
      message: 'Zone B moisture is 31%. Consider scheduling a 35-minute drip cycle.',
      conditionKey: `low_moisture_${farm1Zones[1]._id}`,
      isRead: false,
      resolved: false,
    },
  ]);

  await Recommendation.insertMany([
    {
      farm: farm1._id,
      zone: farm1Zones[3]._id,
      owner: farmer1._id,
      source: 'RULE_ENGINE',
      category: 'Irrigation',
      priority: 'critical',
      title: 'Irrigate Zone D – Vegetables (1,850 L recommended)',
      description: 'Tomato seedlings in Loamy soil require 50–75% moisture; current reading is 22%.',
      reasoning: 'Soil moisture is 28 points below optimal minimum with air temperature at 33.4°C.',
      actionSteps: ['Verify drip line pressure', 'Approve 35-minute irrigation cycle', 'Re-check moisture sensor after 2 hours'],
    },
    {
      farm: farm1._id,
      zone: farm1Zones[1]._id,
      owner: farmer1._id,
      source: 'AI_ENGINE',
      category: 'Fertilization',
      priority: 'medium',
      title: 'Top-dress Nitrogen in Zone B – Wheat',
      description: 'Wheat at vegetative stage shows nitrogen at 60 ppm against optimal 100 ppm.',
      reasoning: 'Vegetative tillering requires steady nitrogen availability for spike formation.',
      actionSteps: ['Apply 25 kg/acre urea or balanced NPK via fertigation'],
    },
    {
      farm: farm1._id,
      zone: farm1Zones[0]._id,
      owner: farmer1._id,
      authoredBy: expert._id,
      source: 'EXPERT',
      category: 'Crop Protection',
      priority: 'low',
      title: 'Maintain Bollworm Scouting in Zone A – Cotton',
      description: 'Flowering cotton looks healthy (89/100). Keep pheromone traps active weekly.',
      reasoning: 'Moderate humidity and flowering stage can attract bollworm moths.',
      actionSteps: ['Inspect pheromone traps every 4 days', 'Log observations in Crop Activities'],
    },
  ]);

  // 8. Predictions & Simulations & Disease Report
  await Prediction.insertMany([
    {
      farm: farm1._id,
      zone: farm1Zones[0]._id,
      owner: farmer1._id,
      predictionType: 'crop_yield',
      inputData: { areaAcres: 8, crop: 'Cotton', soilMoisture: 54, nitrogen: 78, healthScore: 89 },
      predictedResult: { estimatedYieldTons: 12.6, yieldPerAcreTons: 1.58, unit: 'tons' },
      confidenceOrRange: '11.4 – 13.8 tons (±9.5% agronomic variance)',
      algorithmUsed: 'TensorFlow.js Crop Yield Regressor + Agronomic Factor Calibration',
      modelType: 'TensorFlow.js',
      importantFactors: [
        { factor: 'Crop Health Index', impact: 'Positive', detail: '89/100 canopy vigor during flowering' },
        { factor: 'Soil Moisture', impact: 'Optimal', detail: '54% within 42–68% cotton target band' },
      ],
    },
    {
      farm: farm1._id,
      zone: farm1Zones[3]._id,
      owner: farmer1._id,
      predictionType: 'soil_moisture',
      inputData: { currentMoisture: 22, airTemp: 33.4, humidity: 43, rainfallMm: 0 },
      predictedResult: { moisture24h: 18.4, moisture48h: 15.2, moisture72h: 12.8, unit: '%' },
      confidenceOrRange: '±3.8% volumetric moisture uncertainty',
      algorithmUsed: 'TensorFlow.js Evapotranspiration Moisture Model',
      modelType: 'TensorFlow.js',
      importantFactors: [
        { factor: 'High Air Temperature', impact: 'Negative', detail: '33.4°C accelerates topsoil evaporation' },
        { factor: 'Zero Rainfall', impact: 'Negative', detail: 'No precipitation recorded in recent window' },
      ],
    },
  ]);

  await Simulation.create({
    farm: farm1._id,
    zone: farm1Zones[3]._id,
    owner: farmer1._id,
    name: 'Baseline vs +35% Drip Irrigation Recovery (Zone D)',
    scenarioType: 'increase_irrigation',
    isSimulated: true,
    parameters: {
      irrigationDeltaPct: 35,
      temperatureDeltaC: 0,
      rainfallDeltaPct: 0,
      fertilizerDeltaPct: 0,
      irrigationScheduleFrequencyDays: 2,
      horizonDays: 14,
    },
    baseline: {
      soilMoisture: 22,
      temperature: 33.4,
      waterConsumptionLiters: 18500,
      cropStressRiskPct: 74,
      estimatedYieldTons: 44.2,
      resourceEfficiencyPct: 63,
      cropHealthScore: 60,
    },
    simulated: {
      soilMoisture: 54.5,
      temperature: 33.4,
      waterConsumptionLiters: 24975,
      cropStressRiskPct: 19,
      estimatedYieldTons: 66.8,
      resourceEfficiencyPct: 84,
      cropHealthScore: 86,
      dailyProjection: Array.from({ length: 14 }, (_, i) => ({
        day: i + 1,
        baselineMoisture: Number(Math.max(12, 22 - i * 0.7).toFixed(1)),
        simulatedMoisture: Number(Math.min(60, 22 + (i + 1) * 2.4).toFixed(1)),
        baselineStress: Math.min(95, 74 + i * 1.4),
        simulatedStress: Math.max(14, 74 - (i + 1) * 4.2),
      })),
    },
    assumptions: [
      'Drip irrigation delivery efficiency assumed at 90% in Loamy soil.',
      'No unscheduled rainfall events included in 14-day baseline.',
    ],
    recommendedActions: [
      'Adopt 2-day drip schedule to bring moisture into 52–62% optimal band.',
    ],
    summary: 'Increasing irrigation by 35% reduces crop stress risk from 74% to 19% and recovers projected Zone D tomato yield by +51%.',
  });

  const sampleDisease = await DiseaseReport.create({
    farm: farm1._id,
    zone: farm1Zones[3]._id,
    crop: createdCrops[3]._id,
    owner: farmer1._id,
    imageUrl: '/uploads/sample-leaf-placeholder.svg',
    originalFilename: 'tomato-leaf-sample.svg',
    analysisStatus: 'inconclusive',
    predictedCondition: 'Possible Early Blight / Nutrient Stress (Pending Expert Review)',
    diseaseName: 'Early Blight (Suspected)',
    confidence: 0.56,
    severity: 'Inconclusive',
    symptoms: ['Yellowing along lower leaf margins', 'Scattered brown lesions observed'],
    suggestedNextSteps: ['Upload high-resolution daylight leaf photo', 'Request agronomist verification'],
    modelInfo: {
      engine: 'tfjs-leaf-spectral-analyzer',
      version: '1.0.0',
      note: 'Seeded sample awaiting expert review; upload a real leaf image for live pixel spectral analysis.',
    },
    expertReviewStatus: 'pending',
  });

  await ExpertReview.create({
    expert: expert._id,
    farmer: farmer1._id,
    farm: farm1._id,
    zone: farm1Zones[0]._id,
    targetType: 'farm_consultation',
    targetId: farm1._id,
    decision: 'advised',
    notes: 'Reviewed GreenValley Smart Farm telemetry. Cotton and Groundnut zones are performing well; prioritize Zone D moisture recovery.',
    recommendationText: 'Increase drip duration in Zone D and schedule foliar micronutrient check.',
  });

  await AuditLog.create({
    actor: admin._id,
    actorEmail: admin.email,
    actorRole: admin.role,
    action: 'SEED_DATABASE',
    resourceType: 'System',
    details: { farmsSeeded: 3, zonesSeeded: createdZones.length, sampleDiseaseId: sampleDisease._id },
  });

  console.log('[Seed] AgriTwin AI seed completed successfully.');
  if (closeOnFinish) await disconnectDB();
  return { seeded: true };
}

if (require.main === module) {
  connectDB()
    .then(() => seedDatabase({ closeOnFinish: true }))
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed] Error:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase };
