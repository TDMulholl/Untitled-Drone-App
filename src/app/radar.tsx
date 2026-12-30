import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { localTime } from '../core/localTime';
import type { Place } from '../data/placeSearch';
import type { RadarFrame, RadarKind } from '../data/radar';
import { useSavedData } from '../data/SavedDataProvider';
import { usePlaceForecast } from '../data/usePlaceForecast';
import { useRadar } from '../data/useRadar';
import { strings } from '../strings/en';
import { LICENCE } from '../ui/AlertLine';
import { Button, Choices, LinkText, Page, SPACE, Words } from '../ui/kit';
import { shortPlace } from '../ui/places';
import { RadarMap } from '../ui/RadarMap';
import { Tappable } from '../ui/Tappable';
import { TEXT } from '../ui/textSizes';
import { useColors } from '../ui/theme';

const FRAME_MS = 450;
const LAST_FRAME_MS = 1400;
const text = strings.radar;
// The colours of the images, from light to heavy. The same order is used for rain and snow.
const SCALE = ['#8CC7FE', '#19A1FE', '#00F655', '#008C00', '#FEEF00', '#FE6100', '#FE0146', '#7F19B2'] as const;

interface FrameBarProps {
  frames: RadarFrame[];
  images: (string | null)[];
  index: number;
  newestIndex: number;
  label: string;
  onSelect: (index: number) => void;
}

// One part for each image: measured ones first, and the projection in another colour. Parts that aren't loaded yet are faint.
function FrameBar({ frames, images, index, newestIndex, label, onSelect }: FrameBarProps) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const pick = ({ nativeEvent: { locationX } }: GestureResponderEvent) => {
    if (width > 0) onSelect(Math.min(frames.length - 1, Math.max(0, Math.floor((locationX / width) * frames.length))));
  };
  return (
    <View
      testID="radar-bar" accessible accessibilityRole="adjustable" accessibilityLabel={text.bar} accessibilityValue={{ text: label }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => onSelect(Math.min(frames.length - 1, Math.max(0, index + (nativeEvent.actionName === 'increment' ? 1 : -1))))}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
      onResponderGrant={pick} onResponderMove={pick} style={styles.bar}
    >
      <View pointerEvents="none" style={styles.parts}>
        {frames.map(({ time }, position) => (
          <View
            key={time}
            style={[
              styles.part, { backgroundColor: position > newestIndex ? colors.accent : colors.muted, opacity: images[position] ? 1 : 0.35 },
              position === index && { backgroundColor: colors.text, height: 28 },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

function Radar({ place }: { place: Place }) {
  const colors = useColors();
  const { data } = usePlaceForecast(place);
  const [chosenKind, setChosenKind] = useState<RadarKind | null>(null);
  // Snow and rain are separate images. The forecast for this hour picks the first one.
  const hour = data?.weather.hours[0];
  const kind = chosenKind ?? (hour?.condition === 'snow' || (hour?.tempC ?? 1) <= 0 ? 'snow' : 'rain');
  const { area, frames, images, newestIndex, noCoverage, hasFailed, loadAll, retry } = useRadar(place, kind);
  const [chosenTime, setChosenTime] = useState<string | null>(null); // null follows the newest image
  const [isPlaying, setIsPlaying] = useState(false);

  const position = frames.findIndex(({ time }) => time === chosenTime);
  const index = position === -1 ? newestIndex : position;
  const frame = frames[index];
  const timezone = data?.weather.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const label = frame ? (frame.isProjection ? text.projected : text.measured)(localTime(frame.time, timezone).clock) : '';

  useEffect(() => {
    if (!isPlaying || frames.length === 0) return undefined;
    const isLast = index === frames.length - 1;
    const timer = setTimeout(() => {
      // Images that are still loading are passed over.
      const next = isLast ? images.findIndex((image) => image !== null) : images.findIndex((image, candidate) => candidate > index && image !== null);
      setChosenTime(frames[next === -1 ? 0 : next].time);
    }, isLast ? LAST_FRAME_MS : FRAME_MS);
    return () => clearTimeout(timer);
  }, [isPlaying, index, frames, images]);

  const play = () => {
    setIsPlaying(!isPlaying);
    if (!isPlaying) void loadAll();
  };
  const pick = (selected: number) => {
    setIsPlaying(false);
    setChosenTime(frames[selected].time);
    void loadAll();
  };
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.screen}>
      <Stack.Screen options={{ title: text.title(shortPlace(place.name)) }} />
      <View style={styles.screen}>
        <RadarMap place={place} area={area} image={images[index] ?? null} noCoverage={noCoverage} />
        {(frames.length === 0 || images[index] === null) && !hasFailed && (
          <View pointerEvents="none" style={styles.loading}><ActivityIndicator size="large" accessibilityLabel={text.loading} /></View>
        )}
      </View>
      <View style={[styles.controls, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {hasFailed && <Words kind="warning">{text.failed}</Words>}
        {hasFailed && frames.length === 0 && <Button isSmall label={strings.retry} onPress={retry} />}
        {frames.length > 0 && (
          <View style={styles.row}>
            <Tappable
              accessibilityRole="button" accessibilityLabel={isPlaying ? text.pause : text.play} onPress={play}
              style={[styles.play, { backgroundColor: colors.accent }]}
            >
              <MaterialCommunityIcons name={isPlaying ? 'pause' : 'play'} size={28} color={colors.onAccent} />
            </Tappable>
            <View style={styles.time}>
              <Words kind="heading">{label}</Words>
              <FrameBar frames={frames} images={images} index={index} newestIndex={newestIndex} label={label} onSelect={pick} />
            </View>
          </View>
        )}
        <View style={styles.row}>
          <Choices<RadarKind> options={[{ value: 'rain', label: text.rain }, { value: 'snow', label: text.snow }]} selected={kind} onSelect={setChosenKind} />
          <View style={styles.scale}>
            <LinearGradient colors={SCALE} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.gradient} />
            <View style={styles.ends}><Words kind="muted">{text.light}</Words><Words kind="muted">{text.heavy}</Words></View>
          </View>
        </View>
        <Words kind="muted" style={styles.small}>{text.note}</Words>
        <LinkText label={strings.alerts.licence} detail={strings.alerts.source} onPress={() => void Linking.openURL(LICENCE)} />
      </View>
    </SafeAreaView>
  );
}

export default function RadarScreen() {
  const { saved, ready } = useSavedData();
  const place = saved.places.find(({ id }) => id === saved.selectedPlaceId);
  if (!ready || !place) return <Page>{ready ? <Words>{strings.now.noPlace}</Words> : <ActivityIndicator accessibilityLabel={strings.loading} />}</Page>;
  return <Radar key={place.id} place={place} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  loading: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  controls: { borderTopWidth: StyleSheet.hairlineWidth, padding: SPACE, gap: SPACE / 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE },
  play: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  time: { flex: 1, gap: 2 },
  bar: { height: 32, justifyContent: 'center' },
  parts: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  part: { flex: 1, height: 16, borderRadius: 3 },
  scale: { flex: 1, gap: 2 },
  gradient: { height: 10, borderRadius: 5 },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  small: TEXT.small,
});
