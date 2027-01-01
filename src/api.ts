export interface Note {
  id: number;
  text: string;
  done: boolean;
  created_at: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, init);
  if (!response.ok) throw new Error(`the API answered ${response.status}`);
  return (await response.json()) as T;
}

export const listNotes = () => request<Note[]>("/notes");

export const addNote = (text: string) =>
  request<Note>("/notes", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
  });

export const setDone = (id: number, done: boolean) =>
  request<Note>(`/notes/${id}/done`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ done }),
  });
