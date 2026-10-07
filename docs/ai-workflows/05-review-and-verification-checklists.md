# Review And Verification Checklists

## Architecture-stage verification
- Does each option name real strengths and real costs?
- Are future pain points called out explicitly?
- Is the recommendation tied to product needs rather than personal preference?
- Did we record the options before implementation?
- Are unresolved assumptions called out?

## Implementation-stage verification (apply to every AI-written change)

| Check | Example in this codebase |
| --- | --- |
| Is the permission decision in `policies.ts`, not inline? | `isFeatured` is decided inline by role in `src/modules/knowledge-base/service.ts:434-437`; ask whether it should be a policy |
| Does every mutation run on the transaction client? | `syncTags` takes `tx` (`service.ts:69-98`, called at `:486`) |
| Is the aggregate re-read inside the transaction? | `savePage` does (`service.ts:409-421`); `publishPage` does not (`:549`) |
| Does each `where` keep its access filter? | `searchPages` loses its visibility `OR` to a second `OR` key (`src/modules/knowledge-base/queries.ts:321-338`) |
| Is there a test that would fail if the change were reverted? | the space-moved regression (`src/modules/knowledge-base/service.regressions.test.ts:139`) targets the in-transaction re-read that the pre-change file in `astraupskill/source-snapshots/service.ts.original` lacked; swapping the snapshot in and running `npm test` is how to confirm it goes red (not re-run for this documentation pass) |
| Are command results recorded, not described? | `astraupskill/evidence/*.json` |

## Verification-claim discipline
- Quote the command and its recorded exit code; do not paraphrase a run you did not see.
- Say which layer a test exercises (pure function, service with a recording client, real database).
- List what was not run.

## Exercise

**Goal:** apply the implementation checklist to one function.
**Check:** run the six checks against `requestReview` (`service.ts:498-546`) and record which pass
(policy check, transaction client) and which do not (no re-read inside the transaction; no test).
