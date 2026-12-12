/**
 * "Jane!": a clarinet line from a sheet-music video, transcribed note by note
 * from the scrolling score (key of D major, 4/4, quarter = 326), then written
 * out for alto sax.
 *
 * The clip is 23 seconds long and ends part-way through bar 34, so the last
 * bar only has the notes that were on screen. Two spots are worth checking
 * against the source: the flat note in bar 15 (read as B♭4), and the end of
 * bar 34.
 *
 * Pitches here are as written for B♭ clarinet. Shorthand is described in
 * model/notation.ts.
 */
import { parseEvents } from '../model/notation';
import { createScore, normalizeScore } from '../model/score';
import { rewriteForInstrument } from '../model/transpose';
import type { Score } from '../model/types';

export const JANE_CLARINET_BARS: string[] = [
  'r:q E4:q F#4:q G4:q',
  'A4:q B4:q D5:q B4:q~',
  'B4:w',
  'r:q r:q r:q r:q',
  'E4:q F#4:q G4:q A4:q',
  'B4:q D5:q B4:h',
  'A4:q G4:h F#4:q~',
  'F#4:h. r:q',
  'E4:q F#4:q G4:q A4:q',
  'B4:q D5:q B4:h',
  'D5:q E5:h D5:q~',
  'D5:q F#4:h F#4:q',
  'F#4:q E5:h D5:q~',
  'D5:q F#4:h r:q',
  'G4:h A4:q Bb4:q',
  'G5:w',
  'r:q r:q B4:h',
  'D5:h B4:h~',
  'B4:h r:q r:q',
  'B4:q D5:h.',
  'B4:h r:q G4:q',
  'A4:h G4:h',
  'F#4:h G4:h',
  'r:q G5:h.',
  'G5:q r:q E5:q B4:q',
  'D5:h B4:h~',
  'B4:h r:q r:q',
  'r:q B4:q C5:h',
  'G5:q D5:q~ D5:q r:q',
  'r:q B4:q C5:h',
  'G5:q D5:q~ D5:q D5:q',
  'D5:q C5:h.~',
  'C5:q r:q r:q D5:q~',
  'D5:q D5:h r:q',
];

/** The part as the clarinet player reads it (written pitch, B♭ clarinet). */
export function createJaneClarinet(): Score {
  const score = createScore({
    title: 'Jane!',
    tempo: 326,
    keySignature: { fifths: 2 },
    instruments: ['clarinet'],
    measures: JANE_CLARINET_BARS.length,
  });
  const staff = score.parts[0].staves[0];
  JANE_CLARINET_BARS.forEach((text, i) => (staff.measures[i] = { ...staff.measures[i], events: parseEvents(text) }));
  score.parts[0] = { ...score.parts[0], transpose: 2 };
  return normalizeScore(score);
}

/** Alto sax is in E♭: written a major sixth above concert, a perfect fifth above the clarinet part. */
export function createJaneAltoSax(): Score {
  const { score } = rewriteForInstrument(createJaneClarinet(), 'alto-sax', 9);
  return { ...score, title: 'Jane! (alto sax)' };
}

export const SHEET_MUSIC_FOLDER = 'Sheet music videos';
