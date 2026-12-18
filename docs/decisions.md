# Decisions

One line each: date, decision, reason. Do not reopen a decision without a new reason.

- 2026-12-17: Repair uses the shortest alternating path (BFS); Hungarian only as an optional test cross-check. Reason: it directly finds the minimum number of changes and is small enough for the oracle to verify.
- 2026-12-17: Wishlists freeze at the draw. Reason: a stable view for givers.
- 2026-12-17: The first reveal locks the group. Reason: removal after a reveal would expose or invalidate a seen assignment.
- 2026-12-17: TypeScript (strict) everywhere; SAM + esbuild for the backend, with the console as a documented fallback. Reason: shared types keep frontend and backend keys identical.
- 2026-12-17: Node 26 (`.nvmrc`), Lambda runtime `nodejs26.x` in ap-south-1. Reason: the runtime was seen in the Lambda console for ap-south-1; confirm again at the first deploy.
- 2026-12-17: Commit subjects, squash-merge subjects and PR titles start with the milestone, for example `M2: Add draw and checkInvariants`. Reason: the history shows how the build progressed. Earlier merges without a tag are left as they are.
- 2026-12-17: The default shuffle source is Web Crypto (`getRandomValues` with rejection sampling), not `crypto.randomInt`. Reason: equally secure, and it also runs in the browser, so the same solver can power a no-login demo later.
- 2026-12-17: The solver ignores a block that names one member twice; the exclusions route rejects it with `VALIDATION_FAILED`. Reason: a self-pair is already impossible, and a client sending one is a client bug that should be reported.
- 2026-12-17: Invites last 48 hours, one active invite per group; `GET /groups` is not in the core; the host role cannot be handed over. Reason: smallest design that passes the core exit checks (see `docs/contract.md`).
- 2026-12-17: Group logic talks to a repository interface where every change is one conditional write (check `version` and state) and no read returns the assignment map; `readRecipient` returns one person's recipient, only once the group is LOCKED. Reason: the DynamoDB version is a direct mapping to one conditional UpdateItem, and privacy is enforced by the types.
- 2026-12-17: An unexpected error returns status 500 with a fixed body INTERNAL_ERROR and no detail. This is not in the contract; it only exists so a bug can never leak a pairing.
- 2026-12-17: Join bumps the version and only works while OPEN; a wishlist edit does not bump it but is conditional on OPEN. Reason: a draw computed from an older roster must fail with VERSION_CONFLICT, and wishlists must freeze at the draw.
- 2026-12-17: Invite codes are 12 symbols from a 31-symbol alphabet without look-alikes; only the SHA-256 hash is stored. The group item names its one active invite hash, and join trusts that over the lookup item. Reason: a lookup item that outlives a rotation must not let the old code in.
- 2026-12-17: `POST /join` is throttled at the gateway (burst 5, rate 2 per second). Reason: the contract requires rate limiting on the only route that takes a guessable-in-theory secret. Untested until deployed.
- 2026-12-18: Final reveal. On the exchange day each person ticks "I am ready to reveal my pair". When everyone has ticked, or three days after the exchange day (India time), the whole group can read all the pairs (first names). Reason: after the exchange the secret no longer matters, and the group asked to see who gave to whom. The host has no extra power. The pairs being open is worked out on read (no new state, no scheduled job). This replaces the rule that nobody ever gets the full map; the map still leaves the repository only through the pairs route, only to members, only when open.
