// Starts the API and the page together, and opens the page. Ctrl+C stops both.
//
//   npm run app               notes kept in the API's data/notes.db, with a few samples the first time
//   npm run app -- --empty    starts with no notes and keeps nothing
//   npm run app -- --no-open  does not open a browser
//
// NOTES_API names the API's folder (default: feature-flow-notes-api beside this one). PORT is the API's port.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const web = dirname(dirname(fileURLToPath(import.meta.url)));
const api = resolve(process.env.NOTES_API ?? join(web, "..", "feature-flow-notes-api"));
const port = process.env.PORT ?? "3001";
const empty = process.argv.includes("--empty");

if (!existsSync(join(api, "src", "main.ts"))) {
  console.error(`The API is not at ${api}. Clone feature-flow-notes-api there, or set NOTES_API.`);
  process.exit(1);
}
for (const folder of [api, web]) {
  if (existsSync(join(folder, "node_modules"))) continue;
  console.log(`Installing packages in ${folder}`);
  if (spawnSync("npm ci --no-audit --no-fund", { cwd: folder, stdio: "inherit", shell: true }).status !== 0) process.exit(1);
}

const env = { ...process.env, PORT: port, ...(empty ? { NOTES_DB: ":memory:" } : {}) };
const children = [];
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exitCode = code;
}

function start(folder, args) {
  const child = spawn(process.execPath, args, { cwd: folder, env, stdio: "inherit" });
  child.on("exit", (code) => stop(code ?? 0));
  children.push(child);
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

start(api, ["src/main.ts", ...(empty ? [] : ["--samples"])]);

const deadline = Date.now() + 15_000;
while (!stopping) {
  const ready = await fetch(`http://127.0.0.1:${port}/health`).then((r) => r.ok, () => false);
  if (ready) break;
  if (Date.now() > deadline) {
    console.error("The API did not start within 15 seconds.");
    stop(1);
  }
  await new Promise((r) => setTimeout(r, 200));
}
if (!stopping) start(web, ["node_modules/vite/bin/vite.js", ...(process.argv.includes("--no-open") ? [] : ["--open"])]);
