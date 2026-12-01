import { WEATHER_CONFIG, API_ENDPOINTS } from '../constants/config';
import api from './api';
import locationService from './locationService';

// Helper: Calculate Dew Point using Magnus-Tetens Formula
export const calculateDewPoint = (temp, humidity) => {
  if (temp === undefined || humidity === undefined || humidity <= 0) return null;
  const a = 17.27;
  const b = 237.7;
  const alpha = (a * temp) / (b + temp) + Math.log(humidity / 100);
  const dewPoint = (b * alpha) / (a - alpha);
  return Math.round(dewPoint * 10) / 10;
};

// Helper: Convert degrees to compass direction
export const getWindDirection = (deg) => {
  if (deg === undefined || deg === null) return 'N/A';
  const directions = [
    'N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
    'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW',
  ];
  const index = Math.round((deg % 360) / 22.5) % 16;
  return directions[index];
};

// Helper: Format timezone offset into local time
export const formatLocalTime = (timestamp, timezoneOffsetSeconds) => {
  if (!timestamp) return '--:--';
  const localTimestamp = (timestamp + (timezoneOffsetSeconds || 0)) * 1000;
  const localDate = new Date(localTimestamp);
  const hours = String(localDate.getUTCHours()).padStart(2, '0');
  const minutes = String(localDate.getUTCMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
};

// Helper: Get local date string YYYY-MM-DD for grouping
export const getLocalDateKey = (timestamp, timezoneOffsetSeconds) => {
  const localDate = new Date((timestamp + (timezoneOffsetSeconds || 0)) * 1000);
  const year = localDate.getUTCFullYear();
  const month = String(localDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(localDate.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Helper: Generate day header label with relative indicator
export const formatDayHeader = (dateKey, todayKey, tomorrowKey) => {
  const [year, month, day] = dateKey.split('-').map(Number);
  const dateObj = new Date(Date.UTC(year, month - 1, day));
  const weekday = dateObj.toLocaleDateString('en-US', {
    weekday: 'long',
    timeZone: 'UTC',
  });
  const formattedDate = dateObj.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

  if (dateKey === todayKey) {
    return `TODAY — ${weekday}, ${formattedDate}`;
  }
  if (dateKey === tomorrowKey) {
    return `TOMORROW — ${weekday}, ${formattedDate}`;
  }
  return `${weekday} — ${formattedDate}`;
};

export const weatherService = {
  // Fetch current weather by coordinates
  getCurrentWeatherByCoords: async (lat, lon) => {
    const url = `${WEATHER_CONFIG.BASE_URL}/weather?lat=${lat}&lon=${lon}&units=metric&appid=${WEATHER_CONFIG.API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Weather data unavailable for coordinates');
    return await res.json();
  },

  // Fetch 5-day forecast by coordinates
  getForecastByCoords: async (lat, lon) => {
    const url = `${WEATHER_CONFIG.BASE_URL}/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${WEATHER_CONFIG.API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Forecast data unavailable for coordinates');
    return await res.json();
  },

  // Fetch current weather by location name
  getCurrentWeatherByQuery: async (query) => {
    const url = `${WEATHER_CONFIG.BASE_URL}/weather?q=${encodeURIComponent(query)}&units=metric&appid=${WEATHER_CONFIG.API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Weather data unavailable for this location');
    return await res.json();
  },

  // Fetch 5-day forecast by location name
  getForecastByQuery: async (query) => {
    const url = `${WEATHER_CONFIG.BASE_URL}/forecast?q=${encodeURIComponent(query)}&units=metric&appid=${WEATHER_CONFIG.API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Forecast data unavailable for this location');
    return await res.json();
  },

  /**
   * Comprehensive weather & forecast resolution.
   * Matches web frontend multi-tier resolution:
   * 1. Check coordinates (lat/lng).
   * 2. If coordinates missing, resolve village/district via locationService.
   * 3. Fetch current weather and 5-day forecast simultaneously.
   * 4. If village fails in OWM, fallback to district weather while preserving village label.
   */
  getWeatherAndForecast: async (targetLoc) => {
    let activeLoc = { ...targetLoc };

    // 1. Check direct coordinates
    let lat = activeLoc.lat ?? activeLoc.locationCoordinates?.lat;
    let lon = activeLoc.lon ?? activeLoc.locationCoordinates?.lng;

    if (lat !== undefined && lat !== null) lat = Number(lat);
    if (lon !== undefined && lon !== null) lon = Number(lon);

    // 2. Resolve coordinates if missing
    if ((lat === null || isNaN(lat)) && (activeLoc.village || activeLoc.district)) {
      const resolved = await locationService.resolveLocationCoordinates({
        village: activeLoc.village || activeLoc.name,
        district: activeLoc.district,
        state: activeLoc.state,
        country: activeLoc.country || 'IN',
      });
      if (resolved && resolved.lat && resolved.lon) {
        lat = resolved.lat;
        lon = resolved.lon;
        activeLoc = { ...activeLoc, ...resolved };
      }
    }

    let currentRes = null;
    let forecastRes = null;

    // 3. Fetch using coordinates where available
    if (lat !== null && !isNaN(lat) && lon !== null && !isNaN(lon)) {
      try {
        [currentRes, forecastRes] = await Promise.all([
          weatherService.getCurrentWeatherByCoords(lat, lon),
          weatherService.getForecastByCoords(lat, lon),
        ]);
      } catch (coordsErr) {
        console.warn('Weather fetch by coordinates failed:', coordsErr.message);
      }
    }

    // 4. Fallback to query if coordinate lookup was missing or failed
    if (!currentRes || !forecastRes) {
      const queryName = activeLoc.name || activeLoc.village || activeLoc.district || 'Hyderabad';
      try {
        [currentRes, forecastRes] = await Promise.all([
          weatherService.getCurrentWeatherByQuery(`${queryName},IN`),
          weatherService.getForecastByQuery(`${queryName},IN`),
        ]);
      } catch (firstErr) {
        // If village wasn't recognized by OWM city search, fallback to district
        if (activeLoc.district && activeLoc.district !== queryName) {
          console.warn(`Fallback to district: ${activeLoc.district}`);
          [currentRes, forecastRes] = await Promise.all([
            weatherService.getCurrentWeatherByQuery(`${activeLoc.district},IN`),
            weatherService.getForecastByQuery(`${activeLoc.district},IN`),
          ]);
        } else {
          // Ultimate fallback to Hyderabad
          console.warn('Ultimate fallback to Hyderabad');
          [currentRes, forecastRes] = await Promise.all([
            weatherService.getCurrentWeatherByQuery('Hyderabad,IN'),
            weatherService.getForecastByQuery('Hyderabad,IN'),
          ]);
        }
      }
    }

    const cityTimezone = forecastRes?.city?.timezone ?? currentRes?.timezone ?? 19800;
    const todayKey = getLocalDateKey(currentRes.dt, cityTimezone);
    const tomorrowTimestamp = currentRes.dt + 86400;
    const tomorrowKey = getLocalDateKey(tomorrowTimestamp, cityTimezone);

    // Group forecast entries by calendar day (24-48 hour timeline)
    const groupsMap = {};
    (forecastRes.list || []).slice(0, 16).forEach((item) => {
      const dateKey = getLocalDateKey(item.dt, cityTimezone);
      const timeLabel = formatLocalTime(item.dt, cityTimezone);
      const dewPoint =
        item.main?.dew_point ??
        calculateDewPoint(item.main?.temp, item.main?.humidity);

      const processedItem = {
        dt: item.dt,
        time: timeLabel,
        dateKey,
        temp: Math.round(item.main.temp),
        feelsLike: Math.round(item.main.feels_like),
        dewPoint,
        rainProb: item.pop ? Math.round(item.pop * 100) : 0,
        rainVolume: item.rain?.['3h'] || 0,
        windSpeed: Math.round((item.wind?.speed || 0) * 10) / 10,
        windDirection: getWindDirection(item.wind?.deg),
        icon: item.weather?.[0]?.icon || '01d',
        desc:
          item.weather?.[0]?.description ||
          item.weather?.[0]?.main ||
          'Clear Sky',
      };

      if (!groupsMap[dateKey]) {
        groupsMap[dateKey] = {
          dateKey,
          dayHeader: formatDayHeader(dateKey, todayKey, tomorrowKey),
          items: [],
        };
      }
      groupsMap[dateKey].items.push(processedItem);
    });

    const displayName =
      activeLoc.displayName ||
      [activeLoc.village, activeLoc.mandal, activeLoc.district, activeLoc.state]
        .filter(Boolean)
        .join(', ') ||
      activeLoc.name ||
      currentRes.name;

    return {
      current: currentRes,
      forecast: forecastRes,
      forecastGroups: Object.values(groupsMap),
      cityTimezone,
      resolvedLocation: {
        ...activeLoc,
        lat: lat ?? currentRes.coord?.lat,
        lon: lon ?? currentRes.coord?.lon,
        name: activeLoc.village || activeLoc.name || currentRes.name,
        displayName,
      },
    };
  },

  /**
   * Agricultural recommendations: calls backend AI recommendations or client rules engine.
   */
  getAgriculturalRecommendations: async (weatherData, forecastData, locName, language = 'en') => {
    const activeLang = ['en', 'te', 'hi'].includes(String(language || 'en').slice(0, 2).toLowerCase())
      ? String(language).slice(0, 2).toLowerCase()
      : 'en';
    try {
      const response = await api.post(API_ENDPOINTS.AI_WEATHER_ADVISORY, {
        weather: weatherData,
        forecast: forecastData,
        locationName: locName,
        language: activeLang,
      });

      if (response && response.success && Array.isArray(response.recommendations)) {
        return {
          recommendations: response.recommendations,
          source: response.source || 'gemini',
          model: response.model || 'Gemini 2.5 Flash',
        };
      }
    } catch (err) {
      console.warn('Backend AI recommendations failed, falling back to agrometeorological rules engine:', err.message);
    }

    // Client-side agrometeorological fallback rules matching web Weather.jsx
    return {
      recommendations: weatherService.generateClientFallbackRecommendations(
        weatherData,
        forecastData,
        activeLang
      ),
      source: 'rule-based',
      model: 'Agrometeorological Rules Engine',
    };
  },

  /**
   * Client-side rule evaluation to guarantee the UI always displays valid agronomy advisories.
   */
  generateClientFallbackRecommendations: (weather, forecast, language = 'en') => {
    const lang = ['en', 'te', 'hi'].includes(String(language || 'en').slice(0, 2).toLowerCase())
      ? String(language).slice(0, 2).toLowerCase()
      : 'en';
    const temp = weather?.main?.temp ?? 25;
    const humidity = weather?.main?.humidity ?? 50;
    const wind = weather?.wind?.speed ?? 2;
    const isRain = (weather?.weather?.[0]?.main || '')
      .toLowerCase()
      .includes('rain');
    const next12hPop = (forecast?.list || [])
      .slice(0, 4)
      .reduce((max, i) => Math.max(max, Math.round((i.pop || 0) * 100)), 0);

    const copy = {
      en: {
        status: { favorable: 'Favorable', caution: 'Caution', unfavorable: 'Unfavorable' },
        act: { spraying: 'Spraying Operations', irrigation: 'Irrigation Planning', harvesting: 'Harvesting & Post-Harvest Drying', field: 'Field Work & Fertilizer Application' },
        win: { w1: 'Next 6–12 Hours', w2: 'Next 24–48 Hours', w3: 'Today / Next 24 Hours' },
        sprayOk: ['Optimal weather for spraying operations. Moderate breeze minimizes droplet drift.', `Wind is ${wind} m/s and rain chance is ${next12hPop}%.`],
        sprayRain: ['Halt all spraying operations. Rain will wash active chemicals off leaves.', `High rain probability (${next12hPop}%).`],
        sprayWind: ['Postpone chemical spraying. Strong winds create a high risk of spray drift.', `Wind speed of ${wind} m/s exceeds 5 m/s.`],
        sprayHeat: ['Avoid spraying during peak heat. Spray early morning or after 17:00.', `High temperature (${temp}°C) and low humidity cause evaporation.`],
        irrOk: ['Maintain standard irrigation schedule to meet crop water demand.', `Low rain likelihood (${next12hPop}%).`],
        irrRain: ['Pause irrigation. Rain is forecast for your fields.', `Rain probability is ${next12hPop}%.`],
        irrWarn: ['Delay scheduled irrigation by 24h to observe incoming clouds.', `Chance of showers (${next12hPop}%).`],
        harvOk: ['Safe and favorable weather for harvesting, picking, and sun-drying produce.', `Clear conditions with minimal rain likelihood (${next12hPop}%).`],
        harvRain: ['Halt harvesting and secure harvested crop under tarpaulins.', 'Showers expected; wet produce risks mold.'],
        harvHumid: ['Proceed with caution for mature plots. Shelter harvested produce promptly.', `High humidity (${humidity}%) slows natural drying.`],
        fldOk: ['Favorable conditions for tractor field preparation, weeding, and fertilizer top-dressing.', `Calm wind (${wind} m/s) ensures effective operations.`],
        fldRain: ['Avoid tractor operations and urea/nitrogen top-dressing.', 'Heavy moisture causes slippage and fertilizer wash-off.'],
      },
      te: {
        status: { favorable: 'అనుకూలం', caution: 'జాగ్రత్త', unfavorable: 'అనుకూలం కాదు' },
        act: { spraying: 'మందుల పిచికారీ', irrigation: 'నీటి పారుదల', harvesting: 'పంట కోత & ఎండబెట్టడం', field: 'పొలం పనులు & ఎరువులు' },
        win: { w1: 'రాబోయే 6–12 గంటలు', w2: 'రాబోయే 24–48 గంటలు', w3: 'ఈరోజు / రాబోయే 24 గంటలు' },
        sprayOk: ['మందుల పిచికారీకి అనుకూలమైన వాతావరణం. తేలికపాటి గాలి మందు సమానంగా పడేందుకు సహాయపడుతుంది.', `గాలి వేగం ${wind} m/s, వర్షం అవకాశం ${next12hPop}%.`],
        sprayRain: ['పిచికారీ పనులు నిలిపివేయండి. వర్షం వల్ల ఆకులపై ఉన్న మందు కొట్టుకుపోతుంది.', `వర్షం పడే అవకాశం ${next12hPop}% ఉంది.`],
        sprayWind: ['పిచికారీ వాయిదా వేయండి. బలమైన గాలుల వల్ల మందు పక్క పొలాలకు ఎగిరిపోతుంది.', `గాలి వేగం ${wind} m/s (5 m/s కంటే ఎక్కువ).`],
        sprayHeat: ['ఎండ తీవ్రతలో పిచికారీ చేయవద్దు. ఉదయం లేదా సాయంత్రం 5 తర్వాత చేయండి.', `అధిక ఉష్ణోగ్రత (${temp}°C), తక్కువ తేమ.`],
        irrOk: ['సాధారణ నీటి పారుదల షెడ్యూల్‌ను కొనసాగించండి.', `వర్షం అవకాశం తక్కువ (${next12hPop}%).`],
        irrRain: ['నీరు పెట్టడం ఆపండి. మీ పొలాల్లో వర్ష సూచన ఉంది.', `వర్షం అవకాశం ${next12hPop}%.`],
        irrWarn: ['మేఘాలను గమనిస్తూ నీటి తడులను 24 గంటలు వాయిదా వేయండి.', `${next12hPop}% జల్లుల అవకాశం.`],
        harvOk: ['పంట కోత, నూర్పిడి మరియు ఎండబెట్టడానికి అనుకూలమైన వాతావరణం.', `తక్కువ వర్ష అవకాశం (${next12hPop}%).`],
        harvRain: ['కోత పనులు ఆపి పంటను టార్పాలిన్‌తో కప్పండి.', 'వర్షం వల్ల ధాన్యం పాడయ్యే ప్రమాదం ఉంది.'],
        harvHumid: ['పండిన పంటను త్వరగా సురక్షిత స్థలానికి తరలించండి.', `అధిక తేమ (${humidity}%) వల్ల ఎండబెట్టడం నెమ్మదిస్తుంది.`],
        fldOk: ['ట్రాక్టర్ దుక్కి, కలుపు మరియు ఎరువుల వేయడానికి వాతావరణం అనుకూలం.', `గాలి వేగం ${wind} m/s.`],
        fldRain: ['భారీ యంత్రాలతో దుక్కి మరియు యూరియా వేయడం మానుకోండి.', 'భారీ తేమ వల్ల ఎరువులు కొట్టుకుపోతాయి.'],
      },
      hi: {
        status: { favorable: 'अनुकूल', caution: 'सावधानी', unfavorable: 'प्रतिकूल' },
        act: { spraying: 'छिड़काव कार्य', irrigation: 'सिंचाई योजना', harvesting: 'कटाई और सुखाना', field: 'खेत का काम और उर्वरक' },
        win: { w1: 'अगले 6–12 घंटे', w2: 'अगले 24–48 घंटे', w3: 'आज / अगले 24 घंटे' },
        sprayOk: ['छिड़काव के लिए अनुकूल मौसम। हल्की हवा से दवा समान रूप से पत्तियों पर पड़ती है।', `हवा ${wind} m/s और बारिश संभावना ${next12hPop}% है।`],
        sprayRain: ['सभी छिड़काव कार्य रोक दें। बारिश से पत्तियों पर लगी दवा धुल जाएगी।', `बारिश की संभावना ${next12hPop}% है।`],
        sprayWind: ['छिड़काव टाल दें। तेज हवा से दवा दूसरे खेतों में उड़ने का जोखिम है।', `हवा की गति ${wind} m/s (5 m/s से अधिक) है।`],
        sprayHeat: ['दोपहर की तेज गर्मी में छिड़काव न करें। सुबह या शाम 5 बजे के बाद करें।', `उच्च तापमान (${temp}°C) और कम नमी।`],
        irrOk: ['नियमित सिंचाई समय-सारणी बनाए रखें।', `बारिश की कम संभावना (${next12hPop}%)।`],
        irrRain: ['सिंचाई रोक दें। आपके खेतों में बारिश का अनुमान है।', `बारिश की संभावना ${next12hPop}%।`],
        irrWarn: ['बादलों को देखते हुए सिंचाई को 24 घंटे के लिए टाल दें।', `${next12hPop}% बारिश की संभावना।`],
        harvOk: ['कटाई, गहाई और धूप में सुखाने के लिए अनुकूल मौसम।', `कम बारिश संभावना (${next12hPop}%)।`],
        harvRain: ['कटाई रोक दें और उपज को तिरपाल से ढकें।', 'बारिश से फसल खराब होने का खतरा है।'],
        harvHumid: ['सावधानी से कटाई करें और उपज को सुरक्षित स्थान पर रखें।', `अधिक नमी (${humidity}%) से सुखाना धीमा रहेगा।`],
        fldOk: ['ट्रैक्टर जुताई, निराई और खाद डालने के लिए मौसम अनुकूल है।', `हवा ${wind} m/s शांत है।`],
        fldRain: ['ट्रैक्टर कार्य और यूरिया छिड़काव से बचें।', 'तेज नमी से खाद बह सकती है।'],
      },
    }[lang];

    let sprayStatus = 'favorable';
    let [sprayAdvice, sprayReason] = copy.sprayOk;
    if (isRain || next12hPop > 40) {
      sprayStatus = 'unfavorable';
      [sprayAdvice, sprayReason] = copy.sprayRain;
    } else if (wind > 5.5) {
      sprayStatus = 'unfavorable';
      [sprayAdvice, sprayReason] = copy.sprayWind;
    } else if (temp > 33 && humidity < 40) {
      sprayStatus = 'caution';
      [sprayAdvice, sprayReason] = copy.sprayHeat;
    }

    let irrStatus = 'favorable';
    let [irrAdvice, irrReason] = copy.irrOk;
    if (isRain || next12hPop > 50) {
      irrStatus = 'unfavorable';
      [irrAdvice, irrReason] = copy.irrRain;
    } else if (next12hPop >= 25) {
      irrStatus = 'caution';
      [irrAdvice, irrReason] = copy.irrWarn;
    }

    let harvestStatus = 'favorable';
    let [harvestAdvice, harvestReason] = copy.harvOk;
    if (isRain || next12hPop > 35) {
      harvestStatus = 'unfavorable';
      [harvestAdvice, harvestReason] = copy.harvRain;
    } else if (humidity > 78) {
      harvestStatus = 'caution';
      [harvestAdvice, harvestReason] = copy.harvHumid;
    }

    let fieldStatus = 'favorable';
    let [fieldAdvice, fieldReason] = copy.fldOk;
    if (isRain || next12hPop > 55) {
      fieldStatus = 'unfavorable';
      [fieldAdvice, fieldReason] = copy.fldRain;
    }

    return [
      {
        id: 'spraying',
        activity: copy.act.spraying,
        status: sprayStatus,
        statusLabel: copy.status[sprayStatus],
        advice: sprayAdvice,
        reason: sprayReason,
        metrics: { wind: `${wind} m/s`, rainChance: `${next12hPop}%`, temp: `${temp}°C` },
        timeWindow: copy.win.w1,
      },
      {
        id: 'irrigation',
        activity: copy.act.irrigation,
        status: irrStatus,
        statusLabel: copy.status[irrStatus],
        advice: irrAdvice,
        reason: irrReason,
        metrics: { rainChance: `${next12hPop}%`, temp: `${temp}°C` },
        timeWindow: copy.win.w2,
      },
      {
        id: 'harvesting',
        activity: copy.act.harvesting,
        status: harvestStatus,
        statusLabel: copy.status[harvestStatus],
        advice: harvestAdvice,
        reason: harvestReason,
        metrics: { rainChance: `${next12hPop}%`, humidity: `${humidity}%` },
        timeWindow: copy.win.w2,
      },
      {
        id: 'field_work',
        activity: copy.act.field,
        status: fieldStatus,
        statusLabel: copy.status[fieldStatus],
        advice: fieldAdvice,
        reason: fieldReason,
        metrics: { wind: `${wind} m/s`, temp: `${temp}°C` },
        timeWindow: copy.win.w3,
      },
    ];
  },
};

export default weatherService;
