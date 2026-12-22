import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, G, LinearGradient as Gradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Evening } from './forecast';
import { blend, color, skyStops } from './theme';

const W = 400;
const H = 480;
const HORIZON = 440;

// Fixed positions, so a cloud stays put as you move between evenings and only cover changes.
// Listed so the first few land in the open sky below the text.
const WISPS = [[110, 300], [310, 325], [250, 278], [60, 345], [350, 262], [200, 210], [70, 130], [320, 70]];
const PUFFS = [[315, 358], [85, 372], [205, 335], [380, 300], [15, 310], [290, 215], [100, 225]];
const BANKS = [[60, 412], [330, 405], [190, 420], [270, 385], [110, 380], [390, 350]];

const shown = <T,>(items: T[], cover: number) => items.slice(0, Math.round((cover / 100) * items.length));

/** A painting of the forecast: cloud layers match the predicted cover, and color matches the score. */
export function Sky({ evening }: { evening: Evening }) {
  const { result, conditions } = evening;
  const { low, mid, high } = conditions.overhead;
  const stops = skyStops(result.score);
  const glow = result.score / 100;
  const lit = blend('#A3A0AA', '#FFB08F', Math.min(1, glow * 1.4));
  const shade = blend('#6A6B78', '#C9336F', glow);
  const sun = result.parts.light * result.parts.view * result.parts.dry;

  return (
    <View style={StyleSheet.absoluteFill} aria-hidden>
      <LinearGradient colors={stops} locations={[0, 0.38, 0.72, 0.94]} style={StyleSheet.absoluteFill} />
      <View style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
        <Defs>
          <Gradient id="cloud" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={shade} stopOpacity={0.75} />
            <Stop offset="1" stopColor={lit} stopOpacity={0.95} />
          </Gradient>
          <RadialGradient id="sun" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFF0C2" stopOpacity={0.95} />
            <Stop offset="0.25" stopColor="#FFC867" stopOpacity={0.6} />
            <Stop offset="1" stopColor="#FF8A4C" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={200} cy={HORIZON} rx={210} ry={130} fill="url(#sun)" opacity={sun} />
        {shown(WISPS, high).map(([x, y]) => (
          <G key={`h${x}`} fill={lit} opacity={0.7}>
            <Path d={`M${x - 100} ${y + 10} Q${x - 10} ${y - 16} ${x + 105} ${y - 8} Q${x} ${y - 4} ${x - 100} ${y + 10}Z`} />
            <Path d={`M${x - 60} ${y + 20} Q${x + 20} ${y - 2} ${x + 85} ${y + 4} Q${x + 15} ${y + 7} ${x - 60} ${y + 20}Z`} />
          </G>
        ))}
        {shown(PUFFS, mid).map(([x, y]) => (
          <G key={`m${x}`} fill="url(#cloud)">
            <Ellipse cx={x} cy={y} rx={74} ry={10} />
            <Ellipse cx={x - 24} cy={y - 8} rx={32} ry={12} />
            <Ellipse cx={x + 20} cy={y - 11} rx={36} ry={15} />
          </G>
        ))}
        {shown(BANKS, low).map(([x, y]) => (
          <Ellipse key={`l${x}`} cx={x} cy={y} rx={130} ry={20} fill={blend('#5B5A68', '#6B3358', glow)} opacity={0.85} />
        ))}
        <Path d={`M0 ${HORIZON} Q70 ${HORIZON - 20} 150 ${HORIZON - 5} T290 ${HORIZON - 9} T400 ${HORIZON - 4} V${H} H0Z`} fill={color.land} />
        <Rect x={0} y={HORIZON + 5} width={W} height={H} fill={color.land} />
      </Svg>
      </View>
    </View>
  );
}
