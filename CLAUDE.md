# Holly Hush (Winter Hacks 2026)

Secret Santa, Sorted: a gift-exchange app. A host sets a budget and off-limit pairs, runs the draw, and can remove a dropout before any reveal. Each person sees only their own recipient and that person's wishlist.

## Read first
- `docs/status.md` (current state, next action), `docs/contract.md` (routes, shapes, errors), `docs/decisions.md`.
- Never assume progress that the repo or status file does not show.

## Hard rules
- States: OPEN, DRAWN, LOCKED. First reveal locks the group. Before reveal, removal and repair are one version-checked write. After any reveal, removal is refused.
- Never log or return the full assignment map, including to the host, except from `GET /groups/{id}/pairs` once the group's pairs are open (everyone ticked "ready" on or after the exchange day, or three days after it). That route returns first names to members of that group only, and logs still never contain pairings. Identity comes only from the verified token `sub`. Until then the host sees repair counts only.
- Shuffle with a cryptographic source (injectable, seeded in tests). No claim of uniform randomness.
- Repair uses the shortest alternating path, verified by the exhaustive oracle.
- Never commit secrets, keys, `.env` files, `.aws-sam/` or anything from `~/.aws`. Use the SSO profile, never root.
- Never invent test results or deployment status. Record real output only.
- Never show the raw DynamoDB item or log lines with pairings in the demo.
- Never put machine names, local paths, employers, personal emails, account ids or profile names in any committed file or message.

## Stack
React + Vite on Amplify, Cognito, API Gateway HTTP API with JWT authorizer, Node.js Lambda (TypeScript), DynamoDB, SAM + esbuild, Vitest + fast-check, GitHub Actions. Region ap-south-1. Node 26 (`.nvmrc`).

## Commands (PowerShell 7)
- Install: `npm.cmd ci` (or `npm.cmd install` the first time)
- Test: `npm.cmd test`
- Type check: `npm.cmd run typecheck`
- Build: `npm.cmd run build`
- Frontend: `npm.cmd run dev -w frontend`
- Deploy (the deployer only, announce first): `npm.cmd run build -w backend`, then `sam build`, then `sam deploy` (SAM's own npm install cannot resolve workspace packages, so the Lambda is bundled with esbuild first)
- AWS login: `aws sso login --profile <profile>`

## Workflow
- One branch per task, small pull requests; the other person reviews and squash-merges. No pushes to `main` after the first setup commits.
- Change `docs/contract.md` and `shared/` first when a route, key or limit changes.
- One person deploys; both run tests and live checks.
- Pull at the start of a session; push at the end, even work in progress; update `docs/status.md`.

## Conventions
- TypeScript strict. Pure solver code in `shared/` never imports the AWS SDK.
- Define each limit once in `shared/`; frontend, backend and tests read it from there.
- Explicit public response objects only. Bound every field length. Reject oversized writes.
- Errors: 401, 403, 404, 409 (stale version), 422 (no valid draw).

## Out of scope unless the core is proven
Animation, email reminders, AI gifts, post-reveal repair, and add-ons.
