import assert from 'node:assert/strict';
import { test } from 'node:test';
import { at, atOrLast } from '../src/forecast';
import { shortPlaceName } from '../src/placeName';
import { Conditions, scoreSunset } from '../src/score';
import { declinationAt, headingFrom } from '../src/webHeading';
import { pointAlong, sunsetAzimuth, turnAdvice, turnTo } from '../src/sun';

const clear = { low: 0, mid: 0, high: 0 };
const sky = (over: Partial<Conditions> = {}): Conditions => ({
  overhead: { low: 5, mid: 30, high: 50 },
  sunward: [clear, clear, clear],
  humidity: 50, precipitation: 0, aerosol: 0.1, pm25: 6, ...over,
});
const score = (over?: Partial<Conditions>) => scoreSunset(sky(over)).score;

test('broken high cloud with a clear horizon is spectacular', () => assert.ok(score() >= 80));
test('a bare clean sky is pleasant, not vivid', () => {
  const s = score({ overhead: clear });
  assert.ok(s >= 30 && s < 60, `${s}`);
});
test('a cloud bank toward the sun ruins good clouds overhead', () => {
  const bank = { low: 95, mid: 60, high: 50 };
  assert.ok(score({ sunward: [bank, bank, bank] }) < 20);
  assert.ok(score({ sunward: [clear, bank, clear] }) < score() - 15);
});
test('low overcast is gray', () => assert.ok(score({ overhead: { low: 100, mid: 30, high: 50 } }) < 20));
test('solid mid-level overcast is worse than broken', () =>
  assert.ok(score({ overhead: { low: 0, mid: 100, high: 100 } }) < score() - 25));
test('rain and heavy smog each cut the score', () => {
  assert.ok(score({ precipitation: 3 }) < 30);
  assert.ok(score({ aerosol: 1, pm25: 150 }) < score() - 25);
});
test('missing air data still gives a sensible score', () =>
  assert.ok(Math.abs(score({ aerosol: null, pm25: null }) - score()) < 5));
test('scores stay in 0-100 across the input range', () => {
  for (const low of [0, 50, 100]) for (const mid of [0, 50, 100]) for (const high of [0, 50, 100])
    for (const humidity of [0, 100]) for (const precipitation of [0, 20]) for (const aerosol of [0, 3]) {
      const c = { low, mid, high };
      const s = score({ overhead: c, sunward: [c, c, c], humidity, precipitation, aerosol });
      assert.ok(s >= 0 && s <= 100);
    }
});
test('sunset bearing follows the seasons', () => {
  const on = (iso: string) => Date.parse(iso) / 1000;
  assert.ok(Math.abs(sunsetAzimuth(37.77, on('2026-03-20'))! - 270) < 2);
  assert.ok(Math.abs(sunsetAzimuth(37.77, on('2026-12-21'))! - 241) < 2);
  assert.ok(Math.abs(sunsetAzimuth(37.77, on('2026-06-21'))! - 301) < 2);
  assert.equal(sunsetAzimuth(69.65, on('2026-12-21')), null);
});
test('points due west move west, and wrap at the date line', () => {
  const p = pointAlong(0, 0, 270, 111.19);
  assert.ok(Math.abs(p.longitude + 1) < 0.01 && Math.abs(p.latitude) < 0.01);
  assert.ok(pointAlong(0, -179.5, 270, 280).longitude > 170);
});
test('hourly values interpolate, and gaps give null', () => {
  const h = { time: [0, 3600, 7200], x: [0, 10, null] } as never;
  assert.equal(at(h, 'x', 1800), 5);
  assert.equal(at(h, 'x', 5400), null);
  assert.equal(at(h, 'x', 99999), null);
});
test('air readings carry forward past the end of the forecast', () => {
  const h = { time: [0, 3600, 7200], x: [0, 10, null] } as never;
  assert.equal(atOrLast(h, 'x', 1800), 5);
  assert.equal(atOrLast(h, 'x', 7000), 10);
});
test('place names shorten the state and country', () => {
  const cases = {
    'Phoenix, Arizona, United States': 'Phoenix, AZ, USA',
    'San Francisco, California, United States of America': 'San Francisco, CA, USA',
    'New York, United States': 'New York, USA',
    'London, England, United Kingdom': 'London, UK',
    'Toronto, Ontario, Canada': 'Toronto, ON, Canada',
    'Tbilisi, Georgia': 'Tbilisi, Georgia',
    'Paris, Île-de-France, France': 'Paris, France',
    'My location': 'My location',
  };
  for (const [full, short] of Object.entries(cases)) assert.equal(shortPlaceName(full), short);
});
test('compass turns the short way, including across north', () => {
  assert.equal(turnTo(350, 10), 20);
  assert.equal(turnTo(10, 350), -20);
  assert.equal(turnTo(200, 242), 42);
  assert.equal(turnTo(-725, 0), 5); // unwrapped angles
  assert.equal(turnAdvice(200, 242), 'Turn right about 40°');
  assert.equal(turnAdvice(300, 242), 'Turn left about 60°');
  assert.equal(turnAdvice(238, 242), 'You’re facing the sunset');
  assert.equal(turnAdvice(62, 242), 'It’s behind you, turn around');
});
test('browser compass readings become true headings', () => {
  const sf = declinationAt(37.77, -122.42);
  assert.ok(sf > 12 && sf < 14, `${sf}`);
  const iphone = { alpha: 10, absolute: false, webkitCompassHeading: 230, webkitCompassAccuracy: 10 };
  assert.deepEqual(headingFrom(iphone, 13, 0), { degrees: 243, needsCalibration: false });
  assert.equal(headingFrom({ ...iphone, webkitCompassHeading: 355 }, 13, 0)?.degrees, 8);
  assert.equal(headingFrom(iphone, 13, 90)?.degrees, 333);
  assert.equal(headingFrom({ ...iphone, webkitCompassAccuracy: 50 }, 13, 0)?.needsCalibration, true);
  assert.equal(headingFrom({ ...iphone, webkitCompassAccuracy: -1 }, 13, 0), null);
  assert.equal(headingFrom({ alpha: 270, absolute: true }, 0, 0)?.degrees, 90);
  assert.equal(headingFrom({ alpha: 270, absolute: false }, 0, 0), null); // not tied to north
});
