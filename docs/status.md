# Holly Hush status

Rule: record only real results. Omit secrets, machine names and local paths. If something is unverified, write "unverified".

## Current state
- Updated: 2026-12-17, after the 13:31 IST deploy
- Milestone in progress: M4 (Participation) done, with its live exit check passed on the deployed stack; M5 and M6 routes are deployed but their live checks are pending; M7 (Proof) in progress: the in-memory leak scan, race tests and the bundle smoke test are merged, the live versions are still to do
- Branch and latest commit: main / 5788391
- Deployment status: deployed to ap-south-1 as stack `holly-hush-dev` (Cognito, HTTP API with JWT authorizer, router Lambda, DynamoDB table). The M4, M5 and M6 routes are live, deployed from `main` after PR #20 merged (the commit hash on the deployer's machine was not re-read: unverified). Only the M4 routes have been live-tested so far
- Roles: draw and recovery side = doramanu; participation and cloud side = Srushti-33; deployer = Srushti-33

## Milestones
| Milestone | State | Exit check result (real output) | Date and time |
|---|---|---|---|
| M0 Org and repo | done | History shows only 17 Dec commits (checked). A fresh clone works on one machine; the other machine: unverified | 2026-12-17 |
| M1 Foundation | done | Contract, workspace, shared types and context files merged (PRs #1, #2, #3, #5). CI on `main` passed after each merge (checked on GitHub) | 2026-12-17 |
| M2 Solver | done | PRs #4 and #6 merged. `draw` and `checkInvariants` implemented; typecheck clean, 55 tests in 10 files pass, CI passed. `repair` is M6 | 2026-12-17 |
| M3 AWS skeleton | done | Stack `holly-hush-dev` created in ap-south-1; CloudFormation accepted runtime `nodejs26.x`. `GET /health` without a token: HTTP 401. `GET /health` with a Cognito ID token for a test user: HTTP 200 with `{"ok":true}`. CORS on the gateway's own 401: not tested | 2026-12-17 |
| M4 Participation | done | Live exit check on the deployed stack with three test users (two members, one outsider), all checks passed: no token 401; create group 201; join 2xx; joining twice 409; status 200 with 2 members, state OPEN, caller is HOST; a member sees no `blocks`; the outsider gets 403 on status, wishlist read and wishlist write; each member reads back only their own wishlist and no status response shows wishlist text; no response contained any of the three users' subs or the word `assignment`; 15 rapid `POST /join` gave 404 x12 and 429 x3, so the throttle triggers. The first two deploys of these routes failed and were fixed: every route returned 500 because the bundle did not load (`Dynamic require of node:https`, fixed in #17), then every route needing the table returned 500 because Lambda's context was used as the injected dependencies (fixed in #20). Unit tests could not see either. NOT verified: the host-only `blocks` field live, join races on the real table, and what a failed create leaves behind | 2026-12-17 |
| M5 Draw, reveal, lock | code merged (PR #8), routes deployed, live checks pending | Group logic, DynamoDB repository and the three routes (exclusions, draw, reveal) with tests: see Tests run. The routes are deployed, and create and join now work live (M4), so a real group exists to draw. The DynamoDB code for these routes has not run against the real table: the live draw, reveal and lock checks, the race tests and the response and log scans are still to do | 2026-12-17 |
| M6 Repair | code merged (PRs #10 and #11), routes deployed, live checks pending | `repair` (shortest alternating path) matches a brute-force oracle for every block set, valid draw and leaver at 3, 4 and 5 members, and on seeded samples at 6 and 7. The remove route does repair and roster change in one conditional write and returns counts only; races tested in memory. The route is deployed, but the DynamoDB removal has not run on the real table, so the live removal, the live race tests and the response and log scans are still to do | 2026-12-17 |
| M7 Proof | in progress | Merged (PR #16): an in-memory leak scan of every route's responses and logs (allow-listed keys, no sub, assignment or pairing, wishlists reach only the owner and the giver after the lock, the 422 error bodies) and randomised race tests (300 seeds each for removal against reveal and for draw against joins, edits and removals). Merged (PR #18): a smoke test that loads and calls the built bundle the way Lambda does, runs create, join and read through the real SDK against a local stand-in, and fails against the pre-#20 handler; CI runs it after the build. NOT done: the same scans and races against the deployed API and real table; the optional Hungarian cross-check | 2026-12-17 |
| M8 Polish and record | not started | | |
| M9 Final checks and submit | not started | | |

## Tests run
| Date and time | Command | Result (pass/fail counts, real) | Notes |
|---|---|---|---|
| 2026-12-17 10:23 IST | `npm.cmd ci`, `npm.cmd test` | 6 test files passed, 14 tests passed | Windows, Node 26, on `main` at 9785f76 |
| 2026-12-17 10:24 IST | `npm.cmd run typecheck`, `npm.cmd run build` | both completed without errors | same checkout |
| 2026-12-17 10:37 IST | `npm.cmd run typecheck`, `npm.cmd test` | typecheck clean; 10 test files and 55 tests passed | `m2-solver` branch, including an exhaustive early check of `draw` against a brute-force oracle for 3 to 6 members |
| 2026-12-17 (time not recorded; before 11:29 IST) | `npm.cmd run typecheck`, `npm.cmd test` | typecheck clean; 13 test files and 88 tests passed | `m5-group-logic` branch. Seven deliberate breakages (no state check, no lock confirmation, no version check on the lock, recipient readable before lock, a read that leaks the assignment, any member may draw, ignored failed lock) each made tests fail, then were reverted |
| 2026-12-17 (time not recorded; before 11:29 IST) | `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build -w backend` | typecheck clean; 16 test files and 112 tests passed; backend bundle built (1.3 MB) | `m5-group-logic` branch, with the DynamoDB repository and routes. The repository tests check the requests it would send; they do not prove behaviour on a real table. Five more deliberate breakages (projection includes the assignment, lock without the version condition, whole-map projection for one recipient, logging the whole error, identity read from the body) each made tests fail, then were reverted |
| 2026-12-17 10:55 IST | `sam validate --lint`, `npm.cmd run build -w backend`, `sam build`, `sam deploy` | template valid; build succeeded; stack created | `main` at d2c72f4 |
| 2026-12-17 10:56 to 11:02 IST | `curl` on `GET /health`, unsigned (10:56) and with an ID token | 401 and 200 | exit check of M3 |
| 2026-12-17 (time not recorded; before 11:29 IST) | `npm.cmd ci`, `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build` | all exit 0; 17 test files and 126 tests passed | fresh clone of `m6-repair`. Deliberate breakages (last-in-first-out search, ignoring blocks, allowing self-pairs, wrong preserved count, affected list missing the orphan) each made tests fail. Removing the visited check makes the search loop forever, so that run hung and was stopped |
| 2026-12-17 (time not recorded; before 11:29 IST) | `npm.cmd ci`, `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`, `npm.cmd run build -w backend` | all exit 0; 18 test files and 149 tests passed | fresh clone of `m6-remove-route`. Nine of ten deliberate breakages made tests fail; the tenth (dropping only the service version check) is covered by the repository condition. The DynamoDB tests check requests, not behaviour on a real table |
| 2026-12-17 11:41 IST | `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`, `sam validate --lint`, `sam build` | typecheck clean; 21 test files and 212 tests passed; bundle built (1.4 MB); template valid; build succeeded | `m4-participation` branch rebased on main at 7f6eb5c. The repository tests check the requests sent, not behaviour on a real table |
| 2026-12-17 about 12:24 IST (measured by the reviewer from the deploy; not logged at the time) | `sam deploy` of `main` with the M4, M5 and M6 routes, then `GET /health` with an ID token | deploy succeeded; every route returned 500 | the bundle crashed at startup with `Dynamic require of node:https is not supported` |
| 2026-12-17 about 12:48 IST (same measurement) | `sam deploy` after adding a `createRequire` banner to the bundle build by hand (merged afterwards as #17), then `GET /health` with an ID token | deploy succeeded; `GET /health` returned 200 with `{"ok":true}`; `POST /groups` then returned 500 | the unit tests could not see either failure, because they run the source, not the bundle |
| 2026-12-17 13:10 IST | `sam deploy` of a temporary build that logged the top stack frames | succeeded; `POST /groups` still 500 | the frames pointed at `deps.repo` in `createGroup`: Lambda's context object was being used as the injected dependencies. This logging was not committed and was removed by the next deploy |
| 2026-12-17 13:28 IST | `npm.cmd` typecheck and tests, `npm.cmd run build -w backend` on the head of PR #20 (reviewer run) | typecheck clean; 23 test files and 224 tests passed; the built bundle returned 201 for `POST /groups` with and without a Lambda context argument against a fake local DynamoDB | the fake endpoint is not the real table |
| 2026-12-17 13:31 IST | `sam deploy` of `main` after #20, then the M4 exit check script against the deployed stack (kept out of the repo) | deploy succeeded; every check passed (see M4 row), 15 rapid joins gave 404 x12 and 429 x3 | the check wrote one real group to the shared dev table |

## Open pull requests
| PR | Author | Reviewer | State |
|---|---|---|---|
| none | | | |

## Blockers
- None recorded.

## Next action
- Draw and recovery side: the M5 and M6 live checks on the deployed stack (draw, reveal and lock; removal with repair; the race tests), each write to the shared dev table with the deployer's yes, then the M7 scans against the live API.
- Participation and cloud side: the screens (sign-in and join first, then status and wishlist, then the host dashboard, exclusion editor, and the remove and result screens, counts only), and the live scan of responses and logs for pairings, a sub or a wishlist leak. Any further `sam deploy` is announced in chat first.

## AI tools used (for the writeup)
- Claude: planning, drafting of plan, contract review, setup files, the workspace skeleton, shared types and the solver with its tests.
- Codex: not used yet (planned as an independent reviewer later).
- <add the others as they are used>

## Verify before submission
- Node runtime in Mumbai, exact submission cutoff, credit balance, video opens signed out, no machine or personal details in the repo history.
