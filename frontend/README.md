# NYC Taxi frontend

Run these commands from `frontend/` with Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Use `npm run lint` to check the source and `npm run build` to type-check and produce the static build in `dist/`.

Run `npm run dev` from `server/` with the server's `.env` to use live node health and trip operations. Vite proxies `/health` and `/api` to `http://127.0.0.1:3001` by default. Set `API_PROXY_TARGET` in the frontend environment if the local backend uses a different address. For deployment, route those paths to Fastify on the same origin or set `VITE_API_BASE_URL` to a browser-reachable backend origin at build time.

Trips uses exact ID lookup because the API currently exposes individual records. Set `VITE_DATA_MODE=demo` before starting Vite to use the fixture-based Trips and topology. The Overview aggregates and the experiment pages use demo data until the backend exposes their telemetry.

## Vercel teammate preview

Select the Vite framework preset and set the project root to `frontend`. Use `npm run build` and the `dist` output directory. Set `VITE_DATA_MODE=demo` in the Vercel environment for the deployment you plan to share, then deploy or redeploy so the setting is included in the build. The demo runs from fixtures in the browser. `vercel.json` serves the app when someone opens or refreshes a route such as `/trips` or `/test-lab`.
