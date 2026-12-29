# Drone list

The app reads `src/data/drones.json`. Every number was read from the maker's own page on 28 December 2026. Raise `version` in the file with every change, so phones pick up the new copy.

| Make | Model | Wind limit, m/s | Temperature, °C | Normal speed, m/s | Top speed, m/s | Flight time, min |
| --- | --- | --- | --- | --- | --- | --- |
| DJI | [Mavic 4 Pro](https://www.dji.com/uk/mavic-4-pro/specs) | 12 | -10 to 40 | 15.0* | 25 | 51 |
| DJI | [Mini 5 Pro](https://www.dji.com/gr/mini-5-pro/specs) | 12 | -10 to 40 | 10.8* | 18 | 36 |
| DJI | [Air 3S](https://www.dji.com/air-3s/specs) | 12 | -10 to 40 | 12.6* | 21 | 45 |
| DJI | [Flip](https://www.dji.com/flip/specs) | 10.7 | -10 to 40 | 7.2* | 12 | 31 |
| DJI | [Neo](https://www.dji.com/neo/specs) | 8 | -10 to 40 | 6 | 8 | 18 |
| DJI | [Mini 4 Pro](https://www.dji.com/mini-4-pro/specs) | 10.7 | -10 to 40 | 12 | 16 | 34 |
| DJI | [Mini 3](https://www.dji.com/mini-3/specs) | 10.7 | -10 to 40 | 9.6* | 16 | 38 |
| DJI | [Mini 2 SE](https://www.dji.com/mini-2-se/specs) | 10.7 | 0 to 40 | 9.6* | 16 | 31 |
| DJI | [Air 3](https://www.dji.com/air-3/specs) | 12 | -10 to 40 | 12.6* | 21 | 46 |
| DJI | [Mavic 3 Pro](https://www.dji.com/mavic-3-pro/specs) | 12 | -10 to 40 | 12.6* | 21 | 43 |
| DJI | [Mavic 3 Classic](https://www.dji.com/mavic-3-classic/specs) | 12 | -10 to 40 | 12.6* | 21 | 46 |
| DJI | [Avata 2](https://www.dji.com/avata-2/specs) | 10.7 | -10 to 40 | 8 | 16 | 23 |
| DJI | [Avata](https://www.dji.com/support/product/avata) | 10.7 | -10 to 40 | 8 | 14 | 18 |
| DJI | [Mavic 3 Enterprise](https://enterprise.dji.com/mavic-3-enterprise/specs) | 12 | -10 to 40 | 15 | 21 | 45 |
| DJI | [Matrice 4 Series](https://enterprise.dji.com/matrice-4-series/specs) | 12 | -10 to 40 | 12.6* | 21 | 49 |
| Autel | [EVO II Pro V3](https://shop.autelrobotics.com/pages/evo-ii-pro-v3-specifications-aircraft) | 10.7 | -10 to 40 | 10 | 20 | 39 |
| Autel | [EVO Max 4T](https://shop.autelrobotics.com/pages/evo-max-4t-aircraft) | 10.7 | -20 to 50 | 15 | 23 | 42 |
| Autel | [EVO Nano Series](https://www.autelrobotics.com/productdetail/evo-nano-series-drones/) | 7.9 | 0 to 40 | 10 | 15 | 28 |
| Potensic | [Atom 2](https://www.potensic.com/atom-2-specs.html) | 10.5 | 0 to 40 | 9.6* | 16 | 32 |
| Potensic | [Atom](https://www.potensic.com/atom-specs.html) | 10.5 | 0 to 40 | 9.6* | 16 | 32 |
| Parrot | [ANAFI Ai](https://www.parrot.com/en/drones/anafi-ai/technical-documentation/technical-specifications) | 12 | -10 to 40 | 9.6* | 16 | 32 |
| Parrot | [ANAFI USA](https://www.parrot.com/en/drones/anafi-usa/technical-specifications) | 14.7 | -36 to 50 | 8.8* | 14.7 | 32 |
| Parrot | [ANAFI](https://www.parrot.com/en/drones/anafi/technical-specifications) | 13.8 | -10 to 40 | 9.0* | 15 | 25 |
| Skydio | [X10](https://www.skydio.com/x10/technical-specs) | 12.8 | -20 to 45 | 16 | 20 | 40 |

\* Estimated as 60% of the top speed, because the maker only publishes one speed. Makers that publish both give between 50% and 75% for most drones, so this is a careful guess. The app does not use the speeds and flight times for now.

## Choices made

- Where a maker gives separate wind limits for takeoff and for flight, the lower one is used.
- Limits given in km/h are converted and rounded down.
- Skydio publishes a gust limit instead of a wind limit. Its normal speed is the top speed with obstacle avoidance on.
- The Avata flight time is from the questions on its support page.

## Common makes

These come first in the app: DJI, Autel, Potensic, Parrot and Skydio. No sales figures were found, so this is a judgement call. The design asks for ten makes. Only these five had every number on the maker's own page.

## Left out

| Drone | Missing on the maker's page |
| --- | --- |
| HOVERAir (all models) | Temperature range |
| DJI FPV, Autel EVO Lite | Wind limit in m/s or km/h |
| DJI Mini 3 Pro, Air 2S, Mavic Mini, Neo 2 | The page could not be read |
