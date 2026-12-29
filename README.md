# Untitled Drone App

A drone weather app for Canada, Android first. It shows when it is good to fly, and whether a drone can make it back against the wind.

Airspace checks stay in [NAV Drone](https://www.navcanada.ca/en/flight-planning/drone-flight-planning.aspx). The app links to it.

## Run it

Needs Node 22.

```
npm install
npm test
npm run typecheck
npm run lint
```

The "Build APK" workflow on GitHub makes the Android file to install on a phone. See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow.
