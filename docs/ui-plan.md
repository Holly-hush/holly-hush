# Holly Hush: UI plan

Status: draft for review by both of us. Written 2026-12-17. The foundation (section 7, PR 1) is built and in review; everything after it is a proposal until Mana agrees. Where a choice is open it says so in section 11.

## 1. Goal

Six screens that let a group of friends run a Secret Santa from a phone: sign in, join or create a group, see the group and keep a wishlist, run the draw (host), set exclusions (host), and reveal your own match. The UI only uses the routes already in `docs/contract.md`. It adds no routes and changes no contract.

Out of scope for now (unchanged from the project rules): animation, email reminders, AI gift ideas, post-reveal repair, add-ons.

## 2. Rules the UI must keep

These come from the contract and the project's hard rules. Every screen and every review checks them.

- Identity is the signed-in user's token only. The UI never sends a user id, and never shows or stores a `sub`.
- Nobody sees anybody else's match. The only place a recipient name appears is the caller's own reveal. The host gets repair counts only (`changed`, `preserved`), never pairings.
- A recipient name or wishlist is held in memory on the reveal screen only. It is never written to local or session storage, never put in a URL, never logged.
- No `console.log` of responses, tokens or errors that carry server text. Errors are shown from our own message table (`apiMessage`), never the raw server message.
- Tokens: the id token lives in memory; the refresh token lives in session storage (gone when the tab closes). Neither is ever in a URL.
- The invite code is shown once, at creation or when the host makes a new one. A shared link carries the code after the `#`, so the browser never sends it to a server, and the page removes it from the address bar once read.
- Limits come from `@holly-hush/shared` (`LIMITS`), not from copies in the UI.
- Nothing from the real deployment is committed: no account ids, no profile names, no personal emails, no local paths. Deployment values live in `frontend/.env.local`, which Git ignores; `frontend/.env.example` shows the shape.
- The demo never shows a raw response or a raw database item.

## 3. What the app can and cannot do (from the contract)

- **No "list my groups" route.** After create or join the app remembers the `groupId` on this device (one key in local storage). A new device or cleared storage means the person needs the invite again. Say so in the UI where it matters; do not hide it.
- **Version.** Host actions send `expectedVersion`. A stale value returns `409 VERSION_CONFLICT` and writes nothing: reload the group and ask the host to try again. Join, removal, exclusions, draw and the first reveal bump the version; wishlist edits and later reveals do not.
- **States.** `OPEN` (join, wishlists, exclusions, draw), `DRAWN` (reveal, remove with repair), `LOCKED` (reveal again; removal refused). No way back.
- **Wishlists freeze at the draw.** Editing is refused after it (`WRONG_STATE`).
- **Join is throttled** (about 2 a second, burst 5). The UI must show a friendly "wait a moment" for a 429 and must not retry in a loop.
- **No live push.** The group page refreshes by polling and when the tab regains focus.
- **Any 401 means "not signed in"**, whatever the body says (the gateway's body is not our error shape).

## 4. The six screens

Route names are hash routes (`#/...`), so no server rewrite is needed on hosting.

### Screen 1: Sign in, create account, confirm email (built in PR 1)
- Email and password forms, a code step, "send the code again".
- Password hint mirrors the pool policy (10 or more characters, a lowercase letter, a number); Cognito is the authority.
- Unknown user and wrong password show the same message. `UserNotConfirmedException` moves to the code step.
- Passwords are held in memory only and cleared on leaving the form.

### Screen 2: Join or create
- **Join** (built in PR 1): invite code (tidied to `XXXX-XXXX-XXXX`) and display name (1 to 40 characters). `POST /join`. Handles `INVITE_INVALID`, `ALREADY_MEMBER`, `GROUP_FULL`, `WRONG_STATE`, 429.
- **Create** (PR 2): group name (1 to 60), budget in whole rupees (1 to 100000), exchange date (a real calendar date), host display name (1 to 40). `POST /groups`. On success show the invite code once, with "copy code" and "copy link", and a clear note that it will not be shown again (the host can make a new one on the dashboard).
- After either, remember the `groupId` and go to the group page.

### Screen 3: Group page (member view) (PR 2)
- `GET /groups/{groupId}`, refreshed by polling (every 10 to 15 seconds while visible) and on focus.
- Shows name, budget, date, a state badge, and the member list with a tick for "has a wishlist". Never shows wishlists or matches of others.
- **My wishlist**: up to 5 items, each 1 to 100 characters. `GET` and `PUT /groups/{groupId}/me/wishlist`. Editable only while `OPEN`; read-only with an explanation once drawn.
- **Notice**: when `me.matchUpdated` is true, show a private banner ("Your match was updated after someone left. Check it when you reveal."). It clears server-side at the first reveal.
- **Leave group**: `POST /groups/{groupId}/members/{myMemberId}/remove` with the version from the latest status, behind a confirmation. In `OPEN` it just removes; in `DRAWN` it triggers a repair (the person sees only "you left"). Refused in `LOCKED` and for the host (`HOST_CANNOT_LEAVE`). A member who leaves forgets the stored `groupId`.
- State panels: `OPEN` "waiting for the host to draw", `DRAWN` "the draw is done: reveal your match" (button to screen 6), `LOCKED` "see your match again".
- `NOT_A_MEMBER` or `NOT_FOUND` forgets the stored group and goes back to screen 2.

### Screen 4: Host dashboard (shown on the group page when `me.role` is `HOST`)
- **Invite**: make a new invite (`POST /groups/{groupId}/invite`). The old one stops working. Shown once, with copy buttons.
- **Members**: remove someone (`POST .../members/{memberId}/remove`, host cannot remove themselves). In `OPEN` it just removes (and their blocks go with them). In `DRAWN` it runs a repair and the result shows counts only: "Repaired: 1 changed, 3 kept". `LOCKED` hides the remove buttons (the server also refuses). Handles `TOO_FEW_MEMBERS` (a group needs 3), `REPAIR_IMPOSSIBLE` ("nothing was changed"), `VERSION_CONFLICT`.
- **Exclusions summary** with a link to screen 5.
- **Draw** (`POST .../draw` with `expectedVersion` from the latest status). Handles `TOO_FEW_MEMBERS`, `VERSION_CONFLICT`, and `DRAW_IMPOSSIBLE`: highlight the members named in `blockedMemberIds` and say "relax a block that involves these people". After a successful draw the group is `DRAWN`; the response has no pairings and neither does the UI.
- The host has no extra view of matches. The host reveals their own match like anyone else.

### Screen 5: Exclusion editor (host, `OPEN` only) (PR 4)
- Shows current blocks with member names (the `blocks` field exists for the host only).
- Add a pair with two member pickers; reject the same person twice, duplicates (either order) and more than 50 pairs, in the UI as well as on the server.
- Remove a pair. "Save" sends the whole list: `PUT /groups/{groupId}/exclusions` `{ expectedVersion, blocks }`, which replaces the list.
- A short note: a pair means neither may draw the other; too many blocks can make a draw impossible.

### Screen 6: Reveal (PR 4)
- Before the first reveal, show a warning: "Once anyone looks at their match, people can no longer be removed." Only then call `POST .../reveal` with `{ confirmLock: true }`. (A call without it returns `LOCK_CONFIRMATION_REQUIRED`; the UI should never hit that in normal use.)
- Show `receiverName` and the recipient's wishlist, in memory only. Leaving the screen discards them; opening it again calls the route again, which returns the same answer.
- A rare `VERSION_CONFLICT` shows "try again".
- No copy-to-clipboard of pairings and no URL that contains a name.

## 5. How the code is organised

Frontend only, in `frontend/src`. React 19, Vite, TypeScript strict, plain CSS, no UI library, no router library.

| File or folder | Purpose |
|---|---|
| `config.ts` | Reads `VITE_API_URL`, `VITE_COGNITO_CLIENT_ID`, `VITE_AWS_REGION`; names anything missing |
| `auth/cognito.ts`, `auth/session.ts`, `auth/jwt.ts` | Sign up, confirm, sign in, refresh with plain `fetch`; in-memory session; expiry parsing |
| `api/client.ts` | `request()` wrapper and the `Api` object. Attaches the token, treats any 401 as signed out, returns only the status and contract error code |
| `api/errors.ts` | `ApiError`, `apiMessage()` (one plain-language message per contract code), `cognitoMessage()` |
| `router.ts`, `invite.ts` | Hash routes, invite link building and tidying |
| `storage.ts` | The one remembered value: the `groupId` |
| `screens/` | One file per screen |
| `*.test.ts` | Unit tests for the pure parts; the root `vitest.config.ts` now includes `frontend/src` |

**How to add a route (the pattern for every later PR):**
1. Add the typed method to the `Api` interface and to `createApi` in `api/client.ts`, using the types from `@holly-hush/shared` (for example `reveal: (groupId, req) => call<RevealResponse>('POST', ...)`).
2. Show failures with `apiMessage(err)`, never `err.message`.
3. Put anything that is not a React component (parsing, validation, choosing what to show) in a plain `.ts` file and test it.
4. Shared look: `styles.css` (cards, form rows, buttons, message boxes). Reuse the classes; add new ones there.

**Planned in PR 2 and used by screens 3 to 6:** a `useGroup(groupId)` hook that returns the latest `GroupStatus`, a `reload()`, and the loading and error state, and does the polling and focus refresh. Screens 4 to 6 take the status from it and call `reload()` after any action.

## 6. Who builds what (proposal)

Split by route ownership, so pull requests touch different files:

- **Srushti (participation and cloud side):** PR 1 foundation and screen 1, plus the join part of screen 2 (built); PR 2 create group, group page and wishlist (screens 2 and 3).
- **Mana (draw and recovery side):** the host-side screens that use the routes she wrote: screen 6 (reveal), screen 5 (exclusion editor), then screen 4 (host dashboard, which needs 3 and 5).
- Mana is also doing the live checks and the live M7 scans. If that leaves too little room, screen 4 moves to Srushti. Mana to confirm.

Screens 5 and 6 only need a `GroupStatus` as input, so Mana can start them as soon as PR 1 is merged, using the types in `shared/`, without waiting for PR 2. Screen 4 starts after PR 2 (for `useGroup`) and PR 4 (for 5 and 6).

## 7. Pull request sequence

Small pull requests, one branch per task. The other person reviews and squash-merges. Each PR runs typecheck, lint, tests and build, and says plainly what was not verified.

| PR | Contents | Owner | Depends on |
|---|---|---|---|
| 1 | Foundation: config, Cognito client and session, API client and error messages, router, shared styles, screen 1, join form. About 26 new unit tests | Srushti | main |
| 2 | Create group (invite shown once), `useGroup` hook, group page, wishlist editor, leave, state panels, `matchUpdated` notice | Srushti | PR 1 |
| 3 | Reveal screen with the lock warning | Mana | PR 1 |
| 4 | Exclusion editor | Mana | PR 1 and the `Api` pattern |
| 5 | Host dashboard: new invite, remove with repair counts, draw with `DRAW_IMPOSSIBLE` handling | Mana (or Srushti) | PRs 2, 3 and 4 |
| 6 | Polish and hosting: empty and error states, accessibility pass, UI privacy scan, deploy to Amplify, set the allowed web origin | both | all |

## 8. Testing

- **Unit tests** (Vitest, no browser) for every pure piece: message mapping, invite tidying, address parsing, validators for the create form and the exclusion editor (no same person twice, no duplicate pair either way, at most 50), choosing what a screen shows for each group state and role.
- **API client tests** with a stubbed `fetch`: token attached, 401 ends the session, only the status and contract code are kept, network failure handled.
- **A manual script per screen** against the live stack with two test accounts and an outsider, run by the author and then by the reviewer. Record the real result in `docs/status.md`.
- **Browser check** on a phone-sized view for each screen: no horizontal scroll, buttons reachable, errors announced (`role="alert"`).

## 9. UI privacy check (before the demo)

For each screen, with the browser's network and storage tools open:
- No response body, token, recipient name or wishlist of someone else is in local storage, session storage (apart from the refresh token), a URL or the console.
- The reveal result is gone after leaving the screen.
- The host's pages never show a pairing, and repair results show only the two counts.
- An outsider (signed in, not a member) sees only the friendly "not a member" message.

## 10. Risks and how we handle them

| Risk | Handling |
|---|---|
| No "list my groups" route, so a new device cannot find its group | Say so in the UI; keep the invite instructions visible; do not add a route without a contract change |
| Email confirmation on sign-up depends on Cognito's default email sender (daily limit) | Decide in section 11 whether the demo uses real sign-up or pre-created demo users |
| Many people polling | Poll only while the tab is visible, at a slow interval; the group is one small item |
| Join throttle returns 429 | Friendly message, no automatic retry |
| Two hosts or two tabs acting at once | `VERSION_CONFLICT` reloads the group and asks to try again |
| A bundle that loads in tests but not in a browser | The Vite build runs in CI; each PR also gets a manual browser check |
| Allowed web origin is currently the local dev address only | Part of PR 6: redeploy with the hosted site's address before the demo |

## 11. Open questions

1. Is the six-screen grouping in section 4 the one we both mean? (Remove and the repair result live on the host dashboard and the member's leave action, not on their own screen.)
2. Sign-up for the demo: real self sign-up with an emailed code, or pre-created demo users? (Custom sign-in forms are decided.)
3. Invite link plus code, or code only? The foundation already supports the link (code after the `#`).
4. Mana: can you take screens 6, 5 and 4 in that order, or should screen 4 move to Srushti?
5. How long until submission? It decides how much polish and the hosting step can fit.
6. A visual direction (colours, festive touches)? Default is the plain, mobile-first style in `styles.css`.

## 12. Definition of done for the UI

- All six screens work on a phone-sized view against the deployed stack, with two members, a host and an outsider.
- Every contract error code reachable from a screen shows a plain-language message.
- The UI privacy check in section 9 is done and its real result is in `docs/status.md`.
- Typecheck, lint, tests and build pass in CI on `main`.
- The hosted site's address is set as the allowed web origin and the app works from it.
