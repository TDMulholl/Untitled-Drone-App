import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { localTime } from '../core/localTime';
import type { PlaceAlerts } from '../data/alerts';
import type { PlaceForecast } from '../data/forecastService';
import type { Place } from '../data/placeSearch';
import { saveReport, shareReport } from '../data/reportFiles';
import { useSavedData } from '../data/SavedDataProvider';
import { useSettings } from '../data/useSettings';
import { strings } from '../strings/en';
import { describeTime } from './days';
import { Button, Choices, Field, SPACE, Words } from './kit';
import type { Moment } from './moment';
import { shortPlace } from './places';
import { makeReport, reportFileName, reportSpan, type ReportKind } from './report';
import { ReportName } from './ReportName';
import { Sheet } from './Sheet';
import { Tappable } from './Tappable';
import { TEXT } from './textSizes';
import { useColors } from './theme';

const text = strings.report;
const MAX_JOB_LENGTH = 80;
const MAX_NOTES_LENGTH = 500;
const kinds: ReportKind[] = ['client', 'records'];

interface ShareSheetProps {
  place: Place;
  forecast: PlaceForecast;
  moment: Moment;
  dayTitle: string;
  official: PlaceAlerts;
  isLowConfidence: boolean;
  notices: string[];
  onClose: () => void;
}

// Makes a one-page PDF of the shown time, for a client or for the pilot's own records.
export function ShareSheet({ place, forecast, moment, dayTitle, official, isLowConfidence, notices, onClose }: ShareSheetProps) {
  const colors = useColors();
  const { units, reportName } = useSavedData().saved;
  const { settings, limits } = useSettings();
  const [kind, setKind] = useState<ReportKind>('client');
  const [job, setJob] = useState('');
  const [notes, setNotes] = useState('');
  const [isNaming, setIsNaming] = useState(false);
  // What was tapped last, and how it went.
  const [action, setAction] = useState<'share' | 'save'>('share');
  const [state, setState] = useState<'ready' | 'making' | 'saved' | 'failed'>('ready');

  const { timezone } = forecast.weather;
  const { time } = moment.assessment;
  const span = kind === 'client' ? reportSpan(moment, forecast) : null;
  const clock = (moment: string) => localTime(moment, timezone).clock;
  const isOtherDay = span !== null && localTime(span.start, timezone).dayKey !== localTime(span.end, timezone).dayKey;
  const times = span ? `${clock(span.start)} ${strings.windowTo} ${isOtherDay ? `${localTime(span.end, timezone).weekday} ` : ''}${clock(span.end)}` : clock(time);
  const name = reportName.trim();

  const make = async (next: 'share' | 'save') => {
    setAction(next);
    setState('making');
    try {
      const html = makeReport({
        kind, place, forecast, moment, settings, limits, units, name, job, notes: kind === 'records' ? notes : '', official, isLowConfidence, notices,
        now: new Date().toISOString(),
      });
      const fileName = reportFileName(kind, place, time, timezone);
      const isSaved = next === 'save' && await saveReport(html, fileName);
      if (next === 'share') await shareReport(html, fileName, text.share);
      setState(isSaved ? 'saved' : 'ready');
    } catch {
      setState('failed');
    }
  };

  const isMaking = state === 'making';

  return (
    <Sheet title={text.share} onClose={onClose}>
      <Words kind="muted">{`${shortPlace(place.name)}, ${describeTime(dayTitle, times, null)}`}</Words>
      <Choices options={kinds.map((value) => ({ value, label: text.kinds[value] }))} selected={kind} onSelect={setKind} />
      <Words>{text.kindHelp[kind]}</Words>
      <Field label={text.job} value={job} onChangeText={setJob} maxLength={MAX_JOB_LENGTH} />
      {kind === 'records' && <Field isTall label={text.notes} value={notes} onChangeText={setNotes} maxLength={MAX_NOTES_LENGTH} />}
      {isNaming ? <ReportName /> : (
        <View style={styles.name}>
          <Words kind="muted" style={styles.words}>
            {name ? `${text.from} ` : text.noName}
            {name !== '' && <Words style={styles.strong}>{name}</Words>}
          </Words>
          <Tappable accessibilityRole="button" accessibilityHint={text.name} hitSlop={12} onPress={() => setIsNaming(true)}>
            <Words style={[styles.strong, { color: colors.accent }]}>{name ? text.change : text.addName}</Words>
          </Tappable>
        </View>
      )}
      {state === 'failed' && <Words kind="warning">{text.failed[action]}</Words>}
      {state === 'saved' && <Words>{text.saved}</Words>}
      <View style={styles.buttons}>
        <View style={styles.half}>
          <Button kind="plain" icon="download" label={isMaking && action === 'save' ? text.making : text.savePdf} disabled={isMaking} onPress={() => void make('save')} />
        </View>
        <View style={styles.half}>
          <Button icon="share-variant" label={isMaking && action === 'share' ? text.making : text.sharePdf} disabled={isMaking} onPress={() => void make('share')} />
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  name: { flexDirection: 'row', alignItems: 'center', gap: SPACE },
  words: { flex: 1 },
  buttons: { flexDirection: 'row', gap: SPACE - 4 },
  half: { flex: 1 },
  strong: { ...TEXT.body, fontWeight: '600' },
});
