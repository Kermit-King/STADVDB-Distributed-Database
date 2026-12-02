# NYC Taxi frontend

Run these commands from `frontend/` with Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Use `npm run lint` to check the source and `npm run build` to type-check and produce the static build in `dist/`.

Run `npm run dev` from `server/` with the server's `.env` to use live node health and trip operations. Vite proxies `/health` and `/api` to `http://127.0.0.1:3001` by default. Set `API_PROXY_TARGET` in the frontend environment if the local backend uses a different address. For deployment, route those paths to Fastify on the same origin or set `VITE_API_BASE_URL` to a browser-reachable backend origin at build time.

For local fixture previews, set `VITE_DATA_MODE=demo` before starting Vite. Production builds use the live API.

## Vercel teammate preview

Select the Vite framework preset and set the project root to `frontend`. Use `npm run build` and the `dist` output directory. `vercel.json` serves the app when someone opens or refreshes a route such as `/trips` or `/test-lab`.


### Test Lab

Live mode is the default. The concurrent-read case uses existing trip records. Set `VITE_TEST_LAB_SANDBOX=true` for a local Vite session only after pointing `API_PROXY_TARGET` at the Node 1 API of an isolated test cluster. Set `API_PROXY_NODE2_TARGET` and `API_PROXY_NODE3_TARGET` to the corresponding test APIs. Use the same isolated database cluster on all three API instances. Apply the recovery schema before running the fault cases.

For the outage cases, stop the target test database using your normal infrastructure controls and leave the source API running. Restore the target database before running the matching replay case in the same tab. Each successful replay checks the queued transaction and both physical copies before removing the test trip. The replay endpoint processes a batch for the source/target pair, so use a cluster reserved for testing.
