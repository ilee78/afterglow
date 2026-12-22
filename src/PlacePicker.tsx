import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Place, searchPlaces } from './forecast';
import { color, display, text } from './theme';
import { useWebKeyboard } from './useWebKeyboard';

const MIN_LENGTH = 2;

type Props = { visible: boolean; onClose: () => void; onPick: (place: Place) => void; onUseLocation: () => void };

export function PlacePicker({ visible, onClose, onPick, onUseLocation }: Props) {
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState<Place[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');

  const height = useWebKeyboard(visible);
  const term = query.trim();

  const search = (next: string) => {
    setQuery(next);
    if (next.trim().length < MIN_LENGTH) {
      setPlaces([]);
      setStatus('idle');
    } else if (next.trim() !== term) {
      setStatus('loading');
    }
  };

  useEffect(() => {
    if (term.length < MIN_LENGTH) return;
    const abort = new AbortController();
    const timer = setTimeout(() => {
      searchPlaces(term, abort.signal).then(
        (found) => {
          if (abort.signal.aborted) return;
          setPlaces(found);
          setStatus('done');
        },
        () => !abort.signal.aborted && setStatus('error'),
      );
    }, 300);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [term]);

  return (
    // No slide on web: it starts below the screen, and Safari scrolls down after the field and stays there.
    <Modal visible={visible} animationType={Platform.OS === 'web' ? 'none' : 'slide'} onRequestClose={onClose}>
      <SafeAreaProvider style={styles.backdrop}>
        <SafeAreaView style={[styles.page, height != null && { maxHeight: height }]}>
          <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={styles.header}>
              <Text style={styles.title} accessibilityRole="header">Choose a place</Text>
              <Pressable onPress={onClose} accessibilityRole="button" hitSlop={12}>
                <Text style={styles.action}>Cancel</Text>
              </Pressable>
            </View>
            <TextInput
              autoFocus
              value={query}
              onChangeText={search}
              placeholder="City or town"
              placeholderTextColor={color.soft}
              accessibilityLabel="City or town"
              autoCorrect={false}
              style={styles.input}
            />
            <Pressable onPress={onUseLocation} accessibilityRole="button" style={styles.row}>
              <Text style={styles.action}>Use my location</Text>
            </Pressable>
            {status === 'loading' && <ActivityIndicator color={color.text} style={styles.note} />}
            {status === 'error' && <Text style={styles.note}>Search didn’t load. Check your connection and try again.</Text>}
            {status === 'done' && places.length === 0 && <Text style={styles.note}>No places match “{query.trim()}”.</Text>}
            <FlatList
              data={places}
              keyExtractor={(p) => `${p.latitude},${p.longitude}`}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <Pressable onPress={() => onPick(item)} accessibilityRole="button" style={styles.row}>
                  <Text style={styles.place}>{item.name}</Text>
                </Pressable>
              )}
            />
          </KeyboardAvoidingView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: color.land },
  page: { flex: 1, backgroundColor: color.land },
  body: { flex: 1, paddingHorizontal: 20, width: '100%', maxWidth: 520, alignSelf: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 16 },
  title: { color: color.text, fontFamily: display, fontSize: 28, letterSpacing: -0.5 },
  action: { color: '#FFB07A', fontFamily: text, fontSize: 18 },
  input: { backgroundColor: color.raised, color: color.text, fontFamily: text, fontSize: 18, borderRadius: 10, paddingHorizontal: 14, height: 48 },
  row: { minHeight: 52, justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  place: { color: color.text, fontFamily: text, fontSize: 18, lineHeight: 24, paddingVertical: 8 },
  note: { color: color.soft, fontFamily: text, fontSize: 17, marginTop: 20 },
});
