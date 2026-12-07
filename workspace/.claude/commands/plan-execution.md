---
description: Write the implementation plan of a change and its .plan.json sidecar, so that /execute can run it
argument-hint: <plan path or name>
---

# Plan Execution — Write a Plan a Workflow Can Run

This command writes the **Implementation Plan** of a change: the phases, the
steps and their file boundaries. A script derives the sidecar `.plan.json` (the
groups and the dependencies) from the steps. `/execute` then validates the plan,
generates the workflow script and runs it.

`.claude/workflow/README.md` states what each entry is for, the notation and a
worked example. This command states how to write a plan that follows it.

## Arguments

`$ARGUMENTS` — the plan. A path is used as given; a bare name means
`plans/<name>.md`.

- **If the file exists** (for example written by `/impact-analysis`), append the
  `## Implementation Plan` section to it, after the existing content. Never
  create a second file for the same change.
- **If it does not exist**, create it, with a short problem statement above the
  plan.
- The sidecar is the plan path with `.md` replaced by `.plan.json`, for example
  `plans/add-login.plan.json` beside `plans/add-login.md`.

## Inputs

- **If the plan holds an impact analysis** (`/impact-analysis` writes one), read
  its Clarified Requirements, its Functional Gaps with their verification
  criteria and examples, its Affected Files, its Anti-goals Evaluation and its
  Risks. Each phase covers named gaps; each phase outcome refers to their
  criteria. An anti-goal is a hard constraint: where a phase cannot respect it,
  ask the user before you go on.
- Read the code the plan changes. Cite the files that hold a pattern to follow.

## The three passes

### Pass 1: Phase outline

Before any detail, write a **phase outline only**: a numbered list of phases,
each with a name, a one-line goal ("the user can do X"), the gaps it covers, and
one line that tells why the tree is green at its end. No steps, no file lists,
no commands.

**The tree is green after each phase.** A phase boundary is where a gate can
run, so a change that is red halfway stays in one phase, or it is split with
expand–contract into phases that are each green:

- A rename of `formatGreeting` to `formatSalutation` and the move of its callers
  are one phase ("rename `formatGreeting` and update its callers"), never two.
  Split with expand–contract, they are three phases that are each green: add
  `formatSalutation` beside `formatGreeting`; move the callers; remove
  `formatGreeting`.
- A phase that sets a new lint rule to `error` and the phase that repairs the
  files it reports are one phase, because the tree is red between them.

**Number the phases in the order they run.** The phase of a step is the first
part of its number, the groups follow phase order, and a step may use only the
files of its own phase or of an earlier one.

The phase order gives an order only to the groups: the steps of all the phases
in one group run at the same time, unless a file that two of them write or a
`Files used` list gives them an order.

Present the outline with AskUserQuestion and wait for approval. The user may
reorder, merge, split, add or remove phases. That approval carries the green
promise of each phase; no later pass asks about the groups.

### Pass 2: The steps

Write the plan under one heading, exactly `## Implementation Plan`. Nothing else
reads a step outside that section.

Start with a reference table of the patterns to follow:

```markdown
### Reference Files

| Pattern               | Reference file           |
| :-------------------- | :----------------------- |
| A module and its test | `src/format-greeting.js` |
```

Then one block per phase, with its steps:

```markdown
### Phase N: [What the user can do]

**Goal**: [what the user can do after this phase]

#### Step N.1: [Title]

**Goal**: [one sentence]

**Files to create**: `none`, or a numbered list

1. `src/area/new-module.js`
2. `tests/area/new-module.test.js`

**Files to modify**: `none`, or a numbered list

1. `src/area/existing.js`

**Files to delete**: `none`, or a numbered list

**Files used**: `none`, or a numbered list

1. `src/area/other-module.js`

- [What the step does, and the decisions it must respect.]

**Verification**: `jest tests/area/new-module.test.js`, then
`eslint src/area/new-module.js src/area/existing.js tests/area/new-module.test.js`

---

#### Phase N Outcome

**What changed for the user**: [the capability that is new or different]

**How to evaluate**: [the gap criteria and examples this phase delivers, or
manual steps where there is no analysis]
```

End the plan with a summary table and one **Total** line, which states the
count of steps:

```markdown
| Phase | Goal              | Steps | Evaluation reference |
| ----: | :---------------- | ----: | :------------------- |
|     1 | User can create X |     3 | Gap 1, Gap 2         |

**Total**: 2 phases, 5 steps.
```

### Pass 3: The sidecar

From the project root:

```
node .claude/workflow/bin/write-sidecar.js <plan path>
```

It writes the sidecar that the steps give. Where a sidecar already exists and
differs, it shows the differences and writes nothing: ask the user with
AskUserQuestion whether to keep the sidecar or to replace it, and for "replace"
run it again with `--replace`. Then run the check at the end.

## Step rules

- **A step heading is exactly `Step <number>: <title>`**, at any heading level,
  under the `### Phase N:` heading of its own phase. A step number holds digits
  and dots only (`2.1`, never `2a.1`).
- **Three or four files at most per step**; one or two is better. One topic per
  step. Each step can be verified on its own.
- **The test file goes in the same step as the source file.** The step writes the
  failing test first. A step that changes behaviour updates its tests in the
  same step.
- **Every step states all three write lists**, and an empty list says `none`. The
  union of the three IS the file boundary of the step; never restate it in
  prose. A step that names no file cannot be given to an agent.
- **`Files used` names the files of other steps that the step imports, reads or
  needs.** An import is a use. The list is optional and is not part of the file
  boundary, but it is the only way a step waits for a step that writes a
  different file: a used file it leaves out can start the step before that file
  exists. A step whose body names a path that an earlier step writes lists that
  path under `Files used`, and a step whose body names `Step <number>` of an
  earlier step lists a file of that step, unless it writes that file itself; the
  validator refuses a plan where it does not.
- **A side effect that a later step needs gets a marker.** A step whose side
  effect a later step needs (a process it runs, a service it configures, a
  resource it makes) lists the marker `<transient dir>/<plan name>/<marker name>`
  under `Files to create`, and each step that needs the side effect lists the
  same path under `Files used`; the order then comes from the files, as for any
  used file. `<transient dir>` is the value of `CLAUDE_TRANSIENT_DIR` of the
  session (`/tmp/claude-transient` when it is not set), written in full;
  `<plan name>` is the plan file name without `.md`; the marker name says what
  the marker proves, with no step number:
  `/tmp/claude-transient/plan-mail-domain/ses-domain.json`. A marker stands for
  a side effect and never for a file: a step that needs a file of another step
  lists that file, and a step that needs the side effect lists the marker, also
  when it lists a file of that step for another reason. The worker role states
  what the writer and the reader of a marker do, so a step body does not repeat
  it. The validator refuses a used marker that no step of the plan writes, also
  when it is on disk.
- **A step body travels whole into the worker's prompt**, so it must read on its
  own: its goal, its file lists, its exact verification commands, and the exact
  heading of anything it expects the worker to look up (a `Gap 3`, a `Phase 2`,
  the `Reference Files` table). A decision the step leaves open is a decision the
  worker takes for you.
- **A step names a test by its name, never by a line number** of a file another
  step writes. The line moves before the step reads it.
- **A step states no claim about itself that nothing checks** ("this step stays
  in its lane"). State what it does; the file lists and the gates state the rest.
- **A step states no role rule and no `Workflow` primitive** (`parallel()`). The
  roles are the definitions in `.claude/agents/`, and the stages are derived.
- No timelines and no release sequence. Code only as short pseudo-code where
  the complexity needs it.

## Step verification

Every step has a verification command, run from the project root, over its OWN
files: `jest <its test files>` and `eslint <its files>`. Both are called bare,
from `$PATH`: never `npm run lint`, never through `npx`, never with a path such
as `./node_modules/.bin/`.

**No step names a make command, not even to say that it does not run one.** The
build goals belong to the gates, which are not steps. Write "the whole suite
answers at the gate", never the command. The one exception is a step whose
subject is the makefile itself.

**A run of a whole test project is not a step verification.** It reads the
half-written files of the siblings and reports their failures as the step's own.
Name the test files the step lists.

## The sidecar

The sidecar follows from what the author writes, so write the plan for the run
you want:

- **The groups are whole phases**, packed in phase order up to a cap of files
  (`CLAUDE_WORKFLOW_GROUP_FILES`). A phase is never split, so the size of a phase
  decides how many steps one red gate covers.
- **The order inside a group comes from the file lists**: two writers of one
  file, and a step and the files it uses. A marker is one of these files.
- **A person can change the sidecar by hand**, for example to split a group. A
  sidecar that exists wins, and the validator checks it as it is written. The
  README states the format and the rules of the derivation.
- **Record nothing beside the sidecar**: no dependency table, no parallel-groups
  prose, no critical path. A second copy drifts.
- **Where a plan needs something the sidecar cannot say**, say so in the plan and
  stop; the README states how the notation grows.

A plan that is renamed takes its three files with it: the plan, the sidecar and
the progress file.

## The check at the end (mandatory)

Pass 3 ends with the validator, never with the writer alone. From the project
root:

```
node .claude/workflow/bin/validate-plan.js <plan path>
```

Each line it prints is a fault, with what to repair. Repair each fault and run
it again. **The plan is finished when the validator prints
`<plan path>: no fault`.**

## Progress

A plan carries no progress section. `/execute` records each run in
`plans/<plan>.progress.jsonl`.
