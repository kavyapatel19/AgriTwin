const axios = require('axios');
const Farm = require('../../models/Farm');
const FarmZone = require('../../models/FarmZone');
const Prediction = require('../../models/Prediction');
const Recommendation = require('../../models/Recommendation');
const IrrigationRecord = require('../../models/IrrigationRecord');
const HistoricalSnapshot = require('../../models/HistoricalSnapshot');

/**
 * Grounded AI Farming Assistant.
 * Queries only the authenticated user's authorized farm records from MongoDB
 * and never fabricates missing readings.
 */
async function generateAssistantResponse({ userId, farmId, zoneId, question }) {
  const farmFilter = { owner: userId, isDeleted: false };
  if (farmId) farmFilter._id = farmId;

  const farms = await Farm.find(farmFilter);
  if (farms.length === 0) {
    return {
      answer:
        'You currently do not have any farms registered in your account (or access to the selected farm). Add a farm under Farm Management to enable Digital Twin farm insights.',
      providerUsed: 'agritwin-local-context-engine',
      referencedRecords: [],
    };
  }

  const targetFarmIds = farms.map((f) => f._id);
  const zoneFilter = { farm: { $in: targetFarmIds }, isDeleted: false };
  if (zoneId) zoneFilter._id = zoneId;

  const [zones, predictions, recommendations, irrigations, snapshots] = await Promise.all([
    FarmZone.find(zoneFilter).populate('farm', 'name location waterTankLevelPct'),
    Prediction.find({ farm: { $in: targetFarmIds } }).sort({ createdAt: -1 }).limit(8),
    Recommendation.find({ farm: { $in: targetFarmIds }, status: 'active' }).sort({ createdAt: -1 }).limit(8),
    IrrigationRecord.find({ farm: { $in: targetFarmIds } }).sort({ executedAt: -1 }).limit(6),
    HistoricalSnapshot.find({ farm: { $in: targetFarmIds } }).sort({ snapshotDate: -1 }).limit(5),
  ]);

  const referencedRecords = [];
  zones.forEach((z) => referencedRecords.push({ label: z.name, type: 'FarmZone', id: String(z._id) }));

  // Build strict factual context block
  const zoneSummaries = zones.map((z) => ({
    name: z.name,
    farm: z.farm?.name,
    crop: z.cropType,
    stage: z.growthStage,
    soilMoisturePct: z.twinState.soilMoisture,
    soilTempC: z.twinState.soilTemperature,
    airTempC: z.twinState.airTemperature,
    humidityPct: z.twinState.humidity,
    soilPH: z.twinState.soilPH,
    npk: { n: z.twinState.nitrogen, p: z.twinState.phosphorus, k: z.twinState.potassium },
    healthScore: z.twinState.cropHealthScore,
    riskLevel: z.twinState.riskLevel,
    dataSource: z.twinState.dataSource,
    lastSyncedAt: z.twinState.lastSyncedAt,
  }));

  // Optional external LLM reasoning if API key configured
  if (process.env.OPENAI_API_KEY && process.env.AI_PROVIDER === 'openai') {
    try {
      const resp = await axios.post(
        'https://api.openai.com/v1/chat/completions',
        {
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content:
                'You are AgriTwin AI Assistant. Answer strictly using the provided JSON MongoDB farm telemetry. Never invent readings or dates. If data is missing, state clearly what is unavailable.',
            },
            {
              role: 'user',
              content: `Question: ${question}\n\nAuthorized Farm Data:\n${JSON.stringify({
                farms: farms.map((f) => ({ name: f.name, location: f.location, area: f.totalArea, tankPct: f.waterTankLevelPct })),
                zones: zoneSummaries,
                latestPredictions: predictions.map((p) => ({ type: p.predictionType, result: p.predictedResult, algo: p.algorithmUsed, date: p.createdAt })),
                activeRecommendations: recommendations.map((r) => ({ title: r.title, priority: r.priority, reason: r.reasoning })),
              })}`,
            },
          ],
          max_tokens: 450,
        },
        { headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, timeout: 12000 }
      );
      const answer = resp.data?.choices?.[0]?.message?.content;
      if (answer) {
        return { answer, providerUsed: 'openai-gpt-4o-mini-grounded', referencedRecords };
      }
    } catch (err) {
      // Fall through cleanly to local grounded engine
    }
  }

  // Deterministic Local Farm-Data-Grounded Engine
  const q = (question || '').toLowerCase();
  const attentionZones = zones.filter((z) => z.twinState.riskLevel !== 'low' || z.twinState.soilMoisture < 35 || z.twinState.cropHealthScore < 72);
  const avgMoisture = zones.length ? (zones.reduce((s, z) => s + z.twinState.soilMoisture, 0) / zones.length).toFixed(1) : null;
  const avgHealth = zones.length ? Math.round(zones.reduce((s, z) => s + z.twinState.cropHealthScore, 0) / zones.length) : null;

  let lines = [];

  if (zones.length === 0) {
    return {
      answer: 'No zones were found for the selected farm yet. Create at least one zone to inspect soil moisture, crop health, and AI predictions.',
      providerUsed: 'agritwin-local-context-engine',
      referencedRecords,
    };
  }

  if (q.includes('attention') || q.includes('risk') || q.includes('problem') || q.includes('alert')) {
    if (attentionZones.length === 0) {
      lines.push(`All ${zones.length} monitored zones are currently in low-risk status (avg moisture ${avgMoisture}%, avg health ${avgHealth}/100).`);
    } else {
      lines.push(`${attentionZones.length} zone(s) require immediate attention:`);
      attentionZones.forEach((z) => {
        lines.push(
          `• **${z.name}** (${z.cropType}): Moisture **${z.twinState.soilMoisture}%**, Health **${z.twinState.cropHealthScore}/100**, Risk **${z.twinState.riskLevel.toUpperCase()}** (source: ${z.twinState.dataSource}).`
        );
      });
    }
  } else if (q.includes('moisture') || q.includes('water') || q.includes('irrigat')) {
    lines.push(`Average soil moisture across ${zones.length} zone(s) is **${avgMoisture}%**:`);
    zones.forEach((z) => {
      const gap = z.irrigationConfig.targetMoisturePct - z.twinState.soilMoisture;
      lines.push(
        `• **${z.name}**: ${z.twinState.soilMoisture}% (target ${z.irrigationConfig.targetMoisturePct}%, ${gap > 0 ? `${gap.toFixed(1)}% deficit` : 'sufficient'}), air temp ${z.twinState.airTemperature}°C.`
      );
    });
    if (irrigations.length > 0) {
      lines.push(`Latest recorded irrigation: ${irrigations[0].waterVolumeLiters.toLocaleString()} L on ${new Date(irrigations[0].executedAt).toLocaleDateString()}.`);
    }
  } else if (q.includes('yield') || q.includes('predict') || q.includes('explain')) {
    if (predictions.length === 0) {
      lines.push('No saved AI predictions exist yet for your selected farm/zone. Visit the AI Prediction Center to run a TensorFlow.js yield or moisture prediction.');
    } else {
      lines.push(`Here are your latest stored AI predictions (${predictions.length} recent):`);
      predictions.slice(0, 3).forEach((p) => {
        referencedRecords.push({ label: `${p.predictionType} prediction`, type: 'Prediction', id: String(p._id) });
        lines.push(`• **${p.predictionType.replace('_', ' ').toUpperCase()}** (${p.modelType}): ${JSON.stringify(p.predictedResult)} — Range: ${p.confidenceOrRange}.`);
      });
    }
  } else if (q.includes('compare') || q.includes('histor')) {
    if (snapshots.length < 2) {
      lines.push('Insufficient historical snapshots stored to compare past vs present conditions.');
    } else {
      const oldest = snapshots[snapshots.length - 1];
      const latest = snapshots[0];
      const oldAvgM = oldest.zoneStates.length
        ? (oldest.zoneStates.reduce((s, z) => s + z.soilMoisture, 0) / oldest.zoneStates.length).toFixed(1)
        : 'N/A';
      const newAvgM = latest.zoneStates.length
        ? (latest.zoneStates.reduce((s, z) => s + z.soilMoisture, 0) / latest.zoneStates.length).toFixed(1)
        : 'N/A';
      lines.push(
        `Comparing snapshot from **${new Date(oldest.snapshotDate).toLocaleDateString()}** (avg moisture ${oldAvgM}%) vs **${new Date(latest.snapshotDate).toLocaleDateString()}** (avg moisture ${newAvgM}%): current live avg moisture is **${avgMoisture}%** and avg crop health is **${avgHealth}/100**.`
      );
    }
  } else {
    // General farm condition overview
    lines.push(
      `Here is the live Digital Twin summary across **${farms.map((f) => f.name).join(', ')}** (${zones.length} zones):`
    );
    lines.push(`• Average Soil Moisture: **${avgMoisture}%** | Average Crop Health: **${avgHealth}/100**`);
    if (attentionZones.length > 0) {
      lines.push(
        `• Zones needing attention: **${attentionZones.map((z) => `${z.name} (${z.twinState.soilMoisture}% moisture)`).join(', ')}**`
      );
    }
    if (recommendations.length > 0) {
      lines.push(`• Top active recommendation: **${recommendations[0].title}** (${recommendations[0].priority.toUpperCase()})`);
    }
  }

  return {
    answer: lines.join('\n'),
    providerUsed: 'agritwin-local-context-engine',
    referencedRecords,
  };
}

module.exports = { generateAssistantResponse };
