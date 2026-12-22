import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform } from 'react-native';

/**
 * Values that ease from 0 to 1 and back forever, one per cycle length in `seconds`.
 * They hold at 0 when Reduce Motion is on. Pass a constant array.
 */
export function useBreath(seconds: readonly number[]) {
  const [values] = useState(() => seconds.map(() => new Animated.Value(0)));
  const [still, setStill] = useState(true);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((on) => mounted && setStill(on), () => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (still) {
      values.forEach((v) => v.setValue(0));
      return;
    }
    const loops = values.map((value, i) => {
      const half = (toValue: number) =>
        Animated.timing(value, {
          toValue,
          duration: seconds[i] * 500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== 'web',
          isInteraction: false,
        });
      return Animated.loop(Animated.sequence([half(1), half(0)]));
    });
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [still, seconds, values]);

  return values;
}
