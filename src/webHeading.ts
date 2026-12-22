import geomagnetism from 'geomagnetism';
import type { Heading } from './heading';

/** The parts of a browser orientation event that matter here. The webkit fields exist only on iOS. */
export type OrientationReading = {
  alpha: number | null;
  absolute: boolean;
  webkitCompassHeading?: number;
  webkitCompassAccuracy?: number;
};

/** Degrees from magnetic to true north at a place; positive when magnetic north lies east. */
export const declinationAt = (latitude: number, longitude: number) =>
  geomagnetism.model(new Date(), { allowOutOfBoundsModel: true }).point([latitude, longitude]).decl;

/**
 * Browsers report magnetic north, so `declination` corrects to true north. `screenAngle` allows for the
 * page being rotated to landscape. Null when the reading isn't tied to north at all.
 */
export function headingFrom(e: OrientationReading, declination: number, screenAngle: number): Heading | null {
  let magnetic: number;
  let needsCalibration = false;
  if (typeof e.webkitCompassHeading === 'number') {
    const accuracy = e.webkitCompassAccuracy ?? 0;
    if (accuracy < 0) return null; // iOS marks invalid readings this way
    magnetic = e.webkitCompassHeading;
    needsCalibration = accuracy > 35;
  } else if (e.absolute && e.alpha != null) {
    magnetic = 360 - e.alpha; // alpha runs counterclockwise
  } else {
    return null;
  }
  return { degrees: (((magnetic + declination + screenAngle) % 360) + 360) % 360, needsCalibration };
}
