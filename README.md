# Batchlight

*A little light on every batch.*

Research prototype for checking a medicine batch against indexed official Indian drug-quality alerts (CDSCO NSQ and spurious-drug alerts). Batchlight reports what official alert records say about a batch. It never calls a medicine safe, genuine or authentic, and it is not affiliated with CDSCO or any government body.

**This is a student project.** It is not affiliated with CDSCO or any government body, and it is not medical advice.

**Status:** the lookup works on your own computer with alert PDFs you download yourself. No CDSCO files or extracted records are in this repository, and there is no public deployment.

## The problem

India's drug regulator publishes alerts for batches found not of standard quality or spurious. Batchlight is meant to let someone holding a medicine pack check its batch number against those alerts, and to say plainly what a result does and does not mean.

## Preview

![Batchlight landing page](docs/home.png)

![Design preview with synthetic records](docs/preview.png)

Every record in the preview is synthetic.

## Run the full lookup locally

1. Download a monthly CDSCO NSQ alert PDF into `backend/data/`.
2. List it in `backend/data/manifest.json` with `file`, `title`, `period` (YYYY-MM), `published_on`, `retrieved_at` and `url`.
3. Set up once: `cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`
4. Start both servers from the project root: `./run-local.sh`
5. Check a row against the PDF before it can ever count as confirmed: `cd backend && .venv/bin/python -m batchlight_api.review BATCH`

Backend tests: `cd backend && .venv/bin/python -m pytest`

Each manifest entry also takes `kind`: `nsq` (central lab quality failures) or `spurious` (suspected fakes). Both kinds must be current before a batch can be reported as having no matching alert.

Months saved from the table on CDSCO's NSQ Alerts page can be listed too, with `"format": "cdsco_web"` (central and state laboratory rows). A missing month between the oldest and newest list blocks a "no matching alert" result.

Limits: bans and recalls are not read yet, and if the newest loaded alert is old, a batch with no match is reported as records unavailable.

## Run locally

Requires Node 22.12+ and npm 11 (npm 10 hits a known peer-resolution bug with this dependency set).

```bash
npm install          # or: npx npm@11 install
npm run dev          # http://localhost:3000
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | ESLint (Next.js core-web-vitals + TypeScript rules) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit and component tests |
| `npm run check` | lint + typecheck + tests |

## Pages

- `/`: landing page and lookup. Until an API is configured, submitting the form says lookups are not connected; nothing is animated or invented.
- `/preview`: design preview of every state using **synthetic fixtures**, clearly labelled. Not indexed by search engines.

## Connecting an API later

Set `NEXT_PUBLIC_BATCHLIGHT_API_URL` (see `.env.example`), e.g. `http://localhost:8000/v1`. The client posts to `{base}/verify`.

- Contract: `src/lib/api/types.ts`, mirroring section D of the plan.
- Responses are validated at runtime (`src/lib/api/parse.ts`) and **rejected** if malformed or if they break a safety rule (for example a confirmation built on a candidate batch, an unreviewed record, or a no-match while data is stale). A rejected response shows no result.

## Structure

```
src/
  app/                    routes, global tokens, layout
    preview/              design preview (only place fixtures may be used)
  components/
    BatchlightBeam/       the torch scene; states idle | scanning | result | inconclusive
    ResultCard/           result cards for all five statuses, pending skeleton, service notices
    LookupForm/           product, batch, optional manufacturer; validation; cancel
    LookupExperience/     wires form, API client and beam
    Site/                 header and footer
  lib/
    api/                  types, client, response validation
    presentation.ts       status to card content; all safety copy lives here
    validation.ts         form rules
  fixtures/               SYNTHETIC records for preview and tests only
```

## Synthetic fixtures

`src/fixtures/synthetic.ts` holds made-up responses (batch prefix `SYN-`, no source URL, all-zero hashes, "Synthetic fixture" authority). A lint rule and a test stop any non-preview, non-test file from importing them. To remove them, delete `src/fixtures/` and `src/app/preview/`.

## Accessibility and motion

- Labelled fields with hints, inline errors linked by `aria-describedby`, focus moved to the first invalid field.
- The submit button stays focusable while a check runs; Escape or Cancel stops it.
- A polite live region announces checks and results; the illustration is `aria-hidden`.
- `prefers-reduced-motion` shows one still frame per state. The scene pauses its animation when off screen.
- On phones the form comes first and the scene is cropped tighter rather than shrunk.
