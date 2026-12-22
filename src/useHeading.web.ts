import { useEffect, useState } from 'react';
import type { Heading, HeadingState } from './heading';
import { declinationAt, headingFrom, OrientationReading } from './webHeading';

type OrientationEvents = { requestPermission?: () => Promise<'granted' | 'denied'> };

/** Compass reading in a phone browser. iOS needs a tap before it will share one; computers have none. */
export function useHeading(latitude: number, longitude: number): HeadingState {
  const [heading, setHeading] = useState<Heading | null>(null);
  const [access, setAccess] = useState<'ask' | 'on' | 'denied'>(() => {
    const events = (globalThis as { DeviceOrientationEvent?: OrientationEvents }).DeviceOrientationEvent;
    return events?.requestPermission ? 'ask' : 'on';
  });

  useEffect(() => {
    if (access !== 'on') return;
    const declination = declinationAt(latitude, longitude);
    const read = (event: Event) => {
      const next = headingFrom(event as unknown as OrientationReading, declination, window.screen?.orientation?.angle ?? 0);
      if (next) setHeading(next);
    };
    // Android's plain event is relative to wherever the phone started, so it has a separate north-based one.
    const name = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
    window.addEventListener(name, read);
    return () => window.removeEventListener(name, read);
  }, [access, latitude, longitude]);

  // Must run directly from a tap, or iOS refuses.
  const enable = () => {
    const events = (globalThis as { DeviceOrientationEvent?: OrientationEvents }).DeviceOrientationEvent;
    events?.requestPermission?.().then(
      (answer) => setAccess(answer === 'granted' ? 'on' : 'denied'),
      () => setAccess('denied'),
    );
  };

  const prompt = access === 'ask' ? 'Turn on the live compass' : access === 'denied' ? 'Compass is blocked. Reopen this page to try again.' : null;
  return { heading, prompt, enable };
}
