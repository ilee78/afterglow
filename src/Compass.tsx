import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { Animated, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { compass, turnAdvice, turnTo } from './sun';
import { color, display, text, textMedium } from './theme';
import { useHeading } from './useHeading';

const SIZE = 220;
const C = SIZE / 2;
const GLOW = '#FF9A4D';

/** A dial that turns with the phone, so the sun marker always sits where the sunset will be. */
export function Compass({ azimuth }: { azimuth: number }) {
  const { heading, needsLocation, restart } = useHeading();
  const degrees = heading?.degrees ?? 0;
  const facing = heading != null && Math.abs(turnTo(degrees, azimuth)) <= 10;

  // Track an unwrapped angle so crossing north turns 2 degrees, not 358.
  const angle = useRef(0);
  const [rotation] = useState(() => new Animated.Value(0));
  useEffect(() => {
    angle.current += turnTo(angle.current, -degrees);
    const turn = Animated.timing(rotation, { toValue: angle.current, duration: 150, useNativeDriver: Platform.OS !== 'web' });
    turn.start();
    return () => turn.stop();
  }, [degrees, rotation]);

  const allowLocation = async () => {
    const { granted, canAskAgain } = await Location.requestForegroundPermissionsAsync();
    if (granted) restart();
    else if (!canAskAgain) Linking.openSettings();
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.dial} aria-hidden>
        <Animated.View
          style={{ transform: [{ rotate: rotation.interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'] }) }] }}
        >
          <Svg width={SIZE} height={SIZE}>
            <Circle cx={C} cy={C} r={C - 20} fill={color.raised} stroke={color.line} strokeWidth={1.5} />
            {Array.from({ length: 24 }, (_, i) => (
              <Line key={i} x1={C} x2={C} y1={24} y2={i % 6 === 0 ? 34 : 29} stroke={color.soft} strokeWidth={1.5} transform={`rotate(${i * 15} ${C} ${C})`} />
            ))}
            {['N', 'E', 'S', 'W'].map((letter, i) => (
              <G key={letter} transform={`rotate(${i * 90} ${C} ${C})`}>
                <SvgText x={C} y={57} textAnchor="middle" fontFamily={display} fontSize={24} fill={color.text}>{letter}</SvgText>
              </G>
            ))}
            <G transform={`rotate(${azimuth} ${C} ${C})`}>
              <Line x1={C} x2={C} y1={C - 12} y2={34} stroke={GLOW} strokeWidth={2} />
              <Circle cx={C} cy={20} r={17} fill={GLOW} opacity={0.3} />
              <Circle cx={C} cy={20} r={10} fill="#FFC867" />
            </G>
            <Circle cx={C} cy={C} r={4} fill={color.text} />
          </Svg>
        </Animated.View>
        {/* Fixed notch: the way the phone points. */}
        {heading && (
          <Svg width={SIZE} height={14} style={styles.notch}>
            <Path d={`M${C - 9} 0H${C + 9}L${C} 13Z`} fill={facing ? GLOW : color.text} />
          </Svg>
        )}
      </View>

      <Text style={[styles.advice, facing && styles.facing]}>
        {heading ? turnAdvice(degrees, azimuth) : `Look ${compass(azimuth)}`}
      </Text>
      <Text style={styles.note}>
        {!heading
          ? 'North is at the top of this dial.'
          : heading.needsCalibration
            ? 'The compass is unsure. Move your phone in a figure eight, away from metal and magnets.'
            : 'Hold your phone flat and turn until the sun reaches the arrow.'}
      </Text>
      {needsLocation && (
        <Pressable onPress={allowLocation} accessibilityRole="button" style={styles.button}>
          <Text style={styles.buttonText}>{heading ? 'Allow location for a more exact direction' : 'Allow location to use the live compass'}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  dial: { width: SIZE, height: SIZE + 16, paddingTop: 16 },
  notch: { position: 'absolute', top: 0, left: 0 },
  advice: { color: color.text, fontFamily: textMedium, fontSize: 21, marginTop: 12, textAlign: 'center' },
  facing: { color: '#FFB07A' },
  note: { color: color.soft, fontFamily: text, fontSize: 16, lineHeight: 22, marginTop: 4, textAlign: 'center', maxWidth: 320 },
  button: { minHeight: 44, justifyContent: 'center' },
  buttonText: { color: '#FFB07A', fontFamily: text, fontSize: 16 },
});
