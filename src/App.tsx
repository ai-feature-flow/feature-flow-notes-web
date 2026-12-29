import { type FormEvent, useEffect, useState } from "react";
import { addNote, listNotes, type Note } from "./api.ts";

export function App() {
  const [notes, setNotes] = useState<Note[]>();
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  async function load() {
    try {
      setNotes(await listNotes());
      setError(undefined);
    } catch {
      setError("The notes could not be loaded. Is the API running?");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function add(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await addNote(text);
      setText("");
      await load();
    } catch {
      setError("The note could not be saved. Is the API running?");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main>
      <h1>Notes</h1>
      <form onSubmit={add}>
        <textarea
          aria-label="New note"
          placeholder="Write a note"
          rows={3}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit" disabled={saving || text.trim() === ""}>
          Add
        </button>
      </form>
      {error && (
        <p role="alert">
          {error}{" "}
          <button type="button" onClick={() => void load()}>
            Reload
          </button>
        </p>
      )}
      {notes?.length === 0 && <p className="empty">No notes yet. Write your first one above.</p>}
      {notes && notes.length > 0 && (
        <ul aria-label="Notes">
          {notes.map((note) => (
            <li key={note.id}>
              <p>{note.text}</p>
              <time dateTime={note.created_at}>
                {new Date(note.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
              </time>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
