import { describe as group, expect, it } from 'vitest';
import { createJaneAltoSax, createJaneClarinet, JANE_CLARINET_BARS } from '../../src/library/jane';
import { parseProject, serializeProject } from '../../src/io/project';
import { exportMidi } from '../../src/io/midi/export';
import { Midi } from '@tonejs/midi';
import { exportMusicXML } from '../../src/io/musicxml/export';
import { importMusicXML } from '../../src/io/musicxml/import';
import { parsePitch } from '../../src/model/notation';
import { pitchLabel } from '../../src/model/pitch';
import { buildTimeline } from '../../src/model/timeline';
import { diatonicStepsFor, rewriteForInstrument, transposeFifths, transposePitch } from '../../src/model/transpose';
import { measureCount } from '../../src/model/score';
import { staffText } from '../helpers';

const label = (text: string, semitones: number) => pitchLabel(transposePitch(parsePitch(text), semitones));

group('transposing pitches', () => {
  it('moves up a perfect fifth with correct spelling', () => {
    expect(label('E4', 7)).toBe('B4');
    expect(label('F#4', 7)).toBe('C♯5');
    expect(label('G4', 7)).toBe('D5');
    expect(label('A4', 7)).toBe('E5');
    expect(label('D5', 7)).toBe('A5');
    expect(label('B4', 7)).toBe('F♯5');
    // Chromatic notes keep a sensible spelling.
    expect(label('C5', 7)).toBe('G5');
    expect(label('Bb4', 7)).toBe('F5');
  });

  it('counts diatonic steps for common intervals', () => {
    expect(diatonicStepsFor(7)).toBe(4);
    expect(diatonicStepsFor(9)).toBe(5);
    expect(diatonicStepsFor(2)).toBe(1);
    expect(diatonicStepsFor(12)).toBe(7);
  });

  it('moves the key signature around the circle of fifths', () => {
    expect(transposeFifths(2, 7)).toBe(3); // D major to A major
    expect(transposeFifths(0, 9)).toBe(3); // C to A
    expect(transposeFifths(0, 3)).toBe(-3); // C to Eb
    expect(transposeFifths(3, -3)).toBe(6); // A to F# (six sharps)
    expect(transposeFifths(3, -9)).toBe(0); // A down a major sixth to C
  });
});

group('rewriting a part for another instrument', () => {
  it('keeps the sound and changes the written part', () => {
    const clarinet = createJaneClarinet();
    const sax = createJaneAltoSax();
    expect(sax.parts[0].instrument).toBe('alto-sax');
    expect(sax.parts[0].transpose).toBe(9);
    expect(sax.keySignature.fifths).toBe(3);
    expect(sax.tempo).toBe(326);

    const a = buildTimeline(clarinet).notes.map((n) => [n.midi, n.startTick, n.durationTicks]);
    const b = buildTimeline(sax).notes.map((n) => [n.midi, n.startTick, n.durationTicks]);
    expect(b).toEqual(a);
  });

  it('writes the first bars an alto sax player would read', () => {
    const sax = createJaneAltoSax();
    const bars = staffText(sax);
    expect(bars[0]).toBe('r:q B4:q C♯5:q D5:q');
    expect(bars[1]).toBe('E5:q F♯5:q A5:q F♯5:q~');
    expect(bars[2]).toBe('F♯5:w');
  });

  it('refuses multi-part scores', () => {
    const sax = createJaneAltoSax();
    const two = { ...sax, parts: [sax.parts[0], sax.parts[0]] };
    expect(() => rewriteForInstrument(two, 'clarinet', 2)).toThrow();
  });
});

group('the Jane! transcription', () => {
  it('has a full measure on every bar', () => {
    const score = createJaneClarinet();
    expect(measureCount(score)).toBe(JANE_CLARINET_BARS.length);
    expect(score.parts[0].staves[0].measures.every((m) => m.events.length > 0)).toBe(true);
  });
});

group('transposition survives saving and exchange', () => {
  it('exports MIDI at concert pitch', () => {
    const midi = new Midi(exportMidi(createJaneAltoSax()));
    // First sounding note: written B4 for alto sax is concert D4.
    expect(midi.tracks[0].notes[0].midi).toBe(62);
    expect(midi.tracks[0].instrument.number).toBe(65);
  });

  it('round-trips through the project format', () => {
    const sax = createJaneAltoSax();
    const back = parseProject(serializeProject(sax));
    expect(back.parts[0].transpose).toBe(9);
    expect(staffText(back)).toEqual(staffText(sax));
  });

  it('round-trips through MusicXML with a <transpose> element', () => {
    const sax = createJaneAltoSax();
    const xml = exportMusicXML(sax);
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    expect(doc.querySelector('transpose chromatic')?.textContent).toBe('-9');
    expect(doc.querySelector('transpose diatonic')?.textContent).toBe('-5');
    const back = importMusicXML(xml);
    expect(back.parts[0].transpose).toBe(9);
    expect(back.keySignature.fifths).toBe(3);
  });
});
