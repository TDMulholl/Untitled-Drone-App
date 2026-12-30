# Rain radar from Environment Canada

**Decision:** the rain popups open a page with radar images around the chosen place: the last hour as measured, and a projection of about an hour.

- Source: the radar layers of `https://geo.weather.gc.ca/geomet` (MSC GeoMet), a map service (WMS). It is free, needs no key and allows commercial use. It covers most of southern Canada and the United States.
- New images come every 6 minutes. Rain and snow are separate layers. The forecast for the hour picks which one shows first, and a button changes it.
- The projection moves the newest image along. It does not know if rain will start, grow or fade, and the page says so.
- Grey areas come from the coverage layer. Without them, a place that no radar reaches would look dry.
- The radar does not change the result on Preflight.

Checked on 29 December 2026 with live images of rain near Vancouver. The projection went 72 minutes ahead at that time.

## Rules that the app follows

The licence and the usage policy are the same as for the [weather alerts](weather-alerts.md). For the radar this also matters:

| Rule | In the app |
| --- | --- |
| "Bulk and batch retrieval of WMS tiles is prohibited" | One image for each time instead of many tiles. Opening the page loads the newest image only. The others load after Play or a touch on the time bar, 2 at a time, and are kept on the phone. |
| Only requests for data that is used, and the smaller description of a single layer | `GetCapabilities` is asked for one layer, at most every 6 minutes while the page is open. |
| Name the source and link to the licence | Under the radar and in About. |
| Contact them before 86,400 requests a day | About 28 for one full play. Check this before the Play Store release. |

The service sends some errors as text with a normal answer, so each file is checked before it is shown.
