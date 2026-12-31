import type { TextStyle } from 'react-native';

// The only text sizes in the app, from the smallest label to the main answer.
export const TEXT = {
  tiny: { fontSize: 11, lineHeight: 14 }, // days under the time bar, units in table headings
  small: { fontSize: 12, lineHeight: 16 }, // second lines and names of cards
  note: { fontSize: 14, lineHeight: 20 }, // help texts, table values, chips and small buttons
  body: { fontSize: 16, lineHeight: 22 }, // normal text and buttons
  heading: { fontSize: 18, lineHeight: 21 }, // card titles and measured values
  title: { fontSize: 22, lineHeight: 27 }, // popup titles
  slimResult: { fontSize: 28, lineHeight: 34 }, // the main answer on narrow phones
  result: { fontSize: 32, lineHeight: 38 }, // the main answer
} as const satisfies Record<string, TextStyle>;
