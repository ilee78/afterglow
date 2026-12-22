const RAD = Math.PI / 180;
const EARTH_KM = 6371;

/** Compass bearing of the setting sun (degrees clockwise from north), or null in polar day/night. */
export function sunsetAzimuth(latitude: number, unixSeconds: number): number | null {
  const date = new Date(unixSeconds * 1000);
  const dayOfYear = (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - Date.UTC(date.getUTCFullYear(), 0, 0)) / 86400000;
  const declination = -23.44 * Math.cos(((2 * Math.PI) / 365.25) * (dayOfYear + 10)) * RAD;
  const altitude = -0.833 * RAD; // refraction + the sun's radius
  const lat = latitude * RAD;
  const cosAz = (Math.sin(declination) - Math.sin(lat) * Math.sin(altitude)) / (Math.cos(lat) * Math.cos(altitude));
  if (!(Math.abs(cosAz) <= 1)) return null;
  return 360 - Math.acos(cosAz) / RAD;
}

/** Point reached by travelling `km` from the start along a compass bearing. */
export function pointAlong(latitude: number, longitude: number, bearing: number, km: number) {
  const d = km / EARTH_KM;
  const lat1 = latitude * RAD;
  const b = bearing * RAD;
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b));
  const dLon = Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2));
  const lon = longitude + dLon / RAD;
  return { latitude: lat2 / RAD, longitude: ((lon + 540) % 360) - 180 };
}

const POINTS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export const compass = (bearing: number) => POINTS[Math.round(bearing / 45) % 8];

/** Degrees to turn from `heading` to face `bearing`: positive is right, negative is left, never more than 180. */
export const turnTo = (heading: number, bearing: number) => ((((bearing - heading) % 360) + 540) % 360) - 180;

export function turnAdvice(heading: number, bearing: number) {
  const turn = turnTo(heading, bearing);
  const amount = Math.abs(turn);
  if (amount <= 10) return 'You’re facing the sunset';
  if (amount >= 160) return 'It’s behind you, turn around';
  return `Turn ${turn > 0 ? 'right' : 'left'} about ${Math.round(amount / 10) * 10}°`;
}
