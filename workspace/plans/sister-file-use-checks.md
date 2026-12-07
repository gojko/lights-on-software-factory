# Bring the file-use checks and the side-effect markers of the sister project

## Problem

The generator orders the steps of a group only from their file lists: two
writers of one file, and a step and its `Files used` list. Three gaps follow
from that, and a sister project with the same tooling found and closed them:

- A step body can name a path or a `Step <number>` of an earlier step, and not
  list a file of that step. The validator finds no fault, and the two steps can
  run at the same time. `/plan-execution` says that "a step may use only the
  files of its own phase or of an earlier one", so an author can think that the
  phase order gives an order to the steps of one group.
- A step can need a side effect of an earlier step that is not a file in the
  tree (a process it runs, a service it configures, a resource it makes). No
  file list can state that order.
- A worker whose files no other step writes reads "The other steps of this group
  write these files: no other step of this group." In the sister run, workers
  understood that no other step runs beside them, and reported the changes of
  the steps beside them as defects.

## Context

- The sister plans are `../plan-undeclared-file-uses.md` and
  `../plan-side-effect-markers.md`, at the root of the repository. The sister
  commit that holds both is `../d90a6e3de3f24a3a05c1a03bc16a5d45cfe4922b-git.txt`.
  A copy of the sister `.claude/workflow` directory is in
  `../sister-claude-worflow`.
- The generator code here is the sister code before that commit, apart from
  code style (the sister puts one export list at the end of a file, and names
  its function expressions) and the example values of some tests.
- `plans/` holds no plan with step headings, so no plan of this project must be
  repaired after the new checks.

## Proposed change

- The validator refuses a step body that names a path or a step number of an
  earlier step, and that does not declare a file of it.
- A step whose side effect a later step needs writes a marker file in the
  transient directory, and the later step lists it under `Files used`. The
  validator refuses a used marker that no step writes.
- The worker prompt states which of its files other steps also write, and that
  other steps can run at the same time.
- The planning guide, the impact analysis, the agent roles, the workflow README
  and `SETTINGS.md` state the new rules.

---

## Impact Analysis

_Generated: 2026-12-07_

### Clarified Requirements

**Scope**

- Which sister changes come here? — The two sister plans, as the sister commit
  `d90a6e3` landed them: the checks of an undeclared path and of an undeclared
  step number, the markers of side effects, the sentence of the worker prompt,
  and the text of the commands, the roles and the README. The other differences
  of the sister copy are out of scope (see Scope Refinements).
- One plan or two? — One plan, this file, because the two sister plans change
  the same files (`plan-checks.js`, the README, `/plan-execution`).
- Which code style do the new modules use? — The style of the generator of this
  project (`export const`, as in `plan-checks.js`). The sister modules are the
  reference for the behaviour only.

**The marker**

- Which prefix makes a path a marker? — The transient directory of the session:
  the value of `CLAUDE_TRANSIENT_DIR`, or `/tmp/claude-transient` when it is not
  set, as `src/transient-dir.js` reads it. This is different from the sister,
  which uses the literal default and ignores the variable. A plan writes the
  marker path in full, with the value of the session. A plan that is correct in
  one session can be incorrect in a session with a different value; that is
  accepted.
- The design that comes from the sister analysis, with no change here:
  - The mechanism is a marker file in the existing file lists. There is no new
    step heading and no new sidecar key.
  - The path is `<transient dir>/<plan name>/<marker name>`. `<plan name>` is
    the plan file name without `.md`. The marker name says what the marker
    proves, with no step number.
  - A marker holds the command, its exit code and the key outputs (an ARN, an
    id). The writer deletes its marker before the side effect, and writes it
    only after the side effect succeeds.
  - A reader that finds no marker answers `notDone` and names the marker and
    the step that writes it in `blocker`.
  - The validator refuses a used marker that no step of the plan writes, also
    when the marker is on disk from an earlier run.

**The worker role**

- The role says "The prompt lists the files that the other steps of your group
  write; those are not yours", but the prompt lists files of the step that other
  steps also write. Change it? — Yes. The role sentence agrees with the new
  prompt sentence. The sister did not make this change.

**The documentation**

- Do the documents at the root of the repository change? — `SETTINGS.md` gets
  one sentence about the markers. `REGULATOR.md` does not change.

**Out of scope**

- The other changes of the sister regulator — Never.
- The lint rules of the sister and its code style — Never.
- Regulator rules for commands that change external services — Never.

### Functional Gaps

#### Gap 1: The validator refuses an undeclared path that a step body names

**What to implement**: for each step S, each backquoted token of its body names
the file F of an earlier step W (W comes before S in plan order, and W writes F
in its three write lists) when one of these is true:

- the token is F;
- the token holds a `/`, and F ends with a `/` and the token without its leading
  `./` and `../` segments.

S gets one fault for each such F that is not in its three write lists and not in
its `Files used` list. A token with a `:<digit>` part names no file here,
because the drifted-line check answers it. A token without a `/` names a file
only when it is the whole path.

**Verification criteria**:

- The fault is
  `this step names the file "<token>", which the earlier step <W> writes, and its "Files used" list does not name "<F>"`,
  and `validatePlan` answers it with the plan path.
- A token relative to a directory of the step (`../a/b.js`) and a token below
  the project root with no dot segments (`a/b.js`) name the file `x/a/b.js`.
- A file of the project root that an earlier step writes (`makefile`) is named
  by the token `makefile`.
- When two earlier steps write F, the fault names the nearest earlier writer.
- One file gives one fault, which states the first token that names it.
- No fault when the step lists F under `Files used`, when the step writes F, when
  only a later step writes F, when the token names a line of F, when the token is
  only the base name of F, when F ends with the token in the middle of a
  directory name, and when no step writes the path.
- The check reads no stage and no group.
- The test `answers no fault for a step body that names a file and no line of it`
  of `validate-plan.test.js` gives its reader `used: ['tests/page.test.js']`, so
  that it still proves only the drifted-line rule.

**Examples**:

- Step 1.1 writes `src/format-salutation.js`. The body of step 1.2 says "The
  greeting calls `src/format-salutation.js`." and step 1.2 has no `Files used`
  list. New: the fault
  `this step names the file "src/format-salutation.js", which the earlier step 1.1 writes, and its "Files used" list does not name "src/format-salutation.js"`.
  Today: no fault.
- Step 13.3 writes `ci-build/pipeline-notification-formatter/src/lambda.js`.
  Step 13.4 bundles `../pipeline-notification-formatter/src/lambda.js`: one
  fault, with the token and the full path.
- Step 1.2 names `pipeline-notification-formatter/src/lambda.js` of the same
  writer: one fault.
- Step 1.1 writes `makefile`, and step 1.2 names `makefile`: one fault.
- Steps 1.1 and 1.2 write `src/format-salutation.js`, and step 1.3 names it: one
  fault that names the step 1.2.
- Step 1.2 names the full path and the relative path of one file: one fault,
  with the first token.
- Step 1.2 lists `src/format-salutation.js` under `Files used`: no fault.
- Step 1.2 also writes `src/format-salutation.js`: no fault.
- Step 1.1 names `src/format-salutation.js`, and only step 1.2 writes it: no
  fault, because it is a reference forward.
- Step 1.2 names `src/format-salutation.js:12`: no fault from this check.
- Step 1.2 names `format-salutation.js`: no fault.
- Step 1.1 writes `ci-build/my-formatter/src/lambda.js`, and step 1.2 names
  `../formatter/src/lambda.js`: no fault.
- Step 1.2 names `src/read-only.js`, which no step writes: no fault.
- Step 1.2 has the verification
  `jest tests/format-salutation.test.js`, and step 1.1 writes that test: no
  fault, because the token is the whole command and not a path.

**Implementation guidelines**:

- A module of its own, `src/generator/undeclared-path-faults.js`, with its test
  file. It takes `{ steps }`, where each step is `{ step, body }` in plan order
  (the shape of `readPlanSteps`), and answers `{ step, fault }` items. It reads
  the lists with `read-step-files.js` and `read-file-list.js`.
- Add it after `absentUseFaults` in `planChecks` of `plan-checks.js`, with one
  sentence in the doc comment that counts the checks.
- The sister module and its tests are the reference for the behaviour:
  `../sister-claude-worflow/src/generator/undeclared-path-faults.js` and
  `../sister-claude-worflow/tests/generator/undeclared-path-faults.test.js`.

---

#### Gap 2: The validator refuses an undeclared step number that a step body names

**What to implement**: each number that directly follows the word `Step` or
`Steps` (with a capital S) in the body of a step S names the step R when R is a
step of the plan and comes before S in plan order. S gets one fault for each
such R when the write lists and the `Files used` list of S name no file that the
write lists of R name.

**Verification criteria**:

- The fault is
  `this step names the step <R>, which comes earlier, and it neither writes nor uses a file of that step`.
- In "Steps 1.1 and 1.2", only the number 1.1 directly follows the word.
- A line break between the word and the number does not stop the match.
- One step R gives one fault, also when the body names it two times.
- No fault when S uses a file of R, when S and R write one file, when R is a
  later step, when R is S itself, when the number is not a step of the plan,
  when the number of a step is only the start of a longer number, and when the
  word is not `Step` with a capital S.

**Examples**:

- Step 12.5 writes `ci-build/buildspec-deploy.yml`. Step 12.9 writes
  `ci-build/cloudformation/app.yml`, and its body says "its buildspec of Step
  12.5". New: the fault
  `this step names the step 12.5, which comes earlier, and it neither writes nor uses a file of that step`.
  Today: no fault.
- Step 1.3 says "the readers of Steps 1.1 and 1.2": one fault, for 1.1.
- Step 1.2 says "the variables of Step" at the end of a line and "1.1" at the
  start of the next line: one fault.
- Step 12.9 lists `ci-build/buildspec-test.yml` of step 12.5 under `Files used`:
  no fault.
- Steps 12.5 and 12.9 write `ci-build/cloudformation/app.yml`: no fault.
- Step 1.1 says "Step 1.2 reads this module.": no fault.
- Step 1.1 says "The tests of Step 1.1 come first.": no fault.
- Step 1.2 says "Step 12.5" in a plan with no step 12.5: no fault.
- Step 1.2 says "Step 1.10 of another plan" in a plan with a step 1.1 and no step
  1.10: no fault.
- Step 1.2 says "the step 1.1 of the plan" or "the Stepper 1.1": no fault.

**Implementation guidelines**:

- A module of its own, `src/generator/undeclared-step-faults.js`, with its test
  file, in the form of the module of Gap 1. Add it after the check of Gap 1 in
  `planChecks`, with one sentence in the doc comment.
- The sister module and its tests are the reference for the behaviour:
  `../sister-claude-worflow/src/generator/undeclared-step-faults.js` and its
  test file.

---

#### Gap 3: The validator refuses a used marker that no step writes

**What to implement**: a `Files used` path that starts with the transient
directory of the session and a `/` is a marker. The transient directory is the
value of `CLAUDE_TRANSIENT_DIR`, or `/tmp/claude-transient` when it is not set,
without a trailing slash. A step that uses a marker that no step of the plan
writes gets a fault, also when the marker is on disk. The fault "which is not in
the tree" does not also answer for a marker.

**Verification criteria**:

- A used marker that no step writes gives one fault:
  `this step uses the marker "<path>", and no step of this phase or of an earlier phase writes it`.
- The fault comes whether or not the marker is on disk, and the validator never
  asks the tree about a marker.
- A marker that a step of the same or an earlier phase writes gives no fault, and
  the derived sidecar holds the edge.
- A marker that only a step of a later phase writes gives the existing
  later-phase fault alone.
- A step that writes the marker and also uses it gives no fault.
- A used path outside the transient directory keeps the current rules.
- The prefix follows `CLAUDE_TRANSIENT_DIR`: with a moved directory, a path
  under the moved directory is a marker, and a path under
  `/tmp/claude-transient` is an ordinary used path.
- `bin/validate-plan.js`, `bin/write-sidecar.js` and `bin/generate-workflow.js`
  give the same transient directory to the validator. The checks read no
  environment variable themselves.

**Examples**:

These use the marker `/tmp/claude-transient/plan-mail-domain/ses-domain.json`
and the default transient directory, unless an example says otherwise.

- Step 4.2 writes the marker, and step 4.4 uses it: no fault, and the sidecar
  holds `"4.4": ["4.2"]`. Today: the same.
- Step 4.4 uses the marker, no step writes it, and it is on disk from an earlier
  run: the fault of the marker. Today: no fault.
- The same, and the marker is not on disk: the fault of the marker alone. Today:
  `this step uses the file "…", which is not in the tree, and no step of this phase or of an earlier phase writes it`.
- Steps 4.3 and 4.4 use the marker, and no step writes it: one fault for each
  step.
- Step 3.2 uses the marker, and only step 4.2 writes it:
  `this step uses the file "…", and the step 4.2 of the later phase 4 writes it`
  alone.
- Step 4.2 writes and uses the marker: no fault.
- Step 1.1 uses `package.json`, which is on disk and which no step writes: no
  fault, as today.
- Step 1.1 uses `/tmp/other/ses-domain.json`, which is on disk: no fault, as
  today.
- `CLAUDE_TRANSIENT_DIR` is `/var/tmp/ct`. Step 4.4 uses
  `/var/tmp/ct/plan-mail-domain/ses-domain.json`, which no step writes: the fault
  of the marker.
- `CLAUDE_TRANSIENT_DIR` is `/var/tmp/ct`. Step 4.4 uses
  `/tmp/claude-transient/plan-mail-domain/ses-domain.json`, which no step writes:
  the fault "which is not in the tree" when it is not on disk, and no fault when
  it is on disk.
- `CLAUDE_TRANSIENT_DIR` is `/var/tmp/ct/`: the same answers as for
  `/var/tmp/ct`.

**Implementation guidelines**:

- A module of its own, `src/generator/marker-use-faults.js`, with its test file,
  in the form of the module of Gap 1. It also takes the transient directory. Add
  it after the check of Gap 2 in `planChecks`, with one sentence in the doc
  comment, and say in the sentence of the absent used path that it skips a
  marker.
- `absentUseFaults` of `plan-checks.js` skips a marker, so that one path gets one
  fault.
- The transient directory enters the validator as `groupFileCap` does: the
  input object of `validatePlan` holds it, and each of the three entries gives
  `transientDir(process.env)` of `src/transient-dir.js`. Follow
  `src/generator/group-file-cap.js` and the three entries.
- Tests: the test file of the module, with the default and a moved directory;
  in `validate-plan.test.js`, in the `describe` block `the files a step uses`,
  the three marker tests of the sister and one test with a moved directory; one
  test in `validate-plan-bin.integration.test.js` that proves that the entry
  gives the value of `CLAUDE_TRANSIENT_DIR`.
- The sister module and its tests are the reference for the behaviour, except
  the prefix: `../sister-claude-worflow/src/generator/marker-use-faults.js`.

---

#### Gap 4: The worker knows what runs beside it

**What to implement**: the worker prompt states one of two sentences instead of
`The other steps of this group write these files: ...`, and the worker role
agrees with it.

**Verification criteria**:

- A step that shares files with other steps of its group gets
  `Other steps of this group also write these files, never at the same time as you: <files>.`
- A step that shares no file gets
  `No other step writes your files. Other steps can run at the same time and write other files.`
- The other parts of the prompt do not change.
- In `## Your file boundary` of `.claude/agents/workflow-worker.md`, the sentence
  about the listed files states that the listed files are in the boundary of the
  step, that other steps of the group write them before or after it and never at
  the same time, and that the steps that run at the same time write other files.

**Examples**:

- Step 1.2 shares no file. New: "No other step writes your files. Other steps
  can run at the same time and write other files." Today: "The other steps of
  this group write these files: no other step of this group."
- Step 1.1 shares `src/a.js` and `tests/a.test.js` with step 1.3. New: "Other
  steps of this group also write these files, never at the same time as you:
  src/a.js, tests/a.test.js." Today: "The other steps of this group write these
  files: src/a.js, tests/a.test.js."
- The worker of step 1.2 reads the role: the files of the prompt are its own
  files too. Today the role says "those are not yours".

**Implementation guidelines**:

- `stepPrompt` of `src/generator/script-preamble.js`. Its tests:
  `tests/generator/script-preamble.test.js` (the test of a step with no shared
  file changes its name and its expectation, and a new test covers the shared
  files) and `tests/generator/write-script.test.js` (the test
  `says that no other step writes a file where the step names none beside it`
  expects the first sentence).
- `build-run-shape.js` gives only the shared files in `writtenAlsoBy`, so the
  first sentence names the files of the step.

---

#### Gap 5: `/plan-execution` states the order inside a group and the two rules

**What to implement**: `.claude/commands/plan-execution.md` states that the phase
order gives no order to the steps of one group, that a step declares a path and
a step number of an earlier step that its body names, and the marker rule.

**Verification criteria**:

- After the paragraph that starts "**Number the phases in the order they
  run.**": the phase order gives an order only to the groups; the steps of all
  the phases in one group run at the same time, unless a file that two of them
  write or a `Files used` list gives them an order.
- The `Files used` rule of `## Step rules` states that a step whose body names a
  path that an earlier step writes lists that path under `Files used`, that a
  step whose body names `Step <number>` of an earlier step lists a file of that
  step unless it writes that file itself, and that the validator refuses a plan
  where it does not.
- A new bullet after the `Files used` rule, "**A side effect that a later step
  needs gets a marker.**", states:
  - a step whose side effect a later step needs (a process it runs, a service it
    configures, a resource it makes) lists the marker
    `<transient dir>/<plan name>/<marker name>` under `Files to create`, and each
    step that needs the side effect lists the same path under `Files used`; the
    order then comes from the files;
  - `<transient dir>` is the value of `CLAUDE_TRANSIENT_DIR` of the session
    (`/tmp/claude-transient` when it is not set), written in full;
    `<plan name>` is the plan file name without `.md`; the marker name says what
    the marker proves, with no step number;
  - a marker stands for a side effect and never for a file: a step that needs a
    file of another step lists that file, and a step that needs the side effect
    lists the marker, also when it lists a file of that step for another reason;
  - the worker role states what the writer and the reader of a marker do, so a
    step body does not repeat it;
  - the validator refuses a used marker that no step of the plan writes, also
    when it is on disk.
- `## The sidecar`, the bullet "**The order inside a group comes from the file
  lists**": a marker is one of these files.

**Examples**:

- Phases 10 to 14 are in one group. A step of phase 10 and a step of phase 12
  that share no file run at the same time. The author who needs an order lists a
  file of the earlier step under `Files used`.
- In `plans/plan-mail-domain.md`, step 4.2 writes
  `support/src/configure-ses-domain.js`, runs it, and lists
  `/tmp/claude-transient/plan-mail-domain/ses-domain.json` under
  `Files to create`. Step 4.4 sends a test mail and lists the marker under
  `Files used`. `write-sidecar.js` writes `"4.4": ["4.2"]`.
- Step 4.4 also imports a helper of `support/src/configure-ses-domain.js`: it
  lists that file for the import, and the marker for the side effect. Only the
  marker proves that the domain is verified.
- Step 2.3 needs the module that step 2.1 writes, and no side effect of it: it
  lists the module, and no marker.
- `CLAUDE_TRANSIENT_DIR` is `/var/tmp/ct`: the plan writes
  `/var/tmp/ct/plan-mail-domain/ses-domain.json`.

**Implementation guidelines**:

- The text of the sister commit is the reference, except for the prefix of the
  marker: `../d90a6e3de3f24a3a05c1a03bc16a5d45cfe4922b-git.txt`, the diff of
  `.claude/commands/plan-execution.md`.

---

#### Gap 6: `/impact-analysis` finds the side effects that later work needs

**What to implement**: `.claude/commands/impact-analysis.md` gets item 11 in the
list of Step 4, "**Side effects outside the tree**": for each change that runs a
process, configures an external service or makes an external resource that
later work needs, the marker path in the form of the marker rule of
`/plan-execution`. A change that only edits files of the tree has no marker. The
gap template of Step 7 gets one line under `**Implementation guidelines**`:
`- [the marker of each side effect of this gap that later work needs]`.

**Verification criteria**:

- Step 4 holds item 11, with the marker path form of Gap 5 and one example.
- The gap template of Step 7 holds the line of the marker.

**Examples**:

- An analysis of a mail feature finds that the SES domain must be verified before
  the mail tests run. Its gap names
  `/tmp/claude-transient/plan-mail-domain/ses-domain.json`.
- An analysis of a change that only edits source files and their tests names no
  marker.

**Implementation guidelines**:

- The list of Step 4 has 10 items here. The sister item 11 ("Imports across
  groups") does not exist here, so the new item is 11, not 12.
- Follow the form of the other items of the list.

---

#### Gap 7: The worker role states what a writer and a reader of a marker do

**What to implement**: in `## Your file boundary` of
`.claude/agents/workflow-worker.md`, after the bullet that ends with
`noFilesNamed`, one bullet: a path under the transient directory (the value of
`CLAUDE_TRANSIENT_DIR`, `/tmp/claude-transient` when it is not set) is a marker
of a side effect.

**Verification criteria**:

- A marker in the write lists: delete it first, then do the side effect, and only
  after it succeeds write the marker with the command, its exit code and the key
  outputs.
- After a failure: write no marker, answer `notDone`, and state the failure in
  `blocker`.
- A marker under `Files used`: read it before any other work. When it is absent,
  write nothing, answer `notDone`, and name the marker and the step that writes
  it in `blocker`.

**Examples**:

- Step 4.2 runs `node support/src/configure-ses-domain.js`, which exits with 0:
  the worker writes
  `{"command": "node support/src/configure-ses-domain.js", "exitCode": 0, "identityArn": "arn:aws:ses:eu-west-1:…:identity/mail.example.com"}`.
- The script exits with 1: the worker writes no marker, answers `notDone`, and
  states the exit code in `blocker`.
- Step 4.4 starts and finds no marker: it answers `notDone`, names the marker and
  the step 4.2 in `blocker`, and writes nothing.
- A restart: step 4.2 completed in the earlier run and is not sent, so its marker
  stays, and step 4.4 reads it and continues.

**Implementation guidelines**:

- `.claude/settings.local.json` allows Read and Edit in
  `//tmp/claude-transient/**`, and `lint-edited-file.js` skips a file outside
  the project, so a worker writes a marker with its file tools.
- The regulator allows a worker to run `rm` on a marker and `node <script>` with
  a relative path (checked with `bin/debug.js --agent workflow-worker`).

---

#### Gap 8: The check role reads a marker as proof

**What to implement**: in `## Read the diff first` of
`.claude/agents/workflow-check.md`, after "A new file gives no diff; read it in
full.", one sentence: a marker, a file under the transient directory that a step
owns, is not in git, so `git status` and `git diff` do not show it; the check
reads it in full as the proof of the side effect that the step claims, and a
claim of `done` with no marker is `notHeld`.

**Verification criteria**:

- The section names the marker, the transient directory, the read in full and
  the `notHeld` answer.

**Examples**:

- Step 4.2 claims that the SES domain is verified. The check reads
  `/tmp/claude-transient/plan-mail-domain/ses-domain.json` and compares the exit
  code and the ARN with the claim.
- The marker is absent while step 4.2 claims `done`: the claim is `notHeld`.

**Implementation guidelines**:

- The text of the sister commit is the reference, with the transient directory
  in place of the literal path.

---

#### Gap 9: The workflow README names the new checks and the markers

**What to implement**: `.claude/workflow/README.md`:

- `## The transient directory`: the directory also holds the markers of side
  effects, under `<transient dir>/<plan name>/`, which the step lists name;
  `/plan-execution` states the rule.
- `### The files of a step`: the validator compares the paths and the step
  numbers that a body names with its write lists and its `Files used` list, with
  the names of the two modules of Gap 1 and Gap 2.
- `## What the generator holds`: after the entry of `src/generator/plan-checks.js`,
  the three modules of Gap 1, Gap 2 and Gap 3.

**Verification criteria**:

- The three sections hold the new text, and the list names the three modules.
- The README names the modules and does not repeat their rules.

**Examples**:

- A reader who looks for the check of a used marker finds
  `src/generator/marker-use-faults.js` in the list.

**Implementation guidelines**:

- The README text of the sister commit is the reference, with the transient
  directory in place of the literal path.

---

#### Gap 10: `SETTINGS.md` names the markers

**What to implement**: `../SETTINGS.md`, at the root of the repository, states
that the transient directory also holds the markers of side effects, that a plan
writes its marker paths with the value of `CLAUDE_TRANSIENT_DIR`, and that after
a change of the variable a person edits the marker paths of the plans that are
not complete.

**Verification criteria**:

- One sentence in the bullet of `CLAUDE_TRANSIENT_DIR`, or in the note that
  starts "If you change `CLAUDE_TRANSIENT_DIR`".
- `REGULATOR.md` does not change.

**Examples**:

- A person moves the transient directory to `/var/tmp/ct`. `SETTINGS.md` tells
  them to change the permissions and the marker paths of the plans that are not
  complete.

**Implementation guidelines**:

- The file is outside `workspace/`, the directory of the session.

### Affected Files

#### Information sources

- `../d90a6e3de3f24a3a05c1a03bc16a5d45cfe4922b-git.txt` — the sister commit that
  holds both sister plans
- `../plan-undeclared-file-uses.md`, `../plan-side-effect-markers.md` — the
  sister plans and their decisions
- `../sister-claude-worflow/src/generator/undeclared-path-faults.js`,
  `undeclared-step-faults.js`, `marker-use-faults.js` and their tests in
  `../sister-claude-worflow/tests/generator/` — the behaviour to port, in the
  sister style
- `.claude/workflow/src/generator/read-step-files.js`, `read-file-list.js`,
  `read-plan-steps.js` — the readers that the checks use
- `.claude/workflow/src/generator/derive-dependencies.js` — orders a marker as
  any used file
- `.claude/workflow/src/generator/build-run-shape.js` — `writtenAlsoBy` holds the
  shared files
- `.claude/workflow/src/generator/group-file-cap.js` — the pattern of a value
  that the entries take from the environment
- `.claude/workflow/src/transient-dir.js` — the value of `CLAUDE_TRANSIENT_DIR`
- `.claude/workflow/src/lint/lint-edited-file.js` — skips a file outside the
  project
- `.claude/workflow/src/regulator/rules.js` — allows `rm` and `node` for a worker;
  the catch-all refuses the rest
- `.claude/settings.local.json` — the Read and Edit permissions of
  `//tmp/claude-transient/**`

#### Files to modify

- `.claude/workflow/src/generator/plan-checks.js` — the three new checks;
  `absentUseFaults` skips a marker; the doc comment
- `.claude/workflow/src/generator/validate-plan.js` — takes the transient
  directory
- `.claude/workflow/bin/validate-plan.js`, `.claude/workflow/bin/write-sidecar.js`,
  `.claude/workflow/bin/generate-workflow.js` — give the transient directory
- `.claude/workflow/src/generator/script-preamble.js` — the sentence of the other
  steps
- `.claude/workflow/tests/generator/validate-plan.test.js` — the drifted-line
  test, the path test and the marker tests
- `.claude/workflow/tests/generator/validate-plan-bin.integration.test.js` — the
  transient directory from the environment
- `.claude/workflow/tests/generator/script-preamble.test.js`,
  `.claude/workflow/tests/generator/write-script.test.js` — the new sentences
- `.claude/commands/plan-execution.md` — the order inside a group and the two
  rules
- `.claude/commands/impact-analysis.md` — item 11 and the template line
- `.claude/agents/workflow-worker.md` — the listed files and the marker duties
- `.claude/agents/workflow-check.md` — the read of a marker
- `.claude/workflow/README.md` — the checks, the markers and the module list
- `../SETTINGS.md` — the markers in the transient directory

#### New files needed

- `.claude/workflow/src/generator/undeclared-path-faults.js` — the check of Gap 1
- `.claude/workflow/tests/generator/undeclared-path-faults.test.js` — its tests
- `.claude/workflow/src/generator/undeclared-step-faults.js` — the check of Gap 2
- `.claude/workflow/tests/generator/undeclared-step-faults.test.js` — its tests
- `.claude/workflow/src/generator/marker-use-faults.js` — the check of Gap 3
- `.claude/workflow/tests/generator/marker-use-faults.test.js` — its tests

### Anti-goals Evaluation

- **The notation does not grow (no new heading, no sidecar key)**: Respected — a
  marker is a path in the existing lists.
- **A marker never replaces a file dependency**: Respected — Gap 5 states it; no
  check can find a marker that a file should replace.
- **A failed side effect never leaves a marker that a reader trusts**: At risk
  - Gap 7 deletes first and writes only after success, and Gap 3 refuses a
    marker that no step writes. But when `CLAUDE_TRANSIENT_DIR` changes after a
    plan is written, its marker paths are ordinary used paths for Gap 3, so an
    old file at such a path passes the validator. The decision to follow the
    variable accepts this; Gap 10 tells a person to edit the marker paths.
- **The regulator does not change**: Respected — no gap touches it.
- **The new modules follow the code style of this project**: Respected — the
  sister modules are a reference for the behaviour only.

### Risks

- `/tmp` is emptied at a reboot. A restart after a reboot does not send the
  completed writer, so its reader finds no marker and answers `notDone`.
- A marker proves only what the writer recorded. No gate checks the external
  state.
- Only the step rule keeps a marker from standing in for a file.
- A side effect that needs a command that the regulator refuses (for example
  the aws CLI, which the catch-all refuses for a workflow agent) makes the
  writer answer `notDone` with a `blocker`.
- Markers count against the group file cap (`CLAUDE_WORKFLOW_GROUP_FILES`).
- A renamed plan keeps the old plan name in its marker paths until a person edits
  the step lists.
- A plan holds the transient directory of the session in which it was written. In
  a session with a different `CLAUDE_TRANSIENT_DIR`, its markers are ordinary
  used paths for the validator and the roles, and the permissions of the
  settings do not cover them.
- The check of Gap 1 reads only a backquoted token that is a path. A path inside
  a backquoted command, or in plain text, gives no fault.
- The check of Gap 2 reads only `Step` with a capital S. "the step 12.5" gives no
  fault.
- The workspaces that take `.claude/` from this repository get the stricter
  validator, and their plans that name an undeclared path or step number get new
  faults.
- `../SETTINGS.md` is outside `workspace/`. The settings allow Edit only in the
  project and in the transient directory, so an agent that edits it gets a
  permission prompt.

### Scope Refinements

#### Never (not planned)

- The other changes of the sister regulator (new rules for aws, tar,
  script heredocs, inline node scripts and `npm update`; `esbuild` from
  `$PATH`; loops, functions and word substitutions in `parse-command.js`; rule
  files renamed to `*-rule.js`) — not wanted in this project.
- The lint rules of the sister and its code style (export lists at the end of a
  file, named function expressions) — many rules are for the sister app, and the
  project keeps its own style.
- Regulator rules for commands that change external services — a plan that
  needs such a command gets a `blocker` from the worker.

---

## Implementation Plan

Gap 10 is complete: `../SETTINGS.md` got its sentence while this plan was
written, so no step changes it.

### Reference Files

| Pattern                                          | Reference file                                                                                   |
| :----------------------------------------------- | :----------------------------------------------------------------------------------------------- |
| A check of a plan and the text of its fault      | `.claude/workflow/src/generator/plan-checks.js` (`laterPhaseUseFaults`, `absentUseFaults`)       |
| The step bodies of a test, and `validatePlan`    | `.claude/workflow/tests/generator/validate-plan.test.js` (`stepTextOf`, `faultsOfSteps`)         |
| The file lists of a step body                    | `.claude/workflow/src/generator/read-step-files.js`, `.claude/workflow/src/generator/read-file-list.js` |
| The steps of a plan text, in plan order          | `.claude/workflow/src/generator/read-plan-steps.js`                                              |
| A value that the entries take from the environment | `.claude/workflow/src/generator/group-file-cap.js`, `.claude/workflow/bin/validate-plan.js`    |
| An entry run as a process, with its environment  | `.claude/workflow/tests/generator/validate-plan-bin.integration.test.js`                         |
| The prompt of a worker and its tests             | `.claude/workflow/src/generator/script-preamble.js` (`stepPrompt`)                               |

### Phase 1: The validator refuses an undeclared use

**Goal**: an author gets a fault when a step body names a path or a step number
of an earlier step and does not declare a file of it, and when a step uses a
marker that no step writes.

#### Step 1.1: A path that an earlier step writes

**Goal**: the validator answers a fault for a step whose body names a path that
an earlier step writes, where the step neither writes nor uses that file.

**Files to create**:

1. `.claude/workflow/src/generator/undeclared-path-faults.js`
2. `.claude/workflow/tests/generator/undeclared-path-faults.test.js`

**Files to modify**:

1. `.claude/workflow/src/generator/plan-checks.js`
2. `.claude/workflow/tests/generator/validate-plan.test.js`

**Files to delete**: `none`

**Files used**: `none`

- Write the failing tests first. `Gap 1` of the `## Impact Analysis` section of
  this plan states the rule, the text of the fault and the examples; each
  example is one test of the new test file. Build the step bodies with a helper
  in the form of `stepTextOf` of `validate-plan.test.js`, with no heading.
- `undeclaredPathFaults({ steps })`: the steps come in plan order, each one
  `{ step, body }`, the shape of `readPlanSteps`. It answers `{ step, fault }`
  items. It reads the write lists with `readStepFiles` and the `Files used`
  list with `readFileList`, as `filesOfStep` and `usesOfStep` of
  `plan-checks.js` do.
- A token is the text between two backquotes of the body. A token with a `:`
  followed by a digit names no file. A token names the file F of an earlier step
  W when the token is F, or when the token holds a `/` and F ends with a `/` and
  the token without its leading `./` and `../` segments.
- The step answers one fault for each named F that is not in its three write
  lists and not in its `Files used` list. The fault states the first token that
  names F, and the nearest earlier step that writes F. A file that only a later
  step writes gives no fault. The check reads no stage and no group.
- The module exports `undeclaredPathFaults` with `export const`, and its doc
  comment states the rules, as the other modules of the generator do.
- In `plan-checks.js`, add the check after `absentUseFaults` at the end of
  `planChecks`, and add one sentence for it to the doc comment of `planChecks`.
- In `validate-plan.test.js`, the test
  `answers no fault for a step body that names a file and no line of it` gives
  its reader `used: ['tests/page.test.js']`, so that it still proves only the
  drifted-line rule. Add a `describe` block `a path that a step body names` with
  one test, `answers a fault that names the plan file when a step names a path that an earlier step writes and does not list it`,
  over the first example of `Gap 1`. The other tests of that file do not change.

**Verification**: `jest .claude/workflow/tests/generator/undeclared-path-faults.test.js .claude/workflow/tests/generator/validate-plan.test.js`,
then `eslint .claude/workflow/src/generator/undeclared-path-faults.js .claude/workflow/src/generator/plan-checks.js .claude/workflow/tests/generator/undeclared-path-faults.test.js .claude/workflow/tests/generator/validate-plan.test.js`

---

#### Step 1.2: A step number of an earlier step

**Goal**: the validator answers a fault for a step whose body names the number
of an earlier step, where the two steps share no file.

**Files to create**:

1. `.claude/workflow/src/generator/undeclared-step-faults.js`
2. `.claude/workflow/tests/generator/undeclared-step-faults.test.js`

**Files to modify**:

1. `.claude/workflow/src/generator/plan-checks.js`

**Files to delete**: `none`

**Files used**:

1. `.claude/workflow/src/generator/undeclared-path-faults.js`

- Write the failing tests first. `Gap 2` of the `## Impact Analysis` section of
  this plan states the rule, the text of the fault and the examples; each
  example is one test of the new test file.
- Follow the form of `undeclared-path-faults.js`: `undeclaredStepFaults({ steps })`
  takes the steps in plan order, each one `{ step, body }`, and answers
  `{ step, fault }` items, with `export const` and a doc comment that states the
  rules.
- The body of a step names the step R with each number that directly follows
  the word `Step` or `Steps`, as a whole word with a capital S, after white space
  (a line break counts). The number is all its digits and dots, so `1.10` is not
  `1.1`. R must be a step of the plan that comes earlier in plan order.
- The step answers one fault for each such R when its three write lists and its
  `Files used` list name no file that the write lists of R name. A number of the
  step itself, of a later step, or of no step of the plan gives no fault.
- In `plan-checks.js`, add the check at the end of `planChecks`, and add one
  sentence for it to the doc comment of `planChecks`.

**Verification**: `jest .claude/workflow/tests/generator/undeclared-step-faults.test.js .claude/workflow/tests/generator/validate-plan.test.js`,
then `eslint .claude/workflow/src/generator/undeclared-step-faults.js .claude/workflow/src/generator/plan-checks.js .claude/workflow/tests/generator/undeclared-step-faults.test.js`

---

#### Step 1.3: The check of a used marker

**Goal**: a check answers a fault for each step that uses a marker that no step
of the plan writes.

**Files to create**:

1. `.claude/workflow/src/generator/marker-use-faults.js`
2. `.claude/workflow/tests/generator/marker-use-faults.test.js`

**Files to modify**: `none`

**Files to delete**: `none`

**Files used**:

1. `.claude/workflow/src/generator/undeclared-path-faults.js`

- Write the failing tests first. `Gap 3` of the `## Impact Analysis` section of
  this plan states the rule, the text of the fault and the examples. The test
  file covers the examples that need no tree and no entry: a marker that no step
  writes, one fault for each step that uses it, a writer of the same and of an
  earlier phase, a writer of a later phase alone, a step that writes and uses
  the marker, a used path outside the transient directory, a step with no
  `Files used` list, and a moved directory (`/var/tmp/ct`), where a path under
  `/tmp/claude-transient` is no marker.
- Follow the form of `undeclared-path-faults.js`:
  `markerUseFaults({ steps, transientDir })` answers `{ step, fault }` items,
  with `export const` and a doc comment that states the rules.
- `transientDir` is the transient directory without a trailing slash, as
  `transientDir` of `src/transient-dir.js` answers it. A used path is a marker
  when it starts with `transientDir` and a `/`. When `transientDir` is absent, no
  path is a marker. The check reads no environment variable.
- A step answers one fault for each marker it uses that no step of the plan
  writes in its three write lists:
  `this step uses the marker "<path>", and no step of this phase or of an earlier phase writes it`.
  A step that writes the marker itself counts as a writer. A marker that only a
  step of a later phase writes gives no fault here, because `laterPhaseUseFaults`
  of `plan-checks.js` answers it. The check takes no `pathExists`.
- Use the marker `/tmp/claude-transient/plan-mail-domain/ses-domain.json` in the
  tests.

**Verification**: `jest .claude/workflow/tests/generator/marker-use-faults.test.js`,
then `eslint .claude/workflow/src/generator/marker-use-faults.js .claude/workflow/tests/generator/marker-use-faults.test.js`

---

#### Step 1.4: The validator answers the fault of a marker

**Goal**: `validatePlan` takes the transient directory, answers the fault of a
used marker that no step writes, and does not also answer the fault of an absent
used path for it.

**Files to create**: `none`

**Files to modify**:

1. `.claude/workflow/src/generator/validate-plan.js`
2. `.claude/workflow/src/generator/plan-checks.js`
3. `.claude/workflow/tests/generator/validate-plan.test.js`

**Files to delete**: `none`

**Files used**:

1. `.claude/workflow/src/generator/marker-use-faults.js`

- Write the failing tests first.
- `validatePlan` takes `transientDir` in its input object and puts it into the
  object that each check takes, beside `groupFileCap`.
- In `plan-checks.js`, `absentUseFaults` skips a used path that is a marker by
  the rule of `marker-use-faults.js`, and `markerUseFaults` goes at the end of
  `planChecks`. In the doc comment of `planChecks`, the object that each check
  takes holds `transientDir`, one sentence states the new check, and the
  sentence of the absent used path says that it skips a marker. When the input
  holds no `transientDir`, the answers are the answers of today.
- In `validate-plan.test.js`, the helpers give `transientDir: '/tmp/claude-transient'`
  and let a test give another value. In the `describe` block
  `the files a step uses`, add a `describe` block
  `a marker in the transient directory` with these tests, over the examples of
  `Gap 3`:
  `answers the fault of the marker alone when a step uses a marker that no step writes and that is not on disk`,
  `answers the fault of the marker when an earlier run left the marker on disk`,
  `does not ask the tree about a used marker`,
  `answers the fault of an absent used path for a path under the default directory when the transient directory is moved`,
  `answers the fault of an absent used path for a marker when no transient directory is given`.
  The other tests of that file do not change.

**Verification**: `jest .claude/workflow/tests/generator/validate-plan.test.js .claude/workflow/tests/generator/marker-use-faults.test.js`,
then `eslint .claude/workflow/src/generator/validate-plan.js .claude/workflow/src/generator/plan-checks.js .claude/workflow/tests/generator/validate-plan.test.js`

---

#### Step 1.5: The entries give the transient directory

**Goal**: the three entries that validate a plan give the value of
`CLAUDE_TRANSIENT_DIR` to `validatePlan`.

**Files to create**: `none`

**Files to modify**:

1. `.claude/workflow/bin/validate-plan.js`
2. `.claude/workflow/bin/write-sidecar.js`
3. `.claude/workflow/bin/generate-workflow.js`
4. `.claude/workflow/tests/generator/validate-plan-bin.integration.test.js`

**Files to delete**: `none`

**Files used**:

1. `.claude/workflow/src/generator/validate-plan.js`
2. `.claude/workflow/src/transient-dir.js`

- Write the failing tests first.
- Each entry gives `transientDir: transientDir(process.env)` to `validatePlan`,
  beside `groupFileCap`, as it gives the cap of `group-file-cap.js`.
- In `validate-plan-bin.integration.test.js`, a plan where one step uses a
  marker under a directory that the test sets in `CLAUDE_TRANSIENT_DIR`, and no
  step writes it. Add these tests:
  `writes the fault of the marker and exits one when a step uses a marker under CLAUDE_TRANSIENT_DIR that no step writes`,
  `reads CLAUDE_TRANSIENT_DIR without its trailing slash`,
  `writes the fault of an absent used path when CLAUDE_TRANSIENT_DIR names another directory`.
  The other tests of that file do not change.

**Verification**: `jest .claude/workflow/tests/generator/validate-plan-bin.integration.test.js`,
then `eslint .claude/workflow/bin/validate-plan.js .claude/workflow/bin/write-sidecar.js .claude/workflow/bin/generate-workflow.js .claude/workflow/tests/generator/validate-plan-bin.integration.test.js`

---

#### Phase 1 Outcome

**What changed for the user**: the validator, and thus the sidecar writer and
the generator, refuses a plan where a step names a path or a step number of an
earlier step and declares no file of it, and a plan where a step uses a marker
that no step writes.

**How to evaluate**: the verification criteria and the examples of `Gap 1`,
`Gap 2` and `Gap 3`; each example is a test. Then
`node .claude/workflow/bin/validate-plan.js plans/sister-file-use-checks.md`
answers `no fault`.

### Phase 2: The worker knows what runs beside it, and the roles handle markers

**Goal**: a worker knows which of its files other steps write and that other
steps run beside it, a worker writes and reads a marker in one way, and the
check reads a marker as proof.

#### Step 2.1: The sentence about the other steps in the worker prompt

**Goal**: the worker prompt states which of its files other steps also write,
or that no other step writes its files and that other steps run beside it.

**Files to create**: `none`

**Files to modify**:

1. `.claude/workflow/src/generator/script-preamble.js`
2. `.claude/workflow/tests/generator/script-preamble.test.js`
3. `.claude/workflow/tests/generator/write-script.test.js`

**Files to delete**: `none`

**Files used**: `none`

- Change the tests first.
  - `script-preamble.test.js`: rename the test
    `says that no other step writes a file when the step names none beside it`
    to
    `says that no other step writes its files and that other steps run beside it when it shares no file`,
    and expect
    `No other step writes your files. Other steps can run at the same time and write other files.`
  - `script-preamble.test.js`, a new test
    `says that the other steps of the group write the files it shares, never at the same time as it`:
    a step that shares `src/a.js` and `tests/a.test.js` gets
    `Other steps of this group also write these files, never at the same time as you: src/a.js, tests/a.test.js.`
  - `write-script.test.js`: the test
    `says that no other step writes a file where the step names none beside it`
    expects `No other step writes your files.`
- `stepPrompt` of `script-preamble.js` answers one of the two sentences in place
  of `The other steps of this group write these files: ...`. The other parts of
  the prompt do not change. `stepPrompt` is text inside a template literal, so
  escape its backquotes and its `${` as the code around it does.
- `Gap 4` of the `## Impact Analysis` section of this plan holds the examples.

**Verification**: `jest .claude/workflow/tests/generator/script-preamble.test.js .claude/workflow/tests/generator/write-script.test.js`,
then `eslint .claude/workflow/src/generator/script-preamble.js .claude/workflow/tests/generator/script-preamble.test.js .claude/workflow/tests/generator/write-script.test.js`

---

#### Step 2.2: The worker role: the files of other steps, and the duties of a marker

**Goal**: the worker role agrees with the new prompt sentence, and states what
the writer and the reader of a marker do.

**Files to create**: `none`

**Files to modify**:

1. `.claude/agents/workflow-worker.md`

**Files to delete**: `none`

**Files used**: `none`

- In `## Your file boundary`, replace the sentence "The prompt lists the files
  that the other steps of your group write; those are not yours." with: the
  prompt names the files of your boundary that other steps of your group also
  write; those steps write them before or after you, never at the same time; the
  steps that run at the same time as you write other files.
- In the same section, after the bullet that ends with the status
  `noFilesNamed`, add one bullet that starts "**A path under the transient
  directory is a marker** of a side effect." The transient directory is the
  value of `CLAUDE_TRANSIENT_DIR`, `/tmp/claude-transient` when it is not set.
  The bullet states:
  - a marker in your write lists: delete it first, then do the side effect, and
    only after it succeeds write the marker with the command, its exit code and
    the key outputs (an ARN, an id). After a failure, write no marker, answer
    `notDone`, and state the failure in `blocker`;
  - a marker under `Files used`: read it before any other work. When it is
    absent, write nothing, answer `notDone`, and name the marker and the step of
    the plan that writes it in `blocker`.
- `Gap 4` and `Gap 7` of the `## Impact Analysis` section of this plan hold the
  examples.

**Verification**: `grep -n "never at the same time\|transient directory is a marker" .claude/agents/workflow-worker.md`
shows the new sentence and the new bullet.

---

#### Step 2.3: The check reads a marker as proof

**Goal**: the check role reads a marker in full, because no `git diff` shows it.

**Files to create**: `none`

**Files to modify**:

1. `.claude/agents/workflow-check.md`

**Files to delete**: `none`

**Files used**: `none`

- In `## Read the diff first`, after "A new file gives no diff; read it in
  full.", add one sentence: a marker, a file under the transient directory
  (`CLAUDE_TRANSIENT_DIR`, `/tmp/claude-transient` when it is not set) that a
  step owns, is not in git, so `git status` and `git diff` do not show it; read
  it in full, because it is the proof of the side effect that the step claims,
  and a claim of `done` with no marker is `notHeld`.
- `Gap 8` of the `## Impact Analysis` section of this plan holds the examples.

**Verification**: `grep -n "marker" .claude/agents/workflow-check.md` shows the
new sentence.

---

#### Phase 2 Outcome

**What changed for the user**: a worker does not take the steps beside it for
defects because of its prompt, a worker deletes, writes and reads a marker in
one way, and the check reads a marker as the proof of a side effect.

**How to evaluate**: the verification criteria and the examples of `Gap 4`,
`Gap 7` and `Gap 8`. Read the two new sentences of `stepPrompt`, the
`## Your file boundary` section of the worker role and the
`## Read the diff first` section of the check role.

### Phase 3: The guides state the rules

**Goal**: an author who reads `/plan-execution`, `/impact-analysis` or the
workflow README knows how a group orders its steps, what the validator checks in
a step body, and when and how to write a marker.

#### Step 3.1: The order inside a group and the two rules in the planning guide

**Goal**: `/plan-execution` states that the phase order gives no order to the
steps of one group, the rule of an undeclared use, and the marker rule.

**Files to create**: `none`

**Files to modify**:

1. `.claude/commands/plan-execution.md`

**Files to delete**: `none`

**Files used**:

1. `.claude/workflow/src/generator/undeclared-path-faults.js`
2. `.claude/workflow/src/generator/undeclared-step-faults.js`
3. `.claude/workflow/src/generator/marker-use-faults.js`

- After the paragraph that starts "**Number the phases in the order they
  run.**", add one paragraph: the phase order gives an order only to the groups;
  the steps of all the phases in one group run at the same time, unless a file
  that two of them write or a `Files used` list gives them an order.
- In `## Step rules`, at the end of the bullet that starts "**`Files used` names
  the files of other steps**", add: a step whose body names a path that an
  earlier step writes lists that path under `Files used`, and a step whose body
  names `Step <number>` of an earlier step lists a file of that step, unless it
  writes that file itself; the validator refuses a plan where it does not.
- After that bullet, add one bullet that starts "**A side effect that a later
  step needs gets a marker.**" It states the five points of the criteria of
  `Gap 5` of the `## Impact Analysis` section of this plan: the marker path
  `<transient dir>/<plan name>/<marker name>` under `Files to create` of the
  writer and under `Files used` of each reader; `<transient dir>` is the value of
  `CLAUDE_TRANSIENT_DIR` of the session (`/tmp/claude-transient` when it is not
  set), written in full, `<plan name>` is the plan file name without `.md`, and
  the marker name says what it proves, with no step number, for example
  `/tmp/claude-transient/plan-mail-domain/ses-domain.json`; a marker stands for
  a side effect and never for a file; the worker role states what the writer and
  the reader do; the validator refuses a used marker that no step of the plan
  writes, also when it is on disk.
- In `## The sidecar`, at the end of the bullet that starts "**The order inside a
  group comes from the file lists**", add: a marker is one of these files.

**Verification**: `grep -n "same time\|refuses a plan where\|gets a marker\|A marker is one of" .claude/commands/plan-execution.md`
shows the four additions.

---

#### Step 3.2: The side effects in the impact analysis

**Goal**: `/impact-analysis` finds the side effects that later work needs and
names their markers.

**Files to create**: `none`

**Files to modify**:

1. `.claude/commands/impact-analysis.md`

**Files to delete**: `none`

**Files used**:

1. `.claude/commands/plan-execution.md`

- In `### Step 4`, after item 10 ("**Anti-goal violations**"), add item 11,
  "**Side effects outside the tree**": for each change that runs a process,
  configures an external service or makes an external resource that later work
  needs, the marker path `<transient dir>/<plan name>/<marker name>`, in the form
  of the marker rule in `## Step rules` of `/plan-execution`. A change that only
  edits files of the tree has no marker. Example: an analysis of a mail feature
  finds that the SES domain must be verified before the mail tests run, and
  names `/tmp/claude-transient/plan-mail-domain/ses-domain.json`.
- In `### Step 7`, in the gap template, under `**Implementation guidelines**`,
  after the line of the patterns to follow, add one line:
  `- [the marker of each side effect of this gap that later work needs]`.

**Verification**: `grep -n "Side effects outside the tree\|the marker of each side effect" .claude/commands/impact-analysis.md`
shows the item and the template line.

---

#### Step 3.3: The new checks and the markers in the workflow README

**Goal**: the workflow README names the new checks, their modules and the
markers.

**Files to create**: `none`

**Files to modify**:

1. `.claude/workflow/README.md`

**Files to delete**: `none`

**Files used**:

1. `.claude/workflow/src/generator/undeclared-path-faults.js`
2. `.claude/workflow/src/generator/undeclared-step-faults.js`
3. `.claude/workflow/src/generator/marker-use-faults.js`
4. `.claude/workflow/src/generator/plan-checks.js`

- `## The transient directory`: add one sentence. The directory also holds the
  markers of side effects, under `<transient dir>/<plan name>/`, which the step
  lists name; `/plan-execution` states the rule.
- `### The files of a step`: add one sentence. The validator compares the paths
  and the step numbers that a body names with its write lists and its
  `Files used` list (`src/generator/undeclared-path-faults.js`,
  `src/generator/undeclared-step-faults.js`).
- `## What the generator holds`: after the entry of
  `src/generator/plan-checks.js`, add three entries in its form:
  - `src/generator/undeclared-path-faults.js` — a path that a step body names,
    which an earlier step writes and the step does not list
  - `src/generator/undeclared-step-faults.js` — the number of an earlier step
    that a step body names, where the two steps share no file
  - `src/generator/marker-use-faults.js` — a used marker that no step writes
- The modules state the rules; do not repeat them.

**Verification**: `grep -n "marker\|undeclared" .claude/workflow/README.md`
shows the two sentences and the three entries.

---

#### Phase 3 Outcome

**What changed for the user**: an author who writes a plan or an impact analysis
knows that a group orders its steps only by their files, declares the paths and
the step numbers that a body names, and gives each side effect that later work
needs a marker. The README names the new checks and the markers.

**How to evaluate**: the verification criteria and the examples of `Gap 5`,
`Gap 6` and `Gap 9`. Read the new text of `## Step rules` and `## The sidecar`
of `/plan-execution`, item 11 of `/impact-analysis`, and the three sections of
the README.

| Phase | Goal                                                                  | Steps | Evaluation reference |
| ----: | :-------------------------------------------------------------------- | ----: | :------------------- |
|     1 | The validator refuses an undeclared use                               |     5 | Gap 1, Gap 2, Gap 3  |
|     2 | The worker knows what runs beside it, and the roles handle markers    |     3 | Gap 4, Gap 7, Gap 8  |
|     3 | The guides state the rules                                            |     3 | Gap 5, Gap 6, Gap 9  |

**Total**: 3 phases, 11 steps.
