const Jimp = require('jimp');
const tf = require('@tensorflow/tfjs');
const axios = require('axios');
const fs = require('fs');

/**
 * Analyzes an uploaded crop leaf image using Jimp + TensorFlow.js tensor ops
 * to measure chlorophyll (green), chlorosis (yellow), and necrotic lesion (brown) ratios.
 * Transparently marks low-vegetation / ambiguous uploads as Inconclusive.
 */
async function analyzeLeafImage({ filePath, cropName = 'Crop' }) {
  try {
    if (!fs.existsSync(filePath)) {
      return {
        analysisStatus: 'model_unavailable',
        predictedCondition: 'Image file could not be read for analysis',
        diseaseName: 'Unavailable',
        confidence: null,
        severity: 'Unavailable',
        symptoms: [],
        suggestedNextSteps: ['Re-upload a clear JPEG/PNG leaf photo.'],
        modelInfo: {
          engine: 'tfjs-leaf-spectral-analyzer',
          version: '1.0.0',
          note: 'Uploaded image missing on disk.',
        },
      };
    }

    const image = await Jimp.read(filePath);
    image.resize(96, 96);

    const { width, height, data } = image.bitmap;
    const totalPixels = width * height;
    const rgbArray = new Float32Array(totalPixels * 3);

    for (let i = 0; i < totalPixels; i++) {
      rgbArray[i * 3] = data[i * 4] / 255;
      rgbArray[i * 3 + 1] = data[i * 4 + 1] / 255;
      rgbArray[i * 3 + 2] = data[i * 4 + 2] / 255;
    }

    const metrics = tf.tidy(() => {
      const tensor = tf.tensor3d(rgbArray, [height, width, 3]);
      const [r, g, b] = tf.split(tensor, 3, 2);

      const brightness = tensor.mean().dataSync()[0];
      // Healthy green vegetation: G dominates R and B
      const greenMask = g.greater(r.mul(1.06)).logicalAnd(g.greater(b.mul(1.1)));
      // Chlorosis / yellowing: R and G both relatively high, B low
      const yellowMask = r.greater(0.45).logicalAnd(g.greater(0.42)).logicalAnd(b.less(0.35)).logicalAnd(r.greater(g.mul(0.88)));
      // Necrotic / brown lesions: R > G > B and darker
      const brownMask = r.greater(g.mul(1.12)).logicalAnd(g.greater(b)).logicalAnd(r.less(0.65)).logicalAnd(r.greater(0.2));

      const greenRatio = greenMask.toFloat().mean().dataSync()[0];
      const yellowSpotRatio = yellowMask.toFloat().mean().dataSync()[0];
      const brownLesionRatio = brownMask.toFloat().mean().dataSync()[0];

      return {
        greenRatio: Number(greenRatio.toFixed(3)),
        yellowSpotRatio: Number(yellowSpotRatio.toFixed(3)),
        brownLesionRatio: Number(brownLesionRatio.toFixed(3)),
        brightness: Number(brightness.toFixed(3)),
      };
    });

    // Optional external Vision AI check if configured
    let externalNote = '';
    if (process.env.OPENAI_API_KEY && process.env.AI_PROVIDER === 'openai') {
      try {
        const b64 = fs.readFileSync(filePath).toString('base64');
        const extRes = await axios.post(
          'https://api.openai.com/v1/chat/completions',
          {
            model: 'gpt-4o-mini',
            messages: [
              {
                role: 'user',
                content: [
                  {
                    type: 'text',
                    text: `Inspect this ${cropName} leaf image. Respond in JSON with keys: condition, diseaseName, confidence (0-1), severity (None|Mild|Moderate|Severe), symptoms (array), suggestedNextSteps (array). If unclear, set confidence < 0.5.`,
                  },
                  { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${b64}` } },
                ],
              },
            ],
            max_tokens: 300,
          },
          { headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, timeout: 12000 }
        );
        const text = extRes.data?.choices?.[0]?.message?.content || '';
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          return {
            analysisStatus: (parsed.confidence || 0) < 0.55 ? 'inconclusive' : 'completed',
            predictedCondition: parsed.condition || 'External AI Analysis',
            diseaseName: parsed.diseaseName || 'Unspecified',
            confidence: Number(parsed.confidence || 0.5),
            severity: parsed.severity || 'Inconclusive',
            symptoms: parsed.symptoms || [],
            suggestedNextSteps: parsed.suggestedNextSteps || ['Consult an agronomist before chemical treatment.'],
            imageMetrics: metrics,
            modelInfo: {
              engine: 'openai-vision-assisted + tfjs-spectral',
              version: '1.0.0',
              note: 'Analyzed using configured external OpenAI Vision API and local TensorFlow.js spectral metrics.',
            },
          };
        }
      } catch (extErr) {
        externalNote = `External Vision API skipped (${extErr.message}); used local TensorFlow.js spectral analyzer.`;
      }
    }

    const totalVeg = metrics.greenRatio + metrics.yellowSpotRatio + metrics.brownLesionRatio;
    if (totalVeg < 0.14 || metrics.brightness < 0.12 || metrics.brightness > 0.94) {
      return {
        analysisStatus: 'inconclusive',
        predictedCondition: 'Inconclusive – Insufficient Leaf Vegetation Signal',
        diseaseName: 'Inconclusive',
        confidence: 0.34,
        severity: 'Inconclusive',
        symptoms: [
          `Detected low leaf spectral coverage (${Math.round(totalVeg * 100)}%). Image may be blurry, over/under-exposed, or background-heavy.`,
        ],
        suggestedNextSteps: [
          'Capture a close-up photo of a single leaf against a plain background in natural daylight.',
          'Submit for agriculture expert review if symptoms persist.',
        ],
        imageMetrics: metrics,
        modelInfo: {
          engine: 'tfjs-leaf-spectral-analyzer',
          version: '1.0.0',
          note:
            externalNote ||
            'Local TensorFlow.js RGB spectral classifier (no trained PlantVillage weights bundled). Low-confidence results are flagged Inconclusive.',
        },
      };
    }

    const lesionScore = metrics.brownLesionRatio * 1.8 + metrics.yellowSpotRatio * 1.1;

    if (metrics.brownLesionRatio >= 0.11) {
      const conf = Math.min(0.82, Number((0.58 + metrics.brownLesionRatio * 0.9).toFixed(2)));
      return {
        analysisStatus: conf < 0.6 ? 'inconclusive' : 'completed',
        predictedCondition: `Suspected Leaf Blight / Necrotic Spot (${cropName})`,
        diseaseName: 'Fungal Leaf Blight / Necrosis (Spectral Match)',
        confidence: conf,
        severity: metrics.brownLesionRatio > 0.22 ? 'Severe' : 'Moderate',
        symptoms: [
          `Necrotic brown lesion coverage: ${(metrics.brownLesionRatio * 100).toFixed(1)}% of sampled pixels`,
          `Chlorotic halo / yellowing: ${(metrics.yellowSpotRatio * 100).toFixed(1)}%`,
        ],
        suggestedNextSteps: [
          'Isolate severely affected leaves and avoid overhead sprinkler wetting late in the day.',
          'Request expert verification before applying targeted fungicide.',
        ],
        imageMetrics: metrics,
        modelInfo: {
          engine: 'tfjs-leaf-spectral-analyzer',
          version: '1.0.0',
          note: externalNote || 'TensorFlow.js spectral lesion analysis. Expert verification recommended for pathogen confirmation.',
        },
      };
    }

    if (metrics.yellowSpotRatio >= 0.14 || lesionScore >= 0.2) {
      const conf = Math.min(0.78, Number((0.55 + metrics.yellowSpotRatio * 0.7).toFixed(2)));
      return {
        analysisStatus: conf < 0.6 ? 'inconclusive' : 'completed',
        predictedCondition: `Chlorosis / Early Nutrient or Viral Stress (${cropName})`,
        diseaseName: 'Chlorosis / Possible Nitrogen-Iron Deficiency or Early Mosaic',
        confidence: conf,
        severity: metrics.yellowSpotRatio > 0.28 ? 'Moderate' : 'Mild',
        symptoms: [
          `Yellow chlorotic pixel ratio: ${(metrics.yellowSpotRatio * 100).toFixed(1)}%`,
          `Healthy chlorophyll coverage: ${(metrics.greenRatio * 100).toFixed(1)}%`,
        ],
        suggestedNextSteps: [
          'Cross-check zone Nitrogen & pH readings in Soil Monitoring.',
          'Inspect undersides of leaves for sap-sucking pests (whiteflies/aphids).',
        ],
        imageMetrics: metrics,
        modelInfo: {
          engine: 'tfjs-leaf-spectral-analyzer',
          version: '1.0.0',
          note: externalNote || 'TensorFlow.js chlorophyll/chlorosis ratio analysis.',
        },
      };
    }

    const healthyConf = Math.min(0.89, Number((0.66 + metrics.greenRatio * 0.28).toFixed(2)));
    return {
      analysisStatus: 'completed',
      predictedCondition: `Healthy Foliage (${cropName})`,
      diseaseName: 'No Significant Disease Detected',
      confidence: healthyConf,
      severity: 'None',
      symptoms: [
        `Strong chlorophyll green dominance (${(metrics.greenRatio * 100).toFixed(1)}%) with minimal necrotic spotting (${(metrics.brownLesionRatio * 100).toFixed(1)}%).`,
      ],
      suggestedNextSteps: ['Continue routine scouting and maintain optimal irrigation schedule.'],
      imageMetrics: metrics,
      modelInfo: {
        engine: 'tfjs-leaf-spectral-analyzer',
        version: '1.0.0',
        note: externalNote || 'TensorFlow.js leaf spectral baseline check.',
      },
    };
  } catch (err) {
    return {
      analysisStatus: 'model_unavailable',
      predictedCondition: 'Disease Detection Unavailable for This File Format',
      diseaseName: 'Unavailable',
      confidence: null,
      severity: 'Unavailable',
      symptoms: [],
      suggestedNextSteps: ['Upload a standard PNG or JPEG image of the crop leaf.'],
      modelInfo: {
        engine: 'tfjs-leaf-spectral-analyzer',
        version: '1.0.0',
        note: `Image processing error: ${err.message}`,
      },
    };
  }
}

module.exports = { analyzeLeafImage };
