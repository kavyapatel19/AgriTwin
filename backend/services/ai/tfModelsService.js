const tf = require('@tensorflow/tfjs');

let yieldModel = null;
let moistureModel = null;
let initPromise = null;

/**
 * Generates deterministic agronomic calibration samples to train lightweight
 * TensorFlow.js neural regressors in Node.js without native bindings.
 */
async function initTFModels() {
  if (yieldModel && moistureModel) return { ready: true };
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      // 1. Crop Yield Factor Regressor: inputs = [moistureNorm, healthNorm, npkNorm, tempComfortNorm] -> yieldMultiplier (0.3..1.25)
      const yieldX = [];
      const yieldY = [];
      for (let m = 0.2; m <= 0.95; m += 0.15) {
        for (let h = 0.3; h <= 0.95; h += 0.15) {
          for (let n = 0.3; n <= 0.95; n += 0.2) {
            for (let t = 0.4; t <= 1.0; t += 0.2) {
              const moisturePenalty = Math.abs(m - 0.62) * 0.75;
              const mult = Math.max(0.28, Math.min(1.22, 0.35 + h * 0.42 + n * 0.22 + t * 0.18 - moisturePenalty));
              yieldX.push([m, h, n, t]);
              yieldY.push([mult]);
            }
          }
        }
      }

      const ym = tf.sequential();
      ym.add(tf.layers.dense({ inputShape: [4], units: 12, activation: 'relu' }));
      ym.add(tf.layers.dense({ units: 6, activation: 'relu' }));
      ym.add(tf.layers.dense({ units: 1, activation: 'linear' }));
      ym.compile({ optimizer: tf.train.adam(0.03), loss: 'meanSquaredError' });

      const xsY = tf.tensor2d(yieldX);
      const ysY = tf.tensor2d(yieldY);
      await ym.fit(xsY, ysY, { epochs: 28, batchSize: 32, verbose: 0 });
      xsY.dispose();
      ysY.dispose();
      yieldModel = ym;

      // 2. 24h Soil Moisture Delta Regressor: inputs = [moistureNorm, tempNorm, humidityNorm, rainNorm, irrigationNorm] -> nextMoistureNorm
      const moistX = [];
      const moistY = [];
      for (let m = 0.15; m <= 0.85; m += 0.14) {
        for (let t = 0.2; t <= 0.95; t += 0.25) {
          for (let hum = 0.2; hum <= 0.9; hum += 0.25) {
            for (let r = 0; r <= 0.6; r += 0.3) {
              for (let irr = 0; irr <= 0.5; irr += 0.25) {
                const etLoss = (t * 0.085) * (1.15 - hum * 0.5);
                const nextM = Math.max(0.08, Math.min(0.95, m - etLoss + r * 0.28 + irr * 0.32));
                moistX.push([m, t, hum, r, irr]);
                moistY.push([nextM]);
              }
            }
          }
        }
      }

      const mm = tf.sequential();
      mm.add(tf.layers.dense({ inputShape: [5], units: 12, activation: 'relu' }));
      mm.add(tf.layers.dense({ units: 6, activation: 'relu' }));
      mm.add(tf.layers.dense({ units: 1, activation: 'sigmoid' }));
      mm.compile({ optimizer: tf.train.adam(0.03), loss: 'meanSquaredError' });

      const xsM = tf.tensor2d(moistX);
      const ysM = tf.tensor2d(moistY);
      await mm.fit(xsM, ysM, { epochs: 26, batchSize: 32, verbose: 0 });
      xsM.dispose();
      ysM.dispose();
      moistureModel = mm;

      console.log('[TensorFlow.js] Agronomic yield & moisture models initialized.');
      return { ready: true };
    } catch (err) {
      console.error('[TensorFlow.js] Model initialization error (falling back to statistical models):', err.message);
      return { ready: false, error: err.message };
    }
  })();

  return initPromise;
}

async function predictYieldMultiplierTF({ moisturePct, healthScore, npkAvg, airTemp }) {
  await initTFModels();
  const mNorm = Math.max(0, Math.min(1, moisturePct / 100));
  const hNorm = Math.max(0, Math.min(1, healthScore / 100));
  const nNorm = Math.max(0, Math.min(1, npkAvg / 100));
  const tempComfort = Math.max(0.2, Math.min(1, 1 - Math.abs(airTemp - 27) / 25));

  if (yieldModel) {
    const input = tf.tensor2d([[mNorm, hNorm, nNorm, tempComfort]]);
    const out = yieldModel.predict(input);
    const val = (await out.data())[0];
    input.dispose();
    out.dispose();
    return {
      multiplier: Number(Math.max(0.25, Math.min(1.25, val)).toFixed(3)),
      modelType: 'TensorFlow.js',
      algorithmUsed: 'TensorFlow.js Sequential MLP Yield Regressor (4-12-6-1)',
    };
  }

  const statMult = Math.max(0.25, Math.min(1.2, 0.35 + hNorm * 0.42 + nNorm * 0.22 + tempComfort * 0.18 - Math.abs(mNorm - 0.62) * 0.75));
  return {
    multiplier: Number(statMult.toFixed(3)),
    modelType: 'Statistical Regression',
    algorithmUsed: 'Agronomic Multi-Factor Linear Fallback',
  };
}

async function predictMoisture24hTF({ moisturePct, airTemp, humidity, rainfallMm, irrigationMm }) {
  await initTFModels();
  const mNorm = Math.max(0, Math.min(1, moisturePct / 100));
  const tNorm = Math.max(0, Math.min(1, airTemp / 45));
  const hNorm = Math.max(0, Math.min(1, humidity / 100));
  const rNorm = Math.max(0, Math.min(1, rainfallMm / 40));
  const iNorm = Math.max(0, Math.min(1, irrigationMm / 40));

  if (moistureModel) {
    const input = tf.tensor2d([[mNorm, tNorm, hNorm, rNorm, iNorm]]);
    const out = moistureModel.predict(input);
    const val = (await out.data())[0] * 100;
    input.dispose();
    out.dispose();
    return {
      nextMoisturePct: Number(Math.max(8, Math.min(95, val)).toFixed(1)),
      modelType: 'TensorFlow.js',
      algorithmUsed: 'TensorFlow.js Sequential Moisture Balance Regressor (5-12-6-1)',
    };
  }

  const etLoss = (tNorm * 8.5) * (1.15 - hNorm * 0.5);
  const nextVal = Math.max(8, Math.min(95, moisturePct - etLoss + rainfallMm * 0.7 + irrigationMm * 0.8));
  return {
    nextMoisturePct: Number(nextVal.toFixed(1)),
    modelType: 'Statistical Regression',
    algorithmUsed: 'FAO-56 Evapotranspiration Balance Fallback',
  };
}

module.exports = { initTFModels, predictYieldMultiplierTF, predictMoisture24hTF };
