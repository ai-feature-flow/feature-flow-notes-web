import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "../src/App.tsx";
import type { Note } from "../src/api.ts";

/** The notes the fake API holds, newest first, whether it can be reached, and whether it can save. */
let notes: Note[];
let reachable: boolean;
let writable: boolean;

const note = (id: number, text: string): Note => ({ id, text, done: false, created_at: "2026-01-01T09:00:00.000Z" });

beforeEach(() => {
  notes = [];
  reachable = true;
  writable = true;
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (!reachable) return new Response("", { status: 502 });
    if (url === "/api/notes" && init === undefined) return Response.json(notes);
    if (url === "/api/notes" && init?.method === "POST") {
      const added = note(notes.length + 1, JSON.parse(init.body as string).text);
      notes = [added, ...notes];
      return Response.json(added, { status: 201 });
    }
    const marked = /^\/api\/notes\/(\d+)\/done$/.exec(url);
    if (marked && init?.method === "PUT") {
      if (!writable) return new Response("", { status: 500 });
      const id = Number(marked[1]);
      const { done } = JSON.parse(init.body as string);
      notes = notes.map((n) => (n.id === id ? { ...n, done } : n));
      return Response.json(notes.find((n) => n.id === id));
    }
    return new Response("", { status: 404 });
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const listed = async () =>
  within(await screen.findByRole("list", { name: "Notes" }))
    .getAllByRole("listitem")
    .map((item) => item.querySelector("p")?.textContent);

test("the notes are listed in the API's order", async () => {
  notes = [note(2, "second"), note(1, "first")];
  render(<App />);
  expect(await listed()).toEqual(["second", "first"]);
});

test("with no notes, the page says so", async () => {
  render(<App />);
  expect(await screen.findByText(/No notes yet/)).toBeTruthy();
});

test("an added note appears at the top and the box is cleared", async () => {
  notes = [note(1, "first")];
  render(<App />);
  await listed();
  const box = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "New note" });
  await userEvent.type(box, "second");
  await userEvent.click(screen.getByRole("button", { name: "Add" }));
  await screen.findByText("second");
  expect(await listed()).toEqual(["second", "first"]);
  expect(box.value).toBe("");
});

test("a blank note cannot be added", async () => {
  render(<App />);
  const add = screen.getByRole<HTMLButtonElement>("button", { name: "Add" });
  expect(add.disabled).toBe(true);
  await userEvent.type(screen.getByRole("textbox", { name: "New note" }), "   ");
  expect(add.disabled).toBe(true);
});

test("when the API cannot be reached the page says so, and Reload tries again", async () => {
  reachable = false;
  notes = [note(1, "first")];
  render(<App />);
  expect((await screen.findByRole("alert")).textContent).toContain("could not be loaded");
  reachable = true;
  await userEvent.click(screen.getByRole("button", { name: "Reload" }));
  expect(await listed()).toEqual(["first"]);
  expect(screen.queryByRole("alert")).toBeNull();
});

test("a note that could not be saved stays in the box", async () => {
  render(<App />);
  await screen.findByText(/No notes yet/);
  reachable = false;
  const box = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "New note" });
  await userEvent.type(box, "keep me");
  await userEvent.click(screen.getByRole("button", { name: "Add" }));
  expect((await screen.findByRole("alert")).textContent).toContain("could not be saved");
  expect(box.value).toBe("keep me");
});

const checkbox = (name: string) => screen.findByRole<HTMLInputElement>("checkbox", { name });
const struck = (box: HTMLInputElement) => box.closest("li")?.classList.contains("done");

test("ticking a note marks it done, in place, and it is still done after a reload", async () => {
  notes = [note(2, "second"), note(1, "first")];
  render(<App />);
  const box = await checkbox("first");
  expect(box.checked).toBe(false);
  await userEvent.click(box);
  await waitFor(() => expect(box.checked).toBe(true));
  expect(struck(box)).toBe(true);
  expect((await checkbox("second")).checked).toBe(false);
  expect(await listed()).toEqual(["second", "first"]);
  cleanup();
  render(<App />);
  expect((await checkbox("first")).checked).toBe(true);
});

test("unticking a done note from the keyboard marks it not done", async () => {
  notes = [{ ...note(1, "first"), done: true }];
  render(<App />);
  const box = await checkbox("first");
  expect(box.checked).toBe(true);
  expect(struck(box)).toBe(true);
  await userEvent.tab();
  await userEvent.tab();
  expect(document.activeElement).toBe(box);
  await userEvent.keyboard(" ");
  await waitFor(() => expect(box.checked).toBe(false));
  expect(struck(box)).toBe(false);
  expect(notes[0]?.done).toBe(false);
});

test("when a tick cannot be saved the page says so and the note stays not done", async () => {
  notes = [note(1, "first")];
  render(<App />);
  const box = await checkbox("first");
  writable = false;
  await userEvent.click(box);
  expect((await screen.findByRole("alert")).textContent).toContain("could not be saved");
  expect(box.checked).toBe(false);
  expect(struck(box)).toBe(false);
});

test("when the API cannot be reached, unticking says so and the note stays done", async () => {
  notes = [{ ...note(1, "first"), done: true }];
  render(<App />);
  const box = await checkbox("first");
  reachable = false;
  await userEvent.click(box);
  expect((await screen.findByRole("alert")).textContent).toContain("could not be saved");
  expect(box.checked).toBe(true);
});

/** Holds back the next answer to such a request, as the API made it when asked. */
function hold(method: string, url: string) {
  const answer = globalThis.fetch;
  const asked = vi.fn();
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  vi.stubGlobal("fetch", async (requested: string, init?: RequestInit) => {
    const response = await answer(requested, init);
    if (asked.mock.calls.length === 0 && requested === url && (init?.method ?? "GET") === method) {
      asked();
      await released;
    }
    return response;
  });
  return { asked, release };
}

test("the reload after a failed tick does not undo a newer tick", async () => {
  notes = [note(2, "second"), note(1, "first")];
  render(<App />);
  const first = await checkbox("first");
  const second = await checkbox("second");
  const reload = hold("GET", "/api/notes");
  writable = false;
  await userEvent.click(first);
  await waitFor(() => expect(reload.asked).toHaveBeenCalled());
  writable = true;
  await userEvent.click(second);
  await waitFor(() => expect(second.checked).toBe(true));
  reload.release();
  expect((await screen.findByRole("alert")).textContent).toContain("could not be saved");
  expect(second.checked).toBe(true);
  expect(first.checked).toBe(false);
});

test("the reload after a failed tick does not drop a newer note", async () => {
  notes = [note(1, "first")];
  render(<App />);
  const first = await checkbox("first");
  const reload = hold("GET", "/api/notes");
  writable = false;
  await userEvent.click(first);
  await waitFor(() => expect(reload.asked).toHaveBeenCalled());
  await userEvent.type(screen.getByRole("textbox", { name: "New note" }), "second");
  await userEvent.click(screen.getByRole("button", { name: "Add" }));
  await screen.findByRole("checkbox", { name: "second" });
  reload.release();
  await screen.findByRole("alert");
  expect(await listed()).toEqual(["second", "first"]);
});

test("a failed tick is still reported after an earlier tick succeeds", async () => {
  notes = [note(2, "second"), note(1, "first")];
  render(<App />);
  const first = await checkbox("first");
  const second = await checkbox("second");
  const save = hold("PUT", "/api/notes/2/done");
  await userEvent.click(second);
  writable = false;
  await userEvent.click(first);
  await screen.findByRole("alert");
  save.release();
  await waitFor(() => expect(second.checked).toBe(true));
  expect(screen.queryByRole("alert")?.textContent ?? "").toContain("could not be saved");
});

test("a failed tick is still reported after a reload already under way", async () => {
  notes = [note(1, "first")];
  render(<App />);
  const first = await checkbox("first");
  const reload = hold("GET", "/api/notes");
  const box = screen.getByRole("textbox", { name: "New note" });
  const add = screen.getByRole<HTMLButtonElement>("button", { name: "Add" });
  await userEvent.type(box, "second");
  await userEvent.click(add);
  await waitFor(() => expect(reload.asked).toHaveBeenCalled());
  writable = false;
  await userEvent.click(first);
  await screen.findByRole("alert");
  await userEvent.type(box, "third");
  reload.release();
  await waitFor(() => expect(add.disabled).toBe(false));
  expect(screen.queryByRole("alert")?.textContent ?? "").toContain("could not be saved");
});
