import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import type { Heading, HeadingState } from './heading';

/**
 * Compass reading on iOS and Android. Browsers use useHeading.web.ts.
 *
 * Without location, iOS gives no heading at all and Android gives only magnetic north, which can be well
 * off true north, so both cases prompt for it.
 */
export function useHeading(_latitude: number, _longitude: number): HeadingState {
  const [heading, setHeading] = useState<Heading | null>(null);
  const [needsLocation, setNeedsLocation] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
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

  const enable = async () => {
    const { granted, canAskAgain } = await Location.requestForegroundPermissionsAsync();
    if (granted) setAttempt((n) => n + 1);
    else if (!canAskAgain) Linking.openSettings();
  };

  const prompt = !needsLocation ? null : heading ? 'Allow location for a more exact direction' : 'Allow location to use the live compass';
  return { heading, prompt, enable };
}
