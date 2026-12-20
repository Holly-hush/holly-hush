# Holly Hush status

Rule: record only real results. Omit secrets, machine names and local paths. If something is unverified, write "unverified".

## Current state
- Updated: 2026-12-20 (time not logged). The newest live check is the one of 2026-12-20, recorded in the section "Shared character, deployed and live-checked on 2026-12-20".
- Milestone in progress: M8. The screens and the routes behind them (group list, integrity check, final reveal with ready ticks and the pairs board, guest playground, forgot password, Amazon links) are merged to `main` but NOT deployed and not live-checked. M4 to M7 are as recorded below. M9 not started
- Branch and latest commit: main / d288ce5 (the status record #62; it changes docs only). The deployed code is `main` at e9db64e (#61, shared character), redeployed on 2026-12-20; #59 (the code email) is included in it.
- Deployment status: deployed to ap-south-1 as stack `holly-hush-dev` on 2026-12-17 and redeployed since; the latest deploy was on 2026-12-20 from `main` at e9db64e (the live result is in the section named above). The routes and template changes merged on 2026-12-18 are in that deploy. The code email from #59 is live: `EmailAssetsUrl` now points at `main` (checked in AWS on 2026-12-19) and a real verification email arrived in the new format (reported by the deployer). The m8-email-template branch has been deleted.
- Roles: draw and recovery side = doramanu; participation and cloud side = Srushti-33; deployer = Srushti-33

## Milestones
| Milestone | State | Exit check result (real output) | Date and time |
|---|---|---|---|
| M0 Org and repo | done | History shows only 17 Dec commits (checked). A fresh clone works on one machine; the other machine: unverified | 2026-12-17 |
| M1 Foundation | done | Contract, workspace, shared types and context files merged (PRs #1, #2, #3, #5). CI on `main` passed after each merge (checked on GitHub) | 2026-12-17 |
| M2 Solver | done | PRs #4 and #6 merged. `draw` and `checkInvariants` implemented; typecheck clean, 55 tests in 10 files pass, CI passed. `repair` is M6 | 2026-12-17 |
| M3 AWS skeleton | done | Stack `holly-hush-dev` created in ap-south-1; CloudFormation accepted runtime `nodejs26.x`. `GET /health` without a token: HTTP 401. `GET /health` with a Cognito ID token for a test user: HTTP 200 with `{"ok":true}`. CORS on the gateway's own 401: not tested | 2026-12-17 |
| M4 Participation | done | Live exit check on the deployed stack with three test users (two members, one outsider), all checks passed: no token 401; create group 201; join 2xx; joining twice 409; status 200 with 2 members, state OPEN, caller is HOST; a member sees no `blocks`; the outsider gets 403 on status, wishlist read and wishlist write; each member reads back only their own wishlist and no status response shows wishlist text; no response contained any of the three users' subs or the word `assignment`; 15 rapid `POST /join` gave 404 x12 and 429 x3, so the throttle triggers. The first two deploys of these routes failed and were fixed: every route returned 500 because the bundle did not load (`Dynamic require of node:https`, fixed in #17), then every route needing the table returned 500 because Lambda's context was used as the injected dependencies (fixed in #20). Unit tests could not see either. Checked later, not in this M4 run: the host-only `blocks` field (M5 row) and a join against the draw on the real table (M7 races). NOT verified: what a failed create leaves behind | 2026-12-17 |
| M5 Draw, reveal, lock | done | Live check on the deployed stack with six test users (script kept out of the repo, 54 checks in all, 0 failed). Exclusions: a member gets 403, the host's exclusion is 200 and bumps the version. Draw: a member gets 403, a stale version 409 VERSION_CONFLICT, the host's draw 200 with state and version only, a second draw 409 WRONG_STATE; nobody can join or edit a wishlist after the draw (409). Reveal: an outsider gets 403, a first reveal without confirming is 409 LOCK_CONFIRMATION_REQUIRED, then everyone reveals once and the result is a valid draw (nobody themselves, the blocked pair respected); a repeat reveal gives the same answer; a reveal holds exactly receiverName, state and wishlist and the wishlist is the recipient's; the host sees `blocks` and a member does not; removal after a reveal is 409 LOCKED. Group logic and routes are also covered by unit tests (see Tests run) | 2026-12-17 |
| M6 Repair | done | `repair` (shortest alternating path) matches a brute-force oracle for every block set, valid draw and leaver at 3, 4 and 5 members, and on seeded samples at 6 and 7. Live, on a drawn five-person group: a member cannot remove someone else (403 NOT_HOST), a member asking to remove the host gets 403 NOT_HOST, the host cannot leave (409 HOST_CANNOT_LEAVE), the host's removal is 200 with repair counts only (changed 1, preserved 3: the four who remain), the removed person becomes an outsider (403), the one person whose match changed has one private notice, and after the repair everyone gets one valid recipient among the four and nobody gets the leaver. Races on the real table, 6 repeats each: two removals at once, exactly one wins (6/6); removal against the first reveal, never a stale or removed recipient (6/6) | 2026-12-17 |
| M7 Proof | done except the optional Hungarian cross-check | Merged: an in-memory leak scan of every route's responses and logs and randomised race tests, 300 seeds each (PR #16); a smoke test that loads and calls the built bundle the way Lambda does, with create, join and read through the real SDK against a local stand-in, which fails against the pre-#20 handler, run by CI after the build (PR #18); tests that give the in-memory repository a change with a matching version but the wrong state, so each state guard refuses on its own, checked by breaking seven guards one at a time (PR #22). Live on the deployed stack: 4 races, 6 repeats each, all 6/6 (two draws at once: exactly one wins and the version rises by 1; removal against the first reveal; two removals at once; a join against the draw: never both, and the final draw covers exactly who is in). Scan of 360 responses: no sub value, no assignment, giver, recipient or hash key, receiverName only in reveals, every wishlist text only to its owner or in a reveal, an unsigned request is 401. Scan of 1160 log lines for the run: no sub, email, id, name, invite code or wishlist, and no line mentions an assignment. The join throttle did not trigger in this run (the script paces its joins); it gave 429 x3 in the M4 check. NOT done: the optional Hungarian cross-check | 2026-12-17 |
| M8 Polish and record | in progress | UI merged to `main` on 2026-12-18 and 2026-12-19 (see Merged and Tests run). The light and dark themes, the phone layout fixes, the profile menu and the sign-up mail check are on `main`. Redeployed on 2026-12-20 (see the section below). NOT done: live checks of sign-up with the emailed code (the email arrived, code entry not reported), forgot password, the five-group limit and `GET /groups`; a look at the phone layout; the demo recording. The final reveal is covered by #62 | 2026-12-18 |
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
| 2026-12-17 13:33 to 13:40 IST | the live check script (kept out of the repo) against the deployed stack: six temporary test users, four group scenarios, four races at 6 repeats, a scan of every response and of the Lambda logs, then cleanup | 54 passed, 0 failed | deployed bundle byte-identical to a fresh build of `main` at ccf9ba0. It wrote real groups to the shared dev table and deleted its 53 items and 6 users afterwards; one group and its invite, and five test users that were there before this run (not from it), were left alone. Run once. The first attempt at 13:20 failed 2 checks before the fix in #20 (every table route returned 500) |
| 2026-12-17 about 14:40 IST (time not logged) | `npm.cmd run typecheck`, `npm.cmd test` on the head of PR #22 | typecheck clean; 24 test files and 231 tests passed | the seven new guard tests; seven state guards in the in-memory repository were broken one at a time and each made at least one test fail, then were restored |
| 2026-12-18 (time not logged) | `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`, `npm.cmd run build -w backend` on `main` at a95ab24 | typecheck clean; 51 test files and 588 tests passed; frontend and backend builds succeeded; no merge-conflict markers in the tracked source | Windows, Node 26. Each pull request merged that day also passed the CI check on GitHub before it was merged. Nothing here ran against the deployed stack |
| 2026-12-18 (time not logged) | all 13 demo screens opened in a browser on the dev server (home, My groups, group page as host and as member, Pairs to avoid, Start a group, Join, Playground, group page after the draw, Reveal my match, Check the draw, group page after the first reveal, Reveal day) | each loaded with its heading; 0 console errors | demo mode only: pretend people kept in the browser, no sign-in, no API calls. The phone layout was not looked at. The real sign-in screens need the Cognito settings and were not part of this run |
| 2026-12-18 (time not logged) | the six-digit confirmation boxes on the sign-in letter, typed into in a browser with the sign-up response faked | the digits moved through the six boxes; 0 console errors | the confirm and forgot-password calls to Cognito have NOT been run for real: unverified |
| 2026-12-19 (time not logged) | `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd test` on `main` at abe3911 | typecheck clean; frontend and backend build succeeded; 56 test files and 665 tests passed | Windows, Node 26. CI passed on each pull request before it was merged. Browser checks in demo mode on the dev server: twelve screens at 390×844 and 768×1024 in both themes had no sideways overflow and no console errors. Not run on that day: anything on a deployed stack (the live results are in #62 and the section named above) |

## Merged on 2026-12-19
Squash-merged into `main`, in this order: #54 (light theme on every screen), #55 (dark theme polish, moving lights and scenes, tab icon), #53 (phone and tablet layout fixes), #52 (sign up with a real mail provider only), #51 (profile menu in the header). #55 was rebased onto `main` after #54 was squashed. #52 and #51 had conflicts with `main`; `main` was merged into each branch and the conflicts were resolved by keeping both sides (CSS in #52; the theme switch beside the profile button in #51). #56 (sidebar with no scrollbar) was closed without merging: the sidebar already looks the same in both themes on `main`, with the same slim scrollbar.

## Merged on 2026-12-18
Squash-merged into `main`, in this order: #38, #39, #40, #28, #30, #33, #31, #41, #34, #43, #45, #44, #46, #29, #48, #36, #42, #32, #49 (#35 and #37 were already on `main`). #47 was closed as a duplicate: `main` already lets a signed-out visitor open the playground through #41. Reviews: GitHub shows an approval on #36 and #48 only; the review of #42 was reported privately and is not visible on GitHub; no approval is recorded on the others.

## Open pull requests
| PR | Author | Reviewer | State |
|---|---|---|---|
| none | | | |

## Blockers
- No blocker on the deploy: the stack was redeployed on 2026-12-20 and live-checked (see the section "Shared character, deployed and live-checked on 2026-12-20").
- Unverified: sign-up with the emailed code; the date rules of the final reveal (ticking before the exchange day, the pairs opening three days after it), which the script of 2026-12-20 did not cover; the phone and tablet layout on a real device after the layout fixes of #63 are on the hosted site; the Amazon.in links opening from a real Reveal.

## Next action
- Both themes are on `main` (light and dark, with moving lights and a clock hand or chimney smoke on some scenes, a theme switch in the header, a profile menu, shared characters and phone layout fixes). Looked at in demo mode and screenshots. The stack was redeployed on 2026-12-20 and checked for the shared character only; the profile menu was seen with a real sign-in on a local copy on 19 Dec. The front end is now built on Amplify from `main` and loads (the page, pictures, character and email images were fetched; the API address is built in); a sign-in on the hosted site is not yet recorded here.
- Srushti-33: run and record the live checks not yet done: sign-up with the emailed code (forgot password, the five-group limit and `GET /groups` are recorded below).
- doramanu: after the deploy, fix whatever the live check finds; look at the phone layout; then the demo recording and the final checks (M9).

## Checked in person on 2026-12-19
| What | Result (real, reported by Srushti-33) |
|---|---|
| Invite link | one person created a group and sent the invite link to three other people; all three joined the group through it |

## Checked in person on 2026-12-20
| What | Result (real, reported by Srushti-33) |
|---|---|
| Forgot password | done on a real phone; worked |
| Layout on a real phone | looked at on a real phone; reported as fine. It was not noted whether the hosted site had the fixes of #63 yet, so it counts only for the build that was on the phone |

Not recorded here: the time taken, and which app or device each person used.

## Five-group limit and `GET /groups`, live-checked on 2026-12-20
Script (kept out of the repo), three temporary users, the deployed API. 20 of 20 checks passed.

| What | Result (real) |
|---|---|
| `GET /groups` for a new person | 200 with an empty list |
| Create five groups | all five accepted (201); the sixth create was refused with 409 `TOO_MANY_GROUPS` |
| `GET /groups` for the host | lists exactly the five, all HOST and active, and only the documented fields |
| Join limit | a second person made four groups, joined one of the first person's (their fifth, accepted), and joining a sixth was refused with 409 `TOO_MANY_GROUPS`; their list showed five (four HOST, one MEMBER) |
| Others | a person in no group still saw an empty list; the host saw the joined group with two members; a non-member got 403 opening a group; `GET /groups` without a token got 401 |
| Cleanup | the three temporary users were deleted. The nine test groups stay in the table (there is no group delete yet) |

## Shared character, deployed and live-checked on 2026-12-20
Merged as #61 (`main` at e9db64e): each member's picked character is stored on the server and shown to the other members on the members list, the pairs board and the reveal screen. Time not logged. This section does not change the rows above.

| What | Result (real) |
|---|---|
| `sam deploy` of `main` at e9db64e | change set: one new Lambda permission added, the API and the router function modified, no resource replaced (the user pool and table were not in it). The stack reported UPDATE_COMPLETE afterwards |
| By hand, two real accounts in one group (the browser, against the deployed stack) | after the sender's window loaded the new front end and opened the group, the other account's Members list showed the sender's character. Before that reload it showed the default ornament: the choice is sent when a group page opens |
| Script, three temporary users, the deployed API (kept out of the repo) | 25 of 25 checks passed: members list shows the picked characters and only the expected fields; an unknown id gets 422 and a clear works; each reveal shows the recipient's character and only the expected fields; the pairs board is closed before everyone ticks (409) and open after; the board shows the right character for every giver and recipient and holds no ids, subs or emails; a pick after the lock is accepted |
| Cleanup | the three temporary users were deleted. The test group stays in the table (there is no group delete yet) |
| Before the merge | typecheck clean; 59 test files and 688 tests passed; the frontend and backend builds succeeded; CI passed on #61 |

NOT checked: the pairs board and the reveal picture in the browser (only the API answers and the demo screens); a character picked on one device and a different default on another, live; sign-up with the emailed code and forgot password.

## AI tools used (for the writeup)
- Claude: planning, drafting of plan, contract review, setup files, the workspace skeleton, shared types and the solver with its tests.
- Codex: not used yet (planned as an independent reviewer later).
- <add the others as they are used>

## Verify before submission
- Node runtime in Mumbai, exact submission cutoff, credit balance, video opens signed out, no machine or personal details in the repo history.
