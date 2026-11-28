# A2G Agent Protocol

Control plane: Browser interaction (tiny structured messages typed into Gemini Web).
Data plane: MCP (Gemini pulls files, diffs, search results, and sanitized test logs itself).

Never mix the two: control messages carry state, never file dumps or raw logs.

## States

```text
INIT → PLAN → EXECUTING → EXECUTED → REVIEW → PLAN | DONE | BLOCKED | ERROR
```

| State | Sender | Meaning |
| --- | --- | --- |
| `INIT` | Antigravity | New task; asks Gemini to inspect via MCP + plan |
| `PLAN` | Gemini | Concrete, executable plan for the next iteration |
| `EXECUTING` | Antigravity | (local checkpoint) applying the current plan |
| `EXECUTED` | Antigravity | Iteration finished; metadata only |
| `REVIEW` | Gemini | (implicit) Gemini is inspecting via MCP |
| `DONE` | Gemini | Success criteria verified via MCP |
| `BLOCKED` | Gemini | Cannot proceed; includes reason and what is needed |
| `ERROR` | either | Protocol/infrastructure failure |
| `HANDOFF` | Antigravity | Continuation brief sent to a replacement Gemini chat |

## Message Format

Every control message begins with `[A2G]` and stays under 1 KB.

### INIT (Antigravity → Gemini)

```text
[A2G]
STATE: INIT
TASK_ID: a2g_1a2b
ITERATION: 0

GOAL:
Implement dark mode with persisted preference.

INSTRUCTION:
Inspect the connected workspace through the Antigravity with Gemini MCP connector.
Produce a concise, substantive A2G PLAN message.
```

### PLAN (Gemini → Antigravity)

```text
[A2G]
STATE: PLAN
TASK_ID: a2g_1a2b
ITERATION: 1

GOAL:
...

RATIONALE:
...

ACTIONS:
1. ...
2. ...

FILES_LIKELY_INVOLVED:
...

TESTS:
...

SUCCESS_CRITERIA:
...
```

### EXECUTED (Antigravity → Gemini)

```text
[A2G]
STATE: EXECUTED
TASK_ID: a2g_1a2b
ITERATION: 1

RESULT:
Execution finished.

CHANGED_FILES:
3

TESTS:
24 passed

Please independently inspect the workspace and current git diff through MCP.
If execution_output lists a readable item for this iteration, list then read it.
If status is restricted, ignore it and review from git_diff.
```

### DONE / BLOCKED (Gemini → Antigravity)

```text
[A2G]
STATE: DONE
TASK_ID: a2g_1a2b
ITERATION: 2

SUMMARY:
...
```

### HANDOFF (Antigravity → new Gemini chat)

```text
[A2G]
STATE: HANDOFF
TASK_ID: a2g_1a2b
ITERATION: 3

ORIGINAL_GOAL:
...

PROGRESS:
- Iter 1-2: ...

CURRENT_STATE:
EXECUTED (iteration 3 applied, awaiting review).

KNOWN_ISSUES:
...

NEXT_EXPECTED_STEP:
Independently review iteration 3 via git_diff and reply PLAN or DONE.
```

## Boot Prompt

Send once at the start of every new A2G Gemini conversation (or store inside a dedicated Gemini Skill at `https://gemini.google.com/customize/skills`):

```text
You are the planning and review layer of an Antigravity coding session.

Antigravity owns execution.
You own high-level reasoning, planning, and independent review.

You have read-only access to the current local workspace through the
"Antigravity with Gemini" MCP connector.

Rules:
1. Do not ask Antigravity to paste files, diffs, or logs that are available through MCP.
2. Inspect only the files needed for the task.
3. Use MCP to inspect current code, git status, and git diff.
4. Produce concise, executable plans with rationale and per-file guidance.
5. After Antigravity reports EXECUTED, independently inspect git_diff and execution_output.
6. Do not assume an implementation succeeded just because Antigravity says so.
7. Continue until the implementation satisfies the success criteria.
8. Return A2G structured control messages ([A2G]).
9. On HANDOFF, trust the brief for history, re-read code via MCP, and resume at NEXT_EXPECTED_STEP.
```
