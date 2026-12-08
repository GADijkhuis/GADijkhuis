# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository layout

This repo contains a single Angular app under `gadijkhuis/` (there is no root-level `package.json`). Run all commands below from `gadijkhuis/`.

## Commands

- `npm start` (or `ng serve`) — dev server
- `npm run build` (or `ng build`) — production SSR build, output to `dist/gadijkhuis`
- `npm run watch` — development build with watch mode
- `npm test` (or `ng test`) — Karma unit tests. No `.spec.ts` files exist yet in this repo.
- `node dist/gadijkhuis/server/server.mjs` — run the built SSR server locally

## Architecture

This is a personal portfolio/CV site: standalone-components Angular 20, zoneless change detection (`provideZonelessChangeDetection`), with SSR + hydration (event replay) via `provideClientHydration`. There is a single route (`app.routes.ts`) that lazy-loads `HomePage` (`features/pages/home/home.page.ts`), which assembles the page from `features/contentblocks/*`, `features/layout/*` and `shared/components/*`.

### Content and i18n

All copy lives in `src/app/core/models/content/content.ts` as a static `Content` class with `Localized<T>` fields, where `Localized<T> = { default: T } & Record<string, T>`. There is no i18n library — this hand-rolled model is the whole system:

- `LanguageService` (`src/app/core/services/language.service.ts`) holds the current language code in a signal. It's detected in this priority order: stored `localStorage` value → the region part of `navigator.language` → `'default'`. It's SSR-safe: all `localStorage`/`navigator` access is guarded by `isPlatformBrowser(PLATFORM_ID)`, so on the server it always resolves to `'default'`.
- `ContentService.resolve(entry)` (`src/app/core/services/content.service.ts`) is the pattern components use to read localized text: it returns `entry[currentLang] ?? entry['default']`. Components should go through this service rather than reading `LanguageService` directly for content.
- To add a new UI-facing string, add a `Localized` field to `Content` (with a `default` and any translations, e.g. `nl`) rather than hardcoding text in a template.

### Projects data

`ProjectsService` (`src/app/core/services/projects.service.ts`) fetches the GitHub repos for `Content.github_username` from the public GitHub API, filters out names listed in `Content.skip_project_titles`, and prepends the hand-curated entries in `Content.projects`. This is why some project cards (e.g. private/client work) have no repo link — they're manually maintained data, not derived from GitHub.

### Project structure (`src/app`)

Same layout as the `GADijkhuis/TEMPLATE` repo:

- `core/` — app-wide singletons: `services/` (content, language, projects) and `models/` (content, links).
- `shared/` — reusable, feature-agnostic pieces: `components/` (button, tag, dropdown, language-toggle, scroll-fade, project card and skeleton, profile-button, skill-category) and `models/` (project).
- `features/` — `contentblocks/` (page sections: header, about, skills, projects, footer), `layout/` (side-content shell) and `pages/` (one folder per page, `<name>.page.ts`, lazy-loaded from `app.routes.ts`).

Rule of thumb: `features` may import `core` and `shared`; `shared` may import `core` models only; `core` never imports `features`. (`core/models/content` imports the `Project` model from `shared/models`, as in TEMPLATE.)

### Component conventions

- Each component has its own SCSS file (`styleUrl`); shared tokens/mixins live in `src/styles/` (`variables.scss`, `helpers.scss`, `base.scss`, `fonts.scss`).

### Live presentations (`features/presentation`)

Interactive workshop mode at `/presentations/:id` (beamer) and `/presentations/:id/join` (phones). Each presentation is one JSON file in `features/presentation/data/`, registered in `presentations.registry.ts`. Realtime goes through Ably; the presenter's browser is the source of truth (`PresenterSessionService`) and phones render from its published state snapshot. The feature is two pages, three services and one model file, with the markup inline in the pages.

- Channels: `pres:{id}:state` (presenter → all) and `pres:{id}:in` (phones → presenter). Ably account is on **MAU pricing**: use `@ably/pubsub-device` (`createClient`), never the `ably` package, and every device connection needs a `clientId` (the server puts it in the token).
- **The Ably keys never reach the browser.** Two server endpoints hand out short-lived Ably JWTs (`src/server/token-handlers.ts`, signed with `node:crypto` in `ably-jwt.ts`): `POST /api/audience-token {clientId}` (open; token can subscribe `pres:*:state`, publish `pres:*:in`) and `POST /api/presenter-token {code}` (needs a valid authenticator code; token can publish `pres:*:state`, subscribe `pres:*:in`). The sender of a message is its Ably `clientId`, which the token fixes, so phones cannot forge it. `/api/audience-token` refuses the reserved id `presenter`. A phone's clientId is its identity: never put it in anything broadcast on the state channel (if scoring ever returns, publish it under a separate random tag, not under the clientId).
- Three env vars, read by server code only: `ABLY_AUDIENCE_KEY`, `ABLY_PRESENTER_KEY` (each key keeps its own Ably capabilities as a second line of defence) and `PRESENTER_TOTP_SECRET`. Locally they live in `gadijkhuis/.env.local` (gitignored, template in `.env.local.example`, loaded by `src/server.ts` with `process.loadEnvFile`); on Vercel they are project env vars (changes need a redeploy). Never import them from Angular code.
- The same handlers run in two places: `api/*.ts` (Vercel Functions in production) and Express routes in `src/server.ts` (`ng serve` and self-hosting via `node dist/gadijkhuis/server/server.mjs`). Self-hosting needs the three env vars, `NG_ALLOWED_HOSTS=<your domain>` (Angular's SSRF protection) and HTTPS in front; `vercel.json` headers/CSP do not apply there.
- Presenter login is a TOTP code (RFC 6238, `src/server/totp.ts`). Set up with `npm run totp:setup -- --write` (QR in the terminal, saves the secret to `.env.local`); `-- --code` prints the current code, `-- --force` rotates the secret. Add the same secret to Vercel. Rate-limit `/api/presenter-token` with a Vercel Firewall rule.
- **View mode** at `/presentations/:id/view` is the same `PresenterPage` started with `data: { view: true }`: no login, no Ably connection, no QR, no vote counts, nothing stored. It only shows the slides (arrows/space to move, R shows or hides a quiz's correct answer). It exposes every slide, including quiz answers, to anyone with the URL.
- **Content slides** have an HTML `body` (rendered via `[innerHTML]` with Angular's sanitizer left on, never `bypassSecurityTrust…`), an optional `layout` (`statement` | `split`) and styled building blocks; the allowed markup and classes are documented in `presentations.registry.ts` and styled in `pages/presenter/slide-kit.scss`. Images must be same-site files under `public/assets/images/presentations/<id>/` (the CSP is `img-src 'self' data:`). The slide area is re-created with `@for … track slide.id` so it fades in on slide change only (not on vote updates).
- **Content consistency**: the same kind of text always uses the same block (statement, story, cols, cards, ol/ul, blockquote, stat; `<strong>` for labels and the closing question, one `<mark>` for the takeaway). The rules table is in the comment of `presentations.registry.ts`; a body is never bare text.
- **Speaker notes**: optional `notes` on any slide in the presentation JSON. The notes window (`pages/notes`, route `/presentations/:id/notes`, opened with N on the slides page) reads them from the JSON and follows the slides tab over a `BroadcastChannel` (`NOTES_CHANNEL`, validated by `parseNotesMessage`): local to the browser, **no websocket, no Ably, no network**, and it must never inject `RealtimeService`/`PresenterSessionService`. It works in live and view mode; commands from it are ignored while the presenter is logged out. `toPublicSlide` strips `notes` (and `correct`) and reduces content slides to `{ id, type }`, so phones never receive notes or slide text. Notes are public (the JSON ships to every visitor); don't put private things in them.
- `timerSeconds` is optional on a quiz or poll slide: with it a countdown runs and live voting closes by itself; without it there is no timer. View mode never shows timers.
- All `localStorage`/`sessionStorage` reads happen after hydration (`loadFromStorage()` in `afterNextRender`) so the first client render matches the prerendered HTML. `qrcode` is CommonJS: the code reads `module.default ?? module` from the dynamic import.

### Privacy

The site is cookie-free and has no analytics by design. Outside live presentations, the only on-device storage is the `language` key in `localStorage` (set when the visitor uses the language toggle), and the only third-party request is the browser's call to `api.github.com` in `ProjectsService`. During a live presentation, phones also store `pres:{id}:me` (nickname, random id, votes), the presenter's device stores `pres:{id}:host` in `localStorage` and a login token `pres:token` in `sessionStorage`, the browser requests tokens from this site's `/api/*` endpoints, and it connects to Ably (message storage off, everything deleted when the presenter ends the session). The `/privacy` page (`features/pages/privacy`, copy in `Content.privacy_*`, EN + NL) discloses all of this, plus Vercel hosting. Any new third-party request, storage key, cookie or tracker must be added to that copy. `vercel.json` sets security headers including a CSP whose `connect-src` must be updated for any new external endpoint. External links use `rel="noopener noreferrer"`.

### Deployment

`vercel.json` sets `outputDirectory` to `dist/gadijkhuis/browser`, so Vercel serves the static browser build; the token endpoints in `api/` are deployed next to it as Vercel Functions. The SSR entry points (`src/server.ts`, `src/main.server.ts`) exist for running the app with Node (`serve:ssr:gadijkhuis` script) but are not what the Vercel deployment targets.
