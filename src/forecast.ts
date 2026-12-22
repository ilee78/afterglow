import { Clouds, Conditions, Result, scoreSunset, SUNWARD_KM } from './score';
import { pointAlong, sunsetAzimuth } from './sun';

export type Place = { name: string; latitude: number; longitude: number };
export type Evening = {
  sunset: number; // unix seconds
  timezone: string;
  azimuth: number;
  confidence: 'High' | 'Medium' | 'Low';
  conditions: Conditions;
  result: Result;
};

type Hourly = { time: number[] } & Record<string, (number | null)[]>;
type WeatherResponse = { timezone: string; hourly: Hourly; daily: { sunset: number[]; sunrise: number[] } };

const DAYS = 7;
const AFTER_SUNSET = 10 * 60; // clouds usually peak shortly after the sun is down
const STILL_GLOWING = 35 * 60; // keep showing tonight until the color is gone

/** Linear interpolation in an hourly series; null if either neighbour is missing. */
export function at(hourly: Hourly, key: string, time: number): number | null {
  const i = Math.floor((time - hourly.time[0]) / 3600);
  const a = hourly[key]?.[i];
  const b = hourly[key]?.[i + 1];
  if (a == null || b == null) return null;
  return a + (b - a) * ((time - hourly.time[i]) / 3600);
}

/** Like `at`, but past the end of the data falls back to the last value: haze tends to persist. */
export function atOrLast(hourly: Hourly, key: string, time: number): number | null {
  return at(hourly, key, time) ?? hourly[key]?.findLast((v) => v != null) ?? null;
}

async function getJson(url: string, signal?: AbortSignal) {
  const response = await fetch(url, { signal });
  if (response.status === 429) throw new Error('The forecast service is busy. Wait a minute and try again.');
  if (!response.ok) throw new Error(`Forecast service returned ${response.status}`);
  return response.json();
}

function clouds(hourly: Hourly, time: number): Clouds | null {
  const low = at(hourly, 'cloud_cover_low', time);
  const mid = at(hourly, 'cloud_cover_mid', time);
  const high = at(hourly, 'cloud_cover_high', time);
  return low == null || mid == null || high == null ? null : { low, mid, high };
}

/** Upcoming sunsets, soonest first. Empty when the sun does not set there this week. */
export async function loadEvenings(place: Place, now = Date.now() / 1000, signal?: AbortSignal): Promise<Evening[]> {
  // About 1 km precision: plenty for weather, and avoids sending an exact position.
  const latitude = Number(place.latitude.toFixed(2));
  const longitude = Number(place.longitude.toFixed(2));
  // The bearing shifts only a degree or two over a week, so one set of points serves every day.
  const midweek = sunsetAzimuth(latitude, now + 3 * 86400);
  if (midweek == null) return [];

  const points = [{ latitude, longitude }, ...SUNWARD_KM.map((km) => pointAlong(latitude, longitude, midweek, km))];
  const lats = points.map((p) => p.latitude.toFixed(2)).join(',');
  const lons = points.map((p) => p.longitude.toFixed(2)).join(',');
  const common = `timeformat=unixtime&timezone=auto&forecast_days=${DAYS}`;

  const [weather, air] = await Promise.all([
    getJson(
      `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&${common}&daily=sunrise,sunset` +
        '&hourly=cloud_cover_low,cloud_cover_mid,cloud_cover_high,relative_humidity_2m,precipitation',
      signal,
    ) as Promise<WeatherResponse[]>,
    // Air quality refines the score but is not essential, so a failure here is not fatal.
    getJson(
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latitude}&longitude=${longitude}&${common}&hourly=aerosol_optical_depth,pm2_5`,
      signal,
    ).catch(() => null) as Promise<{ hourly: Hourly } | null>,
  ]);

  const [here, ...sunward] = weather;
  const evenings: Evening[] = [];
  here.daily.sunset.forEach((sunset, i) => {
    const azimuth = sunsetAzimuth(latitude, sunset);
    if (azimuth == null || sunset <= here.daily.sunrise[i] || sunset + STILL_GLOWING < now) return;
    const time = sunset + AFTER_SUNSET;
    const overhead = clouds(here.hourly, time);
    const toward = sunward.map((p) => clouds(p.hourly, time));
    const humidity = at(here.hourly, 'relative_humidity_2m', time);
    const precipitation = at(here.hourly, 'precipitation', time);
    if (!overhead || humidity == null || precipitation == null || toward.some((c) => c == null)) return;

    const conditions: Conditions = {
      overhead,
      sunward: toward as Clouds[],
      humidity,
      precipitation,
      aerosol: air && atOrLast(air.hourly, 'aerosol_optical_depth', time),
      pm25: air && atOrLast(air.hourly, 'pm2_5', time),
    };
    const daysOut = (sunset - now) / 86400;
    evenings.push({
      sunset,
      timezone: here.timezone,
      azimuth,
      confidence: daysOut < 1 ? 'High' : daysOut < 3 ? 'Medium' : 'Low',
      conditions,
      result: scoreSunset(conditions),
    });
  });
  return evenings;
}

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const data = await getJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=6`, signal);
  return (data.results ?? []).map((r: { name: string; admin1?: string; country?: string; latitude: number; longitude: number }) => ({
    name: [r.name, r.admin1 !== r.name ? r.admin1 : null, r.country].filter(Boolean).join(', '),
    latitude: r.latitude,
    longitude: r.longitude,
  }));
}
