# Holly Hush: API contract

> **CHANGE (final reveal), built but not deployed.** Sections marked *final reveal* add a last step: on the exchange day each person ticks "I am ready to reveal my pair"; when everyone has ticked, or three days after the exchange day, the whole group sees all the pairs. This changes the old rule that nobody ever gets the full assignment map, so the `CLAUDE.md` hard rule needs the matching rewrite. It is not live until it is reviewed, merged and deployed.

---

## 1. Conventions

- **Language:** TypeScript, strict mode, for the frontend, backend and `shared/`.
- **Auth:** every route needs a signed-in Cognito user (JWT). The caller's identity is the verified token's `sub`. Identity is **never** read from the request body or URL. The `sub` is **never** returned in any response.
- **JSON keys are camelCase.** Dates are ISO strings (`"2026-12-25"`). Money is whole rupees (`budgetInr: 500`). Times are ISO UTC (`"2026-12-20T09:30:00Z"`).
- **IDs:** `groupId` and `memberId` are opaque random strings. `memberId` is **not** the Cognito `sub`. The server keeps the `sub` to `memberId` mapping internally.
- **Version:** each group has a `version` number. Host actions send `expectedVersion`. A stale value returns `409 VERSION_CONFLICT` and writes nothing.
- **Which actions bump `version`:** join, member removal (with or without repair), exclusions change, draw, the first reveal (the lock), and a final-reveal tick. Wishlist edits do **not** bump it, and later reveals do not. This stops members editing wishlists from making the host's `expectedVersion` go stale.
- **401 from the gateway:** the HTTP API's JWT authorizer rejects a missing or invalid token itself, before our code runs, and its 401 body is its own (not our error shape). Clients treat **any** 401 as "not signed in". The `UNAUTHENTICATED` shape applies only to errors our Lambda returns. The M3 exit check is the status code 401, not the body.
- **Errors always look like:**
  ```json
  { "error": "DRAW_IMPOSSIBLE", "message": "No valid draw with the current blocks" }
  ```
  `DRAW_IMPOSSIBLE` may add one field, `blockedMemberIds` (see section 5, draw).
- **Privacy rules (apply to every route, log line and error):**
  - Nobody, including the host, ever receives the full assignment map, **except** from `GET /groups/{groupId}/pairs` once the pairs are open (everyone ticked, or the wait is over, section 2a). That route is the only place the map leaves the repository, and only to members of that group.
  - Until then a response never contains anyone's pairing except the caller's own recipient (the reveal route).
  - Group status never contains wishlists, assignments or the `sub`.
  - Logs and error messages never contain pairings, wishlists or tokens.
  - Until the pairs are open, the first reveal route is the only place a recipient name is returned.

## 2. Group states

| State | Meaning | Allowed |
|---|---|---|
| `OPEN` | People can join and edit wishlists; the host sets blocks | join, wishlist, exclusions, draw, remove member (no repair needed) |
| `DRAWN` | A draw exists, nobody has revealed yet | reveal, remove member (with repair) |
| `LOCKED` | At least one person has revealed | reveal again, read own wishlist, tick or untick ready on and after the exchange day (*final reveal*). **Removal is refused** |

Transitions: `OPEN` to `DRAWN` (draw), `DRAWN` to `LOCKED` (first reveal). No way back. The final reveal is not a state: the pairs being "open" is worked out from the ticks and the date (section 2a), so no extra write is needed when the wait ends. Join and wishlist edits are refused after the draw (`WRONG_STATE`).

The host stays host for the whole exchange. The host role cannot be handed over in the core.

## 2a. Final reveal

After the gift exchange the group can see the pairs. Nobody sees them early, and the host has no extra power.

- **Reveal day.** Ticking opens on `exchangeDate`. "Today" is the server's own clock in India time (`Asia/Kolkata`, UTC+5:30), never a date sent by the browser. Before it, a tick is refused with `409 REVEAL_DAY_NOT_REACHED`.
- **The tick.** Each member, the host too (the host is also a player), ticks "I am ready to reveal my pair". It needs the group to be `LOCKED` (someone has looked at their match). A member can untick until the pairs are open.
- **Everyone ticked: the pairs open straight away,** whenever the last tick lands, even the day after the exchange day.
- **The wait.** If someone never ticks, the group waits **3 more days** after the exchange day (`LIMITS.finalRevealWaitDays`). From the start of the third day after `exchangeDate` (for 2026-12-25: 2026-12-28, India time) the pairs open **on their own**, ticked or not. This also covers a group that was drawn but whose members never looked (still `DRAWN`). No one, including the host, has to do anything.
- **Open is final.** Once the pairs are open (everyone ticked, or the wait is over), ticking and unticking are refused with `409 WRONG_STATE`, so nothing that was shown can be taken back.
- **Who sees the pairs.** Only members of that group, through `GET /groups/{groupId}/pairs`, as first names. An outsider gets `403 NOT_A_MEMBER`. A group with no draw never opens.
- **Counts, not names.** Before the pairs are open, status shows how many have ticked and whether the caller has, never who else has.
- **History.** The pairs stay readable for every member, for as long as the group exists. A "my groups" list is a separate change.
- **No removal** after the first reveal, so "everyone" always means the same people.
- **No new state.** Whether the pairs are open is computed on read from the stored ticks, the state and the date. A tick is one version-checked write (it bumps `version`).

`CLAUDE.md` hard rule to rewrite with this change: "Never log or return the full assignment map, including to the host" becomes "...except from the pairs route once the pairs are open; logs still never contain pairings".

## 3. Limits

| Item | Limit | Kind |
|---|---|---|
| Members per group | 3 to 20 | soft (our choice) |
| Group name | 1 to 60 characters | soft |
| Display name | 1 to 40 characters | soft |
| Wishlist | up to 5 items, each 1 to 100 characters | soft |
| Budget | whole number, 1 to 100000 | soft |
| Blocked pairs | up to 50 | soft |
| Invite code | 12 characters, valid 48 hours, one active invite per group | soft |
| Character | one of 25 fixed ids (`CHARACTER_IDS` in `shared/`), or none | soft |
| Active groups per person | up to 5 (a group stops counting once its pairs have opened, or the wait after the exchange day is over) | soft |
| Groups listed per person | up to 50 | soft |
| Stored group item size | 400 KB maximum (DynamoDB item limit) | hard (platform) |

**Soft** limits can change, but only through a contract pull request that also updates the single limits definition in `shared/`, the validation and the tests. **Hard** limits come from the platform and cannot change. Define each limit once in `shared/` and have the frontend, backend and tests read it from there.

The group is stored as one small DynamoDB item, and every limit above keeps it far below the 400 KB item limit. Reject oversized writes.

**Storage notes (they shape the routes):**
- One group item per group, with a version. A repository layer returns only allowlisted fields, so no read can ever hand back the whole assignment map. Add a test for this.
- `POST /join` receives only an invite code, so the server finds the group through a small `INVITE#<hash>` lookup item with an expiry (TTL). It is written in the same transaction as group creation, and replaced when the host makes a new invite.
- `GET /groups` ("my groups") reads a small `USER#<sub>` item that holds a set of group ids. Create, join and every status read add the id (idempotent), so groups made before this existed appear once opened. The list never trusts the item: it reads each group and keeps only those where the caller is still a member, and drops stale ids. The item is an index, not a source of truth, so a failed or missing write can hide a group but never expose one.

## 4. Error codes

| HTTP | `error` | When |
|---|---|---|
| 401 | `UNAUTHENTICATED` | No valid token |
| 403 | `NOT_A_MEMBER` | Group exists, caller isn't in it |
| 403 | `NOT_HOST` | Host-only action by a non-host |
| 404 | `NOT_FOUND` | Group or member id doesn't exist |
| 404 | `INVITE_INVALID` | Invite code unknown or expired |
| 409 | `WRONG_STATE` | Action not allowed in the current state |
| 409 | `VERSION_CONFLICT` | `expectedVersion` is stale |
| 409 | `ALREADY_MEMBER` | Caller already joined |
| 409 | `GROUP_FULL` | 20 members already |
| 409 | `TOO_MANY_GROUPS` | The caller is already in 5 active groups and tries to create or join another |
| 409 | `LOCK_CONFIRMATION_REQUIRED` | First reveal without `confirmLock: true` |
| 409 | `LOCKED` | Removal after any reveal |
| 409 | `REVEAL_DAY_NOT_REACHED` | *Final reveal:* a tick before the exchange date (India time) |
| 409 | `HOST_CANNOT_LEAVE` | The host tries to remove themselves |
| 422 | `VALIDATION_FAILED` | Field missing, too long, wrong type |
| 422 | `TOO_FEW_MEMBERS` | Draw with under 3 members, or a removal that would leave under 3 |
| 422 | `DRAW_IMPOSSIBLE` | No valid draw exists with the current blocks |
| 422 | `REPAIR_IMPOSSIBLE` | No valid repair exists; the current draw is left unchanged |

`NOT_A_MEMBER` (403) is used for a real group the caller isn't in. Group ids are opaque random strings, so this reveals nothing useful. This matches the M4 exit check ("an outsider gets 403").

## 4a. Shared shapes

```jsonc
// Member (never includes wishlist or pairing). hasWishlist is visible to every member.
// character is the picture the person chose (see PUT /me/character); it is left out until they choose one.
{ "memberId": "m_8f3k", "displayName": "Priya", "hasWishlist": true, "character": "bell" }

// Group status, as seen by the caller
{
  "groupId": "g_Q7x2",
  "name": "Winter Santa 2026",
  "budgetInr": 500,
  "exchangeDate": "2026-12-25",
  "state": "OPEN",
  "version": 4,
  "memberCount": 6,
  "members": [ /* Member[] */ ],
  "me": {
    "memberId": "m_8f3k",
    "role": "HOST",              // "HOST" | "MEMBER"
    "hasWishlist": true,
    "matchUpdated": false,       // true if a repair changed MY recipient (private notice)
    "ready": false               // final reveal: have I ticked "I am ready to reveal my pair"?
  },
  "reveal": {                    // final reveal: counts only, never names
    "opensOn": "2026-12-25",     // equals exchangeDate
    "autoOpensOn": "2026-12-28", // the pairs open on their own from this day
    "dayReached": false,         // server date (India time) is on or after opensOn
    "readyCount": 2,             // of memberCount; the caller's own flag is me.ready
    "pairsOpen": false           // everyone ticked, or the wait is over
  },
  "blocks": [ { "memberAId": "m_1", "memberBId": "m_2" } ]   // HOST ONLY, else omitted
}
```

## 5. Routes

### `GET /health`
Signed in: `200 { "ok": true }`. Not signed in: `401`, returned by the API gateway's authorizer before our code runs (the body is the gateway's own; see section 1). (M3 exit check: the status code.)

### `POST /groups` (any signed-in user)
```jsonc
// request
{ "name": "Winter Santa 2026", "budgetInr": 500, "exchangeDate": "2026-12-25", "displayName": "Asha" }
// 201
{ "groupId": "g_Q7x2", "state": "OPEN", "version": 1,
  "inviteCode": "K7M2-9QXA-4TLE", "inviteExpiresAt": "2026-12-27T00:00:00Z" }
```
The caller becomes host and first member. Errors: `TOO_MANY_GROUPS` (already in 5 active groups). The invite code is shown **once**; only its hash is stored. Codes are 12 characters from an unambiguous alphabet (about 60 bits), they expire after 48 hours, and `POST /join` is rate-limited. The server finds the group through the `INVITE#<hash>` lookup item (section 3).

### `POST /groups/{groupId}/invite` (host, state OPEN)
Creates a new invite (valid 48 hours) and invalidates the old one, so a group has one active invite. `201 { "inviteCode": "...", "inviteExpiresAt": "..." }`. Does not bump `version`.

### `POST /join` (any signed-in user)
```jsonc
// request
{ "inviteCode": "K7M2-9QXA-4TLE", "displayName": "Priya" }
// 200
{ "groupId": "g_Q7x2", "memberId": "m_8f3k" }
```
Errors: `INVITE_INVALID`, `WRONG_STATE` (not OPEN), `ALREADY_MEMBER`, `GROUP_FULL`, `TOO_MANY_GROUPS`. Bumps `version`.

### `GET /groups` (any signed-in user; *my groups*)
```jsonc
// 200: every group the caller is in, as host or invited member. Newest exchange date first.
{ "groups": [ { "groupId": "g_Q7x2", "name": "Winter Santa 2026", "role": "HOST", "state": "DRAWN",
                "exchangeDate": "2026-12-25", "memberCount": 5, "hostName": "Asha", "active": true } ] }
```
- Only the caller's own groups. No `sub`, no member ids, no wishlists, no assignment, no pairs, no invite. `hostName` is the host's display name, which every member already sees in the group.
- Every group the person is in appears, empty or not, as soon as it exists: there is no rule that hides a group with one member or no shared link. `active` is false once the group's pairs have opened or the wait after the exchange day is over; those stay in the list as history and do not count towards the limit of 5.
- At most 50 groups. A person in none gets `{ "groups": [] }`.
- Errors: only the gateway's `401`.

### `GET /groups/{groupId}` (member)
`200` Group status (section 4a). Errors: `NOT_A_MEMBER`, `NOT_FOUND`.

### `PUT /groups/{groupId}/me/wishlist` (member, state OPEN)
```jsonc
// request
{ "items": ["Coffee mug", "Sketchbook"] }
// 200
{ "items": ["Coffee mug", "Sketchbook"] }
```
Does not bump `version`. Implement as a targeted update of the caller's own wishlist, conditional on the state still being OPEN, so wishlist edits never fight with host actions.
Wishlists **freeze at the draw**. A later reveal must return the same result every time, which would not hold if wishlists could change after the draw.

### `GET /groups/{groupId}/me/wishlist` (member)
`200 { "items": [ ... ] }`: only the caller's own list.

### `PUT /groups/{groupId}/me/character` (member, any state)
```jsonc
// request: one of the fixed ids in CHARACTER_IDS, or null to clear it
{ "character": "bell" }
// 200
{ "character": "bell" }
```
- Identity comes only from the token. A member can change only their own character, never anyone else's.
- Any other value (a number, free text, an id not in the list) is `422 VALIDATION_FAILED`. A non-member: `403 NOT_A_MEMBER`. Unknown group: `404 NOT_FOUND`.
- Does not bump `version` and is allowed in every state, so choosing a picture never fights with host actions. It is a targeted update of the caller's own member entry.
- A character id is not sensitive: every member already sees every other member's name. It adds no pairing information. The members list in `GET /groups/{groupId}` returns it as `character` on each member, `GET /groups/{groupId}/pairs` returns `giverCharacter` and `receiverCharacter` on each pair, and a reveal returns `receiverCharacter`. Each is left out for a person who has not chosen one.

### `PUT /groups/{groupId}/exclusions` (host, state OPEN)
```jsonc
// request: replaces the whole list. A pair means NEITHER may draw the other.
{ "expectedVersion": 4, "blocks": [ { "memberAId": "m_1", "memberBId": "m_2" } ] }
// 200
{ "blocks": [ ... ], "version": 5 }
```
Errors: `NOT_HOST`, `WRONG_STATE`, `VERSION_CONFLICT`, `VALIDATION_FAILED`. A request is rejected with `VALIDATION_FAILED` (and nothing is written) if a block names the same member twice, names a `memberId` that is not in the group, or the list has more than 50 blocks.

### `POST /groups/{groupId}/draw` (host, state OPEN)
```jsonc
// request
{ "expectedVersion": 5 }
// 200: no pairings in the response
{ "state": "DRAWN", "version": 6 }
```
Errors: `NOT_HOST`, `WRONG_STATE`, `VERSION_CONFLICT`, `TOO_FEW_MEMBERS`, `DRAW_IMPOSSIBLE`. A failed draw writes nothing. A second draw click returns `WRONG_STATE`.

`DRAW_IMPOSSIBLE` also returns `blockedMemberIds`: the opaque ids of the members who cannot all be given a distinct valid receiver. This includes members with no valid receiver at all, and also a group that has fewer distinct valid receivers between them than members (for example three people who can each only draw the same person). The client can tell the host to relax a block that involves these people. Only the host can call draw, so only the host sees it. It never contains a pairing.
```jsonc
{ "error": "DRAW_IMPOSSIBLE", "message": "No valid draw with the current blocks", "blockedMemberIds": ["m_1"] }
```

### `POST /groups/{groupId}/reveal` (member, state DRAWN or LOCKED)
```jsonc
// request: required the first time (state DRAWN); ignored once LOCKED
{ "confirmLock": true }
// 200: the caller's own recipient only
{ "receiverName": "Riya", "wishlist": ["Coffee mug", "Sketchbook"], "state": "LOCKED" }
```
- First reveal without `confirmLock: true`: `409 LOCK_CONFIRMATION_REQUIRED` (the screen shows the lock warning first).
- The first successful reveal sets the group to `LOCKED` and records who revealed, in a version-checked write, **before** the result is returned.
- Reveal sends no `expectedVersion`. The server retries internally (a few times) with a fresh read. If a concurrent removal or another reveal changes the group first, it rechecks and returns the current, correct result. It never returns a stale recipient. A lost race for the first reveal simply returns the result, because the group is already LOCKED. Only if the retries are exhausted does it return `409 VERSION_CONFLICT` (rare), and the client may try again.
- Later reveals by the same person return the same result.
- The host cannot fetch anyone else's result.
- The caller's `matchUpdated` flag is cleared at their first reveal.

### `PUT /groups/{groupId}/me/ready` (member, state LOCKED; *final reveal*)
```jsonc
// request
{ "ready": true }
// 200: counts only. pairsOpen is true when this was the last tick.
{ "ready": true, "readyCount": 5, "memberCount": 5, "pairsOpen": true, "version": 12 }
```
- Identity comes only from the token. The caller can change only their own flag.
- Before `exchangeDate` (India time): `409 REVEAL_DAY_NOT_REACHED`. State not `LOCKED`, or the pairs already open: `409 WRONG_STATE`. A non-member: `403 NOT_A_MEMBER`. `ready` missing or not true/false: `422 VALIDATION_FAILED`.
- Ticking the value you already have changes nothing and returns the current counts.
- The tick is one conditional write on `version` and `LOCKED`, retried a few times with a fresh read as the reveal route is. An untick that crosses the last tick loses: the write is refused, the re-read sees the pairs open, and it is answered `WRONG_STATE`. Bumps `version`.

### `GET /groups/{groupId}/pairs` (member; *final reveal*)
```jsonc
// 200: the whole group, first names only. The one place the full map is returned.
{ "pairs": [ { "giverName": "Asha", "receiverName": "Riya", "giverCharacter": "bell" }, { "giverName": "Riya", "receiverName": "Dev" } ] }
```
- Pairs not open yet: `409 WRONG_STATE`. A non-member: `403 NOT_A_MEMBER`. Unknown group: `404 NOT_FOUND`.
- No `memberId`, no `sub`, no wishlists. Whether the pairs are open is decided in the same read that returns them, so a closed group returns no names at all.
- Reads are not logged. Logs never contain a name pair.

### `GET /groups/{groupId}/integrity` (member, state DRAWN or LOCKED)
Lets any member see that the draw is valid without seeing who got whom. The server checks the stored draw with `checkInvariants` and returns **flags and counts only**:
```jsonc
// 200
{
  "state": "DRAWN",
  "ok": true,
  "checks": {
    "everyoneGivesOnce": true,      // every member is a giver exactly once
    "everyoneReceivesOnce": true,   // every member is a recipient exactly once
    "noSelfPair": true,             // nobody drew themselves
    "noBlockedPair": true           // no blocked pair was matched, in either direction
  },
  "memberCount": 5,
  "assignmentCount": 5
}
```
- It returns no pair, no member id and no name. The checks use the host's block list on the server, and the answer never says which pairs are blocked. For a valid draw every flag is `true`. A `false` flag means the stored draw is broken (a bug, not a normal state), and `noBlockedPair: false` would tell any member that a blocked pair exists. That is accepted for a broken draw, because the app should then say so rather than hide it.
- Errors: `NOT_A_MEMBER`, `NOT_FOUND`, `WRONG_STATE` (state `OPEN`: there is no draw yet).
- It is a read: it does not change `version` or any state, and it works the same in `DRAWN` and `LOCKED`.
- Logging, if added, records the route and the result flags only, never pairs. The route logs nothing of its own today.

### `POST /groups/{groupId}/members/{memberId}/remove`
Who may call it: the host removes anyone **except themselves**; a member removes **only themselves**, in state `OPEN` or `DRAWN` (with repair), never in `LOCKED`. A member sends the `version` from their latest group status.
```jsonc
// request
{ "expectedVersion": 6 }
// 200 in state OPEN
{ "removed": true, "version": 7 }
// 200 in state DRAWN: repair counts only, no pairings
{ "removed": true, "repair": { "changed": 1, "preserved": 3 }, "version": 7 }
```
- State `LOCKED`: `409 LOCKED`.
- The host removing themselves: `409 HOST_CANNOT_LEAVE`.
- Fewer than 3 survivors: `422 TOO_FEW_MEMBERS`.
- No valid repair: `422 REPAIR_IMPOSSIBLE`, and nothing changes.
- Removing a member also removes every block that involves them.
- Roster and draw change in **one** version-checked write. A conflict returns `409 VERSION_CONFLICT`.
- Each affected person sees `me.matchUpdated: true` the next time they load the group, as a private notice. The host sees counts only.

## 5a. Solver interface (pure functions in `shared/`, no AWS SDK)

| Function | Input | Output |
|---|---|---|
| `draw` | member ids, blocked pairs (symmetric), optional RNG | an assignment (giver id to recipient id), or a failure. `NO_VALID_DRAW` carries the ids of the members who cannot all be given a distinct valid receiver (see the draw route). `INVALID_INPUT` carries none. `draw` never throws on bad input |
| `repair` | current assignment, member ids, blocked pairs, leaver id, optional seeded RNG | the new assignment, `changed` and `preserved` counts, and the internal list of affected ids (used only to set each person's private notice, never returned to the host), or "cannot repair" |
| `checkInvariants` | member ids, blocked pairs, assignment | pass or fail flags and counts only: one giver and one recipient each, no self-pair, no blocked pair. Never returns pairs |

Rules: validate input (no duplicate ids, no empty ids, no unknown ids in blocks, 3 to 20 members). The solver ignores a block that names the same member twice, because nobody can draw themselves anyway; the exclusions route rejects it (see that route). Shuffle with a cryptographic source in production (Web Crypto, which also runs in the browser) and a seeded one in tests. Never mutate inputs. Make no claim of uniform randomness.

**Repair method:** after removing one leaver, the minimum number of changes equals the shortest alternating path from the leaver's orphaned giver to the freed recipient, found by breadth-first search. Cycles never reduce the change count. The exhaustive oracle checks every repair against brute force for groups up to seven people (including the two-person-cycle case where the giver and the freed recipient are the same person), so the claim is tested, not assumed. Each removal is repaired on its own.

## 6. Who owns which route (by role; record who holds each role in `docs/status.md`)

| Owner | Routes |
|---|---|
| **Participation and cloud side** | `GET /health`, `POST /groups`, `POST /groups/{id}/invite`, `POST /join`, `GET /groups`, `GET /groups/{id}`, wishlist `PUT` and `GET` |
| **Draw and recovery side** | `PUT /groups/{id}/exclusions`, `POST /groups/{id}/draw`, `POST /groups/{id}/reveal`, `PUT /groups/{id}/me/ready` and `GET /groups/{id}/pairs` (final reveal, draft), `GET /groups/{id}/integrity`, `POST /groups/{id}/members/{memberId}/remove`, and the solver in section 5a |
| **Draw and recovery side** (auth helper) | The shared auth helper: reads the verified `sub`, membership and host checks. Written and tested locally with mocked claims |
| **Participation and cloud side** (authorizer) | The Cognito and JWT authorizer configuration in SAM |

**Testing and live checks (both):** both people have access to the shared AWS account, so both run tests and live checks, on each other's areas as well as their own. The author writes the normal tests; the other person tries to break it, including race tests and response and log scans against the live stack. **One person deploys** (the deployer, agreed in chat). Both run tests and live checks, and either asks the deployer to deploy when a change is ready. Record only real output in `docs/status.md`.
