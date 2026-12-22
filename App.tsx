import AsyncStorage from '@react-native-async-storage/async-storage';
import { Newsreader_400Regular } from '@expo-google-fonts/newsreader/400Regular';
import { Newsreader_500Medium } from '@expo-google-fonts/newsreader/500Medium';
import { useFonts } from 'expo-font';
import * as Location from 'expo-location';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Compass } from './src/Compass';
import { Evening, loadEvenings, Place } from './src/forecast';
import { shortPlaceName } from './src/placeName';
import { PlacePicker } from './src/PlacePicker';
import { Sky } from './src/Sky';
import { compass } from './src/sun';
import { color, display, skyStops, text, textMedium } from './src/theme';

const SAVED_PLACE = 'place';

async function locate(): Promise<Place> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new Error('Location is off for Afterglow. Choose a place instead.');
  const position =
    (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
  const { latitude, longitude } = position.coords;
  // Place names aren't available on web, and are only a nicety elsewhere.
  const found = Platform.OS === 'web' ? [] : await Location.reverseGeocodeAsync({ latitude, longitude }).catch(() => []);
  return { name: found[0]?.city ?? found[0]?.region ?? 'My location', latitude, longitude };
}

const format = (evening: Evening, seconds: number, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(undefined, { timeZone: evening.timezone, ...options }).format(new Date(seconds * 1000));
const clock = (e: Evening, seconds: number) => format(e, seconds, { hour: 'numeric', minute: '2-digit' });

function bestWindow(e: Evening) {
  const from = clock(e, e.sunset - 5 * 60);
  const to = clock(e, e.sunset + 20 * 60);
  // "4:52 to 5:17 PM": drop the first AM/PM when both match.
  const suffix = to.match(/\s?[AP]M$/)?.[0];
  return `${suffix && from.endsWith(suffix) ? from.slice(0, -suffix.length) : from} to ${to}`;
}

function dayName(e: Evening) {
  const day = (seconds: number) => format(e, seconds, { year: 'numeric', month: 'numeric', day: 'numeric' });
  const now = Date.now() / 1000;
  if (day(e.sunset) === day(now)) return 'Tonight';
  if (day(e.sunset) === day(now + 86400)) return 'Tomorrow';
  return format(e, e.sunset, { weekday: 'long' });
}

export default function App() {
  const [fontReady, fontError] = useFonts({
    [display]: require('./assets/fonts/NewsreaderDisplay-Light.ttf'),
    [text]: Newsreader_400Regular,
    [textMedium]: Newsreader_500Medium,
  });
  // If the font fails, carry on with the system one.
  if (!fontReady && !fontError) return <View style={styles.page} />;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={styles.page}>
        <View style={styles.frame}>
          <Home />
        </View>
      </View>
    </SafeAreaProvider>
  );
}

function Home() {
  const insets = useSafeAreaInsets();
  const [place, setPlace] = useState<Place | null>(null);
  const [evenings, setEvenings] = useState<Evening[] | null>(null);
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [refreshCount, setRefreshCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const page = useRef<ScrollViewInstance>(null);
  const compassTop = useRef(0);

  const choose = useCallback((next: Place) => {
    setPicking(false);
    setEvenings(null);
    setSelected(0);
    setError(null);
    setPlace(next);
    AsyncStorage.setItem(SAVED_PLACE, JSON.stringify(next)).catch(() => {});
  }, []);

  const applyLocation = useCallback(() => {
    setPicking(false);
    setError(null);
    locate().then(choose, (e: Error) => setError(e.message));
  }, [choose]);

  useEffect(() => {
    AsyncStorage.getItem(SAVED_PLACE)
      .then((saved) => (saved ? setPlace(JSON.parse(saved)) : applyLocation()))
      .catch(applyLocation);
  }, [applyLocation]);

  useEffect(() => {
    if (!place) return;
    const abort = new AbortController();
    loadEvenings(place, undefined, abort.signal)
      .then(
        (next) => {
          if (abort.signal.aborted) return;
          setEvenings(next);
          setSelected((i) => (i < next.length ? i : 0));
          setError(null);
        },
        (e: Error) => !abort.signal.aborted && setError(e.message),
      )
      .finally(() => !abort.signal.aborted && setRefreshing(false));
    return () => abort.abort();
  }, [place, refreshCount]);

  // Forecasts go stale while the app sits in the background.
  useEffect(() => {
    let left = Date.now();
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') left = Date.now();
      else if (Date.now() - left > 30 * 60 * 1000) setRefreshCount((n) => n + 1);
    });
    return () => sub.remove();
  }, []);

  const evening = evenings?.[selected];
  const picker = <PlacePicker visible={picking} onClose={() => setPicking(false)} onPick={choose} onUseLocation={applyLocation} />;

  if (!evening) {
    const message = error ?? (evenings ? `The sun doesn’t set in ${place?.name} this week.` : null);
    return (
      <View style={[styles.page, styles.center]}>
        {message ? <Text style={styles.message}>{message}</Text> : <ActivityIndicator color={color.text} size="large" />}
        {!message && <Text style={styles.waiting}>{place ? 'Reading the sky' : 'Finding where you are'}</Text>}
        {error && place && <Button label="Try again" onPress={() => { setError(null); setRefreshCount((n) => n + 1); }} />}
        <Button label="Choose a place" onPress={() => setPicking(true)} />
        {picker}
      </View>
    );
  }

  const { result } = evening;
  // Clear the notch, or leave comfortable room where there isn't one, such as in a browser.
  const heroTop = Math.max(insets.top + 12, 30);
  return (
    <View style={styles.page}>
      <ScrollView
        ref={page}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={color.text} onRefresh={() => { setRefreshing(true); setRefreshCount((n) => n + 1); }} />}
      >
        <View style={[styles.hero, { paddingTop: heroTop, minHeight: heroTop + 468 }]}>
          <Sky evening={evening} />
          {/* Keeps text readable over bright skies. */}
          <LinearGradient colors={['#160C1EA0', '#160C1E48', '#160C1E00']} locations={[0, 0.5, 0.78]} style={StyleSheet.absoluteFill} />
          <View style={styles.column}>
            <Pressable onPress={() => setPicking(true)} accessibilityRole="button" accessibilityHint="Changes the place" style={styles.placeButton}>
              <Text style={styles.placeName} numberOfLines={2} accessibilityLabel={place?.name}>{place && shortPlaceName(place.name)}</Text>
              <Text style={styles.change}>Change</Text>
            </Pressable>
            <Text style={styles.day}>{dayName(evening)}</Text>
            <View style={styles.scoreRow} accessible accessibilityLabel={`${result.label}, ${result.score} out of 100`}>
              <Text style={styles.score}>{result.score}</Text>
              <Text style={styles.label}>{result.label}</Text>
            </View>
            <Text style={styles.summary}>{result.summary}</Text>
          </View>
        </View>

        <View style={styles.column}>
          {error && <Text style={styles.stale}>{error}</Text>}
          <View style={styles.facts}>
            <Fact label="Sunset" value={clock(evening, evening.sunset)} />
            <Fact label="Best color" value={bestWindow(evening)} />
            <Pressable
              style={styles.fact}
              onPress={() => page.current?.scrollTo({ y: compassTop.current - insets.top, animated: true })}
              accessibilityRole="button"
              accessibilityLabel={`Look ${compass(evening.azimuth)}`}
              accessibilityHint="Scrolls to the compass"
              hitSlop={8}
            >
              <Text style={styles.factLabel}>Look</Text>
              <Text style={[styles.factValue, styles.link]}>{compass(evening.azimuth).replace(/^./, (c) => c.toUpperCase())}</Text>
            </Pressable>
            <Fact label="Confidence" value={evening.confidence} />
          </View>

          <Text style={styles.heading} accessibilityRole="header">This week</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.week}>
          {evenings.map((e, i) => (
            <Pressable
              key={e.sunset}
              onPress={() => setSelected(i)}
              accessibilityRole="button"
              accessibilityState={{ selected: i === selected }}
              accessibilityLabel={`${dayName(e)}, ${e.result.label}, ${e.result.score}`}
              style={[styles.night, i === selected && styles.nightSelected]}
            >
              <LinearGradient colors={skyStops(e.result.score)} style={styles.nightSky}>
                <Text style={styles.nightScore}>{e.result.score}</Text>
              </LinearGradient>
              <Text style={styles.nightDay}>{format(e, e.sunset, { weekday: 'short' })}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.column} onLayout={(e) => { compassTop.current = e.nativeEvent.layout.y; }}>
          <Text style={styles.heading} accessibilityRole="header">Where to look</Text>
          {place && <Compass azimuth={evening.azimuth} latitude={place.latitude} longitude={place.longitude} />}
        </View>

        <View style={styles.column}>
          <Text style={styles.heading} accessibilityRole="header">What’s shaping it</Text>
          {factors(evening).map((f) => (
            <View key={f.name} style={styles.factor} accessible>
              <View style={styles.factorTop}>
                <Text style={styles.factorName}>{f.name}</Text>
                <Text style={styles.factorValue}>{f.value}</Text>
              </View>
              <View style={styles.track}>
                <LinearGradient colors={['#C2417C', '#FF9A4D']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { width: `${Math.round(f.part * 100)}%` }]} />
              </View>
              <Text style={styles.factorNote}>{f.note}</Text>
            </View>
          ))}
          <Text style={styles.credit}>Weather and air data by Open-Meteo.com and CAMS. Scores are an estimate.</Text>
        </View>
      </ScrollView>
      {picker}
    </View>
  );
}

function factors({ conditions: c, result: { parts: p }, azimuth }: Evening) {
  const pct = (n: number) => `${Math.round(n)}%`;
  const pick = (part: number, good: string, fair: string, poor: string) => (part >= 0.7 ? good : part >= 0.4 ? fair : poor);
  const sunwardLow = Math.max(...c.sunward.map((s) => Math.max(s.low, s.mid)));
  return [
    {
      name: 'Clouds to catch the light', part: p.canvas, value: `${pct(c.overhead.high)} high, ${pct(c.overhead.mid)} mid`,
      note: pick(p.canvas, 'Plenty of cloud for color to land on.', 'Some cloud for color to land on.', c.overhead.mid > 80 ? 'One solid sheet, which tends to stay gray.' : 'Little up there to light up.'),
    },
    {
      name: `Path for the sun (${compass(azimuth)})`, part: p.light, value: `up to ${pct(sunwardLow)} blocking cloud`,
      note: pick(p.light, 'Light can reach the clouds from beyond the horizon.', 'Some of the light will be cut off.', 'Cloud beyond the horizon blocks most of the light.'),
    },
    {
      name: 'Open sky overhead', part: p.view, value: `${pct(c.overhead.low)} low cloud`,
      note: pick(p.view, 'Your view of the sky should be open.', 'Low cloud may hide part of the sky.', 'Low cloud is likely to cover the sky.'),
    },
    {
      name: 'Air clarity', part: p.air,
      value: c.pm25 == null ? `${pct(c.humidity)} humidity` : `${pct(c.humidity)} humidity, PM2.5 ${Math.round(c.pm25)}`,
      note: pick(p.air, 'Clean enough for saturated color.', 'Haze will soften the color.', 'Thick haze will mute the color.'),
    },
    {
      name: 'Dry weather', part: p.dry, value: `${c.precipitation.toFixed(1)} mm rain`,
      note: pick(p.dry, 'Little or no rain at sunset.', 'Showers could interrupt it.', 'Rain is likely to hide it.'),
    },
  ];
}

const Fact = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.fact} accessible>
    <Text style={styles.factLabel}>{label}</Text>
    <Text style={styles.factValue}>{value}</Text>
  </View>
);

const Button = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable onPress={onPress} accessibilityRole="button" style={styles.button}>
    <Text style={styles.buttonText}>{label}</Text>
  </Pressable>
);

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.land },
  // On wide browser windows, keep to a phone-width column: the sky is composed for one.
  frame: Platform.OS === 'web' ? { flex: 1, width: '100%', maxWidth: 440, alignSelf: 'center' } : { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 },
  column: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20 },
  message: { color: color.text, fontFamily: text, fontSize: 19, lineHeight: 26, textAlign: 'center', maxWidth: 320 },
  waiting: { color: color.soft, fontFamily: text, fontSize: 17 },
  button: { backgroundColor: color.raised, borderRadius: 10, paddingHorizontal: 20, minHeight: 48, justifyContent: 'center' },
  buttonText: { color: color.text, fontFamily: textMedium, fontSize: 18 },

  hero: { overflow: 'hidden' },
  placeButton: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  placeName: { color: color.text, fontFamily: textMedium, fontSize: 18, flexShrink: 1 },
  change: { color: color.text, fontFamily: text, fontSize: 16, textDecorationLine: 'underline' },
  day: { color: color.text, fontFamily: display, fontSize: 28, letterSpacing: -0.4, marginTop: 18, marginBottom: 8 },
  scoreRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 14 },
  score: { color: color.text, fontFamily: display, fontSize: 116, lineHeight: 124, letterSpacing: -4 },
  label: { color: color.text, fontFamily: display, fontSize: 38, letterSpacing: -0.8 },
  summary: { color: color.text, fontFamily: text, fontSize: 19, lineHeight: 26, maxWidth: 380 },

  stale: { color: '#FFB07A', fontFamily: text, fontSize: 16, marginBottom: 16 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 },
  fact: { width: '50%', paddingRight: 8 },
  factLabel: { color: color.soft, fontFamily: text, fontSize: 15 },
  factValue: { color: color.text, fontFamily: textMedium, fontSize: 18, marginTop: 2 },
  link: { textDecorationLine: 'underline' },
  heading: { color: color.text, fontFamily: display, fontSize: 28, letterSpacing: -0.5, marginTop: 36, marginBottom: 14 },

  week: { paddingHorizontal: 16, gap: 4, flexGrow: 1, justifyContent: 'center' },
  night: { padding: 4, borderRadius: 14, borderWidth: 2, borderColor: 'transparent', alignItems: 'center' },
  nightSelected: { borderColor: color.text },
  nightSky: { width: 56, height: 84, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  nightScore: { color: '#FFFFFF', fontFamily: display, fontSize: 24 },
  nightDay: { color: color.text, fontFamily: text, fontSize: 15, marginVertical: 6 },

  factor: { marginBottom: 22 },
  factorTop: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 12 },
  factorName: { color: color.text, fontFamily: textMedium, fontSize: 18 },
  factorValue: { color: color.soft, fontFamily: text, fontSize: 16 },
  track: { height: 6, borderRadius: 3, backgroundColor: color.line, marginVertical: 8, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  factorNote: { color: color.soft, fontFamily: text, fontSize: 16, lineHeight: 21 },
  credit: { color: color.soft, fontFamily: text, fontSize: 14, lineHeight: 19, marginTop: 8 },
});
