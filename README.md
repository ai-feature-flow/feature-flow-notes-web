# Notes

A page for writing notes. It keeps them through
[feature-flow-notes-api](https://github.com/ai-feature-flow/feature-flow-notes-api).

Needs Node 22.18 or later. Clone both repositories side by side, then in this one:

```sh
npm run app               # starts the API and the page, and opens it; a few sample notes the first time
npm run app -- --empty    # starts with no notes and keeps nothing
```

Ctrl+C stops both.

## Working on it

```sh
npm ci
npm test
npm run typecheck
npm run build
npm run dev               # the page alone, for an API that is already running on port 3001
```

| File | Holds |
|---|---|
| `src/App.tsx` | The page |
| `src/api.ts` | The calls to the API |
| `src/styles.css` | The styles |
| `scripts/app.mjs` | `npm run app` |

The tests fake the API, so they need nothing running.
