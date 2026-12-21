# Archive Plan Progress

Use this command to reduce context overload in plan files by archiving completed work details while preserving essential information for remaining tasks.

## When to Use

- Roadmap file has grown large with session notes and implementation details
- Phases or major milestones have been completed
- Context needs to be reduced for efficient future work
- Roadmap is fully complete and should be archived entirely

## Process

### Step 1: Assess plan execution status

Read the plan file and determine:

1. **Partially complete**: Some phases/steps done, work remaining
2. **Fully complete**: All phases done, no remaining work

Then look for the additional run files beside the plan. Step 5 READS the artefact for
what the run learned, and Step 6 removes both files at the very end:

- `plans/<plan-name>.plan.json` — the plan sidecar, which states the groups
  and the dependencies of a run
- `plans/<plan-name>.progress.jsonl` — the artefact, which records each
  agent of each run
- `plans/<plan-name>.workflow.mjs` - intermediate workflow script, if executed through a workflow
- `plans/<plan-name>.groups.json` - intermediate workflow grouping, if executed through a workflow

A plan a person runs carries neither, and records itself in a `## Progress`
section instead.

### Step 2: Reconcile plan file with shipped state

Before archiving, review the plan file against the current codebase and update it so the archived content describes what actually shipped, not just the original plan. Plan files routinely diverge from reality during implementation: scope gets cut, alternative approaches get adopted, file paths and class names change, prototype variants get discarded after a choice is made. The archive must be factually accurate about what exists today — otherwise future readers will be misled by an obsolete plan.

This step runs automatically as part of the archival process. Do not skip it.

#### 2.1: Identify divergences between plan and reality

Walk through every major section of the plan file and compare to the current codebase. Use `Read`, `Grep`, `Glob`, or spawn an Explore subagent when the surface area is broad. For fully-complete plan files check every section; for partial archives check only the sections that describe completed work.

For each section ask:

- **Files**: Do all files/paths mentioned in the plan file actually exist? Were different paths used? Were planned files consolidated, renamed, or split?
- **Approach**: Did implementation follow the planned approach? If the plan listed multiple alternatives and one was chosen, does the plan file still present them all as if they were going to be built?
- **Scope**: Were any planned items dropped? Were any items added that were never in the plan?
- **Structure**: Do data structures, directory layouts, file names, HTML/CSS class names, and API shapes match what shipped?
- **Demo pages**: Do the demo pages listed in the plan still exist at the listed paths? Were prototype demos consolidated or deleted after a choice?

#### 2.2: Classify each divergence

For each difference found, place it into one of four buckets:

- **Obsolete planning detail** — describes rejected alternatives, abandoned approaches, or intermediate design iterations. Mark as historical context or remove if purely speculative.
- **Inaccurate specification** — described the intended implementation but differs from what shipped (wrong paths, wrong class names, wrong file counts, wrong structure). Must be corrected.
- **Missing outcome documentation** — planning sections are complete but the document never states what actually shipped. An explicit outcome section is required.
- **Still accurate** — matches reality. Leave untouched.

#### 2.3: Apply the updates

Edit the plan file in place:

1. **Add an "Outcome" section near the top** (right after the problem statement) if one does not already exist. Include:
   - Final approach chosen (one or two sentences)
   - Production files created or modified, with paths
   - Demo pages that exist in the final state (distinct from prototypes that were removed)
   - Any deliberate scope reductions from the original plan

   Keep this section concise — a reader must be able to answer "what got built?" from it alone.

2. **Rewrite inaccurate specifications** to match what actually shipped. Do not preserve stale "plan" text alongside a new "reality" note — that is noise. Silent corrections are fine for trivial divergences (path changed, class renamed). For structural divergences, add a one-line note explaining the change.

3. **Mark obsolete planning sections** (e.g. detailed descriptions of rejected prototype options) with a short prefix such as:

   ```markdown
   > Historical: describes the five-option prototype phase. Only Option 5 shipped — see Outcome above.
   ```

   Do not delete these sections wholesale — they preserve context about why the final approach was chosen — but make it unambiguous that they no longer describe the codebase.

4. **Remove purely speculative clutter** — half-finished "might do later" notes that were never pursued and have no ongoing relevance. Real deferred work should go through Step 4 (Out-of-Scope Extraction) instead.

#### 2.4: Verify reconciliation

Before proceeding to archiving, re-skim the updated plan file and confirm:

- A reader who has never seen the codebase can answer "what got built?" from the top of the document
- Every path, file name, and class name mentioned in non-historical sections matches the current codebase
- Rejected alternatives are clearly marked as historical, not presented as active plans
- Scope reductions are explicitly acknowledged, not silently dropped

#### 2.5: Report reconciliation in archive summary

Include a **Reconciliation changes** line in the archive summary listing the non-trivial divergences that were fixed (e.g. "Removed 4 rejected prototype options from 'Options' section", "Corrected SCSS partial path", "Added Outcome section"). If no updates were needed, include a single line confirming that.

Only after this reconciliation proceed to Step 3 (archiving).

### Step 3A: Partially Complete Plan File

If work remains, split the plan file:

#### 3A.1: Identify what goes to archive

Content that should be archived (completed work details):

- Detailed "What Was Completed" lists for finished phases
- Build verification logs and output sizes
- Files created/modified tables for completed phases
- Detailed color/token mapping tables (now in code)
- Implementation pattern examples (now in code)
- Issues fixed during development (already resolved)
- Browser compatibility analysis (already verified)
- Step-by-step session notes for completed work

#### 3A.2: Identify what stays in plan file

Content essential for remaining work:

- Problem statement and constraints (brief)
- Architecture overview (directory structure, integration)
- Compatibility reference (patterns to support during migration)
- Files to create for remaining phases
- Critical path with completed phases marked (✅)
- Risk assessment for remaining work
- Remaining phase details and tasks
- Key design decisions (summarized, not detailed implementation)
- Warnings and gotchas that apply to future phases
- Current status and restart command

#### 3A.3: Create archive file

Create `plans/archive/YYYY-MM-DD-<plan-name>-<phase-range>.md`:

```markdown
# <Plan File Title> Archive (YYYY-MM-DD)

This archive contains detailed session notes and implementation details
from the completed phases. For current status and remaining work,
see `plans/<plan>.md`.

---

[Archived content here]
```

#### 3A.4: Update plan file

1. Add archive reference at top:

   ```markdown
   > **Archive**: Detailed session notes from completed phases are in
   > `plans/archive/YYYY-MM-DD-<archive-name>.md`
   ```

2. Replace detailed completed phase content with:

   ```markdown
   ### Phase 1-N: ✅ COMPLETED

   - Brief summary of what was done
   - See archive for details
   ```

3. Keep all content needed for remaining phases

### Step 3B: Fully Complete Plans

If all work is done:

#### 3B.1: Move entire plan file to archive

Use `git mv` to preserve history. Fall back to plain `mv` only if the file is not tracked by git.

```bash
git mv plans/<plan-name>.md plans/archive/YYYY-MM-DD-<plan-name>.md
```

#### 3B.2: Add completion header

Add at the top of the archived file:

```markdown
> **Status**: COMPLETED (YYYY-MM-DD)
>
> This plan has been fully implemented. Archived for historical reference.
```

## Verification

After archiving, verify:

1. **Archive file**: Contains all historical details needed for reference
2. **Plan file** (if partially complete):
   - Can be understood without reading archive
   - Contains all information needed for remaining work
   - Has clear restart command at the end
3. **Reconciliation accuracy**: Every non-historical section of the archived file matches the current codebase (no stale paths, class names, or file counts)
4. **No information lost**: Everything is either in archive or plan

## Output

Provide a summary:

```markdown
## Archive Summary

**Roadmap**: `plans/<name>.md`
**Status**: Partially complete / Fully complete
**Archive created**: `plans/archive/YYYY-MM-DD-<name>.md`

### Run files removed

- [Each of `plans/<name>.*` files that you removed. Omit this section where the plan carried neither]

### Reconciliation changes

- [List of non-trivial divergences fixed, or "None — plan file already matched shipped state"]

### What was archived

- [List of archived content categories]

### What remains in plan file (if partial)

- [List of remaining content]

### Size reduction

- Before: ~X lines
- After: ~Y lines (~Z% reduction)
```

## Step 4: Extract Out-of-Scope Items

After archiving, check whether the plan file (or archived content) contains out-of-scope items classified as **Next** or **Later** in the impact analysis's **Scope Refinements** section. These represent future work that was analysed during impact analysis and should not be lost when the plan is archived.

### 4.1: Identify candidate items

Scan for:

- The **Scope Refinements** section in the impact analysis (subsections **Next** and **Later**)
- Any **Out of Scope** section in the main plan body that lists deferred work with analysis notes

Collect each item that has a classification of **Next** or **Later** and has a rough impact analysis, feasibility study, or handover notes attached to it. Items classified as **Never** or items with no analysis are skipped.

### 4.2: Propose extraction to the user

Present the candidate items to the user using AskUserQuestion. For each item, offer:

- **Extract to plan** — create a new plan document for this item
- **Keep inline** — leave the summary in the archived/active plan only
- **Discard** — the item is no longer relevant, remove it

If no candidate items exist, skip to Step 5.

### 4.3: Create plan documents for extracted items

For each item the user chose to extract, create a new file in `plans/`:

**File name**: `plans/<descriptive-name>.md` (lowercase with dashes, no date prefix — these are future work, not archives)

**Content structure**:

```markdown
# <Item Title>

# Origin

Extracted from `plans/<original-plan>.md` (or `plans/archive/<archive-file>.md`)
during archiving on YYYY-MM-DD.

# Problem

[Restate the item's purpose and motivation from the original out-of-scope description]

# Context from original analysis

[Copy the rough impact analysis, feasibility study, or handover notes verbatim from the
original Scope Refinements section. This preserves the analysis that was done during the
parent feature's impact analysis, including: where/how it would be implemented, which
files/components it extends, design decisions that must accommodate it, and any blockers
or flexibility requirements identified.]

# Priority

[Next / Later — as classified in the original analysis]
```

### 4.4: Update references

- In the archived or active plan file, replace the extracted item's detailed analysis in the **Scope Refinements** section with a brief reference:
  ```markdown
  - **[Item name]** — see `plans/<new-file>.md`
  ```
- In the **Out of Scope** section (if it exists in the active plan), add a cross-reference to the new document

### 4.5: Report in archive summary

Add an **Out-of-scope items extracted** line to the archive summary listing any new plan documents created. If none, omit this line.

---

## Step 5: Extract Lessons Learned

After archiving, review what the work learned, and identify improvements for
project rules and design documentation. This step prevents the same mistakes
from recurring and captures valuable patterns discovered during implementation.

**Read the source the plan actually carries.** A plan a PERSON runs states what
it learned in its Session Notes and its `## Progress` section. A plan a WORKFLOW
runs states it in `plans/<plan-name>.progress.jsonl`, which carries no
Session Notes at all: no agent writes prose, and every lesson sits in a named
field of a record. Read whichever the plan has, and read both where it has both.

### 5.1: Identify repeated mistakes and fixes

Look for:

- Bugs that were fixed during implementation (especially ones caused by incorrect assumptions)
- Patterns that had to be corrected mid-session (e.g., wrong field names, incorrect API usage)
- Workarounds for tooling limitations (e.g., linter ignore comments for unsupported features)
- Validation or wiring steps that were missed and caught later

**Run the reader; do not scan the file by hand:**

```bash
node .claude/workflow/bin/show-progress.js plans/<plan-name>.md --lessons
```

It answers every field below, in the order the run recorded it, and it writes
nothing. A run that recorded no lesson says so in one line.

The reader reads every record of the file, and never the last run alone:

| The field                                     | What it holds                                                        |
| :-------------------------------------------- | :------------------------------------------------------------------- |
| `blocker` of a `step` record                  | a rule, a tool or a gap in the plan that stopped a worker            |
| `deviation` of a `step` record                | what the worker did instead of what its step said                    |
| `carryForwardDefect` of a `step` record       | a fault the worker met and left for a later reader                   |
| `summary` of a `gate` or `barrier` record     | what the merged tree cost, and every framework fault a gate reported |
| a `claim` record whose `answer` is not `held` | a claim of the run that the tree does not support                    |
| a `planFaults` record                         | where the plan contradicts itself or its own file lists              |
| `said` of a `runEnded` record                 | why a person stopped a run, in their own words                       |

A `blocker` and a `deviation` are the richest of these: each is written by the
agent that met the problem, at the moment it met it, and not recalled afterwards.

For each, determine whether a project rule or guardrail would have prevented it.

### 5.2: Identify new patterns and design discoveries

Look for:

- New architectural patterns introduced (e.g., new aggregation strategies, new widget patterns)
- Design decisions that affect future work (e.g., "use X instead of Y for this category of problem")
- New infrastructure patterns (e.g., new GSI designs, new IAM permission patterns)
- Schema evolution decisions that should be documented

For each, determine which design document (`design/*.md`) or rule file (`.claude/rules/*.md`, `CONTRIBUTING.md`) it belongs in.

### 5.3: Propose changes (do NOT apply automatically)

Present findings to the user as a numbered list:

```markdown
## Lessons Learned

### Proposed Rule Changes

1. **[Target file]** — [What to add/change and why]
2. ...

### Proposed Design Doc Updates

1. **[Target file]** — [What to add/change and why]
2. ...

### No Action Needed

- [Items reviewed but not worth adding, with brief reason]
```

Ask the user which (if any) they would like to apply, and where. Do NOT edit any rules or design files without explicit user approval.

## Step 6: Remove the additional files of the plan

**This is the LAST step, and it is for a FULL archive alone.** Step 5 has read the
artefact by now, so the record has given up what it holds before it goes.

A plan a workflow runs carries several additional files. The prose moves to the archive. The additional files
serve a run, and an archived plan runs no more, so remove the additional files if they exist:

```bash
rm -f plans/<plan-name>.plan.json plans/<plan-name>.progress.jsonl plans/<plan-name>.workflow.mjs plans/<plan-name>.groups.json
```

**A plan a PERSON runs carries neither file**, and its record is the `## Progress`
section, which moves to the archive with the prose. Remove nothing then.

**A partially complete plan still runs**, so Step 3A keeps both files where
they are and this step does nothing.

Name each file you removed in the archive summary, under **Run files removed**.
Where the plan carried neither, omit the line.

## Important

- Date format is always `YYYY-MM-DD` (ISO 8601)
- Archive directory is `plans/archive/` (create if needed)
- Never delete information — either archive, extract, or keep in plan file
- Archived content should still be useful for historical reference
- Keep the archive file self-contained (understandable without plan file)
- Step 2 (Reconciliation) is automatic — the archived document must reflect the final shipped state, not the original plan
- Step 4 (Out-of-Scope Extraction) requires user approval for each item — never auto-extract without asking
- Step 5 (Lessons Learned) is advisory only — never auto-apply rule or design changes
- Step 6 (Run files) is for a FULL archive alone, and it runs after Step 5 has read the artefact
