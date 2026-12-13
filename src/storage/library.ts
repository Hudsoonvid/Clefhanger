/**
 * The score library: named folders of saved scores, kept in this browser's
 * localStorage next to the autosave. Nothing leaves the device. Every storage
 * access is guarded because storage can be unavailable (private mode,
 * blocked site data) or full.
 *
 * Scores are stored as the same JSON text a .clef.json file holds, so a score
 * in the library is exactly what Save project would have written.
 */
import { parseProject, serializeProject } from '../io/project';
import { newId } from '../model/ids';
import type { Score } from '../model/types';

export interface LibraryScore {
  id: string;
  name: string;
  savedAt: string;
  /** A Clefhanger project file, as text. */
  project: string;
}

export interface LibraryFolder {
  id: string;
  name: string;
  scores: LibraryScore[];
}

export interface Library {
  version: 1;
  folders: LibraryFolder[];
  /** Built-in entries already added once, so deleting one does not bring it back. */
  seeded: string[];
}

const KEY = 'clefhanger:library:v1';

export const emptyLibrary = (): Library => ({ version: 1, folders: [], seeded: [] });

function cleanName(name: string, fallback: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, 80) || fallback;
}

/** `name`, or `name 2`, `name 3` … when `taken` already has it (case-insensitive). */
export function uniqueName(name: string, taken: string[]): string {
  const used = new Set(taken.map((t) => t.toLowerCase()));
  if (!used.has(name.toLowerCase())) return name;
  for (let n = 2; ; n++) {
    const candidate = `${name} ${n}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}

// ---------------------------------------------------------------------------
// Pure operations: each returns a new Library.
// ---------------------------------------------------------------------------

export function addFolder(lib: Library, name: string): { library: Library; folder: LibraryFolder } {
  const folder: LibraryFolder = {
    id: newId(),
    name: uniqueName(cleanName(name, 'New folder'), lib.folders.map((f) => f.name)),
    scores: [],
  };
  return { library: { ...lib, folders: [...lib.folders, folder] }, folder };
}

export function renameFolder(lib: Library, folderId: string, name: string): Library {
  const others = lib.folders.filter((f) => f.id !== folderId).map((f) => f.name);
  const next = uniqueName(cleanName(name, 'New folder'), others);
  return { ...lib, folders: lib.folders.map((f) => (f.id === folderId ? { ...f, name: next } : f)) };
}

export function deleteFolder(lib: Library, folderId: string): Library {
  return { ...lib, folders: lib.folders.filter((f) => f.id !== folderId) };
}

/** Save a score into a folder under `name` (made unique within the folder). */
export function putScore(
  lib: Library,
  folderId: string,
  name: string,
  score: Score,
  now = new Date(),
): { library: Library; saved: LibraryScore } | null {
  const folder = lib.folders.find((f) => f.id === folderId);
  if (!folder) return null;
  const saved: LibraryScore = {
    id: newId(),
    name: uniqueName(cleanName(name, score.title || 'Untitled score'), folder.scores.map((s) => s.name)),
    savedAt: now.toISOString(),
    project: serializeProject(score),
  };
  return {
    library: {
      ...lib,
      folders: lib.folders.map((f) => (f.id === folderId ? { ...f, scores: [...f.scores, saved] } : f)),
    },
    saved,
  };
}

export function deleteScore(lib: Library, folderId: string, scoreId: string): Library {
  return {
    ...lib,
    folders: lib.folders.map((f) => (f.id === folderId ? { ...f, scores: f.scores.filter((s) => s.id !== scoreId) } : f)),
  };
}

/** Parse a stored score back into a Score. Throws ProjectError if the text is damaged. */
export function readScore(entry: LibraryScore): Score {
  return parseProject(entry.project);
}

/**
 * Add a built-in score the first time only. `seedId` is remembered even if
 * the user later deletes the score or the folder.
 */
export function seedOnce(
  lib: Library,
  seedId: string,
  folderName: string,
  scoreName: string,
  build: () => Score,
): Library {
  if (lib.seeded.includes(seedId)) return lib;
  let next = lib;
  let folder = next.folders.find((f) => f.name.toLowerCase() === folderName.toLowerCase());
  if (!folder) {
    const added = addFolder(next, folderName);
    next = added.library;
    folder = added.folder;
  }
  const put = putScore(next, folder.id, scoreName, build());
  return { ...(put?.library ?? next), seeded: [...next.seeded, seedId] };
}

// ---------------------------------------------------------------------------
// Persistence
// ---------------------------------------------------------------------------

export function loadLibrary(): Library {
  try {
    const text = localStorage.getItem(KEY);
    if (!text) return emptyLibrary();
    const data = JSON.parse(text) as Partial<Library>;
    if (data.version !== 1 || !Array.isArray(data.folders)) return emptyLibrary();
    const folders = data.folders
      .filter((f) => f && typeof f.id === 'string' && typeof f.name === 'string' && Array.isArray(f.scores))
      .map((f) => ({
        id: f.id,
        name: f.name,
        scores: f.scores.filter(
          (s) => s && typeof s.id === 'string' && typeof s.name === 'string' && typeof s.project === 'string',
        ),
      }));
    return { version: 1, folders, seeded: Array.isArray(data.seeded) ? data.seeded.map(String) : [] };
  } catch {
    return emptyLibrary();
  }
}

export function writeLibrary(lib: Library): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(lib));
    return true;
  } catch {
    return false;
  }
}
