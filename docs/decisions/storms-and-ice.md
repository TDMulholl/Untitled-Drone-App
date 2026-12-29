# Freezing rain and thunderstorms

**Decision:** an hour with freezing rain or a thunderstorm in the forecast is red. The rain card names snow, ice and storms. The switch in Settings can turn the red off.

Rules, in `src/core/condition.ts`:

- Thunderstorm: a thunderstorm code (95 and up), or at least 0.5 mm of rain with storm energy (CAPE) of 250 J/kg or more.
- Freezing rain: a freezing rain code, or liquid rain at 0 °C or colder.

The energy rule is needed because the forecast gave no thunderstorm code at all in 2024 at the airports below.

One year (2024) of Open-Meteo past forecasts, compared with airport reports from NOAA's Global Hourly archive for Calgary, Edmonton, Halifax, Regina, Toronto, Vancouver and Winnipeg:

| Warning | Hours warned | Right within an hour | Reported hours that got a warning |
| --- | --- | --- | --- |
| Thunderstorm | 98 | 40% | 66 of 319 (21%) |
| Freezing rain | 66 | 33% | 27 of 212 (13%) |

## What it means

- Most storms and most freezing rain are **missed**. The rain popup says so.
- Every warned storm hour was already over the default rain limits, so this note mostly gives the reason. It matters more for pilots who raise or turn off the rain limits.
- ICON, GEM, GFS and ECMWF did not do better.
- Official alerts cover part of the gap. See `weather-alerts.md`.

`tools/stormCheck.ts` repeats the check.
