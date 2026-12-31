interface Line {
  fontSize: number;
  lineHeight: number;
}

// Sizes of the letters in Roboto, the font of Android, as a part of the font size.
const TALL_LETTERS = 0.75; // from the foot of a letter to the top of a "d"
const RAISED = 0.033; // how far the middle of those letters is above the middle of the line

export const letterHeight = (fontSize: number) => fontSize * TALL_LETTERS;

// The empty part of a line above and below its letters. The tail of a "y" is not counted.
export const spaceAbove = ({ fontSize, lineHeight }: Line) => lineHeight / 2 - fontSize * (TALL_LETTERS / 2 + RAISED);
export const spaceBelow = ({ fontSize, lineHeight }: Line) => lineHeight / 2 - fontSize * (TALL_LETTERS / 2 - RAISED);

// How far something in the middle of a line has to move to be level with the letters.
export const letterShift = (fontSize: number) => -fontSize * RAISED;
