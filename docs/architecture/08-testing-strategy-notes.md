# Testing Strategy Notes

Implemented testing strategy:
- `eslint` for static correctness and framework-specific mistakes (`package.json:9`)
- `next build` for type-checking plus production compilation
- `vitest` for pure logic and service-boundary tests (`package.json:10`, `vitest.config.ts`)

Current test files:

| File | Tests | What they pin down |
| --- | --- | --- |
| `src/lib/utils.test.ts` | 3 (lines 6, 11, 19) | slugify, tag-list normalisation, stable tag colours |
| `src/modules/knowledge-base/policies.test.ts` | 5 (lines 24, 31, 44, 58, 81) | contributor edit, viewer draft denial, viewer read/comment on published, publish restricted to admins, archived pages blocked |
| `src/modules/knowledge-base/service.regressions.test.ts` | 5 (lines 11, 21, 139, 161, 177) | `visiblePageWhere` excludes drafts for viewers; schema rejects malformed direct input; `savePage` rejects a page whose space changed between preflight and transaction without writing; tag links stay inside the transaction; tags upsert on the compound key via the transaction client |

The regression file calls the production `savePage` with a recording database client and asserts
that a rejected request writes nothing — see `astraupskill/06-SOLUTIONS-AND-REVIEW.md` for why that
assertion style matters.

What is still missing:
- integration coverage around service/database workflows against a real SQLite file
- tests for `requestReview`, `publishPage`, `addComment` and `searchPages` (the last would have
  caught the `OR` key collision at `src/modules/knowledge-base/queries.ts:321-338`)
- route or component interaction tests for forms
- end-to-end verification of actor switching and publish flow

Senior-engineer note:
- policy tests are the right first layer, but they are not enough by themselves because
  orchestration regressions can still slip through transactions and actions. The `visiblePageWhere`
  test is an example: the helper is correct, but one consumer misuses it, and only a consumer-level
  test would notice.
