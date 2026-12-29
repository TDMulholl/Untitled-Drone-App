# Drone weather app: design

> **Changed on 2026-12-28, after the first phone test:** the return-trip check and the planned distance were taken out of the first release. They may come back in a later version. The last version with the check is commit `7530653`. The parts below that describe it do not match the app.

Status: approved by Tyler on 28 December 2026, with two changes now included: flying height goes above 122 m, and Average is the default style.

Changed after phone tests: the return trip check and the lens moisture warning are out. The Now screen is called Conditions and fits one screen, with popups for details. Limits can be turned off. The "!" and "!!" marks are off unless switched on in the accessibility settings, which also have a colourblind mode.

Items marked **(proposed)** are starting values or calls made while writing. Tyler has not chosen them, and they can change.

## Intent

Recreational drone pilots need to know when it is good to fly. The app answers that from the weather, for the pilot's own drone, and explains the answer. It started as a replacement for both NAV Drone and UAV Forecast. The NAV Drone half was dropped because no free, complete source of Canadian airspace data was found, and NAV CANADA's terms bar reuse of its site.

What makes it different is the return-trip check. It estimates how far a drone can go and still get back against the wind. None of the seven rival store listings checked mention this.

## Goals

- Show at a glance if now is good to fly, and when the next good window is.
- Explain every yellow or red result in plain words.
- Warn before takeoff when the wind would make the trip back slow or impossible.
- Cost nothing to run while the app is free and has no ads.
- Be worth about US$15 a year later on (proposed price).

## Not goals

- Legal or airspace advice, no-fly zones, NOTAMs, or authorizations.
- Flight logs, certificates, registration, battery or maintenance records.
- Icing risk and smoke forecasts.
- Good-weather alerts. Not selected for now.

## What would make it a failure

- A green result that hides old, missing or sample data.
- Presets or limits that change without the pilot understanding why.
- Taking away free features later. Reviewers of UAV Forecast complain about this most.

## Approaches

| Approach | Good | Bad |
| --- | --- | --- |
| **React Native with Expo (picked by Tyler)** | One TypeScript codebase for Android, web and iPhone. The calculations are written once. | Widget tools have limits. The watch app is separate work. |
| Flutter | One Dart codebase, with the same map on all three | Web version suits apps, not search-friendly pages |
| Native Android (Kotlin) | Best widget and watch support | Web and iPhone would be built again |

## Roadmap

| Release | Contents |
| --- | --- |
| 1. First release | Everything in "First release" below. Installed directly on Tyler's phone, not in the Play Store. Free, no ads. |
| 2. Play Store launch | Simple website with the privacy policy, paid plan, two-week free trial, 12-person tester period |
| 3. Second release | Light planner, rough air estimate, forecast agreement between models, severe weather warnings |
| 4. Later | Accounts and cloud backup with password reset, full web app, rain radar, watch app, forecast track record, shareable report, French, iPhone, US testing, Spanish, 2FA |

This document covers release 1 in full. Later releases each get their own design. Two choices are made now to keep them cheap:

- All text lives in one language file, so French can be added.
- Calculations live in plain TypeScript with no phone code, so the web app can reuse them.

## First release

### Screens

1. **Now:** the overall result, the "why not?" line, the next good windows, the return-trip check and a tile for each measure. A time picker shows the same screen for any hour in the forecast. Shows the data's age.
2. **Forecast:** a timeline of 14 days coloured by hour, then one table per day. Columns are wind at flying height, gusts, temperature, rain chance, rain amount, cloud, visibility, satellites, Kp and "Good to fly?". Days 8 to 14 are marked low confidence.
3. **Places:** one line per saved place with its name, colour now, next good window and what holds it back. Sorted by next good window. Tapping a line opens the Now screen for that place.
4. **Settings:** drone, flying style, purpose, limits, flying height, units, theme, export and import.
5. **About:** version, credits, privacy policy, disclaimers and contact link.

```
 Lake Park                 Updated 12 min ago
 +------------------------------------------+
 |  NOT NOW                                 |
 |  Gusts 44 km/h, limit 40                 |
 |  Next good: Sat 9:00 to 13:00            |
 +------------------------------------------+
 Return trip: don't fly, too windy to get back
 Wind 31  Gusts 44  Temp 6  Rain 10% ...
 [ Check airspace in NAV Drone ]
```

A widget for the home screen shows the place, the colour now, the reason the next good window and the forecast's age. It follows one saved place that the pilot picks, so it needs no background location. It stores results by hour, so it can move to the next hour without the network. After 24 hours without new data it shows grey and "Open to update".

### How a result is decided

- Each measure is green, yellow or red against its limits. The overall colour is the worst one.
- A missing value is never green. The measure shows "No data" and the overall result is at best yellow.
- The return-trip check counts too. A slow return, or some directions marked "Don't fly this way", makes the result at best yellow. If all eight directions are marked that way, it is red (proposed). This applies to good windows, places and the widget as well.
- Satellites and Kp only ever make the overall result yellow, not red (proposed). Many drones fly without GPS, and both are estimates.
- Darkness doesn't change the colour. Night hours are shaded, and good windows only include daylight unless the pilot turns that off (proposed). Daylight runs from the start of morning civil twilight to the end of evening civil twilight.
- A good window is at least one hour with an overall green (proposed). Yellow windows are listed only when there are no green ones in the next seven days.

Limits before a drone is picked (proposed). Wind and gusts are at the chosen flying height, 122 m (400 ft) by default. The gust estimate is explained under "Return-trip check".

| Measure | Green | Yellow | Red |
| --- | --- | --- | --- |
| Wind | Under 20 km/h | 20 to 35 | Over 35 |
| Gusts | Under 28 km/h | 28 to 40 | Over 40 |
| Rain chance | Under 20% | 20 to 50% | Over 50% |
| Rain amount | 0 mm/h | Up to 0.2 | Over 0.2 |
| Visibility | Over 8 km | 5 to 8 km | Under 5 km |
| Temperature | 5 to 35°C | -5 to 5 or 35 to 40°C | Under -5 or over 40°C |
| Kp | Under 4 | 4 or more | Not used |
| Satellites | 12 or more | Under 12 | Not used |
| Cloud cover | Shown only | | |

The satellite number assumes an open sky, so it will rarely turn yellow. The tile says that trees and buildings reduce it.

### Drone picker

1. **Make:** the ten most common first, then the rest alphabetically. Has a search bar, "Another brand" and "Homemade drone".
2. **Model:** fills in maximum wind, lowest and highest temperature, normal and sport speed, and flight time.
3. **Flying style:** Cautious, Average (default) or Confident.
4. **Review:** a checklist shows each limit's old and new value. Only ticked limits change on Apply. An unticked limit keeps its value and is then treated as edited by hand. If it is looser than the new drone's own limit, the checklist says so in a warning.

Another brand and Homemade ask for the same numbers, prefilled with 8 m/s wind, 0 to 40°C, 10 m/s speed and 15 minutes (proposed).

The list is a JSON file in the app, filled in by hand from manufacturers' spec pages, each entry with its source link. It starts with about 20 models. The app checks a hosted copy once a week and uses it if it is newer and valid. The copy is a static file in this repository. The pilot's own drone keeps the numbers saved when it was applied. If the list changes them, the app shows a notice that opens the review checklist. It never changes limits by itself.

How the numbers become limits (proposed):

| Style | Red wind limit | Battery kept in reserve |
| --- | --- | --- |
| Cautious | 60% of the maker's limit | 40% |
| Average (default) | 75% | 30% |
| Confident | 90% | 25% |

- Yellow wind starts at 75% of the red limit.
- The red gust limit is 1.2 times the red wind limit, and never above the maker's limit. Yellow starts at 75% of it.
- Red temperature is the maker's range. Yellow is within 10°C of the low end or 5°C of the high end.

### Purpose presets

A purpose can only make limits stricter. The app calculates limits in this order:

1. General limits, or those from the drone and style.
2. The purpose tightens some of them.
3. A limit edited by hand replaces the result, until the pilot resets it.

Every limit shows where it came from, such as "Gusts 25 km/h, from Photo and video".

| Purpose | Change (proposed) |
| --- | --- |
| General flying (default) | None |
| Photo and video | Gust limits at 80%, red rain chance at 30%, yellow visibility under 10 km |
| Mapping | Wind and gust limits at 80%. Adds a "Low sun" note when the sun is under 30° high, without changing the colour, because the winter sun in Canada stays below that for months. |
| Inspection | Gust limits at 70% |
| FPV | Red rain chance at 30%, yellow visibility under 10 km |

### Return-trip check

For the chosen hour, flying height and planned distance, the app checks if the drone can go out and get home in each of eight directions. Planned distance is 500 m by default (proposed).

**Wind at height**

- The flying height can be set from 10 to 1,500 m above ground. Tyler chose this limit, because higher values add clutter and no real use. The slider moves in small steps up to 122 m, then larger ones, and the exact height can be typed.
- An info button beside the height says: "122 m (400 ft) is the usual legal limit in Canada. Flying higher normally needs special permission." The note stays visible while the height is above 122 m.
- Up to 120 m, wind is worked out between the forecast heights of 10, 80 and 120 m. Above that, it uses the pressure levels from 1000 to 500 hPa. Their height above sea level changes hour by hour, so each is converted to height above ground by subtracting the place's elevation. Levels under 150 m above ground are ignored, because they overlap the lower heights or sit underground.
- Speed and direction between two heights are worked out from the wind's east and north parts, not by averaging angles.
- If the forecast doesn't reach the chosen height, the wind shows "No data".
- Gust at height = the higher of the forecast gust at 10 m, and wind at height × gust ratio.
- Gust ratio = gust at 10 m ÷ wind at 10 m, kept between 1 and 2. It is 1 when wind at 10 m is under 3 km/h, to avoid dividing by almost zero.
- The app labels the gust at height as an estimate.

**Speed for each leg**

- Drone speed is its normal mode.
- Headwind and crosswind use the gust. Tailwind uses the average wind. A gust never makes a trip look easier.
- Ground speed = √(drone speed² − crosswind²) + tailwind, or − headwind.

**Longest distance**

- Usable time = maker's flight time × 75% for real flying × cold factor × (1 − reserve) − climb and descent time.
- Climb and descent time = 2 × flying height ÷ 4 m/s (proposed). At 122 m that is about a minute. At 1,500 m it is over 12 minutes, which rules out many drones.
- If no usable time is left, every direction shows "Don't fly this way", with "Not enough battery to reach this height".
- Cold factor: 100% above 10°C, 90% from 0 to 10°C, 80% from -10 to 0°C, 70% below that. It uses the estimated temperature at the flying height, taken as 6.5°C colder for each 1,000 m. The temperature limit uses that estimate too.
- Longest distance = usable time ÷ (1 ÷ speed out + 1 ÷ speed back).

**Result for each direction**, using the first line that applies:

| Result | When |
| --- | --- |
| Don't fly this way | Crosswind is at least the drone's speed, either leg is under 2 m/s, or the planned distance is more than the longest distance |
| Slow return | Speed back is under 4 m/s |
| OK | Anything else |

The percentages and speeds are proposed. The Now screen shows the worst direction in one line, such as "500 m downwind: 31 s out, 2 min 47 s back". Tapping it opens a compass with all eight directions and the longest distance for each. The screen always says that this is an estimate, that the drone must stay in sight, and that it is safer to fly out against the wind.

With "Another brand" or "Homemade", it uses the numbers the pilot entered. With no drone picked, the check is hidden and the app asks for one.

Check values for tests:

- Drone at 12 m/s, steady 9 m/s wind and no gusts: 1 km downwind takes 48 seconds, and coming back takes 333 seconds.
- Drone at 10 m/s with a 10 or 11 m/s headwind: "Don't fly this way", never an error or a negative distance.

### Fog and lens moisture

- **Lens moisture:** the pilot picks where the drone has been: outside, indoors (21°C) or an air-conditioned car (18°C) (proposed). If that temperature is at or below the outdoor dew point, the app warns the lens may fog and to let the drone adjust first. If it is under 5°C outside, it warns against taking the cold drone straight indoors.
- **Fog:** "Likely" when air is within 2°C of its dew point, wind at 10 m is under 10 km/h and forecast visibility is under 1 km. It is a note beside the result and does not change the colour. A weaker "Possible" note was removed after the fog test (see `docs/decisions/fog.md`).
- **Fog test before release:** compare one year of past forecasts with hourly reports from five Canadian airport stations. Keep "Likely" only if there are at least 100 such hours and half of them had fog reported. Keep "Possible" only if at least one in five did (proposed). Leave out whatever fails.

### Places

- Add a place by phone location, by name or postal code, or by dropping a pin on a map.
- The first release has no limit on saved places.
- Location permission is optional. Without it the pilot searches for a place.

### NAV Drone button

Opens the NAV Drone app if installed, otherwise its Play Store page. The app says it does not check airspace. No NAV CANADA data is copied or shown.

### Data sources

| Data | Source | Notes |
| --- | --- | --- |
| Weather | Open-Meteo forecast API | Free only while the app has no ads or subscriptions. Tested on 28 December 2026: 10, 80 and 120 m wind, gusts, visibility and dew point cover 16 days. Wind at 180 m stops after about 8 days, so it isn't used. Pressure levels from 1000 to 500 hPa cover the rest. Every hour of a 14-day forecast was checked at 32 cities and towns in every province and territory, with no gaps up to 1,500 m above ground. Mount Robson's peak also passed. Above Mount Logan's peak, only the lowest 120 m has data, and greater heights show "No data". |
| Place search | Open-Meteo geocoding | Names and postal codes, no street addresses |
| Kp | NOAA Space Weather Prediction Center | Three-day forecast, then the daily value from the 27-day outlook |
| Satellites | CelesTrak GPS, GLONASS, Galileo and BeiDou orbits (CSV) | Positions calculated on the phone, counting satellites over 10° high (proposed) |
| Sun times and height | Calculated on the phone | No service needed |
| Map for the pin | OpenFreeMap with MapLibre | Phone map only. The later web app needs MapLibre's web version. |

Fetching rules: weather is refreshed when older than 30 minutes, Kp when older than 3 hours, and orbits at most once a day. CelesTrak asks for one download per update and no retries after an error.

There is no server in the first release. The paid launch needs one small relay, because the paid weather key can't be stored in the app.

### When things go wrong

- **No signal:** show the last saved forecast with its age. Over 6 hours old, a banner says it is old. Over 24 hours old, no colour is shown.
- **A source fails:** show the rest, and mark the missing measures "No data".
- **Bad drone list download:** keep the current list.
- **Bad import file:** change nothing and say what is wrong.

### Saved data

Stored on the phone: places, drone and style, purpose, edited limits, units, theme and the last forecast for each place. Export writes everything except forecasts to one JSON file with a version number. Import shows what it will replace and asks first.

Units: wind in km/h, m/s, mph or knots; temperature in °C or °F; distance in km or miles; height in m or ft; rain in mm or inches. Defaults follow Canadian use.

### Privacy, credits and disclaimers

- No accounts, tracking or ads. Coordinates go to Open-Meteo to fetch the forecast, and map areas to OpenFreeMap. The privacy policy says so.
- Credits: Open-Meteo, NOAA, CelesTrak, OpenFreeMap, OpenMapTiles and OpenStreetMap, plus software licences.
- Disclaimer on first start and in About: results are estimates, the pilot decides, and the app does not check airspace or the law. It should be reviewed by a lawyer before the paid launch.

### Testing

- Unit tests for every calculation, written first. Include the return-trip check value, missing data, limit order, changing drones and time zones.
- Saved sample responses for each data source, so tests don't use the network.
- Hand test on Tyler's phone: widget, offline use, import and export.

### First technical check

Before building screens, make a throwaway test of the widget. Expo's Android widgets need a custom build and can't schedule their own updates, so the check is whether a background task can refresh one at least hourly, and turn it grey when its data is too old. If not, try the `react-native-android-widget` package, then a Kotlin widget inside the same app.

## Left to the builder

Navigation, storage library, map screen details, colours and icons (with text labels, so colour is never the only signal), exact wording, and background task library.

## Open items

- App name.
- Today's price of the paid Open-Meteo plan. The only figure found, US$29 a month, is from 2023.
- Which ten makes count as most common. No sales data was found, so the first list is a judgement call.
