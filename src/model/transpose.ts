/**
 * Re-writing a part for another transposing instrument, e.g. taking a clarinet
 * part and writing it out for alto sax. The music still sounds the same: the
 * written pitches move and the part's `transpose` changes to match.
 */
import { getInstrument } from './instruments';
import { diatonicIndex, fromDiatonicIndex, pitchToMidi, spellMidi } from './pitch';
import type { Pitch, Score } from './types';

/** Diatonic steps spanned by 0–11 semitones (a perfect fifth is four steps, a major sixth five). */
const STEPS_FOR_SEMITONES = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];

export function diatonicStepsFor(semitones: number): number {
  const sign = semitones < 0 ? -1 : 1;
  const abs = Math.abs(semitones);
  return sign * (Math.floor(abs / 12) * 7 + STEPS_FOR_SEMITONES[abs % 12]);
}

/** Key signature (circle of fifths position) after moving the tonic up `semitones`. */
export function transposeFifths(fifths: number, semitones: number): number {
  let f = (((fifths + 7 * semitones) % 12) + 12) % 12;
  if (f > 6) f -= 12;
  return f;
}

/** Move a pitch by an interval, keeping its letter-name spelling consistent with the interval. */
export function transposePitch(p: Pitch, semitones: number): Pitch {
  const target = pitchToMidi(p) + semitones;
  const moved = fromDiatonicIndex(diatonicIndex(p) + diatonicStepsFor(semitones));
  const alter = target - pitchToMidi({ ...moved, alter: 0 });
  // A few steps of accidentals are fine; anything wilder gets a simpler spelling.
  return Math.abs(alter) <= 2 ? { ...moved, alter } : spellMidi(target, 0, semitones < 0);
}

export interface RewriteResult {
  score: Score;
  /** How far the written pitches moved, in semitones. */
  semitones: number;
}

/**
 * Write a single-part score for another instrument. `instrumentId` picks the
 * new instrument and `writtenAbove` is how far its written notes sit above
 * what sounds (9 for alto sax, 2 for B♭ clarinet, 0 for concert pitch).
 *
 * The key signature belongs to the whole score, so this only handles
 * single-part scores; it throws for anything else.
 */
export function rewriteForInstrument(score: Score, instrumentId: string, writtenAbove: number): RewriteResult {
  if (score.parts.length !== 1) throw new Error('Rewriting for another instrument needs a single-part score.');
  const { transpose: oldTranspose, ...part } = score.parts[0];
  const def = getInstrument(instrumentId);
  const semitones = writtenAbove - (oldTranspose ?? 0);
  const move = (p: Pitch) => transposePitch(p, semitones);
  return {
    semitones,
    score: {
      ...score,
      keySignature: { fifths: transposeFifths(score.keySignature.fifths, semitones) },
      parts: [
        {
          ...part,
          name: def.name,
          abbreviation: def.abbreviation,
          instrument: def.id,
          ...(writtenAbove ? { transpose: writtenAbove } : {}),
          staves: part.staves.map((staff) => ({
            ...staff,
            measures: staff.measures.map((m) => ({
              ...m,
              events: m.events.map((e) => (e.kind === 'note' ? { ...e, pitches: e.pitches.map(move) } : e)),
            })),
          })),
        },
      ],
    },
  };
}

/** Written-above-concert semitones for instruments Clefhanger can rewrite parts for. */
export const WRITTEN_ABOVE_CONCERT: Record<string, number> = {
  'alto-sax': 9,
  clarinet: 2,
  trumpet: 2,
  horn: 7,
};
