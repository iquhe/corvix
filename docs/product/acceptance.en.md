# Corvix acceptance scenarios for the first release

[English](acceptance.en.md) / [简体中文](acceptance.md)

[Project home](../../README.md) / [Requirements](requirements.en.md) / [Modules](../architecture/modules.en.md)

<a id="a28-parallel"></a>

## Cross-project reminders and parallel development

[bd0bc76](https://github.com/iquhe/corvix/commit/bd0bc76414f68ee0845ab96c46e96e8114bb2100) · [Windows x64 CI](https://github.com/iquhe/corvix/actions/runs/53168237182) · [#277](https://github.com/iquhe/corvix/issues/277)

**Live development.** Two same-named Corvix checkouts shared a baseline and an isolated scheduler. One team refined interruption reminders and the other prioritized projects needing attention. Cancelling one preview per project started no work. Four subsequent confirmations led to six role runs. The development runs overlapped, as did all four read-only checks. Each project's tester and architect verified the same delivery. All nine selections through the inbox navigation logic reached the intended task. Both projects stayed complete after restart with no new runs.

**Desktop checks.** Computer Use on macOS and offline regression tests on both platforms used synthetic data and a loopback service. These checks are separate from the live handoffs.

1. [Projects](../assets/desk-project-overview.png) lists pending work and exceptions before projects with only running tasks. An expanded exception list stays with its project when a status change reorders the rows.
2. [Chat reminders](../assets/desk-chat-inbox.png) distinguish a restart, a lost connection and an unconfirmed stop. Other reasons get a generic prompt. A stale request cannot be approved after restart. Returning to the previous chat preserves the draft.
3. Release a delayed handoff reply after switching to the second project. Only the original task changes. The current conversation stays selected and no panel opens automatically. Viewing and returning issued no additional business requests, decisions, verification commands or patch writes.

The macOS suite passed 1,324 tests and skipped 8 Windows-only tests. The Windows desktop job timed out during installer checks on its first attempt. After rerunning only that job on the same commit, all seven Windows x64 jobs passed, with 192 Node tests passing and 8 skipped. The test engineer and architect independently reviewed the candidate. Live role runs used macOS. Hosted Windows tests were offline and did not cover physical Windows devices or cross-device sync.

```sh
npm run build
node --test test/chat-inbox.test.mjs test/project-overview.test.mjs test/handoff-inbox.test.mjs
node scripts/start.cjs test/chat-inbox.electron.cjs
node scripts/start.cjs test/project-overview.electron.cjs
node scripts/start.cjs test/handoff-inbox.electron.cjs
```

<a id="a28-chat"></a>

## Approval and recovery reminders for project chats

[6d0e834](https://github.com/iquhe/corvix/commit/6d0e8344fcd5b9e2c93745bae6e80d86b2745bdb) · [Windows x64 CI](https://github.com/iquhe/corvix/actions/runs/53164165406) · [#276](https://github.com/iquhe/corvix/issues/276)

1. Interrupt a chat awaiting patch approval, restart the scheduler and request a patch in a second project with the same name and chat title. The [Pending items](../assets/desk-chat-inbox.png) view lists one pending approval and one run to verify. Project numbers and short task IDs distinguish them without exposing patches, command arguments or full paths.
2. On macOS, Computer Use entered a draft in a third chat and opened the live request. Only the original chat showed the decision buttons. The interrupted run opened from the project exception count with a verification prompt. Both returns preserved the draft. Both reminders remained visible. Four selections issued no additional business requests, decisions, verification commands or patch writes.
3. Offline checks cover masked requests, conflicts, limits, withdrawal, stop requests, disconnection, double clicks and replacement during selection. A task with a handoff retains both links and counts once. Team counts stay separate. Role chats and team children do not add ordinary chat reminders. The approval transaction, execution permissions and storage are unchanged.
4. macOS passed 1,322 tests and skipped 8 Windows-only tests. All seven Windows x64 jobs passed, with 190 Node tests passing and 8 skipped. The test engineer and architect independently verified the change. Physical Windows hardware, live model endpoints and approval storage failures tracked in [#267](https://github.com/iquhe/corvix/pull/267) are outside this check.

```sh
npm run build
node --test test/chat-inbox.test.mjs test/handoff-inbox.test.mjs test/project-overview.test.mjs
node scripts/start.cjs test/chat-inbox.electron.cjs
```

<a id="a28-inbox"></a>

## Cross-project handoff reminders and navigation

[cfe57a5](https://github.com/iquhe/corvix/commit/cfe57a50d978cbf8fee183517fae0d27c2978839) · [Windows x64 CI](https://github.com/iquhe/corvix/actions/runs/53161038004)

1. Give two conversations the same title in two projects with matching names. Return a reply to the first handoff and simulate HTTP 503 for the other. Restart the scheduler. The [Pending items](../assets/desk-handoff-inbox.png) view shows both. All three views agree on project numbers. Matching titles also have short task IDs. Returned, archived and stale replies leave the list. Child tasks do not inflate counts.
2. In the [project view](../assets/desk-handoff-projects.png), a reply awaiting return counts as pending and an unknown outcome counts as an exception. A pending approval takes priority. Running and failed team tasks retain both task and handoff links. Ordinary team tasks with unique titles keep their compact labels. Approvals for ordinary chats stay in the original chat.
3. On macOS, Computer Use entered a draft in the second project and opened the first reply. Nothing was selected and preview was disabled. Returning restored the draft. Opening the exception count led to the second project and a prompt to verify the outcome and bill. Both items remained pending. Restart and navigation generated zero additional business requests.
4. Offline regression checks cover 1280 × 810 and 720 × 520 windows, duplicate clicks, workspace changes during selection, version mismatches and lost connections. Both selection and opening must match the source task. The client used synthetic projects and a loopback service.

The [initial run](https://github.com/iquhe/corvix/actions/runs/53156125424) timed out during installer checks and passed a single-job retry. Architecture review found missing task links and indistinguishable projects. The [first fix](https://github.com/iquhe/corvix/actions/runs/53160544396) exposed a regression in ordinary task labels. The final version preserves the original assertion and adds regression coverage for all three cases.

The macOS regression suite passed 1,317 tests and skipped eight Windows-only tests. All seven Windows x64 CI jobs passed on the final commit. On Windows, 185 Node tests passed and eight were skipped. The test engineer and architect independently verified the fixes. Physical Windows devices and live model collaboration remain outside this check.

```sh
npm run build
node --test test/handoff-inbox.test.mjs test/handoff.test.mjs test/project-overview.test.mjs
node scripts/start.cjs test/handoff-inbox.electron.cjs
node scripts/start.cjs test/project-overview.electron.cjs
node scripts/start.cjs test/palette-search.electron.cjs --projects
```

<a id="a27-drafts"></a>

## Handoff drafts and closing a window

[9aabfd3](https://github.com/iquhe/corvix/commit/9aabfd3196d6e7376de8264349832ea307971794) · [Windows x64 CI](https://github.com/iquhe/corvix/actions/runs/53149933788)

This covers the handoff and window close portion of [#271](https://github.com/iquhe/corvix/issues/271). The new-task form awaits coordination with [#267](https://github.com/iquhe/corvix/pull/267).

1. Add a note, one item and a recipient. Reopen the panel in the same task and check the text and valid selections. Check isolation across projects, tasks, outgoing notes, return notes and individual return records.
2. Recheck selections when a recipient, item or version changes. Reopening never restores approval. Canceling preview keeps the draft. Only explicit discard or a successful receipt for that draft should clear it. Check the record and billing if the final outcome is unknown.
3. On macOS, Computer Use covered closing and reopening the panel, returning to edit after a close attempt and exiting with a hidden handoff draft. The isolated window made zero business requests. A separate scheduler test sent one request to a local loopback service. Returning the answer wrote a local record without a second request.
4. Check empty windows, home input, regular chats, both handoff directions, hidden handoffs, already returned text and queued messages. Tests include a pending canvas save and a failed write followed by canceling the exit. Expired returns and closed team tasks retain read-only notes. Those notes, handoffs for removed tasks and whitespace alone do not block closing. Drafts stay in memory. This protection applies to normal window closing and cannot recover a crash or forced exit.

On macOS, 1,307 tests passed with eight Windows-only skips. All seven Windows x64 jobs passed with 176 passing Node tests and 8 skips. Client checks used synthetic data and local loopback. Physical Windows hardware and live billing were outside the test. The test engineer and architect independently approved this portion.

```sh
npm run build
node scripts/start.cjs test/handoff-draft.electron.cjs
node scripts/start.cjs test/window-drafts.electron.cjs
node scripts/start.cjs test/chat-draft.electron.cjs
node scripts/start.cjs test/project-isolation.electron.cjs
```

<a id="a27-focus"></a>

## Workbench actions, workflow templates and round results

[#272](https://github.com/iquhe/corvix/issues/272) · [0187851](https://github.com/iquhe/corvix/commit/018785154e72bd42f9c2aae1898d8996395fc9e7) · [Windows x64 CI](https://github.com/iquhe/corvix/actions/runs/53142263078)

1. At 1280 × 810 and 720 × 520, check first use, a configured model, an existing project, a missing local tool and a disconnected scheduler. General project chat actions went from four to two. The + next to a project keeps its scope. Setup still opens shared settings. Disconnection disables creation.
2. Choose the bug-fix template under 自动化, open its task form and return. Verify the selection stays in place. Click 编辑 to inspect nodes and dependencies. Editing and previewing make no model requests.
3. Open the team and workflow confirmation dialogs. The latest formal results appear first, with separate entries when one tester covers two nodes. Expand earlier questions, failures, consultations and skipped dispatches. Cancel and verify the task is unchanged. A change to the task version or confirmation target invalidates the old dialog.
4. All 32 mixed review cases and 32 question-only controls passed across eight sizes. At 720 × 520, add two questions, two new files and one tracked change. On the Mac, both short questions fit side by side. Clearance under the preview button increased from one to 50 pixels on Mac. Windows CI also measured 50 pixels. Longer questions scroll.

Computer Use on macOS covered project chat, sessions, workspace, choosing and editing a template, expanding history and canceling. Neither isolated window dispatched work. On macOS, 1,306 tests passed with eight Windows-only skips. All seven Windows x64 jobs passed with 176 passing Node tests and 8 skips. Client checks used synthetic data and local loopback. Physical Windows hardware and live billing were outside the test. The test engineer and architect independently approved the changes.

```sh
npm run build
node scripts/start.cjs test/workbench.electron.cjs --focus
node scripts/start.cjs test/workflow-labels.electron.cjs
node scripts/start.cjs test/team-decision.electron.cjs
node scripts/start.cjs test/review-scope.electron.cjs
node scripts/start.cjs test/inbox-focus.electron.cjs
```

<a id="a27-review"></a>

## Recipients and files for each review group

[#270](https://github.com/iquhe/corvix/issues/270) · [c8a422e](https://github.com/iquhe/corvix/commit/c8a422ec85a3271b7f89ffa05a663ea5b37a4f8c) · [Windows x64 CI](https://github.com/iquhe/corvix/actions/runs/53136981898)

On macOS, 1,306 tests passed with eight Windows-only skips. All seven Windows x64 jobs passed, including 176 passing Node tests and eight skips by platform or filter. An earlier candidate did not complete installation checks. An intermediate run timed out in ACP cleanup. Another found a stationary caret in the hidden window. The final run passed with explicit focus and key event checks. On Mac, 16 additional cases with two new files and two questions passed. At 720 × 520 the reply button cleared the bottom edge by just one pixel. [#272](https://github.com/iquhe/corvix/issues/272) tracks this layout constraint. The test engineer and architect independently approved the revised candidate.

1. Open a task with a question and an interrupted review. In Reply, exclude orders.csv, select the new export.md and type an answer. Switch to Retry and check that only orders.csv is selected. A separate question in a team task hides the diff selector.
2. Open the question in the role conversation. Return via 返回任务中心 and 查看任务 separately. Verify the group, text and both checkboxes each time. Computer Use on a Mac confirmed the workflow preview included only the test engineer and export.md. Canceling added zero requests.
3. For team tasks and workflows, approve each group first in separate runs. Compare loopback requests with the corresponding previews, including recipient and file markers. A reviewer who already passed receives no repeat. Separate projection checks covered file reordering and version changes.
4. On macOS, 32 mixed review cases and 32 question-only controls passed across eight window sizes from 720 × 520 to 1536 × 960. Checks included on-screen position and hit testing. Windows desktop CI also checked the 32 mixed cases.

```sh
node --test test/review-scope.test.mjs test/reply-draft.test.mjs test/ui-view.test.mjs
node scripts/start.cjs test/review-scope.electron.cjs
node scripts/start.cjs test/inbox-focus.electron.cjs
```

<a id="a27-picker"></a>

## Choose recipients before sending a project question

[#269](https://github.com/iquhe/corvix/issues/269) · [35a9ac5](https://github.com/iquhe/corvix/commit/35a9ac5cdb695dc4b711665f4cd350a6290a1691) · [Windows x64 CI](https://github.com/iquhe/corvix/actions/runs/53134981336)

On macOS, 1,305 tests passed with eight Windows-only skips. All seven Windows x64 jobs passed, including installation and uninstall checks. The Windows Node suites reported 164 passes and eight skips. An earlier Windows uninstall hit the busy-app guard and an installer rerun did not finish. A separate hidden-window check saw a stationary caret. The test now verifies document focus, the input and its selection over three left/right cycles. Installer protections and timeouts are unchanged. Both the test engineer and the architect passed the revised candidate in independent reviews.

1. Write a question and click @. Press ↓ to highlight the second available agent. Move the pointer over a different row and press Return. Check that the keyboard selection wins and the question stays intact. No message, interruption or queued turn should be created.
2. Add, replace and remove recipients. Exercise an empty search, disabled roles, focus changes and simulated IME composition. An unresolved mention requires a choice. Check regular email addresses and file names containing @.
3. In the first selection on a Mac, Computer Use recorded one Down key and one Return. The test engineer was selected, the draft stayed intact and the interceptor saw zero business commands. A separate in-flight loopback check covered interruption and queuing. Scheduler tests verified zero sends on cancel and one isolated request per confirmed recipient.

```sh
node --test test/consult.test.mjs
node scripts/start.cjs test/consult-picker.electron.cjs
node scripts/start.cjs test/chat-draft.electron.cjs
```

<a id="a26-parallel"></a>

## Parallel development across two projects

[#266](https://github.com/iquhe/corvix/issues/266) · [aa99cb7](https://github.com/iquhe/corvix/commit/aa99cb7135bd49767e0af4fa93936ed18f12633b) · [Windows CI](https://github.com/iquhe/corvix/actions/runs/52918656894)

**Maintainer run.** One Corvix scheduler managed two isolated checkouts of the public desktop client. The local test harness selected projects, inspected previews and confirmed dispatches. One project changed exception ordering and the other enabled independent workspace search. They edited separate files. Both development runs overlapped, as did the four read-only reviews. Each project's tester and architect checked the same delivery. Canceling the first preview for each project started no work.

Six project switches produced no wrong selections. Four dispatch confirmations started six subscription runs. All returned replies and exited normally. Neither workflow required rework. After manual acceptance and restart, both stayed complete without further dispatch. The maintainer also fixed a display name collision during integration. These count as two internal use cases for [#44](https://github.com/iquhe/corvix/issues/44). No external interviews were conducted.

**Offline reproduction.** The windows below use synthetic records. Append `--manual` to either of the last two commands for interactive testing.

1. Open 收件箱 → 项目 and expand [both exceptions under 商城](../assets/desk-project-verify.png). The older item awaiting verification comes first. Open 核对退款回执 to check the project and task. Neither action retries work.
2. Enter [`独立空间 架构 检查`](../assets/desk-project-independent.png) in global search. Press Enter to open 发布前检查. Reverse the terms in the library and verify the same record. The hidden directory identifier must return no matches.
3. Search for [`独立空间 统计`](../assets/desk-project-disambiguate.png). Two tasks share a display name and six initial ID characters. The seventh character distinguishes them. Append `#a321dfa` to open 个人回执. In the library use `#a321dfe` to open 项目回执.

Computer Use on macOS verified ordering, navigation and duplicate names. The Mac suite passed 1,305 tests with eight Windows-only skips. Windows x64 CI passed 164 Node tests and seven packaging checks, with eight Node tests skipped. Two earlier cross-project runs hit the 60-second window limit. Waiting for the input value after each edit brought the combined search step to 22 seconds with the original timeouts and assertions. Both independent reviewers cleared the final code. The Windows checks used offline samples without live models.

```sh
npm run build
node --test test/project-overview.test.mjs test/palette-search.test.mjs test/task-inbox.test.mjs test/inbox-progress.test.mjs
node scripts/start.cjs test/project-overview.electron.cjs
node scripts/start.cjs test/palette-search.electron.cjs --projects
```

<a id="a25-scope"></a>

## Review replies and retries separately

[#257](https://github.com/iquhe/corvix/issues/257) · [004dad2](https://github.com/iquhe/corvix/commit/004dad2f301bc2a678cff8c5a7f1c679015b26ba) · [Windows CI](https://github.com/iquhe/corvix/actions/runs/52914610100) · [Team task](../assets/desk-review-scope-standard.png) · [Workflow](../assets/desk-review-scope-flow.png)

1. Verify an interrupted process before starting another batch. Checking local exit never starts another run or confirms provider billing.
2. When one reviewer asks a question and another has no conclusion, switch between 答复 (Reply) and 重试 (Retry). Each group retains its own window draft. A reply requires text. First-time recipients are also kept separate when batches differ.
3. Inspect recipients, text and possible additional charges for each preview. A confirmation covers only the roles shown. Roles that passed are excluded. After either batch finishes, check the remaining roles again. A retry may raise another question. Independent @ consultations do not replace formal reviews.
4. Loopback tests covered both approval orders, cancellation, stale approvals, restarts and previous nodes. Actual recipients and messages were compared with previews. Computer Use on a Mac checked one passing analyst, a tester asking a question and a failed architecture review. Both previews were canceled without new requests. The scheduler tests separately approved both groups.

macOS passed 1,301 tests with eight Windows-only skips. Windows x64 CI passed 160 Node tests and seven packaging checks. Both independent reviewers cleared the candidate. These synthetic tests used no live providers or billing. Build first. Append `--manual --flow` to the second command for the three-role demo.

```sh
node --test test/review-scope.test.mjs
node scripts/start.cjs test/review-scope.electron.cjs
node scripts/start.cjs test/inbox-progress.electron.cjs
```

<a id="pr253"></a>

## Checking accepted deliveries against Git

[PR #253](https://github.com/iquhe/corvix/pull/253) · [00746ff](https://github.com/iquhe/corvix/commit/00746ff75c112dc54fc21823f5cc756d860ea8d6) · [b8bbe00](https://github.com/iquhe/corvix/commit/b8bbe009325e6feb09df33d8fa39228d668ce89e) · [Windows CI](https://github.com/iquhe/corvix/actions/runs/52911730607) · [Rework options](../assets/desk-rework-limit.png)

- In both team tasks and workflows, committing the accepted contents preserves acceptance. Removing a tracked file from the index and committing that deletion while keeping a local copy invalidates acceptance at both steps. Committing the original content again restores it.
- This check covers files tracked at the task baseline. If a new file was first committed during the task before acceptance, removing it from Git while retaining a local copy can still preserve acceptance. Verify the committed file list before delivery.
- Separate checks cover ignored copies, case-only renames and 201 files crossing a batch boundary. When stored credentials are unreadable, changing bindings or removing a service preserves the reference needed to clean old records. Unresolved entries block CLI dispatch and service checks.
- On a Mac, Computer Use verified zero completed tasks, one failed task and one inbox exception after reopening the sample. A pending unreadable entry blocked both the reread and the service check. The loopback service received no new requests.
- The PR head passed 114 targeted checks. The integrated candidate passed 1,294 macOS tests and skipped eight Windows-only cases. All seven Windows x64 CI jobs passed, including 153 Node tests and seven packaging checks. The tests used synthetic data without live models or the system keychain.
- Run `node --test test/acceptance-index-removal.test.mjs test/acceptance-batch.test.mjs test/team-ending.test.mjs` to repeat the Git checks.

<a id="a26-isolation"></a>

## Isolation between projects with the same name

[#265](https://github.com/iquhe/corvix/issues/265) · [d241a94](https://github.com/iquhe/corvix/commit/d241a94dfd420f7ae1728189bce4134918c4211a) · [Windows CI](https://github.com/iquhe/corvix/actions/runs/52909910271) · [Draft and skill selection](../assets/desk-project-isolation.png)

Two temporary Git repositories named orders share a test profile, a model name and one local loopback service. The checks inspect actual request bodies, decisions and files in the worktrees. The sidebar index and role directory are shared within the app.

| Check | What the tests verified |
| --- | --- |
| Conversations | Resume both threads in reverse order after restart. A late reply only updates its original thread. |
| Drafts and next turns | Switching preserves draft text and skill choices in the same window. A stale send is rejected. Queued text stays with its conversation across restarts. Canceled and stale previews send nothing. Ordinary drafts have no restart guarantee. |
| Skill attachments | Identically named project skills with the same relative attachment path require separate activation. Each read_skill_file call returns its own content. A selection from another project is rejected before dispatch. |
| Handoffs and consultation | The handoff body matches the preview. File selection shares a relative path and status only. No file body, draft or conversation history was included. Cancellation and partial return issue no additional request. Parallel consultation rejects a role bound to another project. Late replies stay with the original consultation. |
| Approvals | Two patches for the same file name wait concurrently. An operation or approval ID from the other project is rejected. One approval and one rejection are verified against both source repositories, both worktrees and the saved decisions after restart. |
| Recovery | Restart during an in-flight handoff or pending patch. Old approvals are invalid. Verification and archival do not resend or consume the other project's queued message. |

Computer Use on a Mac checked drafts, project skills and the complete handoff preview before cancellation. There were no additional loopback requests after setup. A separate automated window check delayed and rejected a stale request. macOS passed 1,224 tests with eight Windows-only skips. Windows x64 CI passed 138 Node tests and seven packaging checks. Both independent reviews passed.

The [first Windows run](https://github.com/iquhe/corvix/actions/runs/52907697370) passed the window assertions but failed with EPERM when deleting temporary Git repositories. The runner now performs and verifies that cleanup after Electron exits. The [second run](https://github.com/iquhe/corvix/actions/runs/52908485759) stalled during MSI installation for an unconfirmed reason. It was canceled after the same commit passed a complete rerun.

These checks cover the listed local flows. Live models, provider-side retention, physical Windows hardware and arbitrary file uploads were outside this run. Build first, then run the commands below. Add `--manual` to the second command to explore the isolated sample and cancel a preview.

```sh
node --test test/project-isolation.test.mjs
node scripts/start.cjs test/project-isolation.electron.cjs
```

<a id="a26-overview"></a>

## Find team tasks by project in the inbox

[#264](https://github.com/iquhe/corvix/issues/264) · [f760f18](https://github.com/iquhe/corvix/commit/f760f18d5adc8bf416c108a0f2b4ca2cff35d516) · [Windows CI](https://github.com/iquhe/corvix/actions/runs/52905205083) · [Expanded project tasks](../assets/desk-project-overview.png)

- Open 收件箱 → 项目 (Inbox → Projects). Each team task counts once even when several roles run in parallel. Approvals take priority. Tasks awaiting verification appear under Exceptions. The existing 待我处理 (Needs my attention) tab includes these, so its total may differ from the Pending column.
- Completed, closed and manually terminated tasks are excluded. An accepted task that the scheduler flags as changed still appears under Exceptions. Projects with identical names are grouped by source and numbered for display. Records without a project name are grouped under 独立空间 (Independent space).
- Click a nonzero count. A single match opens through the existing inbox navigation checks. Multiple matches expand in place. Opening a task requires a current selection receipt and does not approve, retry or dispatch work. Navigation is disabled while disconnected. Finish or cancel a new team form before switching tasks.
- On a Mac, Computer Use opened identically named tasks from two projects, an exception and a running task, and verified draft protection. A separate loopback test restarted the scheduler with four roles awaiting verification across three tasks. Checking the roles and canceling the retry preview sent no duplicate requests.
- macOS passed 1,216 tests and skipped eight Windows-specific tests. Windows x64 CI passed 130 Node tests and seven packaging checks. Both independent reviewers cleared the candidate. Client validation used synthetic projects without paid model calls or physical Windows hardware. Exceptions follow task creation order. Older records that lack a source directory identity use their path and may appear separately.

Run these after building. Add `--manual` to the last command to interact with the sample window.

```sh
node --test test/project-overview.test.mjs test/inbox-progress.test.mjs test/task-inbox.test.mjs
node scripts/start.cjs test/inbox-progress.electron.cjs
node scripts/start.cjs test/project-overview.electron.cjs
```

<a id="a26-projects"></a>

## Identifying team tasks across projects

[#262](https://github.com/iquhe/corvix/issues/262) · [#263](https://github.com/iquhe/corvix/issues/263) · [c684e60](https://github.com/iquhe/corvix/commit/c684e60ee9abb424edc690750f197f6b09313513) · [Windows CI](https://github.com/iquhe/corvix/actions/runs/52902162171)

- In [global search](../assets/desk-project-search.png), type `导出 架构` to see two export tasks with an architect. Add `门店` to find the store task, press Return and check the goal. Project names, titles and role names can appear in any order. All terms must match one record. Direct matches come first and share the 80-result limit.
- In the [inbox](../assets/desk-project-inbox.png), select the other export task and check its goal and the pending count. Unique titles stay compact. If both names match, a short task code distinguishes the records. Navigation and approval continue to use the original identity.
- In the [library](../assets/desk-project-library.png), try `门店`, then `商城 发票`. The latter returns nothing because the invoice belongs to the other project. Search for `架构 #15c209b` to locate a specific task. Project search uses the last folder name from loaded data. It excludes parent directories, full paths, message text and task descriptions.
- Task center search still uses titles and role names. Workflows, permissions, dispatch, approvals and billing are unchanged.
- Computer Use on a Mac verified the above interactions in an isolated Electron client using synthetic tasks and selection receipts. Automated checks covered a narrow window, composition events, navigation, draft retention and unexpected commands. Physical Windows hardware and live models were outside this run.
- macOS passed 1,209 tests with eight Windows-specific skips. Windows x64 CI passed 123 Node tests and seven packaging checks. Both independent reviewers cleared the candidate. The [initial Windows run](https://github.com/iquhe/corvix/actions/runs/52900894636) stalled during the MSI step. It was canceled after the same commit passed a complete rerun.
- 独立空间 (independent space) is a fallback label. Search by title, role or displayed short code instead. Filtering or reordering preserves codes. If duplicate tasks are added or removed, use the current display.

After building, run these checks. Append `--manual` to the last command to explore the isolated sample.

```sh
node --test test/palette-search.test.mjs
node scripts/start.cjs test/palette-search.electron.cjs
node scripts/start.cjs test/palette-search.electron.cjs --projects
```

<a id="a25-search"></a>

## Find a team task by title and assigned role

[#259](https://github.com/iquhe/corvix/issues/259) · [844351c](https://github.com/iquhe/corvix/commit/844351cd356e5b61ec7fc1af0ebfa219d57c6094) · [Windows CI](https://github.com/iquhe/corvix/actions/runs/52890519827) · [Search screenshot](../assets/desk-search-roles.png)

macOS passed 1,198 Node tests and skipped eight Windows-specific cases. Windows passed 107 Node tests and seven packaging checks. Both testing and architecture reviews passed.

- Enter “导出 架构” or reverse the terms in global search. Every word must occur in the same task’s title or assigned role names. Direct matches stay first. Tasks appear once within the existing limit of 80 results. The extra matches use the loaded queue without reading messages, paths or separate consultations.
- On a Mac, Computer Use checked word order, keyboard and mouse navigation, member results and empty results for an unassigned role. Opening a result clears a local task filter only when it hides the target. An unfinished plan remains in place. Electron also checked narrow windows, long names, Enter during composition and unexpected commands.
- When a status filter hides the target, opening it also resets the local search text. If the parallel worktree report is open, leave that report to see the selected task.
- For the real development trial, Corvix ran one developer and two parallel read-only reviewers in an isolated local copy. All three returned complete responses and exit records. Both reviewers checked delivery v1.4. Acceptance survived a scheduler restart without another dispatch. The maintainer added navigation fixes, search guidance and desktop regression tests. Desktop samples were separate from this live trial.
- After building, run `node --test test/palette-search.test.mjs` and `node scripts/start.cjs test/palette-search.electron.cjs`. These tests use synthetic data and require no account or model. The Windows x64 checks used a hosted GitHub runner. Physical IME candidate selection remains untested.

<a id="a25-recovery"></a>

## Resuming interrupted reviews

[#258](https://github.com/iquhe/corvix/issues/258) · [5792d20](https://github.com/iquhe/corvix/commit/5792d206ebcd1668e8ee4233cba2a14369e797a2) · [Windows CI](https://github.com/iquhe/corvix/actions/runs/52886855786) · [Inbox screenshot](../assets/desk-inbox-recovery.png)

The final run included the full idle timeout. macOS passed 1,194 Node tests and skipped eight Windows-only cases. Windows passed 103 Node tests and seven packaging checks. Both testing and architecture reviews passed.

1. Open the interrupted role from the inbox. Check that the process and its children have exited, then choose 核实进程与磁盘. If the result remains unknown, check the original conversation, files and service bill.
2. Return to the task and preview the retry. Check the role, version and read-only scope. If the version is unchanged, a reviewer who already passed can sit out the retry. Canceling sends nothing. Confirming may incur another charge.

Both platforms tested two consecutive interruptions in a team task and a workflow. Each used a temporary repository and a loopback service. The tests checked operation IDs, lease generations, the previous verdict and the delivery version. Each case made three initial task requests and two explicitly approved retries for the missing role. Restarts and stale approvals caused no extra requests. When the loopback service released an old response, its verdict stayed out of the next request and the task board. The original connection may have closed. This test cannot establish whether a provider processed or billed the request. Counts exclude service setup probes.

In a separate workflow, the fifth request stayed idle after two interruptions. The lease was still held at every 30-second sample through 150 seconds. Timeout was observed after about 180.13 seconds on macOS and 180.25 seconds on Windows x64. The sixth request followed fresh approval. The task remained complete after acceptance and a scheduler restart. Computer Use on a Mac also verified the single-role read-only preview and cancellation. Windows ran on a hosted runner. Physical power loss and real provider billing were outside scope.

**Offline reproduction** — On Windows, run `node scripts/windows/build-host.cjs` first. Run `node --test test/inbox-progress-recovery.test.mjs`. Set `CORVIX_TEST_LONG_RECOVERY=1` for this command to include the full 180-second wait. The desktop check follows below. See the [existing upgrade checks](install-checklist.en.md) for older builds.

<a id="a25-inbox"></a>

## Parallel reviews in the inbox

[#255](https://github.com/iquhe/corvix/issues/255) · [#256](https://github.com/iquhe/corvix/issues/256) · [Desktop screenshot](../assets/desk-inbox-progress.png) · [9c80270](https://github.com/iquhe/corvix/commit/9c80270e66d08f1d98fe6a2eeca392167b769631) · [Windows checks](https://github.com/iquhe/corvix/actions/runs/52881465825)

- The inbox counts tasks. The number on each review card counts roles whose processes still need checking. The arrow follows the existing approval or verification target. An earlier round, an unrelated workflow step or a separate consultation cannot supply a passing result for the current review.
- When results from separate workflow nodes cannot be grouped reliably, the card keeps its compact summary. It still opens the same task.
- On a Mac, Computer Use opened three offline tasks after the scheduler restarted. Checking the first of two interrupted reviews moved the arrow from testing to architecture. Checking both left both results unknown. The other cards kept the question and the passing verdict. The task with a passing review offered a preview for only one role. The loopback service still had nine task requests after four manual checks.
- To reproduce, build the client and prepare Electron. On Windows run `node scripts/windows/build-host.cjs` first. Run `node --test test/inbox-progress.test.mjs` and `node scripts/start.cjs test/inbox-progress.electron.cjs`. The Windows workflow isolates temporary files and removes them after Electron exits.
- macOS passed 1,191 Node tests and 34 Electron scripts, with eight Windows-only cases skipped. The Windows x64 runner passed 100 Node tests and seven packaging checks, including separate coverage of restart and MSI rollback. Testing and architecture both approved the candidate. The desktop used synthetic data. No real model service, production credentials or billing were tested.

<a id="claude-agent-teams"></a>

## Claude Agent Teams feasibility

[#252](https://github.com/iquhe/corvix/issues/252) · [Technical assessment in Chinese](claude-agent-teams.md) · [Settings screenshot](../assets/desk-claude-boundary.png) · [7d6549f](https://github.com/iquhe/corvix/commit/7d6549fee6d83459f860d94ef75420efea3bde3e) · [Windows CI](https://github.com/iquhe/corvix/actions/runs/52492531052)

- **Decision** — Keep Agent Teams off. Our task, review and text-chat clients use `-p`. The [vendor documentation](https://code.claude.com/docs/en/agent-teams) limits teammate creation to interactive sessions. The terminal offers no trusted per-member evidence of permissions, costs, shutdown or revision ownership. Use Task center for independent checks and approvals.
- **Mac desktop** — Computer Use verified four entries, a separate launch confirmation and no launch on login verification or preview cancellation. One approved launch passed `0` in both the process environment and session settings to an offline fixture. Simulated completion, verdicts, zero cost and a shutdown refusal stayed in the terminal. The local process exited on explicit stop. No task or usage appeared. A restart restored neither chat consent nor a running terminal.
- **Cost and scope** — Each active teammate has its own [token usage](https://code.claude.com/docs/en/costs#agent-team-token-costs). A synthetic 2,500 tokens per session totals 7,500 for a lead and two teammates before coordination. Missing usage or billing remains unknown. Claude Code 2.1.351 showed a welcome screen and a connection message before exiting offline with empty input. No live teammates or model prompts were used. Managed overrides, real charges, split panes and remote cancellation remain unverified.
- **Reproduce** — After installing dependencies and Electron, run `node scripts/windows/build-host.cjs` first on Windows. Run `node --test --test-name-pattern="Agent Teams" test/terminal-chat.test.mjs test/usage.test.mjs`. Windows CI uses a native executable fixture.
- **Results** — macOS passed 1,180 tests with eight Windows-specific cases skipped and all 21 Electron scripts passed. Windows x64 passed 79 general Node tests, 10 ConPTY tests and 7 packaging tests, plus desktop reopening, MSI installation, upgrade and rollback. Both independent reviewers approved the assessment.

<a id="interactive-terminal"></a>

## Embedded terminal in Git projects

[#251](https://github.com/iquhe/corvix/issues/251) · [46a8207](https://github.com/iquhe/corvix/commit/46a820707b0e34377a903206134f63ec8f0685eb) · [Windows x64 CI](https://github.com/iquhe/corvix/actions/runs/52489088544)

- **Opening a terminal** — Set an opening preference in Terminal agents. New Git project chats show a launch preview when CLI is the default. Cancelling returns to chat without starting a process. A manual launch needs a fresh confirmation of the executable and worktree. Previous chat approvals, spent tokens, a mismatched session and a replaced binary cannot authorize it.
- **Mac desktop** — Computer Use exercised an isolated Apple silicon workbench and an ad hoc signed app with a Chinese project name and a program path containing spaces. Checks covered Chinese input and echo, cancelling multiline paste, cancelling an exit, ending the session and closing the app with a live process. Chat still required its own consent. A local test program provided the responses.
- **Windows** — A standard x64 runner exercised ConPTY and the Electron workbench. An early version inherited the host pipes. After the startup fix, all three standard streams reported a TTY. Checks covered the initial screen, input, Chinese text, resizing, stopping, abnormal exits and cleanup on disconnect.
- **Limits** — This entry is unavailable in plain folders, historical versions, role chats and team tasks. A worktree does not confine the program's filesystem or network permissions. No prompts were sent to live models. Subscription conversations, candidate selection with a physical Windows IME, Windows signing and Apple notarization were outside this run. DeepSeek Harness Desktop on this Mac lacked the `tui` profile. Its ACP text chat remains available.
- **Retest** — Verified Mac echo during 4 KB to nearly 64 KB pastes, tail output after exit and cleanup of background process groups in the same terminal session. Disable and restore, changing a path and changing it back, and refreshing invalidate a pending launch. Changing the Claude path clears the CLI opening preference. A manually damaged configuration with a missing program fingerprint may retain an unavailable preference. It cannot authorize a launch.
- **Results** — On Mac, 1,177 tests passed with eight Windows cases skipped. All 21 Electron scripts passed across 22 launches including reopening. The ad hoc signed DMG, bundled executable and terminal echo passed local checks. Windows passed 10 ConPTY tests, 77 other Node tests, 7 packaging checks, and MSI installation, upgrade, rollback and data retention after uninstall. An earlier installation step stalled. The linked full rerun used the same commit. Both independent reviewers approved the fixes.
- **Reproduce** — Install dependencies and the pinned Electron runtime, then run `npm run build`. On Windows first run `node scripts/windows/build-host.cjs`. Run `node --test test/interactive.test.mjs` and `node scripts/start.cjs test/interactive.electron.cjs --cx-test=desktop-localpty`. Use a new profile name for each desktop run.
- [Shared settings](../assets/desk-pty-settings.png) · [Interactive terminal](../assets/desk-pty-session.png)

<a id="terminal-chat"></a>

## DeepSeek Harness and Claude Code multi-turn text chat

[#249](https://github.com/iquhe/corvix/issues/249) · [#250](https://github.com/iquhe/corvix/issues/250) · [b417c9e](https://github.com/iquhe/corvix/commit/b417c9ece5b28c9800b5da0e3ff03732a4c6297a) · [Windows CI](https://github.com/iquhe/corvix/actions/runs/52478599186)

- **Installed tools** — On 2026-12-29, Computer Use opened an isolated macOS arm64 build. Corvix found DeepSeek Harness Desktop 0.3.0-rc.2 and read `deepseek-official / deepseek-v4-flash` over ACP on explicit connection. Claude Code 2.1.351 was signed out. Verification suggested `claude auth login`. A startup check with empty input and networking disabled exited successfully. No prompts went to either live model. Generation and billing remain unverified.
- **Offline conversations** — In the desktop UI, select lab from two providers offering the same model. Confirm and send two messages. Switch to Claude Code sonnet, confirm again and restart between the first and second messages. The fixtures recorded only the matching first exchange in each follow-up. All four empty working directories were removed and earlier replies retained their original authors. A separate interrupted turn showed an uncertain outcome. Previewing and cancelling a retry produced no duplicate request.
- **Scope** — Fresh processes reconstruct up to six completed text exchanges from local history. Corvix never resumes a native CLI session or retries automatically. It rejects tool permission requests and provides no project file or command access. The CLI retains its own local permissions. Windows tests used native EXE fixtures on a standard x64 runner. No third-party accounts were tested on a physical Windows computer.
- **Regression** — macOS passed 1164 Node tests with 7 skipped and 20 Electron scripts including desktop reopening. Windows passed 77 Node tests, 7 packaging tests, installation, upgrade, rollback, stopping and reopening. Windows skipped one macOS process-group test. Both independent reviewers cleared the fixes for streamed tool requests, inherited write access after changing the default executor, and Windows launcher handling. Computer Use on Mac also verified tool rejection, invalid model ID feedback, and sending after the global switch. The Windows path alias test simulated OS path resolution. Two earlier CI attempts stalled during installation for an undetermined reason. The results above come from a full rerun of the unchanged workflow on the reviewed commit.
- **Reproduce** — Build the Windows host first with `node scripts/windows/build-host.cjs`. Run `node --test test/terminal-chat.test.mjs test/acp.test.mjs` on either platform. On macOS also run `node --test test/ui-view.test.mjs`. After `npm run build`, run `node scripts/start.cjs test/desktop.smoke.cjs --cx-test=desktop-dialog` to check bundle discovery in Electron. Repeat with `--reopen`.
- [Live catalog](../assets/desk-terminal-discovery.png) · [Offline settings](../assets/desk-terminal-multi.png) · [Offline chat](../assets/desk-terminal-chat.png)

<a id="acp"></a>

## Antigravity text chat over ACP v1

[#247](https://github.com/iquhe/corvix/issues/247) · [#248](https://github.com/iquhe/corvix/issues/248) · [21c766d](https://github.com/iquhe/corvix/commit/21c766d2c378a69a73c204ef8c06462d577c7dd3) · [Windows CI](https://github.com/iquhe/corvix/actions/runs/52471221743)

- **Live check** — On 2026-12-29 Computer Use tested the first candidate and opened an isolated profile and empty folder on Apple silicon. Antigravity CLI 1.6.5 listed eight models. After recipient confirmation, one synthetic prompt went to `gemini-4-neon`. It returned the requested phrase in 4.9 seconds. The local test database recorded one turn, a final response and exit code zero. Exact usage and cost were unavailable. No additional live prompts were submitted after fixes. [Mac screenshot](../assets/desk-acp-chat.png)
- **Offline checks** — Both platforms exercised negotiation, model selection, separate consent, context boundaries, permission refusal, cancellation, missing receipts and invalid frames. Run `node --test test/acp.test.mjs`. On Windows run `node scripts/windows/build-host.cjs` first. Mac UI checks covered onboarding, reconnecting and cancelling a retry without sending another prompt.
- **Scope** — Standard Windows runners used an EXE fixture. Physical Windows 11 desktops and real Google accounts on Windows remain unverified. Project chat is text only. Corvix does not grant file access or terminal capabilities to ACP. Local CLI settings and plugins may have their own permissions.
- **Recovery** — The patched build was tested with local fixtures for recipient changes, retrying the first or a later unsent message, closing during the handshake, timeouts and inherited pipes. A preflight failure is not a submitted prompt. Missing terminal receipts stay unknown and never trigger automatic resends. Mac UI checks also covered cleanup of temporary directories, child processes and tool occupancy.

- **Final regression** — On 21c766d, 1,154 tests passed on Mac and six Windows-only tests were skipped. All 20 Electron scripts passed, including a profile reopen. The standard Windows Server 2025 x64 runner passed 69 Node tests including 11 ACP cases, seven packaging tests, the MSI lifecycle and both desktop launches. Both reviewers cleared the fix independently. The live prompt ran on 9420c41. Regression tests on the final patch used fixtures only.

<a id="a24"></a>

## Terminal agents · Shared settings and availability

[#245](https://github.com/iquhe/corvix/issues/245) · [#246](https://github.com/iquhe/corvix/issues/246) · [Candidate](https://github.com/iquhe/corvix/commit/f4cf81af658387baf72f6d054fee1a600feecdb9) · [Windows CI](https://github.com/iquhe/corvix/actions/runs/52465425120)

- **macOS arm64** — Computer Use exercised an isolated Electron window with two local CLI fixtures. Refresh preserved a model draft. Both the executor picker and the agent form reused the saved ID. Cancelling the file picker preserved the path. Disabling Codex removed it from new choices. Re-enabling it after restart restored the binding. Desktop and narrow window checks also covered typography and layout.
- **Windows x64** — The standard GitHub Windows Server 2025 runner exercised desktop startup and reopen, MSI installation, Unicode paths, busy tools, persistence, stale previews and alternate paths. Windows 11 hardware and live provider accounts remain unverified.
- **Regression cases** — Disabling or editing an entry invalidates its pending team and workflow previews. Changing the path blocks unregistered legacy chat targets. Saving a disabled entry preserves other detection results. A late picker result cannot overwrite a newer model draft.
- **Results** — The Mac regression suite passed 1,142 tests and skipped six Windows-only cases. All 20 Electron scripts passed, including a second launch with the same test profile. The [initial Windows job](https://github.com/iquhe/corvix/actions/runs/52464042862) stalled during installer checks. Only the completed run of the same commit counts here. It passed 58 Node tests, seven packaging tests, the MSI lifecycle and both desktop launches. The two independent reviewers retested the fixes and cleared the candidate.
- **Reproduce** — After building, run `node --test test/terminal-agents.test.mjs`. On Windows build the host first with `node scripts/windows/build-host.cjs`. Run `node scripts/start.cjs test/desktop.smoke.cjs --cx-test=desktop-a24` with a fresh profile and repeat with `--reopen`.
- **Scope** — These checks use offline fixtures. ACP, interactive terminals, automatic installation and team sessions remain separate work. Issues #46 and #72 retain their own acceptance criteria. Older clients ignore the disabled flag, so avoid using older builds with these settings.

<a id="a23-msi"></a>

## Windows x64 installer · Developer preview

[#243](https://github.com/iquhe/corvix/issues/243) · [Build and install](../../scripts/windows/README.md) · [Signing options](../../scripts/windows/signing.md) · [Windows CI](https://github.com/iquhe/corvix/actions/runs/52445107195)

The hosted Windows Server 2025 x64 runner tested commit `dca148c`. Opening the MSI requires neither Node.js nor WiX.

1. The baseline uses the app from `c5bfde4` with a test build identifier and an extra obsolete resource. Checks cover existing files, per-user registration, a single uninstall entry, desktop and Start menu shortcuts.
2. Upgrade and uninstall stop when the app is running. A test-only failure after removal of the previous version exercises rollback. The suite compares the old executable, registration and data, then checks successful replacement, removal of obsolete assets and downgrade rejection.
3. After launching from the desktop shortcut and exiting, uninstall removes the managed program and shortcuts. The test verifies the database, data location, saved canvas and an unrelated file, opens the MSI via the Shell association, confirms installation and reads the canvas again.
4. Physical Windows 11 testing, organizational policies, download warnings, scaling and input methods remain open. This is an unsigned preview. No certificate, release or remote update has been enabled.

<a id="a23"></a>

## A23 · Windows developer preview and Mac compatibility · 2026-12-29

[#237](https://github.com/iquhe/corvix/issues/237) · [Build instructions](../../scripts/windows/README.md) · [CI evidence](https://github.com/iquhe/corvix/actions/runs/52431965551)

- A standard GitHub-hosted Windows x64 runner tested commit `9181c71` with 50 offline Node tests for local worktrees, file boundaries, system credentials, process lifetime, account authorization and project conversations. The actual Electron window saved a two-card canvas, reopened it in a new process and checked the narrow layout. A second check built and verified the preview ZIP, extracted it to a path containing spaces and Chinese characters, launched Corvix.exe twice and checked the window, scheduler and data location.
- Computer Use on an Apple silicon Mac verified model settings, About, shortcuts and reopening a canvas with a Chinese name. 1132 Node tests passed, with 6 Windows-only tests skipped on Mac. Also passed 11 upgrade checks, 30 packaging tests and 33 Electron window groups plus 10 extended scenarios. Screenshots use Mac demo data.
- Both the locally signed Mac DMG and the Windows ZIP carried build `200.5.16`. On Mac, the packaged app reopened the prior test database. Tests used local account and model fixtures and random, temporary Windows credentials. No production account, paid model or Windows 11 PC was tested. Windows signing, installation, automatic updates and uninstall are pending under [#243](https://github.com/iquhe/corvix/issues/243). No package was published.

<a id="a22-update"></a>

## Desktop updates · 2026-12-29

[#230](https://github.com/iquhe/corvix/issues/230) · [API example](releases.md) · [Standard window](../assets/desk-updates.png) · [Small window](../assets/desk-updates-small.png)

Both isolated Apple silicon builds, `200.4.98` and `200.4.99`, came from commit `3cb9682` at version `0.2.0-beta.1`. Both passed Developer ID signing, Apple notarization, stapling and Gatekeeper assessment. Screenshots use sample versions.

1. Using Computer Use, we saved a two-card canvas in the older build. The stable channel had no candidate. Beta offered the higher build of the same version. Closing Settings during verification did not interrupt the update. Deferring left the original build in place.
2. After confirmation the scheduler reported idle, the apps exchanged places on the same volume and Electron relaunched the signed app. We verified a new process before inspecting the window. About showed the new build, the beta channel and periodic checks off. The saved name, both cards, canvas checksum and database file identity were unchanged. No old app remained in the install directory.
3. A separate isolated copy exchanged back to the original directory and build after a simulated synchronous relaunch error. Tests also cover offline conditions, redirects, digest mismatches, cancellation, late replies, withdrawn releases, historical records and active work.

The development host used the same runtime and UI as the signed app. Tests directed requests to a local service and targeted an isolated installation and relaunch path. GitHub metadata and transport were fixtures, with real notarized DMG bytes. No production rollout, public release, system app replacement, second Mac or asynchronous OS launch failure was tested.

Passed 1,125 Node tests, 11 upgrade checks, 29 packaging tests and 43 Electron scenarios including two window sizes. The release tool ran in preview mode.

<a id="a22-notary"></a>

## Developer ID and Apple notarization · 2026-12-28

[#226](https://github.com/iquhe/corvix/issues/226) · [#227](https://github.com/iquhe/corvix/issues/227) · [Finder window](../assets/mac-install-notarized.png)

Apple silicon build `104.5.11` came from `f5771b4`. The application version is still `0.1.4-rc.5`. Match this filename and digest to the file after stapling.

```text
fe4ae8e096238fe4042d9a359c0657de99a9011975bc76d134f20f421de40aaa  Corvix-104.5.11-f5771b4-arm64-notarized.dmg
```

- The app, its nested code and the DMG share a Developer ID Application signing team and secure timestamps. Hardened Runtime covers eight executables. Only four V8 processes receive the JIT entitlement.
- Apple accepted one DMG submission with zero reported issues. The submission ID and original digest matched. After stapling and validating the ticket on a copy, Gatekeeper assessed both the DMG and the app as `accepted` with source `Notarized Developer ID`.
- On macOS 27.3, Computer Use verified Finder, first launch from `/Applications/Corvix.app`, model settings, local saving and reopening. An isolated upgrade test used a restored `104.5.10` build to create two linked cards. The new app preserved the content, file digests and database inode.
- The maintainer ran 1,111 Node tests, 11 upgrade checks, 32 Electron window groups and 10 extra scenarios. Two independent offline reviews cleared `f5771b4`. The maintainer verified signing, notarization and the UI, then tightened repeat processing, disk-full handling, verification and timeouts. All 25 packaging tests passed. The original notarized image was rechecked without another upload.
- Only code and verification notes are public. Browser downloads, quarantine on a second Mac, live account migration and rollback remain separate checks in [#229](https://github.com/iquhe/corvix/issues/229), [#43](https://github.com/iquhe/corvix/issues/43) and [#48](https://github.com/iquhe/corvix/issues/48).

<a id="a22-install"></a>

## macOS installation and previous data · 2026-12-28

The candidate for [#225](https://github.com/iquhe/corvix/issues/225) and [#228](https://github.com/iquhe/corvix/issues/228) was `09248ea`, build `104.5.10`, app version `0.1.4-rc.5`. Tested on Apple silicon with macOS 27.3 and an ad hoc signature. [Finder window](../assets/mac-install.png) · [Local build instructions](../../scripts/macos/README.md)

- Computer Use dragged the app to Applications in Finder. All 349 files and links matched the mounted image. Strict signature verification passed. After ejecting the image, the installed app launched from `/Applications/Corvix.app` with an isolated home. Data and logs were created under the user Library. No store appeared beside the app.
- A real `5302df8` install created two cards and one connection. Tested an in-place upgrade, menu-based reconnection after moving the app, and switching back to the standard store. The canvas files, directory identities and database inode were preserved. A separate automated Git test verified uncommitted worktree changes.
- Rechecked interrupted and concurrent first starts, damaged store detection, busy tasks and disk image contents. Both independent reviewers cleared the revision. Passed 1,111 Node tests, 11 upgrade checks, 32 Electron window groups, 10 additional scenarios and 9 packaging tests.
- No live billing calls. Developer ID, notarization, a quarantined download on a second Mac, live Keychain migration and rollback remain open under [#43](https://github.com/iquhe/corvix/issues/43) and [#48](https://github.com/iquhe/corvix/issues/48).

<a id="a21-inbox-focus"></a>

## Inbox answers and usage details · 2026-12-28

[#223](https://github.com/iquhe/corvix/issues/223) was verified at `50ec9aa`. Corvix was used to implement current-question selection in an isolated copy. One development run and two read-only runs checked the same delivery. Acceptance persisted after restart.

- The inbox was tested with both a standard collaboration and a workflow at 720×520, 1024×720, 1280×810, 1359×810, 1360×810, 1366×768, 1440×900 and 1536×960. Both tasks included three criteria, a real change in a temporary worktree and multiline questions from two roles. All 32 measurements across empty and 840-character drafts showed the question, editor and preview button inside the initial viewport without horizontal overflow. A long answer survived preview cancellation and a round trip to the agent conversation. Normal navigation did not force a scroll.
- Two consecutive HTTP 429 responses from a loopback service produced a single expandable message with timestamps and redacted details. The usage panel states the scope of its totals. An unknown amount does not imply free use. Returning to verify an interrupted planning request neither resends it nor acknowledges it automatically.
- Computer Use covered a visible, isolated Mac window. Electron replay separately covered eight sizes, Tab navigation and simulated composition events. Independent testing and architecture review passed. Node 22.14 ran 1,092 automated tests, 11 upgrade scenarios, 32 desktop scripts and 10 extra modes. No metered provider was used.

<a id="a21-first-use"></a>

## First use and missing roles · 2026-12-28

[#222](https://github.com/iquhe/corvix/issues/222) reuses the shared service and CLI catalog for conversations, canvas and members. Tested client revision `f2857f7`.

- The maintainer used Corvix and an existing Codex subscription to implement the shared form’s field order in an isolated copy. Development, testing and architecture review each ran once. Both reviewers checked the same version. Acceptance survived restart.
- A fresh profile exposes both setup routes. Saving made zero model requests. A confirmed check sent three fixed samples to a loopback service. Use in this conversation and recipient consent enabled input without changing the global CLI or sending project data. Stale service and check references were rejected.
- Adding a developer from a plan reused the project and model. The role started read-only. The plan retained its goal and indicated the missing write permission. Read-only review needed no developer. Canvas showed media fields first. The chat model ID was fully visible above the action bar in a short window.
- Computer Use on a Mac and independent testing and architecture review covered the corrected client. Node 22.14 passed 1,088 tests, 11 upgrade checks, 31 desktop scripts and 10 extra modes. External vendor billing and the system Keychain were outside this loopback test.

<a id="a21-drafts"></a>

## 2026-12-28 · Resume an answer or workflow setup

The tested client revision for [#221](https://github.com/iquhe/corvix/issues/221) is `de5d8d1`. Drafts for standard collaboration and template setup stay in the current window. Workflow answers stay with the same step, version, round and recipients.

- The maintainer used the desktop client to develop this feature in an isolated copy of the public repository. Two development runs and four read-only checks used six Codex role runs. Reviewers found premature clearing after approval, then missing-verdict and interrupted-reply issues. That workflow reached its rework limit and remained unaccepted after restart. Restart triggered no new runs.
- The maintainer fixed those issues separately. On a Mac, Computer Use verified switching tasks, checking the project and agent conversations, canceling preview and returning to the same question. The answer stayed editable and separate from other tasks. An offline loopback run checked both a missing verdict and a subsequent valid result.
- Edit a five-node template to add a sixth node. Enter a title, a goal and two checks. Visit Members and return, then return to the editor and reopen setup. Nodes and text remain. Permission to ignore uncommitted changes is cleared. Screenshots use sample data and directories.
- The corrected client passed independent testing and architecture review. Node 22.14 ran 1,086 checks, 11 upgrade scenarios, 30 desktop test scripts and 10 extra modes. The subscription runs were counted separately from offline regression tests. No metered API calls or Corvix credits were used.

<a id="a21-recovery"></a>

## 2026-12-28 · Interrupted checks and retries

[#220](https://github.com/iquhe/corvix/issues/220) at `4ea162f` passed independent testing and architecture review. Tests used isolated data, mock credentials and loopback services.

- Disconnect during a model check. Restart shows the unknown outcome without running more probes. Manual confirmation starts one check. Different models can run independently. A duplicate check or stale service confirmation is rejected.
- Interrupt a chat after steering it. Verify exit, then expire a second approval before dispatch. The unknown original still requires confirmation. Cancel sends nothing. Confirm sends only the original turn once. Returned text stays available to edit, handle separately or queue.
- Computer Use on a Mac and offline Electron playback covered the user journeys. All 1,075 Node tests, 11 upgrade tests, 30 desktop scripts and 10 extra modes passed. No live billing was exercised. The new retry prompt applies to verified exits with unknown outcomes. Ordinary HTTP errors retain manual retry.

<a id="a20-close"></a>

## 2026-12-28 · Next-turn drafts, rework and A20 field trial

[A20](https://github.com/iquhe/corvix/issues/212) issues [#217](https://github.com/iquhe/corvix/issues/217) and [#218](https://github.com/iquhe/corvix/issues/218) started from `28d198f`. Delivery code `6bd2b1e`. Both independent Orca reviews passed. A timing-sensitive consultation test was then isolated in `59b18c5` and the full suite rerun. Product sources match the reviewed version.

**Building the Corvix sidebar in Corvix**　We cloned `c07965d` locally without a remote. On an Apple silicon Mac, Computer Use started a plan from project chat with three criteria, a developer and two read-only reviewers. Canceling the first preview started zero runs. The developer then changed `src/sidebar.tsx` and `test/ui-view.test.mjs`. Both files matched the accepted worktree byte for byte when integrated into `495a9b5`.

| Client run | Elapsed | Receipt |
| --- | ---: | --- |
| Development | 69.898 s | Normal exit, delivered v1.3 |
| Testing | 42.249 s | Read-only, 77 UI tests passed |
| Architecture | 40.958 s | Read-only, checked status priority and isolation of draft text |

All three runs used separate conversations with the same signed-in Codex CLI and subscription model. Two batch approvals started three runs. The two reviews overlapped for about 41 seconds and both matched delivery fingerprint `2eebbd46457d`. Inspecting the original requests and canceling a combined feedback preview started no further runs. We [checked a 720 × 520 sidebar with 10 drafts and a pending approval](../assets/desk-next-turn-narrow.png) before recording one manual acceptance. Restarting the scheduler preserved three runs and the accepted status. No commit or push occurred during acceptance.

**Separate loopback trials** used temporary projects and the real scheduler.

- We [queued two messages](../assets/desk-next-turn.png) during a delayed first turn, changed their order, edited the first one, removed the other and canceled a preview. The request count stayed at one. Explicit confirmation sent the edited draft once and the count on the sidebar cleared.
- We [combined two reviews and one file comment](../assets/desk-delivery-feedback.png) on v1.2. After a separate patch approval, both roles reviewed v1.3 before manual acceptance. Neither Git HEAD moved. Only the delivery worktree contained the added file.

**Regression and limits**　All 1,068 tests passed on Node.js 22.14.0 with none skipped. Separate checks passed 11 upgrade cases, 29 Electron 45.8.1 window suites and 10 extra scenarios. Type checking and build passed. The main bundle exceeds 500 kB and some macOS logs contain Electron Helper resource warnings. Metered APIs, real credit charges, heterogeneous providers and forcibly terminating a live CLI were outside this trial. Screenshots use isolated demo data.

Run `npm run build` and `node --test test/next-turn.test.mjs test/chat-codex.test.mjs test/ui-view.test.mjs test/task-center.test.mjs`. Run `node scripts/start.cjs` with each of `test/chat-draft.electron.cjs`, `test/team-decision.electron.cjs` and `test/workbench.electron.cjs` for focused desktop coverage.

<a id="a20-roles"></a>

## 2026-12-28 · Multi-agent consultation and activity

[The second part of A20](https://github.com/iquhe/corvix/issues/212) covers [#214 project chat](https://github.com/iquhe/corvix/issues/214) and [#216 role activity](https://github.com/iquhe/corvix/issues/216). Baseline `ccc6723`, code `b786575`. Independent review found issues with labels, recipient checks and retries after a profile change. Both the test engineer and architect verified the fixes on the same commit.

**Computer Use on Apple silicon** exercised isolated Electron windows, temporary Git projects, the scheduler and a loopback model stub. Neither client trial used live inference or Corvix credits.

| Scenario | Observation |
| --- | --- |
| [Recipients](../assets/desk-consult-picker.png) | We selected two roles with @, ＠ and Return. Canceling the [per-role preview](../assets/desk-consult-preview.png) kept the draft and both recipients. No consultation request was sent. |
| [Parallel replies](../assets/desk-consult-replies.png) | One confirmation sent one request per role. The tester received HTTP 429. The architect replied after 16 seconds. Collapsing the details and navigating through Members left the request running. A separate preview and confirmation retried the tester alone. Both answered, with two requests to the tester and one to the architect. No formal task was created. |
| [Member activity](../assets/desk-member-progress.png) | Text consultation held no worktree. In a separate patch trial the chat and member view showed the same pending approval. Returning kept the same approval ID and workspace. Rejecting it ended the run normally and no file was created. |
| Changed profile | Disabling a recipient showed a reason in the original chat. After re-enabling, the retry preview highlighted the updated profile. Confirmation sent only to the original failed role. Pasting `@qa` could not send to the default executor. Selecting the role showed `@QA`. |
| Usage | A single confirmed prompt reported 100 input tokens. In a two-request run the totals were 200 in and 40 out. Single-request context remained unknown for that run. |

**Regression** passed all 1,058 Node.js 22.14.0 tests without skips. Separate checks covered 11 upgrades, 29 Electron 45.8.1 window suites and 10 extra scenarios. They exercised keyboard replacement and removal, narrow layouts, returning to chat, duplicate approval, project boundaries, version changes, sensitive input, late replies, restart and individual retries. The main bundle still exceeds 500 kB. Some macOS logs include an Electron Helper resource warning.

**Focused checks** use `npm run build`, `node --test test/consult.test.mjs test/ui-view.test.mjs test/agent-center.test.mjs test/handoff-packet.test.mjs` and `node scripts/start.cjs test/workbench.electron.cjs`. Screenshots use isolated demo data. Production billing, top-ups, external service availability and long-term project trials were outside this check.

<a id="a20-plan-inbox"></a>

## 2026-12-28 · Collaboration planning and inbox navigation

The first part of [A20](https://github.com/iquhe/corvix/issues/212) covers [#213](https://github.com/iquhe/corvix/issues/213) and [#215](https://github.com/iquhe/corvix/issues/215). Baseline `f879f26`, code `fffcc4e`. The initial review identified problems with unrelated refreshes, billing checks in history and restoring in-flight requests. Both independent reviewers passed the corrected build.

**Computer Use on macOS.** An isolated Electron window on Apple silicon ran the scheduler with a temporary Git project and a loopback service. We entered an export request, checked [steps and permissions](../assets/desk-plan-draft.png) and canceled the [advice preview](../assets/desk-advice-preview.png). The service received zero advice requests. One subsequent confirmation produced one request. We added two suggested checks manually, created the local task, inspected one dispatch packet and canceled it. No roles ran. The inbox showed the developer, round 1 and v1.1. Opening the item kept the count at one. [Returning to chat](../assets/desk-inbox-focus.png) restored the complete draft. A separate run delayed the loopback reply by 10.5 seconds. Closing and reopening the dialog twice showed the pending request and then two checks with the cost notice. The request count stayed at one.

**Additional checks.** A 65-message fixture verified reading position. A 720 × 520 window covered notifications, unrelated receipts and a changed round. A separate scheduler check used a simulated patch request. Switching chats kept the same pending approval and left the file unwritten. Checks also covered closing the editor, duplicate approval, changed agents, sensitive input, tool replies and restart during a request. An unresolved request requires a manual billing check and never resends automatically.

**Regression.** All 1,046 tests passed on Node.js 22.14.0 with none skipped. Separate runs passed 11 upgrade checks, 29 Electron 45.8.1 window suites and 10 additional scenarios. Type checking and build passed. The bundle warning above 500 kB and the Electron Helper resource sandbox warning remain.

**Reproduce the focused checks.** Run `npm run build`, `node --test test/plan-advice.test.mjs test/task-inbox.test.mjs test/quick-task.test.mjs test/ui-view.test.mjs` and `node scripts/start.cjs test/workbench.electron.cjs`. Screenshots use isolated demo data. Optional advice supports text API profiles. Live inference, real billing, credit changes and field feedback are outside this trial.

<a id="web-39-42"></a>

## 2026-12-28 · Website migration and review retries

The light workbench at `8ce8612` integrates `ae28561` from [#39](https://github.com/iquhe/corvix/issues/39) and `da0b886` from [#42](https://github.com/iquhe/corvix/issues/42). Testing and architecture reviewers independently checked desktop revision `60d227e`. The integration retains regression coverage from both branches.

| Check | Result |
| --- | --- |
| Apple silicon Mac, TypeScript and Vite | Build passed. Vite flagged a main chunk larger than 500 kB |
| Node.js 22.14.0 | 1,034 tests passed, none skipped |
| Upgrade and recovery | 11 scenarios passed with temporary data |
| Electron 45.8.1 | 29 window suites and 10 additional scenarios passed, counted separately |

**Accounts.** Computer Use exercised an isolated macOS client with simulated account responses, browser navigation and Keychain storage. Registration and pairing pointed to `https://corvix.cc`. Legacy authorization stayed paused on cancellation. Confirmation retained the service ID, switched to `https://corvix.cc/v1` and cleared the old checks. The test covered simulated pairing, password sign-in, sign-out and a fresh sign-in. [Migration checklist in Chinese](official-domain.md) · [Authorization preview](../assets/desk-account-migration.png)

**Review and accounting.** The real scheduler used local loopback services. After an architecture pass and a testing timeout, restart and preview cancellation left the simulated request count at five. Retrying the tester and answering its question required two explicit confirmations, bringing the count to seven. The architect ran once. One timed-out entry remained unresolved. A separate automated case verified duplicate confirmation handling. The counts describe only the local simulation.

**Conversations.** The [collaboration brief](../assets/desk-team-chat.png) shows the goal, checks, round and formal verdict. Expand the original dispatch for instructions and the full version fingerprint. Ordinary messages and side questions cannot substitute for formal verdicts. Checks covered the 720 × 520 layout, returning to the task and using the inbox while a notification is visible. [Retrying one reviewer](../assets/desk-review-retry.png)

**Limits.** Live accounts, real Keychain storage, paid models and actual credits were not used. Live registration and pairing, third-party callbacks, production cutover and rollback, provider requests, charges and refunds remain separate checks. Payment, server and installer changes are outside this delivery.

```sh
npm run build
node --test --test-concurrency=4 test/*.test.mjs
node --test scripts/upgrade-check.mjs
node --test scripts/window-check.mjs
```

[Additional desktop commands](#ui-01)

<a id="ui-01"></a>

## 2026-12-28 · UI-01 light workbench

[UI-01](https://github.com/iquhe/corvix/issues/211) merged `98055d0` into `ccde961` at `147a7f2` without conflicts. The merge tree matched the reviewed version. Commit `7be891d` only changed shutdown cleanup in the workbench test. Application code, dependencies and the database schema stayed unchanged.

| Check | Result |
| --- | --- |
| Type checking and Vite production build | Passed. Vite reported a main chunk larger than 500 kB |
| Node.js 22.14.0 | 1,016 passed, zero failures and zero skips |
| Upgrade and restart from earlier sources | 11 scenarios passed with temporary isolated data |
| Electron 45.8.1 | 29 window suites passed, covering the dedicated Skills entry, ⌘K focus, ⌘B, drafts and delayed task selection |
| Additional desktop checks | 10 passed, covering canvas interactions, video restart, reopening 10,000 messages and a 10,000-file diff |

**Delivery and permissions.** Testing and architecture reviewers independently verified `98055d0` before the merge. Selection waits for the matching response and version. Users can exit read-only history even for the latest version. Separate questions do not overwrite formal verdicts. A failure or a change after acceptance no longer appears as a completed task. Usage marks missing charges as unknown and omits outgoing request bodies.

**Windows and screenshots.** The integration build replayed isolated demo data at 1536 × 960, 1280 × 810, 1024 × 720 and 720 × 520. See [search](../assets/desk-search.png), the [inbox](../assets/desk-inbox.png), [workspace](../assets/desk-workspace.png) and [Skills](../assets/desk-skills.png). Earlier checks in a visible macOS window covered keyboard navigation, canceling a plan, saving a canvas and reopening it after restart. Screenshots contain demo data.

**Shutdown.** The first external check found that Chromium recreated session files after the new workbench test exited. The test now verifies the isolated storage path and awaits session cleanup after destroying the window. Three consecutive runs, including one with screenshot capture, left no test profiles behind.

**Limits.** No paid model calls, live third-party sign-in, real Keychain operations, installer release or second-Mac installation and rollback tests were part of this integration.

Run these commands in a full checkout with the locked dependencies and Electron installed. The macOS launcher uses the project development host. Each window suite runs in its own temporary directory.

```sh
npm run build
node --test --test-concurrency=4 test/*.test.mjs
node --test scripts/upgrade-check.mjs
node --test scripts/window-check.mjs
for scenario in pan-release missing-version box-select drag-link selection-keys drop-position drag-keys
do
  node scripts/start.cjs test/canvas-benchmark.electron.cjs "--$scenario" || exit 1
done
node scripts/start.cjs test/canvas-receipt.electron.cjs --view-restart
node scripts/start.cjs test/chat-scale.electron.cjs --reopen
node scripts/start.cjs test/change-details.electron.cjs --files
```

<a id="pr-147-210"></a>

## 2026-12-27 · Integration checks for PRs #147–#210

The 64 PRs from Mrxtyyp were integrated in four batches starting at `9e8af77`. Each reviewed head was checked against the merge tree. Multiple PRs touched 35 files. Both changelogs retained all 53 new lines in their respective languages. PRs #177, #202 and #203 share one implementation of the command header. The four batch commits are `b502148`, `5762867`, `1fb6599` and `4e2b658`.

The checks below ran on an Apple silicon Mac at `e8c5dc1`. Each row is counted separately.

| Check | Result |
| --- | --- |
| Type checking and Vite production build | Passed with a warning for a JavaScript bundle over 500 kB |
| Full suite on Node.js 22.14.0 | 1,011/1,011 passed with no skips |
| Upgrades from prior source revisions | 11/11 passed using disposable data for pending patches, timeouts, parallel sessions, team reviews and video retrieval |
| Electron 45.8.1 windows | 28/28 passed, including temporary directory cleanup after process exit |
| Additional window scenarios | 10/10 passed, including canvas selection, dragging, undo, view recovery, reopening a 10,000-message chat and reviewing 10,000 files |
| Link tests on Node.js 24.1.0 | 7/7 passed. Three cases had failed with `EEXIST` when replacing dangling links. The fixtures now use `unlinkSync` and retain the original assertions |

In a Computer Use check with 204 synthetic catalog entries, searching for `fast` returned 202 matches with the exact ID first. After a selection on page two, the last page displayed entries 201–202 and disabled Next. The item stayed selected on page two, and the count stayed at three on returning to page one. See the [catalog screenshot](../assets/corvix-alpha-model-catalog.png).

Run these commands in a full clone with dependencies and Electron installed. The window tests use isolated directories and a mock keychain. This run used the development host signed and verified by the project launcher on macOS. The commands below use the same Electron version from local dependencies.

```sh
npm run build
node --test --test-concurrency=3 test/*.test.mjs
node --test scripts/upgrade-check.mjs
node --test scripts/window-check.mjs
for scenario in pan-release missing-version box-select drag-link selection-keys drop-position drag-keys
do
  node_modules/.bin/electron test/canvas-benchmark.electron.cjs "--$scenario" || exit 1
done
node_modules/.bin/electron test/canvas-receipt.electron.cjs --view-restart
node_modules/.bin/electron test/chat-scale.electron.cjs --reopen
node_modules/.bin/electron test/change-details.electron.cjs --files
```

This run used no paid models, live accounts or system keychain. First installation, upgrades and rollback of a DMG on a second Mac remain unverified.

## First-release scenarios

**Alpha coverage.** The nine first-release scenarios ran on macOS with Node.js 22 and Git on 2026-12-26 (UTC). The real tools column retains the results from 2026-12-22, when Codex CLI or models on OpenRouter ran in small temporary repositories.

| Scenario | Automated | Real tools |
| --- | --- | --- |
| T01 Local CLI only | Checked the diff and both conditions. Acceptance left the change uncommitted | Codex completed two small tasks, reviewed by another model |
| T02 User-configured model only | Rejected the first patch, approved its replacement and ran the export checks | The built-in agent completed one small task. Rejecting a patch first was not tried |
| T03 Combined review and revision | Sent back one selected finding and accepted only the revised version’s evidence | Reviews found no issues, so rework was not reached |
| T04 Existing changes and concurrent edits | Preserved staged changes and external edits made after preview | Not done |
| T05 Interruption and restart | The lock survived a scheduler restart until process exit was verified | Not done |
| T06 Chat-only model | Review still worked after tool delivery failed. Also tested 401, 429 and timeout | Not done |
| T07 Cancel sending and change hosts | Changed loopback ports, cancelled and authorized again. Compared the single-file request byte for byte | Not done |
| T08 Stale results | Changed three types of files and released the reply before or after restart | Not done |
| T09 Failed or rejected verification | Checked rejection, failure and one passing rerun. Overall acceptance stayed blocked | Not done |

Run the following command at the repository root. The IDs refer to this checklist. T08 covers two event orders, bringing the total to 10 tests.

```sh
node --test --test-concurrency=2 test/acceptance*.test.mjs
```

The tests use disposable Git repositories, the project scheduler, a CLI stand-in and loopback services. T01–T03 and T09 use the bundled order checker. Tests fill in manual verification records from observed results. T05 interrupts the test scheduler after the stand-in writes a file. T06 calls the probe directly with a shorter timeout. In T08, restarting during a request breaks the old connection and the result must remain unknown. These checks cover task records and acceptance state. They do not exercise desktop windows, the system keychain or external services.

Project conversations were added later and are not part of these nine scenarios. Their plans, reviews, rework, acceptance and commits have been run end to end once with a Codex stand-in and once with a loopback model service. A real model service completed step 1 through to the automatic commit. The real Codex CLI has only handled short conversations.

### Skills verification

[#35](https://github.com/iquhe/corvix/issues/35) tracks Skills separately from T08 (stale results) on this page. Automated tests use local stand-ins and loopback services to check malicious archives and links, previews before installation, update diffs, approval of specific file contents, disabling during a run, retries, model switches and exports.

- On macOS the maintainer tested the public `obra/superpowers/systematic-debugging` Skill at commit `522986d`. This covered the GitHub preview, opening `SKILL.md`, installation, checking for updates, removal, automatic disabling after content changes and recovery from failures.
- Codex CLI `0.180.0-alpha.5.1` read an attachment from the Skill copy in a read-only turn and left the worktree clean. That turn took place before the test profile used `--cx-user-home`. Isolation and cleanup of the user Skill directory were verified separately afterwards.
- Diffs after a real upstream change, other platforms and the system Keychain remain unverified.

## Sample and prerequisites

Prepare a disposable local Git repository and keep a copy of the previous order export template. The sample task adds an optional notes column.

- With the option off, column names, order and contents stay unchanged.
- With the option on, append just one notes column at the end. Empty values, commas, double quotes and line breaks must round-trip correctly.

## Scenarios

| ID and scenario | Requirements | Steps | Expected result |
| --- | --- | --- | --- |
| T01 Local CLI only | F01, F02, F03, F04, F10, F16 | Without configuring an API service, use an existing CLI to implement the change. Inspect the diff and check records. | The CLI can complete the change on its own and the user can accept it. The default export remains compatible with the old template. No automatic commit occurs. |
| T02 User-configured model only | F05, F06, F07, F08, F09, F10, F14 | Without installing a coding CLI, reject the first patch. Then approve a new patch and the check command. | The first rejection leaves files unchanged. Only agreed files change afterward. Actual checks cover all four edge cases. |
| T03 Combined review and revision | F10, F11, F12, F15, F16 | Have the first version change the default template incorrectly. After review, send only the compatibility finding back to the executor. Fix and retest. | The executor receives only the selected finding, necessary location details and the requirements. Both versions remain traceable. Current acceptance uses only valid evidence from the revised version. |
| T04 Existing changes and concurrent edits | F01, F08, F10 | Start a task in a repository with existing changes. In a separate clean sample, edit the target file externally after previewing a patch. | The first task cannot be created, and the user is asked to commit or move the changes. In the second, the stale patch cannot overwrite the file. Existing user content is preserved. |
| T05 Interruption and restart | F02, F04, F13 | Simulate a disconnect during a CLI write. Try dispatching again after restart. | Block new writes while the previous process state is unknown. Resume only after confirming process exit and inspecting the working tree. |
| T06 Chat-only model | F06, F07, F09 | Simulate working text responses with failed tool result delivery. Separately simulate authentication failure, rate limiting and timeout. | When only text works, allow only text analysis and review. Identify the failing stage. Never claim an action ran when it did not or switch services automatically. |
| T07 Cancel sending and change hosts | F05, F11, F14 | Change the service host, cancel a review, then authorize sending just one file. | The old key stays off the new host. Cancellation sends no request. The material sent matches the preview, and logs contain no plaintext key. |
| T08 Stale results | F10, F15, F16 | After checks, separately edit a reviewed file, add a relevant file and change the lockfile. Reopen the task and receive a late result. | The original result remains available. The current version calls for new checks. Neither a late result nor earlier manual verification can enable current acceptance. |
| T09 Failed or rejected verification | F09, F15, F16 | Reject a command, run a failing check, then rerun just one test case. | Show the sequence of not run, failed and partially passed. Keep untested areas and risks visible. Do not report a full regression pass. |

## Recording results

For each run, record the scenario ID, app version, tools and environment, sample version, actual steps, expected and observed results, and gaps in coverage. Use redacted examples as evidence. Keep real keys, customer data and private repository contents out of public issues.
