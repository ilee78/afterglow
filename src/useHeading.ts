import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

export type Heading = {
  degrees: number;
  needsCalibration: boolean;
};

/**
 * Which way the top of the phone points, or null when there is no reading (web, simulators, location off).
 * Without location, iOS gives no heading at all and Android gives only magnetic north, which can be well
 * off true north. `needsLocation` covers both.
 */
export function useHeading() {
  const [heading, setHeading] = useState<Heading | null>(null);
  const [needsLocation, setNeedsLocation] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let stopped = false;
    let subscription: Location.LocationSubscription | undefined;
    Location.getForegroundPermissionsAsync().then(
      ({ granted }) => !stopped && setNeedsLocation(!granted),
      () => {},
    );
    Location.watchHeadingAsync(
      ({ trueHeading, magHeading, accuracy }) => {
        if (stopped) return;
        setHeading({ degrees: trueHeading >= 0 ? trueHeading : magHeading, needsCalibration: accuracy <= 1 });
      },
      () => !stopped && setHeading(null),
    ).then(
      (s) => (stopped ? s.remove() : (subscription = s)),
      () => {}, // no compass: stay null
    );
    return () => {
      stopped = true;
      subscription?.remove();
    };
  }, [attempt]);

  return { heading, needsLocation, restart: () => setAttempt((n) => n + 1) };
}
