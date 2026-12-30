# Steps of 15 minutes on Preflight

**Decision:** Preflight moves in steps of 15 minutes. Steps of 5 or 10 minutes were considered and not chosen, because no forecast is that fine.

- Real 15-minute values come from the American HRRR model through Open-Meteo (`models=ncep_hrrr_conus_15min`): temperature, visibility, gusts, rain amount and the wind up to 80 m. It runs about 16 hours ahead.
- It is asked for by name, in a second small request. Open-Meteo's normal answer fills gaps with values between the hours and doesn't say where. By name, the values just end, so the app always knows what is real.
- The hours near now come from the same model. On 30 December 2026, the values at full hours were the same in both answers for the four places compared (Ottawa, Halifax, Winnipeg and Quebec City).
- Everywhere else, and later than 16 hours, the app works out values between two hours: temperature, visibility, cloud and wind move evenly from one to the other. Gusts and rain stay as they are for the whole hour, which is the careful choice. The popups say which values are estimates.
- Chance of rain, cloud, wind above 80 m and the kind of weather (snow, freezing rain, storms) are only known by the hour.
- A quarter can have another result than its hour. "Next good" and "Good until" keep using full hours.

Checked on 30 December 2026: Vancouver, Winnipeg, Toronto, Ottawa, Quebec City and Halifax have real 15-minute values. Edmonton and St. John's don't.

Open-Meteo says that HRRR will be replaced by RRFS. When that happens, the app falls back to estimates without an error, and `QUARTER_MODEL` in `src/data/openMeteo.ts` needs the new name (`ncep_rrfs_conus_15min` already works).
