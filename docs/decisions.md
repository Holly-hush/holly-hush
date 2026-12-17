# Decisions

One line each: date, decision, reason. Do not reopen a decision without a new reason.

- 2026-12-17: Repair uses the shortest alternating path (BFS); Hungarian only as an optional test cross-check. Reason: it directly finds the minimum number of changes and is small enough for the oracle to verify.
- 2026-12-17: Wishlists freeze at the draw. Reason: a stable view for givers.
- 2026-12-17: The first reveal locks the group. Reason: removal after a reveal would expose or invalidate a seen assignment.
- 2026-12-17: TypeScript (strict) everywhere; SAM + esbuild for the backend, with the console as a documented fallback. Reason: shared types keep frontend and backend keys identical.
- 2026-12-17: Node 26 (`.nvmrc`), Lambda runtime `nodejs26.x` in ap-south-1. Reason: the runtime was seen in the Lambda console for ap-south-1; confirm again at the first deploy.
- 2026-12-17: Invites last 48 hours, one active invite per group; `GET /groups` is not in the core; the host role cannot be handed over. Reason: smallest design that passes the core exit checks (see `docs/contract.md`).
