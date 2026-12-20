# Holly Hush

[![CI](https://github.com/Holly-hush/holly-hush/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Holly-hush/holly-hush/actions/workflows/ci.yml)

**Secret Santa, Sorted.** A private gift-exchange app, built on AWS for Winter Hacks 2026.

**Live site:** [holly-hush.amplify.app](https://holly-hush.amplify.app)

**Demo video:** [Watch on YouTube](https://youtu.be/jgl-kvuxMXE)

Most Secret Santa sites let the organiser see every match, and one dropout means starting over. Until the pairs open, Holly Hush keeps every match private, even from the host, and it fixes the draw when someone drops out.

A host sets a budget and the pairs who must not match, then draws the names. Each person sees only their own recipient and that person's wishlist. Until the pairs open, nobody sees the full list of matches, not even the host. Once everyone has ticked "ready" on or after the exchange day (or three days after it), the group’s members see everyone’s first names on one board.

| Dark | Light |
| :---: | :---: |
| ![Start page, dark theme](docs/screenshots/start-dark.webp) | ![Start page, light theme](docs/screenshots/start-light.webp) |

| Sign in (dark) | Create account (light) |
| :---: | :---: |
| ![Sign in, dark](docs/screenshots/signin-dark.webp) | ![Create account, light](docs/screenshots/signup-light.webp) |
| Sign in with an email and a password, or reset a forgotten one. | Sign up with an email, then confirm with a code sent by email. |

Every screenshot in this file comes from the app's demo mode, with made-up names.

**Jump to:** [Try it](#try-it-in-a-minute) · [How it works](#how-it-works) · [Screens](#screens) · [Built with](#built-with) · [Run it](#run-it) · [Status](#status) · [Team](#team) · [Decisions](#challenges-and-decisions)

## Try it in a minute

You need Node 26 (see `.nvmrc`). No account and no AWS login.

1. `npm ci`
2. `npm run dev -w frontend`
3. Open http://localhost:5173/ and choose **Try the playground** on the start page. It runs a real draw in your browser with made-up people, and nothing is sent anywhere.

To see the signed-in screens with made-up data, open http://localhost:5173/?demo=DRAWN (or `OPEN` or `LOCKED`). Add `&theme=light` for the light theme. Demo mode is for development only.

## How it works

1. **Start a group.** The host picks a budget, an exchange date and any off-limit pairs. Everyone joins with an invite code and adds a short wishlist.
2. **Draw the names.** The group goes from `OPEN` to `DRAWN`. The host sees counts only. Until anyone reveals, the host can still remove a dropout, and the draw is repaired in one version-checked write.
3. **Reveal.** Each person opens their own match. The first reveal moves the group to `LOCKED`, and from then on nobody can be removed.

Each person can also pick a winter character as their picture. The group sees it on the members list and the pairs board, and the animals are the fallback.

The app has a dark and a light theme, switched from the header.

## Screens

Every screen comes in a dark and a light theme, switched from the header. Each pair below shows one or both.

| Home (dark) | Home (light) |
| :---: | :---: |
| ![Home (dark)](docs/screenshots/home-dark.webp) | ![Home (light)](docs/screenshots/home-light.webp) |
| Open your group, start a new one, or use an invite code. | The same page in the light theme. |

| Join a group (dark) | Start a group (light) |
| :---: | :---: |
| ![Join a group (dark)](docs/screenshots/join-dark.webp) | ![Start a group (light)](docs/screenshots/start-group-light.webp) |
| Anyone with an invite code joins with a name the group will see. | The host picks the kind of group, a budget and an exchange date, and adds their own display name. |

| Group, locked (dark) | Check the draw (light) |
| :---: | :---: |
| ![Group, locked (dark)](docs/screenshots/group-locked-dark.webp) | ![Check the draw (light)](docs/screenshots/check-draw-light.webp) |
| After the first reveal the group is locked, so nobody can be removed. Each person opens their own match. | Yes or no checks only: everyone gives once and receives once, nobody draws themselves, no blocked pair is matched. It never shows who got whom. |

| Everyone’s Secret Santa (dark) | Everyone’s Secret Santa, eight pairs (light) |
| :---: | :---: |
| ![Everyone’s Secret Santa (dark)](docs/screenshots/pairs-dark.webp) | ![Everyone’s Secret Santa, eight pairs (light)](docs/screenshots/pairs-8-light.webp) |
| Opens only once everyone has ticked "ready" on or after the exchange day, or three days after it. First names, to members of that group only. | The same page for a bigger group, with a search box. Each person shows the character they picked; the animals are the fallback ornaments. |

| Playground (dark) | Write a gift note (light) |
| :---: | :---: |
| ![Playground (dark)](docs/screenshots/playground-dark.webp) | ![Write a gift note (light)](docs/screenshots/note-light.webp) |
| Try a draw in the browser with made-up people. No sign-in needed. | One of the small Playground toys: write a short note and seal it. |

## Fair and private

- **Check the draw:** everyone gives once, everyone receives once, nobody draws themselves, no blocked pair is matched. Counts and yes or no only.
- The full assignment map is never logged. The only route that returns it is the pairs route, and only once the pairs are open, with first names, to members of that group. Identity comes only from the verified token `sub`.
- Until the pairs open, the host sees repair counts only, never who has whom.

## Built with

### Architecture

```mermaid
flowchart LR
  U[Browser<br/>React + Vite on Amplify] -->|sign in / sign up| C[Cognito]
  U -->|JWT| G[API Gateway HTTP API<br/>JWT authorizer]
  G --> L[Lambda<br/>Node.js, TypeScript]
  L --> D[(DynamoDB)]
  L -. imports .-> S[shared/<br/>solver, limits, types]
  U -. imports .-> S
```

The browser never talks to the database. Every request carries a Cognito token, the authorizer checks it, and the Lambda takes the person’s identity only from the verified `sub`. The solver and every limit live in `shared/` with no AWS code, so the frontend, backend and tests all use the same rules.

### Tech stack

| Part | Technology | What it does here |
| :--- | :--- | :--- |
| Frontend | React and Vite, hosted on AWS Amplify and rebuilt from `main` | The app, in a dark and a light theme |
| Sign-in | Amazon Cognito | Sign up with an emailed code, sign in, reset a password |
| API | API Gateway HTTP API with a JWT authorizer | Only a signed-in person reaches any route |
| Logic | Node.js Lambda, TypeScript (strict) | Groups, draw, reveal, removal and repair |
| Data | DynamoDB | One conditional write per change, so versions cannot be overwritten |
| Shared code | `shared/` package | The solver and every limit, with no AWS code, used by frontend, backend and tests |
| Deploy | AWS SAM with esbuild, region ap-south-1 | One template for the whole stack |
| Checks | Vitest, fast-check, GitHub Actions | Unit, property and race tests on every pull request |

**Project layout**

```
frontend/   React + Vite app
backend/    Lambda handlers (TypeScript)
shared/     pure solver code and every limit, used by frontend, backend and tests
template.yaml   SAM template
docs/       contract.md (routes and shapes), decisions.md, status.md
```

## Run it

Needs Node 26 (see `.nvmrc`).

```
npm ci
npm test
npm run typecheck
npm run build
npm run dev -w frontend
```

For the screens without signing in, open the dev server with `?demo=OPEN`, `?demo=DRAWN` or `?demo=LOCKED`, and add `&theme=light` or `&theme=dark`. Demo mode is for development only and uses made-up data.

## Status

- **Tests:** the latest recorded results are in [docs/status.md](docs/status.md). Pull requests run the same checks in GitHub Actions.
- **Deployed:** to ap-south-1 (stack `holly-hush-dev`). The latest deploy and its live checks, with real results only, are in [docs/status.md](docs/status.md).
- Routes, shapes and errors are in [docs/contract.md](docs/contract.md); the reasons behind the design are in [docs/decisions.md](docs/decisions.md).

## Team

Two people built this, with the work split as recorded in [docs/status.md](docs/status.md):

- **doramanu**: the draw and recovery side (solver, reveal, final reveal). Both worked on the frontend.
- **Srushti-33**: the participation and cloud side (sign-in, groups, invites, AWS template) and the deploys.

## Challenges and decisions

The reasons behind each choice are in [docs/decisions.md](docs/decisions.md). The ones that shaped the app most:

- **A dropout after the draw.** Starting over would change everyone’s match. The solver repairs along the shortest alternating path instead, so only the people who must change do. A brute-force oracle checks it on small cases.
- **Nobody sees the full list before the pairs open.** Until then the data layer can only return one person’s recipient, and no call returns the whole assignment map. After everyone is ready, only the pairs route does, with first names, to members of that group. An unexpected error returns a fixed message with no detail, so a bug cannot leak a pairing.
- **Two people acting at once.** Every change is one conditional write that checks the version and the group state, so a draw built from an old list of members fails with a version conflict.
- **The first reveal locks the group.** Removing someone after a reveal would expose or invalidate a match someone has already seen.
- **One shuffle that runs in the browser too.** It uses Web Crypto with rejection sampling, so the same solver powers the Playground without signing in.
- **Honest randomness.** The shuffle uses a cryptographic source that tests can inject and seed. We make no claim of uniform randomness.
- **One set of rules.** Every limit is defined once in `shared/`, and the frontend, backend and tests all read it from there.
- **Guessable secrets.** Invite codes use an alphabet without look-alike characters, only their SHA-256 hash is stored, and joining is throttled at the gateway.

## More details

- **Group states:** `OPEN`, `DRAWN`, `LOCKED`. After any reveal, removal is refused.
- **Errors:** 401, 403, 404, 409 (stale version), 422 (no valid draw).
- **Tests:** Vitest and fast-check, including property tests for the solver.
