---
description: Validate a plan, generate its workflow script, run it with the Workflow tool, and watch and record the run
argument-hint: <plan path or name>
---

# Workflow — Run a Plan as a Multi-Agent Workflow

This command runs a plan through the `Workflow` tool. It states what a PERSON
decides: when a workflow is right, how the groups of a plan are shaped, how to
watch a run and how a resume behaves.

**It states no script.** The generator writes every script, and its tests prove
it. `.claude/workflow/README.md` states what each entry is for and where its
rules live. This command applies to the `Workflow` tool, not to a single `Agent`.

## Arguments

`$ARGUMENTS` — the plan to run. A path is used as given; a bare name means
`plans/<name>.md`. With no argument, ask which plan to run.

## When a workflow is right

A workflow is for work that is **already decomposed** into steps that name their
own files. It is fixed orchestration — groups and fan-out — around agents that
each do one thing.

- **It is not for exploring.** A step whose files are unknown cannot be bounded,
  and its worker will reach outside its lane.
- **A plan whose steps name no file is not ready.** Complete the plan with
  `/plan-execution` first.
- **It is not for one agent.** One `Agent` call costs less and reports more.
- **The user must have opted in.** The `Workflow` tool description states what
  counts. A task that would only gain speed from parallel agents is not an
  opt-in.

---

## The generator writes the script

From the project root:

```
node .claude/workflow/bin/validate-plan.js plans/<plan>.md
node .claude/workflow/bin/generate-workflow.js plans/<plan>.md
```

- **The validator says whether the plan can run.** Each line it prints is a
  fault to repair in the plan, or a reason to send the plan back to
  `/plan-execution`.
- **The generator writes the script of the next run and prints its path.** Pass
  that path to the Workflow tool as `scriptPath`. A plan with no sidecar gets the
  derived one. A plan that ran before gets a script of the steps that are not
  complete yet, so running the generator again is how a run continues.
- **Never write a script by hand.** The generator holds the retry wrapper, the
  answer schemas, the stages, the gates, the barrier, the check and the restart.
- **Where a plan needs a shape the notation cannot state, say so in the plan and
  stop.** The README states how a new shape enters the notation.

---

## The roles

**Each role does the least that its position can prove.** A worker proves its
own files. A gate proves that the merged tree stayed consistent. The check agent
asks whether each claim of the run is true.

| The role        | Its `agentType`   | What it runs                                                          |
| :-------------- | :---------------- | :-------------------------------------------------------------------- |
| The worker      | `workflow-worker` | the test runner and `eslint` over its OWN files                       |
| The gate        | `workflow-gate`   | `make workflow-serial-gate`, or `make workflow-final-gate` at the end |
| The check agent | `workflow-check`  | nothing that writes; it reads the tree and the claims                 |

- **The two make goals hold the whole method of a gate.** `makefile` states what
  each one covers. Make them wider there, never in a plan.
- **A worker owns the files it was given, not the state of the tree.** Whether
  the tree is green is the gate's question, asked once over the merged result.
  That is what makes a workflow fast.
- **The regulator enforces the boundaries.** `.claude/workflow/bin/regulate.js`
  refuses each role the commands it may not run, whatever a prompt says.
  `/regulator --agent workflow-worker <command>` traces one decision.
- **A role rule is read from its definition** in `.claude/agents/`, and this
  document does not restate it. A definition is read at session start: a session
  that edits one cannot use the edit.

---

## The groups are derived

One gate runs after each group, so the groups of the sidecar decide where the
tree is proved.

- **A group holds whole phases**, and `/plan-execution` promises that the tree is
  green after each phase. A gate therefore always sits where the tree can be
  green.
- **The sidecar is derived, and a person can change it.** A large group runs
  more steps at one time, and a red gate after it covers more steps. Split it by
  hand, or set `CLAUDE_WORKFLOW_GROUP_FILES` for the session, before you generate
  the script. The README states how the groups are derived.
- **No gate runs between two stages of a group.** The stages come from the
  dependencies, which come from the file lists of the steps.

---

## Run it, and watch it

- **When the run starts, start a check that reports progress every 10 minutes**
  and says whether the run is blocked. The mechanism is `/loop 10m <what to
  check>`.
- **Never a `sleep`.** The regulator refuses a long `sleep` and a loop that can
  end only on the clock.
- **The poll is one command; never write a script for it:**

  ```
  node .claude/workflow/bin/record-progress.js plans/<plan>.md <transcript directory>
  ```

  The transcript directory is
  `~/.claude/projects/<project>/subagents/workflows/wf_<id>`. Run it at every
  check: a second poll appends nothing, and a missed poll loses nothing.
- **A dead agent is not a hung agent.** The retry wrapper starts a dead agent
  again. An agent that stops writing keeps the run waiting: the poll marks it
  `STUCK` and exits non-zero. Stop the run, prove the tree by hand, and start the
  run again.
- **At the end, state the outcome once**: `--ended completed`, `--ended halted` or
  `--ended stopped`, with `--said "<the reason>"` where there is one.
- **Read the answers of a run through
  `node .claude/workflow/bin/show-progress.js plans/<plan>.md --lessons`, never
  through a script.** Record the run first. The task output and `journal.jsonl`
  are raw; a script over them reads only the fields it names, and it misses a gate
  repair or a step that wrote outside its task.
- **After the run completes, run
  `node .claude/workflow/bin/measure-run.js <transcript directory>` and report
  what it answers.** Propose optimisations from that report, never from a guess.
  A figure of it is a measurement of one machine at one moment, not a budget.

### Resuming

**A run that a person stops keeps only what the journal calls complete.**
`resumeFromRunId` serves a cached answer for an agent that finished, and runs a
failed agent and everything after it again. An agent still running when the run
stopped is not cached. Read `<transcript directory>/journal.jsonl` before you
plan a resume: it is the only record of which agent started, failed or
completed.

**The cache key is the prompt and the options, and nothing a prompt merely points
at.** An agent whose prompt did not change replays its old answer even when the
plan file changed. A definition file is not part of the key either.

**A restart regenerates the script; nothing rests on the resume cache.** Run the
generator again over the plan. Its script starts with a gate that proves the tree
the stopped run left behind.
