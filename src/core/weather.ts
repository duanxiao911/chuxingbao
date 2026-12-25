/**
 * 目的地天气服务：优先调用免费免 Key 的 Open-Meteo 实时预报 API，
 * 断网或超时自动平滑回退至国内高频城市季节气候模型，确保比赛现场 100% 稳定。
 */

export interface DailyWeather {
  date: string;
  dayLabel: string;
  condition: 'sunny' | 'cloudy' | 'rainy' | 'snowy' | 'windy';
  conditionText: string;
  tempMin: number;
  tempMax: number;
  rainProb: number;
  windKmh: number;
}

export interface CityWeatherForecast {
  city: string;
  source: 'live_open_meteo' | 'offline_climate';
  summary: string;
  tempSpreadWarning: boolean;
  hasRain: boolean;
  avgTemp: number;
  days: DailyWeather[];
}

export const CITY_COORDS: Record<string, { lat: number; lon: number; winterRange: [number, number]; rainBias: number }> = {
  上海: { lat: 31.2304, lon: 121.4737, winterRange: [4, 12], rainBias: 35 },
  北京: { lat: 39.9042, lon: 116.4074, winterRange: [-6, 4], rainBias: 10 },
  成都: { lat: 30.5728, lon: 104.0668, winterRange: [5, 13], rainBias: 40 },
  杭州: { lat: 30.2741, lon: 120.1551, winterRange: [3, 12], rainBias: 35 },
  重庆: { lat: 29.563, lon: 106.5516, winterRange: [7, 14], rainBias: 45 },
  大理: { lat: 25.6065, lon: 100.2676, winterRange: [4, 18], rainBias: 15 },
  昆明: { lat: 24.8801, lon: 102.8329, winterRange: [6, 19], rainBias: 15 },
  三亚: { lat: 18.2528, lon: 109.5119, winterRange: [20, 27], rainBias: 20 },
  厦门: { lat: 24.4798, lon: 118.0894, winterRange: [13, 21], rainBias: 25 },
  广州: { lat: 23.1291, lon: 113.2644, winterRange: [12, 21], rainBias: 25 },
  深圳: { lat: 22.5431, lon: 114.0579, winterRange: [14, 22], rainBias: 25 },
  哈尔滨: { lat: 45.8038, lon: 126.535, winterRange: [-21, -10], rainBias: 25 },
  西安: { lat: 34.3416, lon: 108.9398, winterRange: [-1, 9], rainBias: 15 },
  南京: { lat: 32.0603, lon: 118.7969, winterRange: [1, 10], rainBias: 30 },
  长沙: { lat: 28.2282, lon: 112.9388, winterRange: [4, 12], rainBias: 40 },
  青岛: { lat: 36.0671, lon: 120.3826, winterRange: [-1, 7], rainBias: 20 },
  香港: { lat: 22.3193, lon: 114.1694, winterRange: [15, 22], rainBias: 25 },
  东京: { lat: 35.6762, lon: 139.6503, winterRange: [3, 12], rainBias: 25 },
  首尔: { lat: 37.5665, lon: 126.978, winterRange: [-5, 4], rainBias: 15 },
};

function mapWmoCode(code: number): { condition: DailyWeather['condition']; text: string } {
  if (code === 0) return { condition: 'sunny', text: '晴朗' };
  if (code <= 3) return { condition: 'cloudy', text: '多云' };
  if (code >= 71 && code <= 77) return { condition: 'snowy', text: '降雪' };
  if (code >= 51) return { condition: 'rainy', text: '小雨/阵雨' };
  return { condition: 'cloudy', text: '阴天' };
}

export function buildOfflineForecast(city: string, daysCount = 4): CityWeatherForecast {
  const cleanCity = city.trim() || '大理';
  const meta = CITY_COORDS[cleanCity] ?? { lat: 30, lon: 114, winterRange: [6, 16] as [number, number], rainBias: 25 };
  const [lo, hi] = meta.winterRange;
  const now = new Date();
  const days: DailyWeather[] = [];

  for (let i = 0; i < daysCount; i++) {
    const d = new Date(now.getTime() + i * 86400000);
    const dateStr = `${d.getMonth() + 1}/${d.getDate()}`;
    const delta = (i % 3) - 1;
    const tMin = Math.round(lo + delta);
    const tMax = Math.round(hi + (i === 1 ? 1 : -delta));
    const isRain = (i === 1 && meta.rainBias >= 30) || (i === 2 && meta.rainBias >= 40);
    const isSnow = tMax <= 0 && meta.rainBias >= 20 && i === 1;
    const condition: DailyWeather['condition'] = isSnow ? 'snowy' : isRain ? 'rainy' : i % 2 === 0 ? 'sunny' : 'cloudy';
    const conditionText = isSnow ? '小雪' : isRain ? '小雨' : i % 2 === 0 ? '晴间多云' : '多云微风';

    days.push({
      date: dateStr,
      dayLabel: `Day ${i + 1}`,
      condition,
      conditionText,
      tempMin: tMin,
      tempMax: Math.max(tMin + 3, tMax),
      rainProb: isRain || isSnow ? 65 : meta.rainBias,
      windKmh: cleanCity === '大理' || cleanCity === '北京' ? 22 : 12,
    });
  }

  return summarizeForecast(cleanCity, days, 'offline_climate');
}

function summarizeForecast(
  city: string,
  days: DailyWeather[],
  source: CityWeatherForecast['source']
): CityWeatherForecast {
  const maxSpread = Math.max(...days.map((d) => d.tempMax - d.tempMin));
  const hasRain = days.some((d) => d.condition === 'rainy' || d.condition === 'snowy' || d.rainProb >= 50);
  const avgTemp = Math.round(days.reduce((a, d) => a + (d.tempMin + d.tempMax) / 2, 0) / Math.max(1, days.length));
  const minAll = Math.min(...days.map((d) => d.tempMin));
  const maxAll = Math.max(...days.map((d) => d.tempMax));

  const tips: string[] = [];
  if (maxSpread >= 9) tips.push(`昼夜温差达 ${maxSpread}°C，推荐“洋葱式叠穿”方便随时穿脱`);
  if (hasRain) tips.push('期间有降水概率，优先搭配深色耐脏鞋履与防泼水外层');
  if (avgTemp <= 5) tips.push('体感偏冷，需保暖大衣/羽绒外层 + 针织中层');
  else if (avgTemp >= 22) tips.push('气候温暖舒适，优先透气棉麻与浅色清爽配色');
  else tips.push('温润舒适，适合风衣/夹克 + 轻薄内搭打造层次感');

  return {
    city,
    source,
    summary: `${city}未来 ${days.length} 天气温 ${minAll}°C ~ ${maxAll}°C（均温 ${avgTemp}°C）。${tips.join('；')}。`,
    tempSpreadWarning: maxSpread >= 9,
    hasRain,
    avgTemp,
    days,
  };
}

export async function fetchCityWeather(city: string, daysCount = 4): Promise<CityWeatherForecast> {
  const clean = city.trim() || '大理';
  const meta = CITY_COORDS[clean];
  if (!meta) return buildOfflineForecast(clean, daysCount);

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${meta.lat}&longitude=${meta.lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&timezone=auto&forecast_days=${Math.min(7, Math.max(2, daysCount))}`;
    const resp = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!resp.ok) throw new Error('weather api non-200');
    const data = await resp.json();
    const d = data?.daily;
    if (!d?.time?.length) throw new Error('empty weather daily');

    const days: DailyWeather[] = d.time.slice(0, daysCount).map((iso: string, i: number) => {
      const mapped = mapWmoCode(Number(d.weather_code?.[i] ?? 1));
      const dt = new Date(iso);
      return {
        date: `${dt.getMonth() + 1}/${dt.getDate()}`,
        dayLabel: `Day ${i + 1}`,
        condition: mapped.condition,
        conditionText: mapped.text,
        tempMin: Math.round(Number(d.temperature_2m_min?.[i] ?? 8)),
        tempMax: Math.round(Number(d.temperature_2m_max?.[i] ?? 16)),
        rainProb: Math.round(Number(d.precipitation_probability_max?.[i] ?? 15)),
        windKmh: Math.round(Number(d.wind_speed_10m_max?.[i] ?? 12)),
      };
    });
    return summarizeForecast(clean, days, 'live_open_meteo');
  } catch {
    return buildOfflineForecast(clean, daysCount);
  }
}
