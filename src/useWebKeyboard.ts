import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/**
 * Phone browsers lay the keyboard over the page and may scroll the page to reach the focused field.
 * While `active`, this undoes that scroll (our page itself never scrolls, only the lists inside it) and
 * returns the height left above the keyboard. Undefined on iOS and Android, which handle this themselves.
 */
export function useWebKeyboard(active: boolean) {
  const [height, setHeight] = useState<number>();

  useEffect(() => {
    const viewport = Platform.OS === 'web' ? window.visualViewport : null;
    if (!active || !viewport) return;
    const settle = () => {
      if (viewport.scale > 1.01) return; // leave pinch zoom alone
      if (window.scrollY !== 0) window.scrollTo(0, 0);
      setHeight(viewport.height);
    };
    viewport.addEventListener('resize', settle);
    window.addEventListener('scroll', settle);
    return () => {
      viewport.removeEventListener('resize', settle);
      window.removeEventListener('scroll', settle);
      window.scrollTo(0, 0);
      setHeight(undefined);
    };
  }, [active]);

  return height;
}
