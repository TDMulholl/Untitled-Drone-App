# Weather alerts from Environment Canada

**Decision:** Preflight shows official alerts for the chosen place, in their own words. They do not change the result.

- Source: the `weather-alerts` collection of `https://api.weather.gc.ca` (MSC GeoMet). It is free, needs no key and allows commercial use.
- The line on Preflight shows only when there is an alert. A failed check shows the warning sign, so "no alert" and "could not check" look different.
- The most serious colour comes first: red, orange, yellow, then statements without a colour. Alerts with the status `ended` stay in the data for a while and are left out.
- Checked against the live service on 29 December 2026, when it had 224 entries: 141 in force and 83 ended.
- Only the place on Preflight is checked, at most every 10 minutes while the app is open. The widget and the Places page do not check alerts.

## Rules that the app follows

From the [Data Server End-use Licence](https://eccc-msc.github.io/open-data/licence/readme_en/) (version 2.1) and the [usage policy](https://eccc-msc.github.io/open-data/usage-policy/readme_en/):

| Rule | In the app |
| --- | --- |
| Alerts must be shown without changes to their content or intent | The name and the text appear exactly as received, never cut short. English comes from the English fields, not from a translation. |
| Name the source and link to the licence | "Data Source: Environment and Climate Change Canada" with a link in the alert popup, and in About. |
| No sign of being official or endorsed, and no logos or symbols | The popup and About say that the app is not official or endorsed. |
| Name the app in each request | `User-Agent: UntitledDroneApp/<version>`. |
| No `no-cache` headers, and only requests for data that is used | None are sent. Places outside Canada are never asked for. |
| Contact them before 86,400 requests a day | Not close yet. Check this before the Play Store release. |

The licence ends when a rule is broken, so check this page before changing the alert line or its popup.
