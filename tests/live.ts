// Prints live scores for a few places: npm run live
import { loadEvenings } from '../src/forecast';
const places: [string, number, number][] = [
  ['San Francisco', 37.77, -122.42], ['Phoenix', 33.45, -112.07], ['London', 51.5, -0.12], ['Delhi', 28.61, 77.2],
  ['Honolulu', 21.31, -157.86], ['Suva (date line)', -18.14, 178.44], ['Sydney', -33.87, 151.21], ['Tromso (polar night)', 69.65, 18.96],
];
async function main() {
  // One at a time: the free API rejects bursts of parallel requests.
  for (const [name, latitude, longitude] of places) {
    const ev = await loadEvenings({ name, latitude, longitude });
    console.log(`\n${name}: ${ev.length} evenings`);
    ev.forEach((e) => {
      const c = e.conditions, r = (n: number) => Math.round(n);
      const when = new Date(e.sunset * 1000).toLocaleString('en-US', { timeZone: e.timezone, weekday: 'short', hour: 'numeric', minute: '2-digit' });
      console.log(`${when.padEnd(14)} ${String(e.result.score).padStart(3)} ${e.result.label.padEnd(12)} over ${r(c.overhead.low)}/${r(c.overhead.mid)}/${r(c.overhead.high)} sunward ${c.sunward.map((s) => `${r(s.low)}/${r(s.mid)}/${r(s.high)}`).join(' ')} aod ${c.aerosol?.toFixed(2) ?? '-'} rain ${c.precipitation.toFixed(1)}`);
    });
  }
}
main();
