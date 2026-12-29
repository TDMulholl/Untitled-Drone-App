# Untitled Drone App

A drone weather app for Canada, Android first. It shows when it is good to fly, and whether a drone can make it back against the wind.

Airspace checks stay in [NAV Drone](https://www.navcanada.ca/en/flight-planning/drone-flight-planning.aspx). The app links to it.

## What it does

- Colours each hour green, yellow or red from the limits of the pilot's own drone, and says why.
- Lists the next good windows for up to 14 days, for several places.
- Checks that the drone can get back against the wind, in eight directions.
- Shows one place in a home screen widget.
- Works offline with the last forecast. There are no accounts, ads or tracking. See the [privacy policy](docs/privacy-policy.md).

Weather comes from [Open-Meteo](https://open-meteo.com/), Kp from [NOAA](https://www.swpc.noaa.gov/) and satellite orbits from [CelesTrak](https://celestrak.org/). Open-Meteo's free service is for apps without ads or subscriptions, so a paid version needs its paid plan.

## Run it

Needs Node 22.

```
npm install
npm test
npm run typecheck
npm run lint
```

The "Build APK" workflow on GitHub makes the Android file to install on a phone. See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow.

Run `npm run licences` after adding a package. The choices behind the [widget](docs/decisions/widget.md), [fog note](docs/decisions/fog.md) and [drone list](docs/drone-list.md) are written down in `docs`.
