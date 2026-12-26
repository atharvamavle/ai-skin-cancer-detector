# DermaGuard AI web app

The React app provides visit notes, dated photo comparison, browser printing and an optional dermoscopy research panel. See the [project README](../README.md) for the screenshot, API contract, model requirements and evaluation.

From this directory, with Node.js 22 and npm installed, run

```sh
npm ci
npm run dev -- --strictPort
```

Open [Visit notes](http://127.0.0.1:8080/scan). The app holds observations in memory until the page closes, reloads or unmounts. The research panel calls [the local API](../README.md#research-api) only after a file is chosen and consent is given.

| Command | Purpose |
|---|---|
| `npm test` | Run Vitest and Testing Library tests |
| `npm run test:watch` | Rerun tests while editing |
| `npx tsc --noEmit -p tsconfig.app.json` | Check application types |
| `npm run build` | Build static assets in `dist/` |
| `npm run preview -- --host 127.0.0.1 --port 8080 --strictPort` | Serve the build after stopping the dev server |

For static hosting, configure browser routes such as `/scan` to serve `index.html`. The lab expects a loopback API on the browser's machine. Public hosting would require a separate deployment and privacy review.
