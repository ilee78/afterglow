import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, G, LinearGradient as Gradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Evening } from './forecast';
import { blend, color, skyStops } from './theme';
import { useBreath } from './useBreath';

const W = 400;
const H = 540;
const HORIZON = 500;

// Fixed positions, so a cloud stays put as you move between evenings and only cover changes.
// All sit low, in the open strip between the text and the horizon, so nothing passes behind the words.
const PUFFS = [[305, 418], [92, 436], [232, 466], [396, 462], [-10, 474]];
const BANKS = [[60, 472], [330, 465], [190, 480], [270, 450], [110, 444], [390, 456]];

const shown = <T,>(items: T[], cover: number) => items.slice(0, Math.round((cover / 100) * items.length));

// Different cycle lengths, in seconds, so the sky never moves in lockstep.
const PACE = [8, 11, 14] as const;

/**
 * A painting of the forecast: cloud layers match the predicted cover, and color matches the score.
 * It breathes slowly: the color rises and settles, the sun swells, and the clouds drift.
 */
export function Sky({ evening }: { evening: Evening }) {
  const breath = useBreath(PACE);
  const { result, conditions } = evening;
  const { low, mid, high } = conditions.overhead;
  const stops = skyStops(result.score);
  const glow = result.score / 100;
  const lit = blend('#A3A0AA', '#FFB08F', Math.min(1, glow * 1.4));
  const shade = blend('#6A6B78', '#C9336F', glow);
  const sun = result.parts.light * result.parts.view * result.parts.dry;

  const between = (i: number, from: number, to: number) => breath[i % PACE.length].interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  // Always scaled up a little, so drifting never uncovers the edge of a layer.
  const drift = (i: number, by: number) => ({ transform: [{ translateX: between(i, -by, by) }, { scale: between(i + 1, 1.04, 1.065) }] });
  // Alternate clouds sit on two layers that drift apart and together.
  const layers = (cover: number, items: number[][]) => [0, 1].map((side) => shown(items, cover).filter((_, i) => i % 2 === side));

  return (
    <View style={StyleSheet.absoluteFill} aria-hidden pointerEvents="none">
      <LinearGradient colors={stops} locations={[0, 0.38, 0.72, 0.94]} style={StyleSheet.absoluteFill} />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: between(1, 0, 1) }]}>
        <LinearGradient colors={stops} locations={[0, 0.26, 0.58, 0.88]} style={StyleSheet.absoluteFill} />
      </Animated.View>

      <View style={[StyleSheet.absoluteFill, { opacity: sun }]}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.fromHorizon, { opacity: between(0, 0.75, 1), transform: [{ scale: between(0, 1, 1.14) }] }]}>
          <Sheet>
            <Defs>
              <RadialGradient id="sun" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="#FFF0C2" stopOpacity={0.95} />
                <Stop offset="0.25" stopColor="#FFC867" stopOpacity={0.6} />
                <Stop offset="1" stopColor="#FF8A4C" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Ellipse cx={200} cy={HORIZON} rx={210} ry={130} fill="url(#sun)" />
          </Sheet>
        </Animated.View>
      </View>

      {/* Mid and high cloud both catch the light, so the thicker of the two sets how many clouds show. */}
      {layers(Math.max(mid, high), PUFFS).map((puffs, side) => (
        <Animated.View key={`m${side}`} style={[StyleSheet.absoluteFill, drift(side + 1, side ? -5 : 5)]}>
          <Sheet>
            <Defs>
              <Gradient id={`cloud${side}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={shade} stopOpacity={0.75} />
                <Stop offset="1" stopColor={lit} stopOpacity={0.95} />
              </Gradient>
            </Defs>
            {puffs.map(([x, y]) => (
              <G key={x} fill={`url(#cloud${side})`}>
                <Ellipse cx={x} cy={y} rx={74} ry={10} />
                <Ellipse cx={x - 24} cy={y - 8} rx={32} ry={12} />
                <Ellipse cx={x + 20} cy={y - 11} rx={36} ry={15} />
              </G>
            ))}
          </Sheet>
        </Animated.View>
      ))}
      {layers(low, BANKS).map((banks, side) => (
        <Animated.View key={`l${side}`} style={[StyleSheet.absoluteFill, drift(side + 2, side ? 4 : -4)]}>
          <Sheet>
            {banks.map(([x, y]) => (
              <Ellipse key={x} cx={x} cy={y} rx={130} ry={20} fill={blend('#5B5A68', '#6B3358', glow)} opacity={0.85} />
            ))}
          </Sheet>
        </Animated.View>
      ))}

      <View style={StyleSheet.absoluteFill}>
        <Sheet>
          <Path d={`M0 ${HORIZON} Q70 ${HORIZON - 20} 150 ${HORIZON - 5} T290 ${HORIZON - 9} T400 ${HORIZON - 4} V${H} H0Z`} fill={color.land} />
          <Rect x={0} y={HORIZON + 5} width={W} height={H} fill={color.land} />
        </Sheet>
      </View>
      {/* The scaled drawing can stop a fraction of a pixel short, letting the sky show as a thin line. */}
      <View style={styles.seam} />
    </View>
  );
}

const Sheet = ({ children }: { children: ReactNode }) => (
  <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
    {children}
  </Svg>
);

const styles = StyleSheet.create({
  seam: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 8, backgroundColor: color.land },
  fromHorizon: { transformOrigin: '50% 92.6%' },
});
