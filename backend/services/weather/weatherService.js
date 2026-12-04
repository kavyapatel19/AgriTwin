const axios = require('axios');
const Farm = require('../../models/Farm');
const WeatherRecord = require('../../models/WeatherRecord');

async function getCurrentWeatherForFarm(farmId) {
  const farm = await Farm.findById(farmId);
  if (!farm) throw new Error('Farm not found');

  const latestStored = await WeatherRecord.findOne({ farm: farm._id }).sort({ recordedAt: -1 });
  const history = await WeatherRecord.find({ farm: farm._id }).sort({ recordedAt: -1 }).limit(14);
  const apiKey = process.env.OPENWEATHER_API_KEY;

  if (!apiKey) {
    return {
      liveApiAvailable: false,
      provider: 'OpenWeatherMap (Not Configured)',
      unavailableReason:
        'OPENWEATHER_API_KEY is not set in backend environment variables. Showing stored database weather history only.',
      current: latestStored || null,
      history,
    };
  }

  try {
    const { lat, lng } = farm.coordinates || { lat: 22.3039, lng: 70.8022 };
    const resp = await axios.get('https://api.openweathermap.org/data/2.5/weather', {
      params: { lat, lon: lng, appid: apiKey, units: 'metric' },
      timeout: 8000,
    });
    const d = resp.data;
    const rainMm = d.rain?.['1h'] || d.rain?.['3h'] || 0;
    const temp = d.main?.temp ?? 28;
    const windKmh = Number(((d.wind?.speed || 0) * 3.6).toFixed(1));
    let severeWarning = '';
    if (temp >= 40) severeWarning = 'Extreme heatwave warning (>40°C)';
    else if (windKmh >= 45) severeWarning = 'High wind advisory';
    else if (rainMm >= 25) severeWarning = 'Heavy rainfall / waterlogging warning';

    const saved = await WeatherRecord.create({
      farm: farm._id,
      temperature: temp,
      feelsLike: d.main?.feels_like ?? temp,
      humidity: d.main?.humidity ?? 50,
      rainfallMm: rainMm,
      windSpeedKmh: windKmh,
      pressureHpa: d.main?.pressure ?? 1012,
      condition: d.weather?.[0]?.main || 'Clear',
      description: d.weather?.[0]?.description || '',
      severeWarning,
      source: 'OPENWEATHER',
      recordedAt: new Date(),
    });

    return {
      liveApiAvailable: true,
      provider: 'OpenWeatherMap Live API',
      current: saved,
      history: [saved, ...history.slice(0, 13)],
    };
  } catch (err) {
    return {
      liveApiAvailable: false,
      provider: 'OpenWeatherMap (Request Failed)',
      unavailableReason: `External weather API request failed (${err.message}). Showing last stored weather record.`,
      current: latestStored || null,
      history,
    };
  }
}

async function getWeatherForecastForFarm(farmId) {
  const farm = await Farm.findById(farmId);
  if (!farm) throw new Error('Farm not found');

  const apiKey = process.env.OPENWEATHER_API_KEY;
  if (!apiKey) {
    return {
      liveApiAvailable: false,
      unavailableReason:
        'OPENWEATHER_API_KEY is not configured. Configure it in backend/.env to fetch live 5-day weather forecasts.',
      forecast: [],
    };
  }

  try {
    const { lat, lng } = farm.coordinates || { lat: 22.3039, lng: 70.8022 };
    const resp = await axios.get('https://api.openweathermap.org/data/2.5/forecast', {
      params: { lat, lon: lng, appid: apiKey, units: 'metric' },
      timeout: 8000,
    });
    const list = (resp.data?.list || []).slice(0, 16).map((item) => ({
      timestamp: item.dt_txt,
      temperature: item.main?.temp,
      humidity: item.main?.humidity,
      rainfallMm: item.rain?.['3h'] || 0,
      windSpeedKmh: Number(((item.wind?.speed || 0) * 3.6).toFixed(1)),
      condition: item.weather?.[0]?.main || 'Clear',
      description: item.weather?.[0]?.description || '',
    }));

    return {
      liveApiAvailable: true,
      provider: 'OpenWeatherMap 5-Day/3-Hour Forecast',
      forecast: list,
    };
  } catch (err) {
    return {
      liveApiAvailable: false,
      unavailableReason: `Forecast API error: ${err.message}`,
      forecast: [],
    };
  }
}

module.exports = { getCurrentWeatherForFarm, getWeatherForecastForFarm };
