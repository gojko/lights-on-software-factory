# Side Quest

Record an item that came up during planning, analysis or implementation, but
that is out of scope of the current work: a cleanup, a follow-up, a gap that
another change must fix. The item needs no deep analysis now. It must not be
lost.

This command does not ask questions and does not do research. It writes down
what the conversation already knows, then the current work continues.

## Arguments

`$ARGUMENTS` — optional. A short description of the item.

- **Given:** it names the item. Use the conversation to fill in the context.
- **Empty:** take the item that the conversation most recently marked as out of
  scope, deferred, a cleanup or a follow-up.
- **Empty, and the conversation has no such item:** stop and ask the user for a
  one-line description. This is the only question the command asks.

## Process

### Step 1: Collect what the conversation knows

Take from the conversation only. Do not read more code, run more searches or
fetch documents to fill gaps.

- **Origin:** the work in progress when the item came up (the plan file in
  `plans/`, or a one-line description of the task).
- **Problem:** what is wrong, missing or inconsistent, and who or what it
  affects.
- **Context:** the facts that the conversation found: file paths, components,
  counts, error messages, related plan files. Give the date on which each was
  checked, because the code can change before someone picks up the item.
- **Proposed solution:** the solution that the conversation proposed, if any,
  and the alternatives it mentioned.
- **Key decisions:** the open questions that the conversation stated.

Record facts and proposals as the conversation stated them. Do not add new
proposals, and do not add speculation to fill an empty section.

### Step 2: Look for an existing plan file

Look in `plans/` (not `plans/archive/`) for a file that already covers the
item: compare the file names, and search the files for the key terms of the
item.

- **A file covers the item:** append a section `## Side quest note (YYYY-MM-DD)`
  to that file, with the new context and the origin. Do not create a new file.
- **No file covers it:** continue with Step 3.

### Step 3: Write the side quest file

Create `plans/<descriptive-name>.md`: lowercase with dashes, no date prefix, a
name that no file in `plans/` or `plans/archive/` already has.

```markdown
# <Title that states the outcome, e.g. "A timeout for every fetch call">

Status: side quest, not analysed. Found on YYYY-MM-DD during <origin>.

## Problem

[What is wrong or missing, and its effect]

## Context

[The facts from the conversation, with the date each was checked]

## Proposed solution

[The proposal from the conversation, or "None proposed yet."]

## Key decisions

[The open questions — omit this section if the conversation stated none]
```

Keep the file short: a reader must understand the item without the
conversation, but the file is not an analysis.

### Step 4: Report

Answer in at most two lines: the file path (created or appended to), and the
title. Then continue with the work that was in progress before the command.

When someone picks up the item later, `/impact-analysis <name>` reads the file
as its plan file.

## Important Rules

- **Do NOT ask questions**, except when there is no item to record
- **Do NOT do research** — record only what the conversation already found
- **Do NOT do an impact analysis or an implementation plan**
- **Do NOT write code or pseudocode** — state the proposal in prose; paths and
  identifiers are allowed
- **Do NOT edit the origin plan file** — the side quest file names its origin
- **One item per file** — for several items, run the command once for each
