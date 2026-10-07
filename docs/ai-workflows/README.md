# AI Workflow Docs

This folder explains how AI was used during the build and how a human can reproduce the workflow
responsibly.

Goals:
- show when one agent is enough
- show when reusable patterns help
- show when tools and docs lookup are necessary
- show how to supervise AI outputs instead of blindly accepting them

## Files

| File | Covers |
| --- | --- |
| [01-when-to-use-one-agent-vs-subagents.md](01-when-to-use-one-agent-vs-subagents.md) | scoping work for one agent or several |
| [02-reusable-skills.md](02-reusable-skills.md) | which checklists earned reuse |
| [03-context-engineering-notes.md](03-context-engineering-notes.md) | what to put in, and leave out of, a prompt |
| [04-prompt-patterns-used.md](04-prompt-patterns-used.md) | prompt shapes that worked |
| [05-review-and-verification-checklists.md](05-review-and-verification-checklists.md) | how AI output was checked |
| [06-where-ai-was-useful-vs-risky.md](06-where-ai-was-useful-vs-risky.md) | honest assessment |
| [07-how-to-reproduce-this-build-with-ai.md](07-how-to-reproduce-this-build-with-ai.md) | a step-by-step replay |
| [decision-journal.md](decision-journal.md) | decisions as they were made |

## Evidence in the repository

What can be checked rather than taken on trust: the source snapshots of the three files changed in
the later review pass, with a checksum list (`astraupskill/source-snapshots/`, including
`SHA256SUMS.txt`), and the JSON command records for lint, typecheck, test, build and Prisma generate
(`astraupskill/evidence/`). The narrative files in this folder describe the process; they are not
themselves evidence that a step happened.
