# First Release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An Android app that shows when it is good to fly a drone, explains why, and checks that the drone can get back against the wind.

**Architecture:** All calculations are pure TypeScript in `src/core`, with no React Native imports, so the later web app can reuse them. `src/data` fetches and stores, and turns every outside format into the types in `src/core/types.ts`. Screens in `src/app` only display results from one `assessHour` function, so the Now, Forecast and Places screens and the widget always agree.

**Tech Stack:** Expo SDK 58, React Native, TypeScript (strict), expo-router, expo-sqlite key-value store, zod, satellite.js, suncalc, MapLibre React Native, jest-expo, React Native Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-28-drone-weather-app-design.md`

## Global Constraints

- Android only for this release. Install Expo packages with `npx expo install`, so versions match SDK 58.
- Inside the code: wind in m/s, temperature in °C, height and distance in m, visibility in km, rain in mm, time as UTC ISO strings. Convert only when displaying or reading input.
- `src/core` imports nothing from React, Expo or `src/data`.
- All visible text comes from `src/strings/en.ts`.
- Colour is never the only signal. Every status also has a text label.
- A missing value is never green.
- No accounts, tracking or ads. No NAV CANADA data.
- Code style follows Tyler's other projects: simple code, descriptive names, no single-letter names, plain comments without pronouns.
- Each task is one branch (`feature/`, `fix/` or `docs/`), one pull request, squash merged, with a `CHANGELOG.md` line.
- Tests never use the network. Saved responses live in `test/fixtures`.

## Review Focus

1. **Daylight saving change days** have 23 or 25 hours. Every hour appears once and the day table doesn't shift. (Task 8)
2. **A place in another time zone** shows that place's local time, not the phone's. (Task 6)
3. **Launching from a mountain:** pressure levels underground are ignored, and 122 m still gives a value. (Task 3)
4. **An export from a newer app version** is refused with a clear message, and nothing changes. (Task 10)
5. **Double tap on refresh, or two screens asking at once,** makes one request. (Task 12)

## File map

| Path | Responsibility |
| --- | --- |
| `src/core/types.ts` | Shared types |
| `src/core/wind.ts` | Wind, gust and temperature at height |
| `src/core/limits.ts` | Limits from drone, style, purpose and hand edits |
| `src/core/returnTrip.ts` | Return-trip check |
| `src/core/assess.ts`, `windows.ts` | Colour and reasons for one hour, good windows |
| `src/core/moisture.ts` | Fog and lens moisture |
| `src/core/sun.ts`, `satellites.ts`, `units.ts` | Sun, satellites, display units |
| `src/data/*.ts` | One file per outside source, plus `store.ts`, `backup.ts`, `forecastService.ts` |
| `src/data/drones.json` | Drone list |
| `src/app/` | Screens (expo-router) |
| `src/widget/` | Home screen widget and background refresh |

---

### Task 1: Project, checks and installable build

**Files:** Create the Expo project at the repo root, `.github/workflows/check.yml`, `.github/workflows/build-apk.yml`, `CONTRIBUTING.md`, `.github/pull_request_template.md`, `src/strings/en.ts`, `test/smoke.test.tsx`

**Interfaces:** Produces `npm test`, `npm run typecheck`, `npm run lint`, and `strings` from `src/strings/en.ts`.

- [ ] Create a blank TypeScript Expo app with expo-router, in a temporary folder, and move it into the repo without replacing `README.md`, `CHANGELOG.md` or `docs`. App name `Untitled Drone App`, Android package `ca.tdmulholl.droneweather`, version `0.1.0`.
- [ ] Write `test/smoke.test.tsx`: the first screen renders `strings.appName`. Run `npm test` and see it fail, then add the text and see it pass.
- [ ] `check.yml`: on each pull request run lint, typecheck and tests with Node 22.
- [ ] `build-apk.yml`: started by hand, runs `npx expo prebuild --platform android` then `./gradlew assembleRelease`, and uploads the APK. Signing reads `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEYSTORE_PASSWORD` from GitHub secrets. Without them it uses the debug key and names the file `-debug`.
- [ ] Copy the workflow from Tyler's `sumo-sync` `CONTRIBUTING.md` and pull request template, replacing the script version section with the app version in `app.json`.
- [ ] Verify: checks pass on the pull request, and the APK opens on Tyler's phone. Commit `feat: add Expo project with checks and APK build`.

### Task 2: Widget test (throwaway)

**Files:** Branch `spike/widget`, not merged. Create `docs/decisions/widget.md` on a separate `docs/widget-decision` branch.

**Interfaces:** Produces the decision Task 17 follows.

- [ ] Build a widget with `expo-widgets` (`enableAndroid: true`) showing the time it was last updated, refreshed by `expo-background-task` every 15 minutes, the shortest interval Android allows.
- [ ] Leave it on Tyler's phone for 24 hours with the app closed, including one restart.
- [ ] Pass if the widget updates at least hourly while the phone is in use, and can show grey when its data is over 24 hours old.
- [ ] If it fails, repeat with `react-native-android-widget`, then a Kotlin widget.
- [ ] Record the times seen and the choice in `docs/decisions/widget.md`. Commit `docs: record widget decision`.

Tasks 3 to 16 don't depend on this result.

### Task 3: Types and wind at height

**Files:** Create `src/core/types.ts`, `src/core/wind.ts`, `src/core/units.ts`. Test `test/core/wind.test.ts`, `test/core/units.test.ts`

**Interfaces:** Produces

```ts
type Level = 'green' | 'yellow' | 'red' | 'none';            // none = no data
interface WindAtHeight { heightM: number; speedMs: number; directionDeg: number }  // direction the wind comes from
interface HourWeather {
  time: string; tempC: number | null; dewPointC: number | null; rainChancePct: number | null;
  rainMm: number | null; cloudPct: number | null; visibilityKm: number | null;
  gust10Ms: number | null; winds: WindAtHeight[];            // sorted by height, above ground
}
interface Forecast { placeId: string; fetchedAt: string; elevationM: number; timezone: string; hours: HourWeather[] }

windAt(winds: WindAtHeight[], heightM: number): WindAtHeight | null
gustAt(hour: HourWeather, heightM: number): number | null
temperatureAt(tempC: number, heightM: number): number        // 6.5 colder per 1000 m
formatWind(ms, unit), formatTemperature, formatHeight, formatDistance, formatRain  // and the matching parse functions
```

- [ ] Write failing tests:
  - Wind 5 m/s from 270° at 80 m and 7 m/s from 270° at 120 m gives 6 m/s from 270° at 100 m.
  - Equal 5 m/s winds from 350° and 10° average to a direction of 0°, not 180°.
  - A height above the highest entry gives `null`. Below 10 m uses the 10 m entry.
  - Gust: 10 m wind 4, gust 10, wind at height 6 gives 12 (ratio 2, capped). Wind 10, gust 30, at height 13 gives 30 (never below the forecast gust). Wind 0.5, gust 3, at height 6 gives 6 (ratio 1 under 3 km/h).
  - `temperatureAt(20, 1000)` is 13.5.
  - 10 m/s displays as 36 km/h, 22 mph and 19 kn. 122 m displays as 400 ft.
- [ ] Implement by interpolating the east and north parts. Run `npm test -- wind units` and expect PASS. Commit `feat: add wind at height`.

### Task 4: Limits

**Files:** Create `src/core/limits.ts`. Test `test/core/limits.test.ts`

**Interfaces:** Produces

```ts
type LimitKey = 'wind' | 'gust' | 'rainChance' | 'rainAmount' | 'visibility' | 'tempLow' | 'tempHigh' | 'kp' | 'satellites';
type Origin = 'general' | 'drone' | 'purpose' | 'edited';
interface Limit { yellow: number; red: number | null; origin: Origin }
type Limits = Record<LimitKey, Limit>;
type Style = 'cautious' | 'average' | 'confident';
type Purpose = 'general' | 'photo' | 'mapping' | 'inspection' | 'fpv';
interface DroneSpec { id: string; make: string; model: string; maxWindMs: number; minTempC: number; maxTempC: number;
  normalSpeedMs: number; sportSpeedMs: number; flightTimeMin: number; sourceUrl: string | null }
type Edits = Partial<Record<LimitKey, { yellow: number; red: number | null }>>;

generalLimits: Limits
droneLimits(drone: DroneSpec, style: Style): Partial<Limits>
resolveLimits(drone: DroneSpec | null, style: Style, purpose: Purpose, edits: Edits): Limits
batteryReserve(style: Style): number                         // 0.40, 0.30, 0.25
reviewDroneChange(current: Limits, next: Limits): { key: LimitKey; from: Limit; to: Limit; currentIsLooser: boolean }[]
applyDroneChange(current: Limits, ticked: LimitKey[], changed: LimitKey[], edits: Edits): Edits
levelFor(key: LimitKey, value: number | null, limit: Limit): Level
```

Values, in internal units: wind 20 / 35 km/h, gust 28 / 40 km/h, rain chance 20 / 50, rain amount 0.1 / 0.2, visibility 8 / 5, low temperature 5 / -5, high temperature 35 / 40, Kp 4 / none, satellites 12 / none. For visibility, low temperature and satellites, lower is worse: yellow when under `yellow`, red when under `red`. For the rest: yellow when at or over `yellow`, red when over `red`.

- [ ] Write failing tests:
  - Mini 4 Pro (10.7 m/s, -10 to 40°C), Average: wind 6.02 / 8.03, gust 7.22 / 9.63, low temperature 0 / -10, high temperature 35 / 40.
  - Confident gust red is 10.7, not 11.56.
  - Photo with that drone: gust red 7.70, rain chance red 30, visibility yellow 10. Each has origin `purpose`.
  - For every purpose and key, `resolveLimits` is never looser than with `general`.
  - An edited gust of 5 / 6 wins over the purpose, with origin `edited`.
  - `applyDroneChange` turns an unticked changed limit into an edit with its old values, and removes any edit on a ticked one.
  - `currentIsLooser` is true when the old wind limit is 9 and the new one is 6.
  - `levelFor('kp', 9, …)` is yellow. `levelFor` with `null` is `none`.
- [ ] Implement, run `npm test -- limits`, expect PASS. Commit `feat: add drone, style and purpose limits`.

### Task 5: Return-trip check

**Files:** Create `src/core/returnTrip.ts`. Test `test/core/returnTrip.test.ts`

**Interfaces:** Consumes `windAt`, `gustAt`, `temperatureAt`, `batteryReserve`. Produces

```ts
interface DirectionResult { bearingDeg: number; status: 'ok' | 'slow' | 'no'; reason: 'wind' | 'battery' | null;
  outSeconds: number | null; backSeconds: number | null; longestDistanceM: number }
interface ReturnTrip { directions: DirectionResult[]; worst: DirectionResult; notEnoughBatteryForHeight: boolean }
groundSpeed(droneMs: number, bearingDeg: number, wind: WindAtHeight, gustMs: number): number | null
usableSeconds(drone: DroneSpec, style: Style, tempAtHeightC: number, heightM: number): number
checkReturnTrip(input: { drone: DroneSpec; style: Style; hour: HourWeather; heightM: number; distanceM: number }): ReturnTrip | null
```

`worst` is the first `no`, then `slow`, then `ok`. Ties go to the longest time back. The result is `null` when wind, gust or temperature is missing.

- [ ] Write failing tests:
  - 12 m/s drone, steady 9 m/s: 1 km downwind takes 48 s out and 333 s back, rounded, status `slow`.
  - 10 m/s drone with 10 and 11 m/s wind: `no`, reason `wind`, no negative or infinite number anywhere.
  - Wind 5, gust 7, drone 12: out 17 m/s downwind, back 5 m/s. The headwind uses the gust and the tailwind doesn't.
  - `usableSeconds` for 34 minutes, Average, 15°C, 122 m is 1010. At 1,500 m it is 321.
  - 15 minutes, Average, 15°C, 1,500 m: `notEnoughBatteryForHeight` is true and every direction is `no`, reason `battery`.
  - Cold factor at 10, 5, 0, -5, -10 and -11°C is 0.9, 0.9, 0.9, 0.8, 0.8 and 0.7.
- [ ] Implement from the spec's formulas. Run `npm test -- returnTrip`, expect PASS. Commit `feat: add return-trip check`.

### Task 6: Hour result and good windows

**Files:** Create `src/core/assess.ts`, `src/core/windows.ts`. Test `test/core/assess.test.ts`, `test/core/windows.test.ts`

**Interfaces:** Consumes Tasks 3 to 5. Produces

```ts
interface Settings { drone: DroneSpec | null; style: Style; purpose: Purpose; edits: Edits; heightM: number;
  distanceM: number; daylightOnly: boolean }                  // defaults: null, average, general, {}, 122, 500, true
interface Extras { kp: number | null; satellites: number | null; isDaylight: boolean }
interface Reason { key: LimitKey | 'returnTrip'; level: Level; value: number | null; limit: number | null }
interface Assessment { time: string; level: 'green' | 'yellow' | 'red'; reasons: Reason[];
  measures: Record<LimitKey, { value: number | null; level: Level }>; returnTrip: ReturnTrip | null; isDaylight: boolean }
interface FlyingWindow { start: string; end: string; level: 'green' | 'yellow' }
assessHour(hour: HourWeather, extras: Extras, settings: Settings): Assessment
findWindows(hours: Assessment[], daylightOnly: boolean): FlyingWindow[]
formatWindow(window: FlyingWindow, timezone: string): string
```

`reasons` holds everything that isn't green, worst first. `end` is the end of the last hour.

- [ ] Write failing tests:
  - All measures good is green with no reasons.
  - Gust over its red limit is red, with that value and limit in the first reason.
  - Missing visibility gives yellow overall, never green.
  - Kp 9 alone gives yellow.
  - One `no` direction gives yellow. Eight give red. No drone picked skips the check and can be green.
  - Three green daylight hours from 13:00Z make one window ending 16:00Z. Night hours split windows when `daylightOnly` is true.
  - Yellow windows appear only when the next seven days have no green one.
  - `formatWindow` for 2027-01-02T17:00Z to 21:00Z in `America/Vancouver` is `Sat 9:00 to 13:00`, whatever the phone's time zone.
- [ ] Implement, run `npm test -- assess windows`, expect PASS. Commit `feat: add flying result and good windows`.

### Task 7: Fog and lens moisture

**Files:** Create `src/core/moisture.ts`. Test `test/core/moisture.test.ts`

**Interfaces:** Produces `fogRisk(hour: HourWeather): 'none' | 'possible' | 'likely'`, `lensWarning(keptAt: 'outside' | 'indoors' | 'car', tempC: number, dewPointC: number): { fogsOutside: boolean; fogsIndoors: boolean }`

- [ ] Write failing tests:
  - Air 10, dew point 8.5, wind 2 m/s is `possible`. With visibility 0.5 km it is `likely`. With wind 4 m/s it is `none`. Missing dew point is `none`.
  - Car (18°C) with dew point 20 fogs outside. Indoors (21°C) with dew point 20 doesn't. Outside never does.
  - `fogsIndoors` is true at 4°C and false at 5°C.
- [ ] Implement, run `npm test -- moisture`, expect PASS. Commit `feat: add fog and lens moisture checks`.

### Task 8: Weather and place search

**Files:** Create `src/data/openMeteo.ts`, `src/data/placeSearch.ts`, `src/data/http.ts`. Test `test/data/openMeteo.test.ts`, `test/data/placeSearch.test.ts`, fixtures

**Interfaces:** Produces

```ts
interface Place { id: string; name: string; latitude: number; longitude: number }
fetchForecast(place: Place, fetcher?: typeof fetch): Promise<Forecast>
parseForecast(placeId: string, json: unknown, fetchedAt: string): Forecast
searchPlaces(text: string, fetcher?: typeof fetch): Promise<Place[]>
class SourceError extends Error { kind: 'offline' | 'limit' | 'badData' | 'server' }
```

Request 14 days, `wind_speed_unit=ms`, `timeformat=unixtime`, `timezone=auto`. Hourly: `temperature_2m`, `dew_point_2m`, `precipitation_probability`, `precipitation`, `cloud_cover`, `visibility`, `wind_gusts_10m`, speed and direction at 10, 80 and 120 m, and speed, direction and geopotential height at 1000, 975, 950, 925, 900, 875, 850, 825, 800, 775, 750, 700, 650, 600, 550, 500 and 400 hPa. Round coordinates to three decimals. Time out after 15 seconds.

- [ ] Save real responses for Ottawa and Calgary as fixtures, trimmed to three days.
- [ ] Write failing tests:
  - Visibility 12800 m becomes 12.8 km. Times are UTC.
  - Calgary (1049 m) has no wind entry between 121 and 149 m or below 10 m, and `windAt(…, 122)` and `windAt(…, 5000)` aren't null.
  - A null value stays null, and a wind entry with a null part is dropped.
  - A fixture covering 14 March 2027 in Toronto has 23 different hours for that local day.
  - A reply with `error: true` and "limit" in the reason throws `limit`. A reply missing `hourly` throws `badData`.
  - Search returns "Ottawa, Ontario, Canada". Text under two characters makes no request.
- [ ] Implement with zod, run `npm test -- openMeteo placeSearch`, expect PASS. Commit `feat: add weather and place search`.

### Task 9: Kp, satellites and sun

**Files:** Create `src/data/kp.ts`, `src/data/orbits.ts`, `src/core/satellites.ts`, `src/core/sun.ts`. Test one file each

**Interfaces:** Produces

```ts
fetchKp(fetcher?): Promise<KpForecast>;  kpAt(kp: KpForecast, time: string): { value: number; daily: boolean } | null
fetchOrbits(fetcher?): Promise<OrbitSet>
countSatellites(orbits: OrbitSet, latitude: number, longitude: number, elevationM: number, time: string): number | null
sunTimes(latitude, longitude, date): { dawn; sunrise; goldenMorningEnd; goldenEveningStart; sunset; dusk }   // each string | null
sunHeightDeg(latitude, longitude, time): number;  isDaylight(latitude, longitude, time): boolean
```

Kp comes from `https://services.swpc.noaa.gov/text/3-day-geomag-forecast.txt`, then `/text/27-day-outlook.txt`. Orbits come from CelesTrak `gp.php` with `GROUP=` `gps-ops`, `glo-ops`, `galileo` and `beidou`, and `FORMAT=csv`. On any non-200 answer, don't ask again for 24 hours.

- [ ] Save real responses from both sources as fixtures.
- [ ] Write failing tests:
  - Kp for a three-hour block inside the three days matches the file. Five days out returns the daily value with `daily: true`. Past 27 days is null.
  - One geostationary BeiDou satellite over Asia isn't counted for Ottawa. A satellite at 9° isn't counted and one at 11° is.
  - Orbits more than 14 days from the asked time return null.
  - Ottawa sunrise on 21 December 2026 is within two minutes of 12:39Z.
  - In Inuvik on 21 December, sunrise is null and nothing throws. In June every hour is daylight.
- [ ] Implement, run `npm test -- kp orbits satellites sun`, expect PASS. Commit `feat: add Kp, satellites and sun times`.

### Task 10: Saved data, export and import

**Files:** Create `src/data/store.ts`, `src/data/backup.ts`. Test `test/data/store.test.ts`, `test/data/backup.test.ts`

**Interfaces:** Produces

```ts
interface UnitSettings { wind: 'kmh' | 'ms' | 'mph' | 'kn'; temperature: 'c' | 'f'; distance: 'km' | 'mi'; height: 'm' | 'ft'; rain: 'mm' | 'in' }
interface SavedData { version: 1; places: Place[]; selectedPlaceId: string | null; widgetPlaceId: string | null;
  settings: Settings; units: UnitSettings; theme: 'system' | 'light' | 'dark'; keptAt: 'outside' | 'indoors' | 'car'; disclaimerAcceptedAt: string | null }
loadData(): Promise<SavedData>;  saveData(data: SavedData): Promise<void>
exportData(data: SavedData): string
readImport(text: string): { ok: true; data: SavedData } | { ok: false; reason: 'notAFile' | 'newerVersion' | 'invalid' }
```

- [ ] Write failing tests: export then import gives equal data. Version 2 is `newerVersion`. Cut-off JSON is `notAFile`. A negative height is `invalid`. A failed import leaves stored data unchanged. Damaged stored data loads defaults and keeps the damaged text under `savedData.damaged`.
- [ ] Implement with zod, run `npm test -- store backup`, expect PASS. Commit `feat: add saved data with export and import`.

### Task 11: Drone list

**Files:** Create `src/data/drones.json`, `src/data/droneList.ts`, `docs/drone-list.md`. Test `test/data/droneList.test.ts`

**Interfaces:** Produces `getDroneList()`, `refreshDroneList(fetcher?)`, `makesInOrder(list): { common: string[]; others: string[] }`, `newerNumbers(saved: DroneSpec, list): DroneSpec | null`, `customDrone(kind: 'other' | 'homemade'): DroneSpec`

- [ ] Fill in at least 20 models. Every number comes from the maker's spec page, opened while doing this task, with its link in `sourceUrl`. Leave out a model with a missing number. Record the ten "most common" makes and the reasoning in `docs/drone-list.md`.
- [ ] Write failing tests: every entry has a link, wind 5 to 20 m/s, flight time 5 to 60 minutes, and sport speed at least normal speed. Mini 4 Pro is 10.7, -10, 40, 12, 16, 34. Others are alphabetical. An older or invalid download keeps the current list. `newerNumbers` reports a change and doesn't apply it. Custom drones start at 8 m/s, 0 to 40°C, 10 m/s and 15 minutes.
- [ ] Hosted copy: the raw GitHub address of `src/data/drones.json` on `main`, checked weekly.
- [ ] Implement, run `npm test -- droneList`, expect PASS. Commit `feat: add drone list`.

### Task 12: Forecast service

**Files:** Create `src/data/forecastService.ts`, `src/data/usePlaceForecast.ts`. Test `test/data/forecastService.test.ts`

**Interfaces:** Consumes Tasks 6, 8, 9 and 10. Produces

```ts
interface PlaceForecast { assessments: Assessment[]; weather: Forecast; windows: FlyingWindow[]; ageMinutes: number;
  freshness: 'fresh' | 'old' | 'expired'; failures: ('weather' | 'kp' | 'orbits')[] }
getPlaceForecast(place: Place, saved: SavedData, options?: { force?: boolean; now?: Date }): Promise<PlaceForecast | null>
usePlaceForecast(place: Place | null): { data: PlaceForecast | null; loading: boolean; refresh(): void }
```

Refresh weather after 30 minutes, Kp after 3 hours, orbits after 24 hours. `old` is over 6 hours, `expired` over 24.

- [ ] Write failing tests: a second call at 29 minutes makes no request, and at 31 it does. Two calls at once make one request. Offline returns the saved copy with its age. A Kp failure gives Kp `none` and keeps the rest. Offline with nothing saved returns null. The place's elevation and time zone come from the forecast.
- [ ] Implement, run `npm test -- forecastService`, expect PASS. Commit `feat: add forecast service with offline copy`.

### Task 13: Now screen

**Files:** Create `src/app/(tabs)/_layout.tsx`, `src/app/(tabs)/index.tsx`, `src/ui/StatusBanner.tsx`, `MeasureTile.tsx`, `ReturnTripCard.tsx`, `HourPicker.tsx`, `DataAge.tsx`. Test `test/ui/now.test.tsx`

**Interfaces:** Consumes `usePlaceForecast`. Produces the shared components above.

- [ ] Write failing tests:
  - Red gusts show "Not now" and "Gusts 44 km/h, limit 40", and the next window.
  - `expired` shows no colour and "Forecast too old. Connect to update."
  - `old` shows its banner.
  - No drone shows "Pick your drone to check the return trip".
  - Height 200 m shows the legal note from the spec. 122 m doesn't.
  - Daily Kp is labelled "daily value". Gust at height is labelled "estimate".
- [ ] Build the screen from the spec's sketch. Tiles include golden hour, fog and lens notes, and the "Low sun" note for Mapping. The return-trip card opens the compass and always shows the three safety lines from the spec.
- [ ] Run `npm test -- now`, expect PASS. Commit `feat: add Now screen`.

### Task 14: Forecast screen

**Files:** Create `src/app/(tabs)/forecast.tsx`, `src/ui/Timeline.tsx`, `src/ui/DayTable.tsx`. Test `test/ui/forecast.test.tsx`

- [ ] Write failing tests: 14 day headings in the place's time zone. Days 8 to 14 show "Low confidence". The ten columns are in the spec's order. A missing value shows "No data". Night hours are marked. Tapping a timeline day scrolls to its table.
- [ ] Build with a virtualised list, because there are 336 rows. Run `npm test -- forecast`, expect PASS. Commit `feat: add Forecast screen`.

### Task 15: Places screen

**Files:** Create `src/app/(tabs)/places.tsx`, `src/app/add-place.tsx`, `src/ui/PinMap.tsx`. Test `test/ui/places.test.tsx`

- [ ] Write failing tests: rows are sorted by next good window, with places without one last. A row shows only name, status, window and reason. Tapping opens Now for that place. Refusing location permission still allows search. Deleting the selected place selects the next. Deleting the widget's place clears `widgetPlaceId`.
- [ ] Add by location (`expo-location`, approximate accuracy), search, or a pin on an OpenFreeMap map with its credit visible. Load at most three places at once.
- [ ] Run `npm test -- places`, expect PASS. Commit `feat: add Places screen`.

### Task 16: Settings and drone picker

**Files:** Create `src/app/(tabs)/settings.tsx`, `src/app/drone/make.tsx`, `src/app/drone/model.tsx`, `src/app/drone/review.tsx`, `src/ui/HeightInput.tsx`, `src/ui/LimitRow.tsx`. Test `test/ui/settings.test.tsx`, `test/ui/dronePicker.test.tsx`

- [ ] Write failing tests:
  - Makes list: common ten, then alphabetical, then "Another brand" and "Homemade drone". Search narrows it.
  - New users get Average, General flying and 122 m.
  - Review shows old and new values, all ticked. Unticking one and applying leaves it unchanged. A looser old limit shows a warning.
  - Each limit shows its origin, such as "from Photo and video". Reset removes a hand edit.
  - Height accepts 10 to 5,000 m, and 400 ft when the unit is feet. 6,000 is refused with a message. The info button shows the spec's text.
  - Import shows what will be replaced and changes nothing on Cancel.
- [ ] Build it. Export uses the Android share sheet, and import uses the document picker.
- [ ] Run `npm test -- settings dronePicker`, expect PASS. Commit `feat: add settings and drone picker`.

### Task 17: Widget

**Files:** Create `src/widget/StatusWidget.tsx`, `src/widget/widgetData.ts`, `src/widget/backgroundRefresh.ts`. Test `test/widget/widgetData.test.ts`

**Interfaces:** Consumes `docs/decisions/widget.md` and `getPlaceForecast`. Produces `widgetState(forecast: PlaceForecast | null, now: Date): { status: Level; title: string; reason: string; nextWindow: string; age: string }`

- [ ] Write failing tests: it picks the current hour without a new fetch. Over 24 hours old is `none` with "Open to update". No place chosen says "Choose a place in Settings".
- [ ] Build the widget the way the decision file says, and add the widget place to Settings.
- [ ] Check on Tyler's phone: add, resize, restart, flight mode. Commit `feat: add home screen widget`.

### Task 18: About, disclaimer, privacy and NAV Drone

**Files:** Create `src/app/about.tsx`, `src/app/privacy.tsx`, `src/app/disclaimer.tsx`, `src/ui/NavDroneButton.tsx`, `src/strings/credits.ts`, `docs/privacy-policy.md`. Test `test/ui/about.test.tsx`

- [ ] Confirm NAV Drone's Android package name on its Play Store page.
- [ ] Write failing tests: first start shows the disclaimer, and the app opens only after "I understand". It isn't shown again. All six credits have links. The button opens NAV Drone, or its Play Store page when missing.
- [ ] The privacy text lists each service that receives coordinates. Generate the software licence list from `package.json`.
- [ ] Run `npm test -- about`, expect PASS. Commit `feat: add About, disclaimer and privacy`.

### Task 19: Fog check and release 0.1.0

**Files:** Create `tools/fogCheck.ts`, `docs/decisions/fog.md`. Modify `README.md`, `CHANGELOG.md`

- [ ] `tools/fogCheck.ts` compares one year of Open-Meteo past forecasts with hourly airport reports for Ottawa, Halifax, St. John's, Calgary and Vancouver. It uses `fogRisk` from the app.
- [ ] Keep "Likely" only with at least 100 such hours, half with fog reported. Keep "Possible" only at one in five or better. Remove whatever fails. Record the numbers in `docs/decisions/fog.md`.
- [ ] Hand test on Tyler's phone: offline start, import and export, large text size, TalkBack on the Now screen, light and dark.
- [ ] Update the README, tag `v0.1.0`, and create a GitHub release with the APK. Commit `docs: release 0.1.0`.
