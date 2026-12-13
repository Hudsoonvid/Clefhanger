import { beforeEach, describe as group, expect, it } from 'vitest';
import { createJaneAltoSax } from '../../src/library/jane';
import { createScore } from '../../src/model/score';
import {
  addFolder,
  deleteFolder,
  deleteScore,
  emptyLibrary,
  loadLibrary,
  putScore,
  readScore,
  renameFolder,
  seedOnce,
  uniqueName,
  writeLibrary,
} from '../../src/storage/library';
import { staffText } from '../helpers';

beforeEach(() => localStorage.clear());

group('library folders', () => {
  it('adds, renames and deletes folders with unique names', () => {
    let lib = emptyLibrary();
    const a = addFolder(lib, 'Band');
    lib = addFolder(a.library, 'band').library;
    expect(lib.folders.map((f) => f.name)).toEqual(['Band', 'band 2']);
    lib = renameFolder(lib, a.folder.id, '  Jazz   band ');
    expect(lib.folders[0].name).toBe('Jazz band');
    lib = deleteFolder(lib, a.folder.id);
    expect(lib.folders.map((f) => f.name)).toEqual(['band 2']);
  });

  it('names clashes 2, 3 and so on', () => {
    expect(uniqueName('x', ['x', 'X 2'])).toBe('x 3');
    expect(uniqueName('y', ['x'])).toBe('y');
  });
});

group('saving scores into folders', () => {
  it('stores a score and reads it back unchanged', () => {
    const { library, folder } = addFolder(emptyLibrary(), 'Songs');
    const sax = createJaneAltoSax();
    const put = putScore(library, folder.id, 'Jane', sax)!;
    const back = readScore(put.library.folders[0].scores[0]);
    expect(back.parts[0].transpose).toBe(9);
    expect(staffText(back)).toEqual(staffText(sax));
  });

  it('keeps saved copies apart and can delete one', () => {
    const { library, folder } = addFolder(emptyLibrary(), 'Songs');
    const score = createScore({ title: 'Tune' });
    const one = putScore(library, folder.id, 'Tune', score)!;
    const two = putScore(one.library, folder.id, 'Tune', score)!;
    expect(two.library.folders[0].scores.map((s) => s.name)).toEqual(['Tune', 'Tune 2']);
    const left = deleteScore(two.library, folder.id, one.saved.id);
    expect(left.folders[0].scores.map((s) => s.name)).toEqual(['Tune 2']);
  });

  it('returns null for a missing folder', () => {
    expect(putScore(emptyLibrary(), 'nope', 'x', createScore())).toBeNull();
  });
});

group('seeding and persistence', () => {
  it('adds the built-in score once, even after it is deleted', () => {
    let lib = seedOnce(emptyLibrary(), 'jane', 'Sheet music videos', 'Jane! (alto sax)', createJaneAltoSax);
    expect(lib.folders[0].name).toBe('Sheet music videos');
    expect(lib.folders[0].scores).toHaveLength(1);
    lib = deleteScore(lib, lib.folders[0].id, lib.folders[0].scores[0].id);
    const again = seedOnce(lib, 'jane', 'Sheet music videos', 'Jane! (alto sax)', createJaneAltoSax);
    expect(again.folders[0].scores).toHaveLength(0);
  });

  it('survives a round trip through localStorage', () => {
    const lib = seedOnce(emptyLibrary(), 'jane', 'Sheet music videos', 'Jane! (alto sax)', createJaneAltoSax);
    expect(writeLibrary(lib)).toBe(true);
    const back = loadLibrary();
    expect(back.seeded).toEqual(['jane']);
    expect(readScore(back.folders[0].scores[0]).title).toBe('Jane! (alto sax)');
  });

  it('treats damaged storage as an empty library', () => {
    localStorage.setItem('clefhanger:library:v1', '{nope');
    expect(loadLibrary()).toEqual(emptyLibrary());
  });
});
