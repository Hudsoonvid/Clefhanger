import { useEffect, useRef, useState } from 'react';
import { loadDocument, setStatus, useEditor } from '../../editor/store';
import { playback } from '../../playback/engine';
import {
  addFolder,
  deleteFolder,
  deleteScore,
  loadLibrary,
  putScore,
  readScore,
  renameFolder,
  writeLibrary,
  type Library,
} from '../../storage/library';
import { CloseIcon, PlusIcon, TrashIcon } from '../icons';

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function LibraryDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [library, setLibrary] = useState<Library>(() => loadLibrary());
  const [folderId, setFolderId] = useState<string | null>(null);
  const [saveName, setSaveName] = useState('');
  const title = useEditor((s) => s.score.title);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Re-read storage each time the dialog opens, and default the save name to the score title.
  useEffect(() => {
    if (!open) return;
    const lib = loadLibrary();
    setLibrary(lib);
    setFolderId((current) => (lib.folders.some((f) => f.id === current) ? current : (lib.folders[0]?.id ?? null)));
    setSaveName(useEditor.getState().score.title);
  }, [open]);

  const folder = library.folders.find((f) => f.id === folderId) ?? null;

  const apply = (next: Library, message?: string) => {
    if (!writeLibrary(next)) {
      setStatus('Could not write to browser storage, so the library was not saved.', 'error');
      return false;
    }
    setLibrary(next);
    if (message) setStatus(message);
    return true;
  };

  const onNewFolder = () => {
    const name = prompt('Folder name', 'New folder');
    if (name === null) return;
    const { library: next, folder: added } = addFolder(library, name);
    if (apply(next)) setFolderId(added.id);
  };

  const onRename = () => {
    if (!folder) return;
    const name = prompt('Rename folder', folder.name);
    if (name !== null) apply(renameFolder(library, folder.id, name));
  };

  const onDeleteFolder = () => {
    if (!folder) return;
    const count = folder.scores.length;
    const detail = count ? ` and its ${count} score${count === 1 ? '' : 's'}` : '';
    if (!confirm(`Delete the folder "${folder.name}"${detail}?`)) return;
    const next = deleteFolder(library, folder.id);
    if (apply(next)) setFolderId(next.folders[0]?.id ?? null);
  };

  const onSave = () => {
    if (!folder) return;
    const result = putScore(library, folder.id, saveName, useEditor.getState().score);
    if (result && apply(result.library, `Saved "${result.saved.name}" to ${folder.name}`)) setSaveName(result.saved.name);
  };

  const onOpenScore = (scoreId: string) => {
    const entry = folder?.scores.find((s) => s.id === scoreId);
    if (!entry) return;
    if (!confirm(`Open "${entry.name}"? The current score will be replaced, so save it first if you want to keep it.`)) return;
    try {
      const score = readScore(entry);
      playback.stop();
      useEditor.setState({ playback: 'stopped', playingIds: [] });
      loadDocument(score);
      setStatus(`Opened ${entry.name}`);
      onClose();
    } catch (err) {
      setStatus((err as Error).message, 'error');
    }
  };

  const onDeleteScore = (scoreId: string) => {
    const entry = folder?.scores.find((s) => s.id === scoreId);
    if (!folder || !entry || !confirm(`Delete "${entry.name}" from ${folder.name}?`)) return;
    apply(deleteScore(library, folder.id, scoreId));
  };

  return (
    <dialog
      ref={ref}
      className="dialog library-dialog"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="library-title"
    >
      <header className="dialog-header">
        <h2 id="library-title">Library</h2>
        <button type="button" className="bar-button" onClick={onClose} aria-label="Close library">
          <CloseIcon />
        </button>
      </header>
      <p className="dialog-intro">Folders of scores, stored in this browser only.</p>

      <div className="library-body">
        <nav className="library-folders" aria-label="Folders">
          <ul>
            {library.folders.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  className={`library-folder${f.id === folderId ? ' is-active' : ''}`}
                  aria-current={f.id === folderId}
                  onClick={() => setFolderId(f.id)}
                >
                  <span>{f.name}</span>
                  <span className="library-count">{f.scores.length}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="library-new" onClick={onNewFolder}>
            <PlusIcon /> New folder
          </button>
        </nav>

        <section className="library-scores" aria-label={folder ? `Scores in ${folder.name}` : 'Scores'}>
          {!folder ? (
            <p className="library-empty">Make a folder to start saving scores.</p>
          ) : (
            <>
              <div className="library-folder-actions">
                <strong>{folder.name}</strong>
                <span className="bar-spacer" />
                <button type="button" className="library-link" onClick={onRename}>
                  Rename
                </button>
                <button type="button" className="library-link is-danger" onClick={onDeleteFolder}>
                  Delete folder
                </button>
              </div>
              {folder.scores.length === 0 ? (
                <p className="library-empty">Nothing here yet.</p>
              ) : (
                <ul className="library-list">
                  {folder.scores.map((s) => (
                    <li key={s.id} className="library-row">
                      <button type="button" className="library-open" onClick={() => onOpenScore(s.id)}>
                        <span className="library-name">{s.name}</span>
                        <span className="library-date">{formatDate(s.savedAt)}</span>
                      </button>
                      <button
                        type="button"
                        className="bar-button"
                        onClick={() => onDeleteScore(s.id)}
                        aria-label={`Delete ${s.name}`}
                        title="Delete"
                      >
                        <TrashIcon />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <form
                className="library-save"
                onSubmit={(e) => {
                  e.preventDefault();
                  onSave();
                }}
              >
                <input
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder={title || 'Score name'}
                  aria-label="Name for the current score"
                />
                <button type="submit" className="library-primary">
                  Save current score here
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </dialog>
  );
}
