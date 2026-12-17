# Holly Hush status

Rule: record only real results. Omit secrets, machine names and local paths. If something is unverified, write "unverified".

## Current state
- Updated: 2026-12-17, 11:16 IST
- Milestone in progress: M4 (Participation) is next; M2 and M3 are done; M5 code is merged, live checks pending
- Branch and latest commit: main / a9a9659
- Deployment status: deployed to ap-south-1 as stack `holly-hush-dev` (Cognito, HTTP API with JWT authorizer, router Lambda, DynamoDB table). The deployed code is the M3 version (`GET /health` only); the M5 routes are merged but not deployed
- Roles: draw and recovery side = doramanu; participation and cloud side = Srushti-33; deployer = Srushti-33

## Milestones
| Milestone | State | Exit check result (real output) | Date and time |
|---|---|---|---|
| M0 Org and repo | done | History shows only 17 Dec commits (checked). A fresh clone works on one machine; the other machine: unverified | 2026-12-17 |
| M1 Foundation | done | Contract, workspace, shared types and context files merged (PRs #1, #2, #3, #5). CI on `main` passed after each merge (checked on GitHub) | 2026-12-17 |
| M2 Solver | done | PRs #4 and #6 merged. `draw` and `checkInvariants` implemented; typecheck clean, 55 tests in 10 files pass, CI passed. `repair` is M6 | 2026-12-17 |
| M3 AWS skeleton | done | Stack `holly-hush-dev` created in ap-south-1; CloudFormation accepted runtime `nodejs26.x`. `GET /health` without a token: HTTP 401. `GET /health` with a Cognito ID token for a test user: HTTP 200 with `{"ok":true}`. CORS on the gateway's own 401: not tested | 2026-12-17 |
| M4 Participation | not started | | |
| M5 Draw, reveal, lock | code merged (PR #8), live checks pending | Group logic, DynamoDB repository and the three routes (exclusions, draw, reveal) with tests: see Tests run. The DynamoDB code has not run against a real table, and the M5 routes are not deployed yet, so the live race tests and the response and log scans against the deployed stack are still to do. Needs M4 (create and join) to have a real group to draw | 2026-12-17 |
| M6 Repair | not started | | |
| M7 Proof | not started | | |
| M8 Polish and record | not started | | |
| M9 Final checks and submit | not started | | |

## Tests run
| Date and time | Command | Result (pass/fail counts, real) | Notes |
|---|---|---|---|
| 2026-12-17 10:23 IST | `npm.cmd ci`, `npm.cmd test` | 6 test files passed, 14 tests passed | Windows, Node 26, on `main` at 9785f76 |
| 2026-12-17 10:24 IST | `npm.cmd run typecheck`, `npm.cmd run build` | both completed without errors | same checkout |
| 2026-12-17 10:37 IST | `npm.cmd run typecheck`, `npm.cmd test` | typecheck clean; 10 test files and 55 tests passed | `m2-solver` branch, including an exhaustive early check of `draw` against a brute-force oracle for 3 to 6 members |
| 2026-12-17 11:05 IST | `npm.cmd run typecheck`, `npm.cmd test` | typecheck clean; 13 test files and 88 tests passed | `m5-group-logic` branch. Seven deliberate breakages (no state check, no lock confirmation, no version check on the lock, recipient readable before lock, a read that leaks the assignment, any member may draw, ignored failed lock) each made tests fail, then were reverted |
| 2026-12-17 12:00 IST | `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build -w backend` | typecheck clean; 16 test files and 112 tests passed; backend bundle built (1.3 MB) | `m5-group-logic` branch, with the DynamoDB repository and routes. The repository tests check the requests it would send; they do not prove behaviour on a real table. Five more deliberate breakages (projection includes the assignment, lock without the version condition, whole-map projection for one recipient, logging the whole error, identity read from the body) each made tests fail, then were reverted |
| 2026-12-17 10:55 IST | `sam validate --lint`, `npm.cmd run build -w backend`, `sam build`, `sam deploy` | template valid; build succeeded; stack created | `main` at d2c72f4 |
| 2026-12-17 10:56 to 11:02 IST | `curl` on `GET /health`, unsigned (10:56) and with an ID token | 401 and 200 | exit check of M3 |

## Open pull requests
| PR | Author | Reviewer | State |
|---|---|---|---|
| M3 status and docs update (m3-status) | Srushti-33 | doramanu | this PR |

## Blockers
- None recorded.

## Next action
- Draw and recovery side: run the M5 live checks once the stack is redeployed and M4 can create and join groups, then repair (M6).
- Participation and cloud side: participation routes and the shared auth helper (M4). Any further `sam deploy` is announced in chat first.

## AI tools used (for the writeup)
- Claude: planning, drafting of plan, contract review, setup files, the workspace skeleton, shared types and the solver with its tests.
- Codex: not used yet (planned as an independent reviewer later).
- <add the others as they are used>

## Verify before submission
- Node runtime in Mumbai, exact submission cutoff, credit balance, video opens signed out, no machine or personal details in the repo history.
