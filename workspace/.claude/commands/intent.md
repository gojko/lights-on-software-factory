# Capture Intent for Proposed Work

Capture the intent behind a proposed change through structured questioning, perform a basic reality check, and document it as a new plan file.

## Arguments

`$ARGUMENTS` - Optional brief description of the proposed work (used as starting context)

## Process

### Step 1: Gather intent through open-ended questioning

Cover six areas, one at a time. For each area, follow a two-phase pattern: **ask open, then probe gaps**.

**If `$ARGUMENTS` is provided**, use it as initial context. Extract what the user already conveyed and skip areas or sub-questions already answered. Start from the first area that still has gaps.

**Phase 1 — Open question**: Present the area's question as plain text in your response. Do NOT use AskUserQuestion. Let the user respond in their own words. You may combine up to two related areas into a single open question if it reads naturally (e.g., Problem + Current Context, or Anti-goals + Out of Scope).

**Phase 2 — "Have you thought about..." follow-up**: After the user responds, analyse their answer against the area's checklist below. If important aspects are missing or vague, use AskUserQuestion to offer specific follow-up prompts phrased as _"Have you thought about..."_ or _"You mentioned X — did you also consider..."_. These should surface gaps, not lead the user to a predetermined answer. If the user's answer already covers the area well, skip the follow-up and move to the next area.

#### Area 1: Problem/Opportunity Statement

_"Here's what I think we face"_

Open question: _"What problem or opportunity are you trying to address with this work?"_

Checklist for follow-up probing (only probe what the user's answer didn't cover):

- Who specifically is affected (users, developers, operations)?
- What is the impact of not addressing this?

#### Area 2: Current Context

_"Here's where we are now"_

Open question: _"What exists today that relates to this, and what constraints should we be aware of?"_

Checklist for follow-up probing:

- What constraints does the current system impose?
- Are there recent changes or decisions that affect this?

#### Area 3: Proposed Solution

_"Here's what I think we should do"_

Open question: _"What do you think the solution should look like? What should the system look like when this work is done?"_

Checklist for follow-up probing:

- Are the key tasks or outcomes clear?
- Is the desired end state described?
- Were alternative approaches considered and rejected?

#### Area 4: Benefits

_"Here's why"_

Open question: _"What benefits do you expect from this work — for users, for the business, or technically?"_

After the user responds, analyse their answer and apply these refinement rules:

**User benefits** — if mentioned, check that each is phrased as a behaviour change:

- `<type of user>` will `<task>` `<somehow differently>` (e.g., "survey creators will share results without manually exporting data")
- Or: `<type of user>` will start/stop doing `<something>` (e.g., "panellists will stop receiving duplicate invitation emails")
- If the user gave vague statements like "better experience" or "easier to use", use AskUserQuestion to push for the specific behaviour change. Phrase it as: _"You mentioned [vague benefit] — can you describe what users will specifically do differently?"_

**Business benefits** — if mentioned, check that each fits one of these patterns:

- Save / Protect / Reduce / Increase / Create `<something important>`
- These must be business outcomes, not deliverables or behaviour changes
- If phrased as a deliverable, use AskUserQuestion to probe: _"You mentioned [deliverable] — what business outcome does that lead to? (e.g., save costs, increase revenue, protect market share)"_

**Technical benefits** — if mentioned, capture as stated. No reformulation needed.

If the user didn't mention a benefit category, use AskUserQuestion to ask: _"Have you thought about [user/business/technical] benefits, or does this work not apply to that category?"_ — always give the option that it doesn't apply.

#### Area 5: Anti-goals

_"Here's what we should keep our eye on"_

Open question: _"What could go wrong with this work? What existing behaviour or quality must not be broken?"_

Checklist for follow-up probing:

- What could go wrong if done poorly?
- What existing behaviour must not be broken?
- What quality attributes must be preserved (performance, simplicity, security)?

#### Area 6: Out of Scope

_"Here's what we should not do"_

Open question: _"What related work should we explicitly exclude or defer?"_

Checklist for follow-up probing:

- Are there tempting extensions that should be deferred?
- What boundaries keep this work focused?

### Step 2: Reality check against current context

Before writing the document, perform a basic sanity check:

1. **Read the `design/` directory** — scan architecture docs, data schemas, and design decisions for anything that contradicts or significantly complicates the proposed solution
2. **Read existing `plans/` files** (exclude `plans/archive/`) — check for overlapping or conflicting work already planned
3. **Spot-check key claims** — if the user referenced specific components, files, or capabilities, verify they exist and behave as described

Report any findings that contradict the user's stated context. Do NOT perform a full impact analysis — just flag obvious conflicts or incorrect assumptions.

### Step 3: Evaluate internal consistency

Check for conflicts between the three boundary-setting areas:

1. **Benefits vs Anti-goals**: Does achieving a stated benefit risk violating an anti-goal? (e.g., benefit says "faster development" but anti-goal says "no new abstractions")
2. **Benefits vs Out of Scope**: Is something declared out of scope that would be necessary to achieve a stated benefit?
3. **Anti-goals vs Out of Scope**: Does an out-of-scope exclusion create a risk that an anti-goal was meant to prevent?

If conflicts are found, use AskUserQuestion to resolve them before proceeding. Present each conflict clearly and ask the user to adjust one side or the other.

### Step 4: Write the plan document

Create a new file in `plans/` with a descriptive name (e.g., `plans/survey-export-feature.md`).

Use this structure:

```markdown
# <Title>

## Problem/Opportunity Statement

[Documented from Area 1 answers]

## Current Context

[Documented from Area 2 answers]

[If the reality check found any corrections or nuances, note them here as **Context verification notes**]

## Proposed Solution

### Key tasks

[What needs to be achieved — documented from Area 3 answers]

### Desired end state

[What the system looks like when this work is complete]

## Benefits

### User benefits

[Behaviour changes — omit section if none identified]

### Business benefits

[Save/protect/reduce/increase/create statements — omit section if none identified]

### Technical benefits

[As stated — omit section if none identified]

## Anti-goals

[Documented from Area 5 answers]

## Out of Scope

[Documented from Area 6 answers]

[If the consistency check resolved conflicts, note the resolution briefly]
```

> **Note**: These sections capture initial intent. Downstream commands (`/impact-analysis`, `/plan-execution`) may refine, correct, or extend any section as deeper analysis reveals new information.

### Step 5: Verify and present

1. Read the written file to verify it was saved correctly
2. Present a brief summary to the user listing:
   - The plan file path
   - One-line summary of each section
   - Any reality check findings or consistency adjustments that were made
3. Suggest running `/impact-analysis` as the next step to evaluate the full technical impact

## Important Rules

- **Do NOT perform a detailed impact analysis** — that is for `/impact-analysis`
- **Do NOT create an implementation plan** — that is for `/plan-execution`
- **Do NOT provide code or pseudocode**
- **Do NOT list affected files** — keep this at the intent level
- **Do NOT estimate effort or timelines**
- **Reality check is shallow** — flag obvious issues only, not exhaustive analysis
- **Resolve conflicts before writing** — never write a document with known internal contradictions
- **One file per intent** — all content goes into a single plan file
- **Adapt questions to context** — skip areas already covered by `$ARGUMENTS`, ask follow-ups based on answers
