# Holly Hush status

Rule: record only real results. Omit secrets, machine names and local paths. If something is unverified, write "unverified".

## Current state
- Updated: 2026-12-17, 11:05 IST
- Milestone in progress: M5 (Draw, reveal, lock), group logic in review
- Branch and latest commit: main / 402eaa5 (M5 work is on the `m5-group-logic` branch)
- Deployment status: not deployed
- Roles: draw and recovery side = doramanu; participation and cloud side = Srushti-33; deployer = Srushti-33

## Milestones
| Milestone | State | Exit check result (real output) | Date and time |
|---|---|---|---|
| M0 Org and repo | done | History shows only 17 Dec commits (checked). A fresh clone works on one machine; the other machine: unverified | 2026-12-17 |
| M1 Foundation | done | Contract, workspace, shared types and context files merged (PRs #1, #2, #3, #5). CI on `main` passed after each merge (checked on GitHub) | 2026-12-17 |
| M2 Solver | done | PRs #4 and #6 merged. `draw` and `checkInvariants` implemented; fresh clone: typecheck clean, 55 tests in 10 files pass, CI passed. `repair` is M6 | 2026-12-17 |
| M3 AWS skeleton | not started | | |
| M4 Participation | not started | | |
| M5 Draw, reveal, lock | in progress | Group logic (exclusions, draw, reveal, lock) on an in-memory repository with versioned conditional writes: see Tests run. Not yet on DynamoDB or behind routes | 2026-12-17 |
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

## Open pull requests
| PR | Author | Reviewer | State |
|---|---|---|---|
| M5: group logic (m5-group-logic) | doramanu | Srushti-33 | open |

## Blockers
- None recorded.

## Next action
- Draw and recovery side: finish M5 (routes on top of the group logic once the AWS stack exists), then repair (M6).
- Participation and cloud side: AWS stack (M3) groundwork on a branch; first `sam deploy` announced in chat before it runs.

## AI tools used (for the writeup)
- Claude: planning, drafting of plan, contract review, setup files, the workspace skeleton, shared types and the solver with its tests.
- Codex: not used yet (planned as an independent reviewer later).
- <add the others as they are used>

## Verify before submission
- Node runtime in Mumbai, exact submission cutoff, credit balance, video opens signed out, no machine or personal details in the repo history.
