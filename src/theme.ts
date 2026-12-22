/** Display serif for large text. It has one weight, so don't set fontWeight with it. */
export const display = 'NewsreaderDisplay-Light';
/** Text cuts of the same family, drawn sturdier for small sizes. Use these instead of fontWeight. */
export const text = 'Newsreader_400Regular';
export const textMedium = 'Newsreader_500Medium';

export const color = {
  land: '#1B1220',
  raised: '#291C2E',
  line: '#3D2B41',
  text: '#FBEFE6',
  soft: '#C9B3BF',
};

type Stops = readonly [string, string, string, string];
// Zenith to horizon, from a sunset that never arrives to one that takes over the sky.
const SKIES: { at: number; stops: Stops }[] = [
  { at: 0, stops: ['#3B4152', '#565B6B', '#747482', '#8E8A92'] },
  { at: 40, stops: ['#2E4270', '#6B6C98', '#C98F8C', '#F0B274'] },
  { at: 70, stops: ['#33306F', '#8E4488', '#E8606C', '#FFA552'] },
  { at: 100, stops: ['#33205F', '#A52C78', '#F2415A', '#FF9A3D'] },
];

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const blend = (a: string, b: string, t: number) => {
  const to = channels(b);
  return '#' + channels(a).map((v, i) => Math.round(v + (to[i] - v) * t).toString(16).padStart(2, '0')).join('');
};

export function skyStops(score: number): Stops {
  const hi = Math.max(1, SKIES.findIndex((s) => s.at >= score));
  const a = SKIES[hi - 1];
  const b = SKIES[hi];
  const t = (score - a.at) / (b.at - a.at);
  return a.stops.map((c, i) => blend(c, b.stops[i], t)) as unknown as Stops;
}
