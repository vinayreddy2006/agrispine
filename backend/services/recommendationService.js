import axios from 'axios';

/**
 * Calculates Dew Point in °C using the standard Magnus-Tetens formula.
 * @param {number} temp - Temperature in Celsius
 * @param {number} humidity - Relative humidity in %
 * @returns {number} Dew Point in °C rounded to 1 decimal place
 */
export const calculateDewPoint = (temp, humidity) => {
    if (temp === undefined || humidity === undefined || humidity <= 0) return null;
    const a = 17.27;
    const b = 237.7;
    const alpha = ((a * temp) / (b + temp)) + Math.log(humidity / 100);
    const dewPoint = (b * alpha) / (a - alpha);
    return Math.round(dewPoint * 10) / 10;
};

/**
 * Converts wind degrees (0-360) into 16 cardinal compass directions.
 * @param {number} deg - Wind degrees
 * @returns {string} Compass direction (e.g., 'N', 'NNW', 'ESE')
 */
export const getWindDirection = (deg) => {
    if (deg === undefined || deg === null) return 'N/A';
    const directions = [
        'N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
        'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'
    ];
    const index = Math.round((deg % 360) / 22.5) % 16;
    return directions[index];
};

const normalizeLang = (language) => {
    const code = String(language || 'en').slice(0, 2).toLowerCase();
    return ['en', 'te', 'hi'].includes(code) ? code : 'en';
};

const ADVISORY_TEXT = {
    en: {
        status: { favorable: 'Favorable', caution: 'Caution', unfavorable: 'Unfavorable' },
        activities: {
            spraying: 'Spraying Operations',
            irrigation: 'Irrigation Planning',
            harvesting: 'Harvesting & Post-Harvest Drying',
            field_work: 'Field Work & Fertilizer Application'
        },
        windows: {
            next6_12: 'Next 6–12 Hours',
            next24_48: 'Next 24–48 Hours',
            today24: 'Today / Next 24 Hours'
        },
        soil: { saturated: 'Saturated', workable: 'Dry / Workable' },
        spraying: {
            optimal: (m) => ({
                advice: 'Optimal conditions for foliar and pesticide spraying. Gentle breeze and moderate humidity favor uniform droplet deposition.',
                reason: `Wind is ${m.wind} m/s with 0% rain chance in the near forecast window. Droplet drift risk is minimal.`
            }),
            rain: (m) => ({
                advice: 'Halt all spraying operations. Rain is currently occurring or expected within the 6-hour rainfastness window.',
                reason: `Precipitation probability is ${m.rain12}%. Active rainfall will wash chemicals off leaves, causing waste and loss of efficacy.`
            }),
            wind: (m) => ({
                advice: 'Postpone chemical spraying. Strong winds create a high risk of spray drift.',
                reason: `Current wind speed is ${m.wind} m/s (gusts up to ${m.gust} m/s). Spraying above 5 m/s risks drift onto adjacent plots.`
            }),
            inversion: () => ({
                advice: 'Exercise caution: Potential thermal inversion. Prefer spraying early morning (06:00–09:00) or late evening.',
                reason: 'Very low wind (< 1 m/s) with warm temperatures can trap fine spray droplets in stagnant air, reducing canopy penetration.'
            }),
            heat: (m) => ({
                advice: 'Avoid spraying during mid-day heat. Schedule application during early morning or after 17:00.',
                reason: `High temperature (${m.temp}°C) with dry air causes rapid droplet evaporation before reaching leaves, risking leaf scorch.`
            }),
            cloud: (m) => ({
                advice: 'Check local cloud build-up before spraying. Use a surfactant/sticker if application is critical.',
                reason: `Rain probability is ${m.rain12}% within 12 hours. Ensure products have a short rainfastness duration.`
            })
        },
        irrigation: {
            optimal: (m) => ({
                advice: 'Maintain standard irrigation schedule. Soil moisture depletion expected due to dry atmospheric conditions.',
                reason: `No significant rainfall forecast in the next 24–48 hours (${m.rain24}% chance). Conditions support active crop uptake.`
            }),
            rain: (m) => ({
                advice: 'Pause irrigation. Significant rainfall is forecast for your fields.',
                reason: `Expected rain probability is ${m.rain24}% in the next 24 hours. Irrigating now risks root waterlogging and nutrient leaching.`
            }),
            moderateRain: (m) => ({
                advice: 'Reduce or postpone scheduled watering by 24 hours to monitor incoming cloud systems.',
                reason: `There is a ${m.rain24}% chance of precipitation. Light rainfall may satisfy immediate crop water needs.`
            }),
            highTemp: (m) => ({
                advice: 'High evapotranspiration demand. Irrigate during early morning or night via drip or furrow to minimize evaporation loss.',
                reason: `Temperature of ${m.temp}°C increases crop water demand. Mid-day watering leads to significant surface evaporation.`
            })
        },
        harvesting: {
            optimal: (m) => ({
                advice: 'Safe and favorable weather for harvesting, cotton picking, threshing, and sun-drying produce.',
                reason: `Dry skies with low precipitation likelihood (${m.rain24}%). Humidity is suitable for maintaining grain and fiber quality.`
            }),
            rain: (m) => ({
                advice: 'Halt all harvesting and threshing activities. Secure harvested produce under waterproof tarpaulins.',
                reason: `Rain forecast of ${m.rain24}% in the next 24h. Wet produce risks grain discoloration, sprouting, and fungal mold.`
            }),
            humid: (m) => ({
                advice: 'Proceed with caution for mature plots. Ensure immediate transport to sheltered storage or covered threshing floors.',
                reason: `Elevated humidity (${m.humidity}%) and a ${m.rain24}% chance of showers will slow down sun-drying.`
            })
        },
        field_work: {
            optimal: (m) => ({
                advice: 'Weather is favorable for tractor intercultural operations, seedbed preparation, weeding, and fertilizer top-dressing.',
                reason: `Firm soil moisture, calm winds (${m.wind} m/s), and low rain risk ensure efficient machinery traction and fertilizer uptake.`
            }),
            rain: (m) => ({
                advice: 'Avoid heavy machinery tillage and nitrogen/urea top-dressing. High risk of soil compaction and fertilizer run-off.',
                reason: `Heavy moisture/rain (${m.rain24}% chance) will wash away broadcast fertilizers and cause tractor wheel slippage.`
            }),
            wind: (m) => ({
                advice: 'Caution during broadcast fertilizer application. High winds cause uneven field spread.',
                reason: `Wind speed of ${m.wind} m/s will blow granular fertilizers away from target crop rows.`
            }),
            lightShower: () => ({
                advice: 'Suitable for split-dose nitrogen top-dressing if followed by gentle showers, but withhold if downpour threatens.',
                reason: 'Light rain helps dissolve broadcast urea into the root zone, but heavy rain will wash it away.'
            })
        },
        summary: (m) => `${m.loc ? m.loc + ': ' : ''}${m.temp}°C, ${m.humidity}% humidity, wind ${m.wind} m/s, 24h rain chance ${m.rain24}%.`
    },
    te: {
        status: { favorable: 'అనుకూలం', caution: 'జాగ్రత్త', unfavorable: 'అనుకూలం కాదు' },
        activities: {
            spraying: 'మందుల పిచికారీ',
            irrigation: 'నీటి పారుదల',
            harvesting: 'పంట కోత & ఎండబెట్టడం',
            field_work: 'పొలం పనులు & ఎరువులు'
        },
        windows: {
            next6_12: 'రాబోయే 6–12 గంటలు',
            next24_48: 'రాబోయే 24–48 గంటలు',
            today24: 'ఈరోజు / రాబోయే 24 గంటలు'
        },
        soil: { saturated: 'తడిగా ఉంది', workable: 'పొడిగా / పనికి అనుకూలం' },
        spraying: {
            optimal: (m) => ({
                advice: 'పురుగుమందులు మరియు శిలీంధ్రనాశిని పిచికారీకి అనుకూలమైన వాతావరణం. తేలికపాటి గాలి మరియు తేమ మందు ఆకులపై సమానంగా పడేందుకు సహాయపడతాయి.',
                reason: `గాలి వేగం ${m.wind} m/s మరియు వర్షం అవకాశం తక్కువగా ఉంది. మందు చుక్కలు ఎగిరిపోయే ప్రమాదం తక్కువ.`
            }),
            rain: (m) => ({
                advice: 'పిచికారీ పనులు నిలిపివేయండి. ప్రస్తుతం వర్షం పడుతోంది లేదా రాబోయే 6 గంటల్లో వర్షం పడే అవకాశం ఉంది.',
                reason: `వర్షం పడే అవకాశం ${m.rain12}% ఉంది. వర్షం వల్ల ఆకులపై ఉన్న మందు కొట్టుకుపోయి వృథా అవుతుంది.`
            }),
            wind: (m) => ({
                advice: 'రసాయన పిచికారీ వాయిదా వేయండి. బలమైన గాలుల వల్ల మందు పక్క పొలాలకు ఎగిరిపోయే ప్రమాదం ఉంది.',
                reason: `ప్రస్తుత గాలి వేగం ${m.wind} m/s (గరిష్టం ${m.gust} m/s). 5 m/s కంటే ఎక్కువ గాలిలో పిచికారీ చేయడం సురక్షితం కాదు.`
            }),
            inversion: () => ({
                advice: 'జాగ్రత్త వహించండి: గాలి నిలకడగా ఉన్నందున ఉదయం (06:00–09:00) లేదా సాయంత్రం పిచికారీ చేయండి.',
                reason: 'చాలా తక్కువ గాలి (< 1 m/s) మరియు వేడి వల్ల మందు తుంపరలు ఆకులపై సరిగ్గా చేరవు.'
            }),
            heat: (m) => ({
                advice: 'మధ్యాహ్నం ఎండలో పిచికారీ చేయవద్దు. ఉదయం లేదా సాయంత్రం 5 గంటల తర్వాత పిచికారీ చేయండి.',
                reason: `అధిక ఉష్ణోగ్రత (${m.temp}°C) మరియు పొడి గాలి వల్ల మందు త్వరగా ఆవిరై ఆకులు మాడిపోయే ప్రమాదం ఉంది.`
            }),
            cloud: (m) => ({
                advice: 'పిచికారీ ముందు మేఘాలను గమనించండి. అత్యవసరమైతే స్టిక్కర్ (అడ్జువెంట్) కలిపి పిచికారీ చేయండి.',
                reason: `రాబోయే 12 గంటల్లో ${m.rain12}% వర్షం అవకాశం ఉంది.`
            })
        },
        irrigation: {
            optimal: (m) => ({
                advice: 'సాధారణ నీటి పారుదల షెడ్యూల్‌ను కొనసాగించండి. పొడి వాతావరణం వల్ల నేలలో తేమ తగ్గుతుంది.',
                reason: `రాబోయే 24–48 గంటల్లో భారీ వర్ష సూచన లేదు (${m.rain24}% అవకాశం). పంట నీటి శోషణకు అనుకూలం.`
            }),
            rain: (m) => ({
                advice: 'నీరు పెట్టడం నిలిపివేయండి. మీ పొలాల్లో వర్షం కురిసే అవకాశం ఉంది.',
                reason: `రాబోయే 24 గంటల్లో ${m.rain24}% వర్షం అవకాశం ఉంది. ఇప్పుడు నీరు పెడితే వేర్లు కుళ్లిపోయే మరియు ఎరువులు కొట్టుకుపోయే ప్రమాదం ఉంది.`
            }),
            moderateRain: (m) => ({
                advice: 'మేఘాల పరిస్థితిని బట్టి నీటి తడులను 24 గంటలు తగ్గించండి లేదా వాయిదా వేయండి.',
                reason: `${m.rain24}% వర్షం పడే అవకాశం ఉంది. తేలికపాటి వర్షం పంట నీటి అవసరాన్ని తీర్చగలదు.`
            }),
            highTemp: (m) => ({
                advice: 'ఎండ తీవ్రత ఎక్కువగా ఉంది. ఆవిరి నష్టాన్ని తగ్గించడానికి ఉదయం లేదా రాత్రి డ్రిప్ ద్వారా నీరు పెట్టండి.',
                reason: `${m.temp}°C ఉష్ణోగ్రత వల్ల పంటకు నీటి అవసరం ఎక్కువగా ఉంటుంది. మధ్యాహ్నం నీరు పెడితే ఎక్కువ భాగం ఆవిరైపోతుంది.`
            })
        },
        harvesting: {
            optimal: (m) => ({
                advice: 'పంట కోత, పత్తి ఏరడం, నూర్పిడి మరియు ధాన్యం ఆరబెట్టడానికి సురక్షితమైన మరియు అనుకూలమైన వాతావరణం.',
                reason: `పొడి ఆకాశం మరియు తక్కువ వర్ష అవకాశం (${m.rain24}%). ధాన్యం మరియు పత్తి నాణ్యత బాగుంటుంది.`
            }),
            rain: (m) => ({
                advice: 'పంట కోత మరియు నూర్పిడి పనులు ఆపండి. కోసిన పంటను టార్పాలిన్ పట్టాలతో కప్పి భద్రపరచండి.',
                reason: `రాబోయే 24 గంటల్లో ${m.rain24}% వర్ష సూచన ఉంది. పంట తడిస్తే గింజలు మొలకెత్తడం మరియు బూజు పట్టే ప్రమాదం ఉంది.`
            }),
            humid: (m) => ({
                advice: 'పండిన పంటను జాగ్రత్తగా కోసి, వెంటనే కప్పబడిన గోదాము లేదా సురక్షిత స్థలానికి తరలించండి.',
                reason: `గాలిలో తేమ (${m.humidity}%) ఎక్కువగా ఉండటం మరియు ${m.rain24}% వర్ష అవకాశం వల్ల ఎండబెట్టడం నెమ్మదిస్తుంది.`
            })
        },
        field_work: {
            optimal: (m) => ({
                advice: 'ట్రాక్టర్ దుక్కి, కలుపు నివారణ మరియు ఎరువుల వేయడానికి వాతావరణం అనుకూలంగా ఉంది.',
                reason: `నేల తేమ సరిగ్గా ఉండటం మరియు తక్కువ గాలి (${m.wind} m/s) వల్ల పొలం పనులు సులభంగా జరుగుతాయి.`
            }),
            rain: (m) => ({
                advice: 'భారీ యంత్రాలతో దుక్కి చేయడం మరియు యూరియా/నత్రజని ఎరువులు వేయడం మానుకోండి.',
                reason: `భారీ వర్ష అవకాశం (${m.rain24}%) వల్ల ఎరువులు కొట్టుకుపోతాయి మరియు ట్రాక్టర్ చక్రాలు దిగబడతాయి.`
            }),
            wind: (m) => ({
                advice: 'ఎరువులు చల్లేటప్పుడు జాగ్రత్త వహించండి. ఎక్కువ గాలి వల్ల ఎరువు సమానంగా పడదు.',
                reason: `${m.wind} m/s గాలి వేగం వల్ల గుళికల ఎరువులు పంట వరుసల నుండి పక్కకు ఎగిరిపోతాయి.`
            }),
            lightShower: () => ({
                advice: 'తేలికపాటి జల్లుల సూచన ఉంటే నత్రజని ఎరువు వేయవచ్చు, కానీ భారీ వర్షం వస్తే ఆపండి.',
                reason: 'తేలికపాటి వర్షం యూరియా నేలలో కరగడానికి సహాయపడుతుంది.'
            })
        },
        summary: (m) => `${m.loc ? m.loc + ': ' : ''}${m.temp}°C, తేమ ${m.humidity}%, గాలి ${m.wind} m/s, 24గం వర్ష అవకాశం ${m.rain24}%.`
    },
    hi: {
        status: { favorable: 'अनुकूल', caution: 'सावधानी', unfavorable: 'प्रतिकूल' },
        activities: {
            spraying: 'छिड़काव कार्य',
            irrigation: 'सिंचाई योजना',
            harvesting: 'कटाई और सुखाना',
            field_work: 'खेत का काम और उर्वरक'
        },
        windows: {
            next6_12: 'अगले 6–12 घंटे',
            next24_48: 'अगले 24–48 घंटे',
            today24: 'आज / अगले 24 घंटे'
        },
        soil: { saturated: 'गीली / संतृप्त', workable: 'सूखी / काम के योग्य' },
        spraying: {
            optimal: (m) => ({
                advice: 'कीटनाशक और फफूंदनाशी छिड़काव के लिए अनुकूल मौसम। हल्की हवा और नमी दवा को पत्तियों पर समान रूप से जमाने में मदद करती है।',
                reason: `हवा की गति ${m.wind} m/s है और बारिश की संभावना कम है। दवा उड़ने का जोखिम न्यूनतम है।`
            }),
            rain: (m) => ({
                advice: 'सभी छिड़काव कार्य रोक दें। वर्तमान में बारिश हो रही है या अगले 6 घंटों में बारिश की संभावना है।',
                reason: `बारिश की संभावना ${m.rain12}% है। बारिश से पत्तियों पर लगी दवा धुल जाएगी और नुकसान होगा।`
            }),
            wind: (m) => ({
                advice: 'रासायनिक छिड़काव टाल दें। तेज हवाओं से दवा दूसरे खेतों में उड़ने का उच्च जोखिम है।',
                reason: `वर्तमान हवा की गति ${m.wind} m/s (झोंके ${m.gust} m/s तक) है। 5 m/s से अधिक हवा में छिड़काव सुरक्षित नहीं है।`
            }),
            inversion: () => ({
                advice: 'सावधानी बरतें: कम हवा के कारण सुबह (06:00–09:00) या देर शाम को छिड़काव करें।',
                reason: 'बहुत धीमी हवा (< 1 m/s) और गर्मी में दवा की बारीक बूंदें हवा में लटकी रहती हैं।'
            }),
            heat: (m) => ({
                advice: 'दोपहर की तेज गर्मी में छिड़काव न करें। सुबह जल्दी या शाम 5 बजे के बाद छिड़काव करें।',
                reason: `उच्च तापमान (${m.temp}°C) और शुष्क हवा से दवा पत्तियों तक पहुंचने से पहले वाष्पित हो जाती है।`
            }),
            cloud: (m) => ({
                advice: 'छिड़काव से पहले बादलों की स्थिति देखें। आवश्यक होने पर स्टिकर (सर्फेक्टेंट) का उपयोग करें।',
                reason: `अगले 12 घंटों में ${m.rain12}% बारिश की संभावना है।`
            })
        },
        irrigation: {
            optimal: (m) => ({
                advice: 'नियमित सिंचाई समय-सारणी बनाए रखें। शुष्क मौसम के कारण मिट्टी की नमी कम होने की संभावना है।',
                reason: `अगले 24–48 घंटों में भारी बारिश का अनुमान नहीं है (${m.rain24}% संभावना)। फसल द्वारा जल अवशोषण सक्रिय रहेगा।`
            }),
            rain: (m) => ({
                advice: 'सिंचाई रोक दें। आपके खेतों में अच्छी बारिश का अनुमान है।',
                reason: `अगले 24 घंटों में ${m.rain24}% बारिश की संभावना है। अभी सिंचाई करने से जलभराव और पोषक तत्व बहने का खतरा है।`
            }),
            moderateRain: (m) => ({
                advice: 'बादलों की स्थिति देखने के लिए निर्धारित सिंचाई को 24 घंटे के लिए टाल दें या कम करें।',
                reason: `${m.rain24}% बारिश की संभावना है। हल्की बारिश फसल की पानी की जरूरत पूरी कर सकती है।`
            }),
            highTemp: (m) => ({
                advice: 'उच्च वाष्पीकरण के कारण सुबह जल्दी या रात में ड्रिप/नाली से सिंचाई करें।',
                reason: `${m.temp}°C तापमान से फसल की पानी की मांग बढ़ जाती है। दोपहर की सिंचाई से पानी जल्दी भाप बन जाता है।`
            })
        },
        harvesting: {
            optimal: (m) => ({
                advice: 'फसल कटाई, कपास चुनाई, गहाई और धूप में सुखाने के लिए सुरक्षित और अनुकूल मौसम।',
                reason: `साफ आसमान और कम बारिश की संभावना (${m.rain24}%)। अनाज और रेशे की गुणवत्ता बनी रहेगी।`
            }),
            rain: (m) => ({
                advice: 'सभी कटाई और गहाई कार्य रोक दें। कटी हुई उपज को वाटरप्रूफ तिरपाल से ढककर सुरक्षित करें।',
                reason: `अगले 24 घंटों में ${m.rain24}% बारिश की संभावना है। भीगने से अनाज अंकुरित होने और फफूंद लगने का खतरा है।`
            }),
            humid: (m) => ({
                advice: 'पकी हुई फसल की कटाई सावधानी से करें और उपज को तुरंत सुरक्षित छत वाले स्थान पर ले जाएं।',
                reason: `अधिक नमी (${m.humidity}%) और ${m.rain24}% बारिश की संभावना से धूप में सुखाना धीमा रहेगा।`
            })
        },
        field_work: {
            optimal: (m) => ({
                advice: 'ट्रैक्टर जुताई, निराई-गुड़ाई और उर्वरक डालने के लिए मौसम अनुकूल है।',
                reason: `उपयुक्त मिट्टी नमी और शांत हवा (${m.wind} m/s) से कृषि कार्य और खाद का असर बेहतर होगा।`
            }),
            rain: (m) => ({
                advice: 'भारी ट्रैक्टर जुताई और यूरिया/नाइट्रोजन छिड़काव से बचें। खाद बहने और मिट्टी दबने का जोखिम है।',
                reason: `तेज बारिश की संभावना (${m.rain24}%) से डाली गई खाद बह सकती है और ट्रैक्टर फिसल सकता है।`
            }),
            wind: (m) => ({
                advice: 'खाद छिड़काव में सावधानी बरतें। तेज हवा से खेत में खाद असमान रूप से फैलेगी।',
                reason: `${m.wind} m/s हवा की गति से दानेदार उर्वरक कतारों से दूर उड़ सकते हैं।`
            }),
            lightShower: () => ({
                advice: 'हल्की फुहार के अनुमान में यूरिया की टॉप-ड्रेसिंग की जा सकती है, लेकिन तेज बारिश की स्थिति में रोक दें।',
                reason: 'हल्की बारिश यूरिया को जड़ क्षेत्र में घुलने में मदद करती है।'
            })
        },
        summary: (m) => `${m.loc ? m.loc + ': ' : ''}${m.temp}°C, नमी ${m.humidity}%, हवा ${m.wind} m/s, 24 घंटे बारिश संभावना ${m.rain24}%।`
    }
};

export const buildWeatherSummary = ({ weather, forecast, locationName = '', language = 'en' }) => {
    const lang = normalizeLang(language);
    const L = ADVISORY_TEXT[lang];
    const next24hList = (forecast?.list || []).slice(0, 8);
    const maxRainProb24h = next24hList.reduce((max, item) => Math.max(max, Math.round((item.pop || 0) * 100)), 0);
    return L.summary({
        loc: locationName || weather?.name || '',
        temp: Math.round((weather?.main?.temp ?? 25) * 10) / 10,
        humidity: weather?.main?.humidity ?? 50,
        wind: weather?.wind?.speed ?? 2,
        rain24: maxRainProb24h
    });
};

/**
 * Deterministic, agrometeorologically sound rule-based recommendation engine.
 * Covers Spraying, Irrigation, Harvesting, and Field Work/Fertilization.
 */
export const generateRuleBasedRecommendations = ({ weather, forecast, userCrops = [], userProfile = {}, locationName = '', language = 'en' }) => {
    const lang = normalizeLang(language);
    const L = ADVISORY_TEXT[lang];

    const currentTemp = weather?.main?.temp ?? 25;
    const humidity = weather?.main?.humidity ?? 50;
    const windSpeed = weather?.wind?.speed ?? 2; // m/s
    const windGust = weather?.wind?.gust ?? windSpeed;
    const pressure = weather?.main?.pressure ?? 1013;
    const clouds = weather?.clouds?.all ?? 0;
    const weatherMain = (weather?.weather?.[0]?.main || '').toLowerCase();
    const isCurrentlyRaining = weatherMain.includes('rain') || weatherMain.includes('drizzle') || weatherMain.includes('thunderstorm');

    // Forecast analysis over the next 12 and 24 hours
    const next12hList = (forecast?.list || []).slice(0, 4);
    const next24hList = (forecast?.list || []).slice(0, 8);

    const maxRainProb12h = next12hList.reduce((max, item) => Math.max(max, Math.round((item.pop || 0) * 100)), 0);
    const maxRainProb24h = next24hList.reduce((max, item) => Math.max(max, Math.round((item.pop || 0) * 100)), 0);
    const rainExpected12h = next12hList.some(item => (item.weather?.[0]?.main || '').toLowerCase().includes('rain') || (item.pop || 0) > 0.35);
    const maxWindForecast12h = next12hList.reduce((max, item) => Math.max(max, item.wind?.speed || 0), windSpeed);

    const cropNames = userCrops.map(c => c.cropName || c).filter(Boolean);
    const m = {
        wind: windSpeed,
        gust: windGust,
        temp: currentTemp,
        humidity,
        rain12: maxRainProb12h,
        rain24: maxRainProb24h
    };

    const recommendations = [];

    // 1. SPRAYING OPERATIONS
    let sprayingStatus = 'favorable';
    let sprayCopy = L.spraying.optimal(m);
    if (isCurrentlyRaining || maxRainProb12h >= 45 || rainExpected12h) {
        sprayingStatus = 'unfavorable';
        sprayCopy = L.spraying.rain(m);
    } else if (windSpeed > 5.5 || windGust > 7.0 || maxWindForecast12h > 6.0) {
        sprayingStatus = 'unfavorable';
        sprayCopy = L.spraying.wind(m);
    } else if (windSpeed < 1.0 && clouds < 30 && currentTemp > 28) {
        sprayingStatus = 'caution';
        sprayCopy = L.spraying.inversion(m);
    } else if (currentTemp > 33 && humidity < 40) {
        sprayingStatus = 'caution';
        sprayCopy = L.spraying.heat(m);
    } else if (maxRainProb12h >= 25 && maxRainProb12h < 45) {
        sprayingStatus = 'caution';
        sprayCopy = L.spraying.cloud(m);
    }

    recommendations.push({
        id: 'spraying',
        activity: L.activities.spraying,
        status: sprayingStatus,
        statusLabel: L.status[sprayingStatus],
        advice: sprayCopy.advice,
        reason: sprayCopy.reason,
        metrics: {
            wind: `${windSpeed} m/s (${getWindDirection(weather?.wind?.deg)})`,
            gust: windGust ? `${windGust} m/s` : 'None',
            temp: `${currentTemp}°C`,
            humidity: `${humidity}%`,
            rainChance12h: `${maxRainProb12h}%`
        },
        timeWindow: L.windows.next6_12,
        crops: cropNames
    });

    // 2. IRRIGATION PLANNING
    let irrigationStatus = 'favorable';
    let irrCopy = L.irrigation.optimal(m);
    if (isCurrentlyRaining || maxRainProb24h >= 50) {
        irrigationStatus = 'unfavorable';
        irrCopy = L.irrigation.rain(m);
    } else if (maxRainProb24h >= 25 && maxRainProb24h < 50) {
        irrigationStatus = 'caution';
        irrCopy = L.irrigation.moderateRain(m);
    } else if (currentTemp >= 34) {
        irrigationStatus = 'caution';
        irrCopy = L.irrigation.highTemp(m);
    }

    recommendations.push({
        id: 'irrigation',
        activity: L.activities.irrigation,
        status: irrigationStatus,
        statusLabel: L.status[irrigationStatus],
        advice: irrCopy.advice,
        reason: irrCopy.reason,
        metrics: {
            rainChance24h: `${maxRainProb24h}%`,
            humidity: `${humidity}%`,
            temp: `${currentTemp}°C`,
            pressure: `${pressure} hPa`
        },
        timeWindow: L.windows.next24_48,
        crops: cropNames
    });

    // 3. HARVESTING & POST-HARVEST DRYING
    let harvestStatus = 'favorable';
    let harvestCopy = L.harvesting.optimal(m);
    if (isCurrentlyRaining || maxRainProb24h >= 40) {
        harvestStatus = 'unfavorable';
        harvestCopy = L.harvesting.rain(m);
    } else if (humidity > 78 || maxRainProb24h >= 20) {
        harvestStatus = 'caution';
        harvestCopy = L.harvesting.humid(m);
    }

    recommendations.push({
        id: 'harvesting',
        activity: L.activities.harvesting,
        status: harvestStatus,
        statusLabel: L.status[harvestStatus],
        advice: harvestCopy.advice,
        reason: harvestCopy.reason,
        metrics: {
            rainChance24h: `${maxRainProb24h}%`,
            humidity: `${humidity}%`,
            clouds: `${clouds}%`
        },
        timeWindow: L.windows.next24_48,
        crops: cropNames
    });

    // 4. FIELD WORK, SOWING & FERTILIZER APPLICATION
    let fieldStatus = 'favorable';
    let fieldCopy = L.field_work.optimal(m);
    if (isCurrentlyRaining || maxRainProb24h >= 55) {
        fieldStatus = 'unfavorable';
        fieldCopy = L.field_work.rain(m);
    } else if (windSpeed > 5.0) {
        fieldStatus = 'caution';
        fieldCopy = L.field_work.wind(m);
    } else if (maxRainProb12h >= 25 && maxRainProb12h <= 45) {
        fieldStatus = 'caution';
        fieldCopy = L.field_work.lightShower(m);
    }

    recommendations.push({
        id: 'field_work',
        activity: L.activities.field_work,
        status: fieldStatus,
        statusLabel: L.status[fieldStatus],
        advice: fieldCopy.advice,
        reason: fieldCopy.reason,
        metrics: {
            wind: `${windSpeed} m/s`,
            temp: `${currentTemp}°C`,
            soilWorkability: isCurrentlyRaining ? L.soil.saturated : L.soil.workable
        },
        timeWindow: L.windows.today24,
        crops: cropNames
    });

    return recommendations;
};

/**
 * Attempts to generate contextual agricultural recommendations using the Gemini API.
 * Falls back to deterministic rule-based engine upon any timeout, error, or quota limitation.
 */
export const getAgriculturalRecommendations = async ({ weather, forecast, userCrops = [], userProfile = {}, locationName = '', language = 'en' }) => {
    const lang = normalizeLang(language);
    const targetLanguageName = lang === 'te' ? 'Telugu (తెలుగు)' : lang === 'hi' ? 'Hindi (हिन्दी)' : 'English';
    const geminiApiKey = process.env.GEMINI_API_KEY;
    const baseRecommendations = generateRuleBasedRecommendations({ weather, forecast, userCrops, userProfile, locationName, language: lang });
    const summary = buildWeatherSummary({ weather, forecast, locationName, language: lang });

    if (!geminiApiKey || geminiApiKey.trim() === '' || geminiApiKey.startsWith('YOUR_')) {
        return {
            recommendations: baseRecommendations,
            summary,
            source: 'rule-based',
            model: 'Agrometeorological Rules Engine',
            note: 'Generated using deterministic agronomic meteorology guidelines.'
        };
    }

    try {
        // Attempt Gemini call with a 5-second timeout
        const cropListStr = userCrops.map(c => c.cropName || c).filter(Boolean).join(', ') || 'General agricultural crops';
        
        const prompt = `
You are an expert Indian agronomist and agricultural meteorologist for AgriSpine.
Analyze the following real weather data and farm context, and generate actionable recommendations for 4 agricultural activities:
1. Spraying Operations (Pesticides/Fungicides/Herbicides)
2. Irrigation Planning
3. Harvesting & Post-Harvest Drying
4. Field Work & Fertilizer Application

CRITICAL LANGUAGE REQUIREMENT:
Write ALL human-readable fields ("activity", "statusLabel", "advice", "reason", "timeWindow") strictly in ${targetLanguageName} (language code: "${lang}"). Keep "id" and "status" in lowercase English keys ("spraying"|"irrigation"|"harvesting"|"field_work" and "favorable"|"caution"|"unfavorable").

FARM & WEATHER DATA:
- Location: ${locationName || weather?.name || 'Local Farm'}
- Current Temp: ${weather?.main?.temp}°C (Feels like: ${weather?.main?.feels_like}°C)
- Humidity: ${weather?.main?.humidity}%
- Wind: ${weather?.wind?.speed} m/s (Direction: ${weather?.wind?.deg}°, Gusts: ${weather?.wind?.gust || 'N/A'} m/s)
- Pressure: ${weather?.main?.pressure} hPa
- Clouds: ${weather?.clouds?.all}%
- Current Weather: ${weather?.weather?.[0]?.description || 'Clear'}
- 12h Rain Probability: ${forecast?.list?.slice(0, 4).reduce((m, i) => Math.max(m, Math.round((i.pop || 0) * 100)), 0)}%
- 24h Rain Probability: ${forecast?.list?.slice(0, 8).reduce((m, i) => Math.max(m, Math.round((i.pop || 0) * 100)), 0)}%
- Cultivated Crops: ${cropListStr}

CRITICAL RULES:
1. Status must strictly be one of: "favorable", "caution", "unfavorable", "insufficient_data".
2. Never claim conditions are favorable if wind > 5 m/s or rain chance > 40% for spraying.
3. Ground all recommendations strictly in the provided measurements. Do not hallucinate.
4. Output MUST be a valid JSON array matching this exact schema:
[
  {
    "id": "spraying",
    "activity": "Spraying Operations",
    "status": "favorable | caution | unfavorable | insufficient_data",
    "statusLabel": "Favorable | Caution | Unfavorable | Insufficient Data",
    "advice": "1 concise sentence with practical instruction",
    "reason": "1 clear sentence explaining why based on wind/rain/temp",
    "metrics": { "wind": "string", "rainChance": "string", "temp": "string" },
    "timeWindow": "Next 6–12 Hours",
    "crops": ["Crop names if relevant"]
  },
  ... (same for irrigation, harvesting, field_work)
]
Return ONLY the raw JSON array. No markdown, no filler.
`;

        // Priority models: gemini-2.5-flash as configured in AgriSpine, falling back to gemini-3.8-flash / gemini-1.5-flash
        const modelNames = ['gemini-2.5-flash', 'gemini-3.8-flash', 'gemini-1.5-flash'];
        let geminiResponse = null;

        for (const model of modelNames) {
            try {
                const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiApiKey}`;
                const response = await axios.post(
                    url,
                    {
                        contents: [{ parts: [{ text: prompt }] }],
                        generationConfig: {
                            temperature: 0.1,
                            responseMimeType: "application/json"
                        }
                    },
                    { timeout: 5000 }
                );

                if (response.data?.candidates?.[0]?.content?.parts?.[0]?.text) {
                    const text = response.data.candidates[0].content.parts[0].text.trim();
                    const cleanText = text.replace(/^```json\s*/i, '').replace(/\s*```$/, '').trim();
                    const parsed = JSON.parse(cleanText);
                    if (Array.isArray(parsed) && parsed.length >= 3) {
                        geminiResponse = { data: parsed, modelUsed: model };
                        break;
                    }
                }
            } catch (err) {
                // Try next model if current model errors
                continue;
            }
        }

        if (geminiResponse) {
            return {
                recommendations: geminiResponse.data,
                summary,
                source: 'gemini',
                model: geminiResponse.modelUsed,
                note: 'Generated using Gemini agricultural intelligence tailored to real-time weather and crop profiles.'
            };
        }
    } catch (err) {
        console.warn('Gemini recommendation call failed, using rule-based fallback:', err.message);
    }

    // Safe fallback to deterministic rules
    return {
        recommendations: baseRecommendations,
        summary,
        source: 'rule-based',
        model: 'Agrometeorological Rules Engine',
        note: 'Generated using deterministic agronomic meteorology guidelines.'
    };
};

