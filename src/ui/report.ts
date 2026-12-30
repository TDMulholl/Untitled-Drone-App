import type { Assessment, Settings } from '../core/assess';
import { limitKeys, type LimitKey, type Limits } from '../core/limits';
import { localTime } from '../core/localTime';
import { sunTimes } from '../core/sun';
import { formatRain, formatTemperature, formatWind, type UnitSettings } from '../core/units';
import { windAt } from '../core/wind';
import type { FlyingWindow } from '../core/windows';
import { hasAlerts, type PlaceAlerts } from '../data/alerts';
import type { PlaceForecast } from '../data/forecastService';
import type { Place } from '../data/placeSearch';
import { strings } from '../strings/en';
import { levelLabel, measureName, shownLevel } from './condition';
import { describeReason, directionName, droneName, formatHeightText, formatMeasure } from './describe';
import { goldenHours } from './goldenHour';
import { getLevelColors, hasColor } from './levelColors';
import { limitParts } from './limitFields';
import type { Moment } from './moment';
import { placeName } from './places';

export type ReportKind = 'client' | 'records';

export interface ReportData {
  kind: ReportKind;
  place: Place;
  forecast: PlaceForecast;
  moment: Moment;
  settings: Settings;
  limits: Limits;
  units: UnitSettings;
  name: string;
  job: string;
  notes: string;
  official: PlaceAlerts;
  isLowConfidence: boolean;
  isColourblind: boolean;
  notices: string[]; // what the pilot also sees in the summary, such as an old forecast
  now: string;
}

const text = strings.report;
const MODERATE_WIND_MS = 20 / 3.6;
const STRONG_WIND_MS = 39 / 3.6;
const WORTH_NAMING_PCT = 20; // a smaller chance of rain counts as none
const MAX_ALERTS = 4;
const LONG_NOTES = 160;
const MAX_NOTE_LINES = 8;

const symbols: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
// Everything on the page goes through this, so typed text is never read as part of the page.
const safe = (words: string) => words.replace(/[&<>"']/g, (symbol) => symbols[symbol]);
const tag = (name: string, words: string, style = '') => `<${name}${style && ` class="${style}"`}>${safe(words)}</${name}>`;

const yearOf = (dayKey: string) => dayKey.slice(0, 4);

function longDate(time: string, timezone: string): string {
  const { weekday, day, month, dayKey } = localTime(time, timezone);
  return `${text.weekdays[weekday]} ${day} ${text.months[month - 1]} ${yearOf(dayKey)}`;
}

function shortDate(time: string, timezone: string): string {
  const { weekday, day, month } = localTime(time, timezone);
  return `${weekday} ${day} ${strings.forecast.months[month - 1]}`;
}

const shortMoment = (time: string, timezone: string) =>
  `${shortDate(time, timezone)} ${yearOf(localTime(time, timezone).dayKey)}, ${localTime(time, timezone).clock}`;

type Span = Pick<FlyingWindow, 'start' | 'end'>;

function clocks({ start, end }: Span, timezone: string): string {
  const [first, last] = [start, end].map((time) => localTime(time, timezone));
  return `${first.clock} ${strings.windowTo} ${first.dayKey === last.dayKey ? '' : `${text.weekdays[last.weekday]} `}${last.clock}`;
}

// The flight window around a good time. Null when the time is not in one.
export function reportSpan({ assessment }: Moment, { windows, availableWindows }: PlaceForecast): Span | null {
  if (assessment.level !== 'green') return null;
  const { time } = assessment;
  return (availableWindows ?? windows).find(({ level, start, end }) => level === 'green' && start <= time && time < end) ?? null;
}

function describeResult({ kind, moment: { assessment }, settings, units }: ReportData): string {
  const { drone, limitsOff, severeOn } = settings;
  const unchecked = limitKeys.filter((key) => limitsOff.includes(key)).map((key) => (key === 'tempLow' || key === 'tempHigh' ? strings.settings.names[key] : strings.measures[key]));
  if (!severeOn) unchecked.push(strings.settings.severe);
  if (limitsOff.length === limitKeys.length && assessment.reasons.length === 0) return text.nothingChecked;
  const { level } = assessment;
  const reasons = assessment.reasons.filter((reason) => level !== 'red' || reason.level === 'red').map((reason) => describeReason(reason, units)).join('; ');
  const answer = level === 'red' ? text.poor(reasons) : level === 'yellow' ? text.care(reasons)
    : kind === 'records' ? text.allGood : drone ? text.good : text.goodNoDrone;
  return unchecked.length > 0 ? `${answer} ${text.notChecked(unchecked.join(', '))}` : answer;
}

const pair = ([name, value]: [string, string]) => `<div>${tag('span', name, 'muted')}${tag('b', value)}</div>`;

// The highest and lowest values over the whole time of the report.
function describeWeather({ place, forecast, moment, units }: ReportData, span: Span | null): [string, string][] {
  const { timezone } = forecast.weather;
  const inside = span ? forecast.steps.filter(({ time }) => span.start <= time && time < span.end) : [];
  const steps: Assessment[] = inside.length > 0 ? inside : [moment.assessment];
  const isLonger = steps.length > 1;
  const values = (key: LimitKey) => steps.map(({ measures }) => measures[key].value);
  // One missing value means that the worst one is not known.
  const worst = (key: LimitKey, pick: (...numbers: number[]) => number) => {
    const all = values(key);
    return all.some((value) => value === null) ? null : pick(...(all as number[]));
  };
  const show = (value: number | null, words: (known: number) => string) => (value === null ? strings.levels.none : words(value));
  const speed = (speedMs: number) => (isLonger ? text.upTo(formatWind(speedMs, units.wind)) : formatWind(speedMs, units.wind));
  const capital = (words: string) => words[0].toUpperCase() + words.slice(1);
  const { light, moderate, strong } = text.winds;
  const strength = (speedMs: number) => (speedMs < MODERATE_WIND_MS ? light : speedMs < STRONG_WIND_MS ? moderate : strong);

  const rain = (amount: number) => {
    const chance = Math.round(worst('rainChance', Math.max) ?? 0);
    const isDry = Number.parseFloat(formatRain(amount, units.rain)) === 0;
    if (isDry) return chance < WORTH_NAMING_PCT ? text.noRain : text.chance(chance);
    const rate = formatMeasure('rainAmount', amount, units);
    return `${isLonger ? capital(text.upTo(rate)) : rate}, ${text.chance(chance)}`;
  };
  const [coldest, warmest] = [worst('tempLow', Math.min), worst('tempLow', Math.max)];
  const temperature = (lowC: number) => {
    const [low, high] = [lowC, warmest ?? lowC].map((tempC) => formatTemperature(tempC, units.temperature));
    return low === high ? low : `${low.replace(/°.*/, '')} ${strings.windowTo} ${high}`;
  };
  // Snow, freezing rain or a thunderstorm gives the row its name.
  const named = steps.find((step) => measureName('rainAmount', step) !== strings.measures.rainAmount) ?? steps[0];
  return [
    [strings.measures.wind, show(worst('wind', Math.max), (speedMs) => `${strength(speedMs)}, ${speed(speedMs)}`)],
    [strings.measures.gust, show(worst('gust', Math.max), (speedMs) => capital(speed(speedMs)))],
    [measureName('rainAmount', named), show(worst('rainAmount', Math.max), rain)],
    [strings.measures.tempLow, show(coldest, temperature)],
    [strings.measures.visibility, show(worst('visibility', Math.min), (km) => {
      const distance = formatMeasure('visibility', km, units);
      return isLonger ? text.orMore(distance) : distance;
    })],
    [text.bestLight, goldenHours(place, moment.assessment.time, timezone).next ?? strings.now.noGoldenHour],
  ];
}

function alertsPart({ place, forecast, official }: ReportData): string {
  const { timezone } = forecast.weather;
  const { alerts, hasFailed, checkedAt } = official;
  const title = tag('h2', text.alerts);
  if (!hasAlerts(place)) return title + tag('p', text.alertsNotCovered);
  const isChecked = !hasFailed && checkedAt !== null;
  const checked: [string, string] = checkedAt ? [shortDate(checkedAt, timezone), localTime(checkedAt, timezone).clock] : ['', ''];
  if (alerts.length === 0) return title + tag('p', isChecked ? text.noAlerts(...checked) : text.alertsFailed);
  // The names are the words of Environment Canada, unchanged.
  const list = alerts.slice(0, MAX_ALERTS).map(({ name, ends, expires }) => {
    const end = ends ?? expires;
    return `<p>${tag('b', name)} ${end ? safe(text.alertUntil(`${shortDate(end, timezone)}, ${localTime(end, timezone).clock}`)) : ''}</p>`;
  });
  const more = alerts.length > MAX_ALERTS ? `${text.moreAlerts(alerts.length - MAX_ALERTS)} ` : '';
  return title + list.join('') + tag('p', `${more}${isChecked ? '' : `${text.alertsFailed} `}${checkedAt ? text.fullAlerts(...checked) : ''}`, 'muted');
}

function clientPart(data: ReportData, span: Span | null): string {
  const { forecast: { weather: { timezone }, windows, availableWindows }, moment } = data;
  const from = span?.end ?? moment.assessment.time;
  const next = (availableWindows ?? windows).find(({ level, start }) => level === 'green' && start >= from);
  const rows = describeWeather(data, span).map(([name, value]) => `<tr>${tag('td', name)}<td class="right">${tag('b', value)}</td></tr>`);
  return [
    tag('h2', text.expect), `<table>${rows.join('')}</table>`, alertsPart(data), tag('h2', text.plansChange),
    tag('p', next ? strings.now.nextGood(`${longDate(next.start, timezone)}, ${clocks(next, timezone)}`) : strings.now.noOtherWindow),
  ].join('');
}

function measureRows({ moment: { assessment, weather }, settings, limits, units, isColourblind }: ReportData): string {
  const colors = getLevelColors(isColourblind);
  const height = formatHeightText(settings.heightM, units);
  const wind = windAt(weather.winds, settings.heightM);
  const nameOf = (key: LimitKey) => (key === 'wind' ? text.windAt(strings.measures.wind, height) : key === 'gust' ? text.gustAt(strings.measures.gust, height)
    : key === 'tempLow' || key === 'tempHigh' ? strings.settings.names[key] : measureName(key, assessment));
  const rows = limitKeys.map((key) => {
    const { value } = assessment.measures[key];
    const shown = value === null ? strings.levels.none : formatMeasure(key, value, units);
    const level = shownLevel(key, assessment);
    const look = hasColor(level) ? `background:${colors[level].back};color:${colors[level].text}` : '';
    const [caution, over] = limitParts(key, limits[key], units);
    const isOff = settings.limitsOff.includes(key);
    return `<tr>${tag('td', nameOf(key))}${tag('td', key === 'wind' && wind ? `${shown}, ${strings.windFrom(directionName(wind.directionDeg))}` : shown, 'strong')}`
      + `${tag('td', isOff ? '–' : caution)}${tag('td', isOff ? '–' : over ?? '–')}<td><span class="badge" style="${look}">${safe(levelLabel(key, assessment))}</span></td></tr>`;
  });
  const cloud = weather.cloudPct === null ? strings.levels.none : `${Math.round(weather.cloudPct)}%`;
  const { measure, forecast, caution, limit, result } = text.columns;
  return `<table><tr>${[measure, forecast, caution, limit, result].map((name) => tag('th', name)).join('')}</tr>${rows.join('')}`
    + `<tr>${tag('td', strings.cloud)}${tag('td', cloud, 'strong')}<td></td><td></td><td></td></tr></table>`;
}

// Many short lines would need a second page, so they are joined.
function tidyNotes(notes: string): string {
  const lines = notes.trim().split('\n');
  return lines.length > MAX_NOTE_LINES ? lines.filter((line) => line.trim() !== '').join('; ') : lines.join('\n');
}

function recordsPart(data: ReportData, span: Span | null): string {
  const { place, forecast: { weather: { timezone } }, moment: { assessment: { time } }, settings, units, notes } = data;
  const { drone, heightM, style, purpose } = settings;
  const sun = sunTimes(place.latitude, place.longitude, time);
  const golden = goldenHours(place, time, timezone);
  const clock = (moment: string) => localTime(moment, timezone).clock;
  const goldenTimes = [golden.morning, golden.evening].filter((times) => times !== null).join(', ');
  const facts: [string, string][] = [
    [text.place, placeName(place.name)], [text.coordinates, `${place.latitude.toFixed(3)}, ${place.longitude.toFixed(3)}`],
    [text.time, shortMoment(time, timezone)], [text.window, span ? clocks(span, timezone) : text.noWindow],
    [strings.settings.drone, drone ? droneName(drone) : text.noDrone], [strings.now.height, formatHeightText(heightM, units)],
    [text.style, drone ? strings.styles[style] : '–'], [text.purpose, strings.purposes[purpose]],
  ];
  return [
    `<div class="facts">${facts.map(pair).join('')}</div>`, tag('h2', text.measures), measureRows(data), alertsPart(data), tag('h2', text.light),
    tag('p', [sun.sunrise && sun.sunset ? text.sun(clock(sun.sunrise), clock(sun.sunset)) : text.noSun, goldenTimes && text.golden(goldenTimes)].filter(Boolean).join(' ')),
    tag('h2', text.notesTitle), tag('div', tidyNotes(notes), 'notes'),
  ].join('');
}

const makeStyle = (scale: number) => `@page{margin:0}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
html{font-size:${scale}pt}body{margin:0;padding:3.2rem 3.6rem 0;font:1.1rem/1.5 sans-serif;color:#16202A;background:#fff;overflow-wrap:anywhere}
h1{font-size:2rem;line-height:1.25;margin:0;flex-shrink:0}h2{font-size:1.25rem;line-height:1.3;margin:1.1rem 0 .3rem}p{margin:0}.muted{color:#55616D}
.top{display:flex;justify-content:space-between;align-items:baseline;gap:2rem}.name{font-size:1.2rem;text-align:right}.job{font-size:1.2rem;font-weight:700}
.box{border-radius:1rem;padding:.9rem 1.4rem;margin:1rem 0}.box b{display:block;font-size:1.8rem;line-height:1.3}
table{width:100%;border-collapse:collapse}td,th{border-bottom:.08rem solid #D5DBE1;padding:.36rem .3rem;text-align:left}th{color:#55616D;font-size:.95rem}
.right{text-align:right}.strong{font-weight:700}.badge{border-radius:.4rem;padding:.1rem .55rem;font-weight:700;font-size:.95rem;white-space:nowrap}
.facts{margin-top:.6rem;display:grid;grid-template-columns:1fr 1fr;column-gap:2.2rem}.facts div{display:flex;justify-content:space-between;gap:1rem;border-bottom:.08rem solid #D5DBE1;padding:.3rem 0}.facts b{text-align:right}
.notes{border:.08rem solid #D5DBE1;border-radius:.6rem;min-height:3.6rem;padding:.5rem .8rem;white-space:pre-wrap}
.foot{border-top:.08rem solid #D5DBE1;margin-top:1.4rem;padding-top:.6rem;font-size:.85rem;line-height:1.45;color:#55616D}`;

// One page as HTML, which the phone turns into a PDF.
export function makeReport(data: ReportData): string {
  const { kind, place, forecast, moment: { assessment }, name, job, notes, notices, official, isLowConfidence, isColourblind, now } = data;
  const { timezone, fetchedAt } = forecast.weather;
  const isClient = kind === 'client';
  const span = reportSpan(data.moment, forecast);
  const { back, text: front } = getLevelColors(isColourblind)[assessment.level];
  const title = assessment.level === 'red' ? strings.results.redLater : strings.results[assessment.level];
  const when = span ? `${longDate(span.start, timezone)}, ${clocks(span, timezone)}` : `${longDate(assessment.time, timezone)}, ${localTime(assessment.time, timezone).clock}`;
  const remarks = [isLowConfidence && text.lowConfidence, ...(isClient ? [] : notices), isClient && forecast.freshness === 'old' && strings.age.old].filter((remark) => remark !== false);
  // A full page gets smaller letters, so it stays one page.
  const isFull = notes.length > LONG_NOTES || notes.split('\n').length > 3 || official.alerts.length > 1 || remarks.length > 1 || assessment.reasons.length > 3;
  return [
    '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">', tag('title', text.titles[kind]), `<style>${makeStyle(isClient ? (isFull ? 9.8 : 11) : isFull ? 7.4 : 9.2)}</style></head><body>`,
    `<div class="top">${tag('h1', text.titles[kind])}${name.trim() && tag('b', name.trim(), 'name')}</div>`, job.trim() && tag('div', job.trim(), 'job'),
    isClient ? tag('div', placeName(place.name), 'muted') + tag('div', when, 'muted') : '',
    `<div class="box" style="background:${back};color:${front}">${tag('b', title)}${tag('span', describeResult(data))}</div>`,
    ...remarks.map((remark) => tag('p', remark)), isClient ? clientPart(data, span) : recordsPart(data, span),
    `<div class="foot">${[
      `${text.made(shortMoment(now, timezone))} ${text.updated(shortMoment(fetchedAt, timezone))} ${text.source}`, ...(hasAlerts(place) ? [text.alertSource] : []), text.warning,
    ].map((line) => tag('div', line)).join('')}</div></body></html>`,
  ].join('');
}

// Plain letters only, because some apps cannot open other file names.
export function reportFileName(kind: ReportKind, { name }: Place, time: string, timezone: string): string {
  const town = name.split(',')[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${[text.files[kind], town, localTime(time, timezone).dayKey].filter(Boolean).join('-')}.pdf`;
}
