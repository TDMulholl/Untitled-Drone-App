# Components

The shared parts of the app. Check this list before adding a new one. `test/ui/designRules.test.ts` checks the rules marked with *.

## Rules

- Text sizes come from `TEXT` in `src/ui/textSizes.ts`*. There are eight, two of them only for the main answer, and the home screen widgets have their own.
- Colours come from `useColors()` in `src/ui/theme.ts`, and result colours from `useLevelColors()`. Every colour needs a light and a dark version, and a grey one where it is blue. Maps, the white lines on the time bar and the radar's rain scale are the exceptions.
- The result colours only ever mean a result, never decoration. Pilots choose them in Settings, so never write "red" or "green" in the app or put these colours in a component. `src/core/resultColors.ts` has the themes, finds text that can be read on any of them, and refuses colours that look alike.
- Buttons are blue. They turn grey when a result is blue, as in Colourblind mode.
- Screen sizes come from `useScreenSize()` in `src/ui/screenSize.ts`*. A short screen is under 760 points high.
- Spacing starts from `SPACE` (12) in `src/ui/kit.tsx`.
- All visible text is in `src/strings/en.ts`. A time worth offering is always called a "flight window".

| Text | Size | Used for |
| --- | --- | --- |
| `tiny` | 11 | Days under the time bar, units in table headings |
| `small` | 12 | Second lines, names on tiles, badges |
| `note` | 14 | Help texts, table values, chips, small buttons |
| `body` | 16 | Normal text, warnings and buttons |
| `heading` | 18 | Card titles and measured values |
| `title` | 22 | Popup titles |
| `slimResult`, `result` | 28, 32 | The main answer, with the smaller one for narrow phones |

Shared reports are PDF pages of their own (`src/ui/report.ts`). They always use the standard result colours, because others know those, and not the text sizes above.

## Parts

| Part | Use it for | Good to know |
| --- | --- | --- |
| `Tappable` | Anything that can be tapped* | Fades when touched. Give it a role and a label for screen readers |
| `Button` | An action with words | `main` once per card, `plain` for the rest. Grey when `disabled`. `icon` goes before the label |
| `IconButton` | An action with only an icon | The label is read out by screen readers. Paler when `disabled` |
| `Choices` | Picking one of a few options | Chips, with the chosen one filled |
| `Toggle`, `SwitchRow` | On or off | `SwitchRow` adds a name and a help text |
| `Stepper` | A value that moves in steps | Minus and plus turn off at the ends |
| `Field` | Typing a value | Put the unit in `unit`, not in the label. `isTall` gives room for a few lines |
| `LinkText` | A web page | Opens outside the app |
| `Words` | All normal text | `title` and `heading` count as headings for screen readers |
| `Card`, `Page` | Boxes and scrolling pages | Cards on Settings get a coloured title with `bar`. In popups they don't |
| `Sheet` | A popup from the bottom | Closes with the back button, Close or a tap outside |
| `LevelBadge` | A result in a list | Shows words as well as colour |
| `SummaryCard` | The main answer on Preflight | One height for every result and message, so nothing below it moves. The place is as far from the top edge as the next flight window is from the bottom edge, and the letters of the result are in the middle between them. `cardSpacing.ts` and `letterSpace.ts` work this out for Roboto. The symbol is as high as the letters |
| `MeasureTile` | One measure on Preflight | The whole tile has the colour of its result |
| `TimeBar` | The coloured forecast bar | Tap to jump, drag to move |
| `OpenHourBar` | The picked hour on Forecast | Dark in light mode and light in dark mode, so it stands out from the table |
| `Planner` | The best time of each day for every place | Grey squares are days in the dark or outside the pilot's times |
| `ResultColorsCard`, `ColorEditor` | The result colours in Settings | A theme is used as soon as it is tapped |
| `ReportName` | The name for shared reports | Used in Settings and in the report popup |
| `MapPin` | The chosen place on a map | Dark on every map, because red means "do not fly" |
