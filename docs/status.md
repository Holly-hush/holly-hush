# Holly Hush status

Rule: record only real results. Omit secrets, machine names and local paths. If something is unverified, write "unverified".

## Current state
- Updated: 2026-12-17, 11:35 IST
- Milestone in progress: M6 (Repair) code in review (PRs #10 and #11); M4 (Participation) is next on the other side; M5 live checks pending
- Branch and latest commit: main / 00e40ae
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
| M6 Repair | code in review (PRs #10 and #11), live checks pending | `repair` (shortest alternating path) matches a brute-force oracle for every block set, valid draw and leaver at 3, 4 and 5 members, and on seeded samples at 6 and 7. The remove route does repair and roster change in one conditional write and returns counts only; races tested in memory. The DynamoDB removal has not run on a real table and is not deployed, so the live race tests and the response and log scans are still to do | 2026-12-17 |
| M7 Proof | not started | | |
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

## Open pull requests
| PR | Author | Reviewer | State |
|---|---|---|---|
| #10 M6: repair (m6-repair) | doramanu | Srushti-33 | open |
| #11 M6: remove route (m6-remove-route, based on #10) | doramanu | Srushti-33 | open |

## Blockers
- None recorded.

## Next action
- Draw and recovery side: after review, merge #10 then #11; then the M5 and M6 live checks once the stack is redeployed and M4 can create and join groups.
- Participation and cloud side: participation routes and the shared auth helper (M4). Any further `sam deploy` is announced in chat first.

## AI tools used (for the writeup)
- Claude: planning, drafting of plan, contract review, setup files, the workspace skeleton, shared types and the solver with its tests.
- Codex: not used yet (planned as an independent reviewer later).
- <add the others as they are used>

## Verify before submission
- Node runtime in Mumbai, exact submission cutoff, credit balance, video opens signed out, no machine or personal details in the repo history.
