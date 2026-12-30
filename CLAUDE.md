# Rules and gotchas

Start with [CONTRIBUTING.md](CONTRIBUTING.md) (workflow and code style) and [docs/components.md](docs/components.md) (screen parts and design rules). This file has only what those leave out.

## Rules

- Never leave out, change or skip part of a request without the owner's approval first.
- Read the matching file in `docs/decisions` before changing alerts, radar, fog, storms, temperature, time steps or widgets. The alert and radar licence ends when one of its rules is broken.
- Official alert texts are shown word for word, and alerts and radar never change the result.
- Preflight has to fit without scrolling at 360x640, 400x820, 412x915 and on a tablet, in light and dark mode. Only a weather alert at 360x640 may scroll a little.
- Shared reports always use the standard result colours, also in Colourblind mode.
- Don't add clutter. Say each thing once on a screen, and leave the details to its popup.
- Save new plans and specs in the project files, not in this repository.

## Gotchas

- Open-Meteo gives rain, chance of rain, gusts and the weather code for the hour that ends at the timestamp. `parseForecast` shifts them, so don't shift them again.
- Open-Meteo's free service is for non-commercial use only. Its place search finds nothing for Canadian postal codes, though US ZIP codes work.
- `satellite.js` stays at version 6. Jest can't load version 7.
- Time zone data on phones can be old. Use the forecast's `timezone`, which `trustedTimezone` in `src/core/localTime.ts` corrects, and `localTime` for the time at a place.
- Widgets can't use the icon font or `TEXT`, and need the plugins in `plugins/`. Test their layout in `test/widget`.
- The privacy text in the app must match `docs/privacy-policy.md`, and `npm run licences` has to run after adding a package. Tests fail otherwise.
- "Build APK" doesn't run for a pull request. Start it by hand on the branch, or push to a `build/` branch. It takes about 15 to 25 minutes.
- Browser previews need stand-ins for native parts, and can't show how Android draws widgets or saves and shares files. Say that these are untested until someone tries them on a phone.
