import { letterHeight, spaceBelow } from './letterSpace';
import { TEXT } from './textSizes';

interface CardSize {
  isShort: boolean; // a short screen, where the page has no room for a higher card
  fontScale: number;
  result: { fontSize: number; lineHeight: number };
  hasExtraLine: boolean; // a message between the result and the button
  hasAgeLine: boolean; // the age has its own line
}

// Sizes in points. `edge` is the space from the place to the top of the card, and from the button to the bottom.
// `gap` is the space above and below the letters of the result.
const NORMAL = { edge: 5, topRow: 40, gap: 26, button: 32 };
const SHORT = { edge: 2, topRow: 36, gap: 14, button: 27 };
const PLACE = 34;
const BORDERS = 3; // above and below the text of a button together
const BUTTON_PADDING = 4;

// Works out where everything on the main card goes, so the height is the same for every result and message.
export function cardSpacing({ isShort, fontScale, result, hasExtraLine, hasAgeLine }: CardSize) {
  const sizes = isShort ? SHORT : NORMAL;
  const place = Math.max(PLACE, TEXT.body.lineHeight * fontScale + BORDERS);
  const button = Math.max(sizes.button, TEXT.note.lineHeight * fontScale + BORDERS + BUTTON_PADDING);
  const topRow = Math.max(sizes.topRow, place);
  const gap = sizes.gap * Math.max(1, fontScale);
  const extraLetters = letterHeight(TEXT.small.fontSize) * fontScale;
  // A short card has no room for an extra line below the result, so the result moves up a little.
  const aboveLetters = hasExtraLine && isShort ? (2 * gap - extraLetters) / 3 : gap;
  const underResult = gap - spaceBelow(result) * fontScale;
  return {
    place, button, topRow, aboveLetters,
    paddingTop: sizes.edge - (topRow - place) / 2,
    paddingBottom: sizes.edge,
    underResult, // from the line of the result to the button
    messageRoom: underResult + button, // for a message without a button
    aroundExtraLine: (2 * gap - aboveLetters - extraLetters) / 2,
    height: 2 * sizes.edge + place + 2 * gap + letterHeight(result.fontSize) * fontScale + button
      + (hasAgeLine ? TEXT.small.lineHeight * fontScale : 0),
  };
}
