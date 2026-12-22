/**
 * Scores how vivid a sunset should be, 0-100.
 *
 * "Good" means saturated reds, oranges and pinks on clouds that catch the light.
 * That needs all of these at once, so the parts multiply rather than add:
 *   canvas  mid/high cloud overhead for the light to land on
 *   light   a gap toward the sun, so light can reach the underside of that cloud
 *   view    little low cloud overhead hiding the show
 *   air     no heavy haze (clean air gives purer color; thick smog greys it)
 *   dry     no rain at sunset
 *
 * The curves are hand-set from how sunsets work, not fitted to observed sunsets.
 * Tune them here.
 */
export type Clouds = { low: number; mid: number; high: number }; // % cover

export type Conditions = {
  overhead: Clouds;
  /** Forecast toward the setting sun, nearest first. See SUNWARD_KM. */
  sunward: Clouds[];
  humidity: number; // %
  precipitation: number; // mm in the hour
  aerosol: number | null; // optical depth at 550nm; null when no air forecast
  pm25: number | null; // µg/m³
};

/**
 * Light grazing the horizon that hits cloud h km up passes near the ground
 * about sqrt(2 * 6371 * h) km away: roughly 225 km for 4 km cloud, 320 km for 8 km.
 */
export const SUNWARD_KM = [80, 170, 280];
const SUNWARD_WEIGHT = [0.25, 0.4, 0.35];

export type Parts = { canvas: number; light: number; view: number; air: number; dry: number };
export type Result = { score: number; label: string; summary: string; parts: Parts };

const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** Smooth 0 to 1 as x goes from a to b. */
export const ramp = (x: number, a: number, b: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function scoreSunset(c: Conditions): Result {
  const { low, mid, high } = c.overhead;

  // Broken cloud beats overcast. Solid high cloud can still glow; solid mid cloud is mostly grey.
  const highCanvas = ramp(high, 5, 40) * mix(1, 0.55, ramp(high, 75, 100)) * mix(1, 0.3, ramp(mid, 50, 100));
  const midCanvas = ramp(mid, 5, 30) * mix(1, 0.15, ramp(mid, 55, 100));
  const canvas = 1 - (1 - 0.9 * highCanvas) * (1 - 0.95 * midCanvas);

  const open = c.sunward.map((p) => (1 - 0.95 * (p.low / 100)) * (1 - 0.65 * (p.mid / 100)) * (1 - 0.2 * (p.high / 100)));
  const average = open.reduce((sum, v, i) => sum + v * SUNWARD_WEIGHT[i], 0);
  // One solid bank anywhere on the path does real damage, so the worst point counts too.
  const light = ramp(0.65 * average + 0.35 * Math.min(...open), 0.1, 0.8);

  const view = 1 - 0.9 * ramp(low, 25, 95);

  const haze = Math.max(ramp(c.aerosol ?? 0.12, 0.2, 0.8), ramp(c.pm25 ?? 8, 25, 110));
  const air = 1 - 0.75 * haze - 0.25 * ramp(c.humidity, 75, 100);

  const dry = 1 - 0.8 * ramp(c.precipitation, 0, 1.5);

  // A bare sky with clean air is still a pleasant glow, but tops out around 40.
  const potential = 0.4 + 0.6 * canvas;
  const score = Math.round(100 * potential * light * view * mix(0.45, 1, air) * dry);
  const parts = { canvas, light, view, air, dry };
  return { score, label: labelFor(score), summary: summarize(parts, c), parts };
}

export function labelFor(score: number) {
  if (score >= 80) return 'Spectacular';
  if (score >= 60) return 'Vivid';
  if (score >= 40) return 'Some color';
  if (score >= 20) return 'Muted';
  return 'Gray';
}

function summarize(p: Parts, c: Conditions) {
  if (p.dry < 0.6) return 'Rain around sunset will probably hide the color.';
  if (p.view < 0.5) return 'Low cloud overhead will probably cover the sky.';
  if (p.light < 0.45) return 'Cloud toward the horizon will probably block the sun before it can light the sky.';
  if (p.air < 0.5) return 'Thick haze will wash the reds and pinks out.';
  if (p.canvas < 0.3) {
    return c.overhead.mid > 80
      ? 'A solid sheet of cloud. It may flush briefly, but expect mostly gray.'
      : 'A mostly bare sky. Expect a clean orange glow, with little cloud to catch it.';
  }
  if (p.canvas > 0.7 && p.light > 0.8) return 'Clouds overhead and a clear path for the sun. Expect reds and pinks across the sky.';
  return 'Some cloud to catch the light, and a partly open horizon. Color is likely, but it may be patchy.';
}
