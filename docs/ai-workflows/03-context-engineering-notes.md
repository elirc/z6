# Context Engineering Notes

Good context usually includes:
- the exact feature or decision scope
- relevant files only
- constraints and non-goals
- acceptance criteria
- known risks

Good context usually excludes:
- unrelated files
- stale plans
- giant code dumps without a clear question
- vague “make it better” instructions

Lesson from the planning stage:
- before code exists, the most useful context is product goals, repo state, and decision criteria

Lesson now that code exists:
- the most useful context is the specific functions involved and the rule they must keep. For a
  change to page saving, that is `savePage` (`src/modules/knowledge-base/service.ts:365-496`), the
  policies it calls (`src/modules/knowledge-base/policies.ts:15-25`), the schema
  (`src/modules/knowledge-base/schemas.ts:3-12`) and the existing regression tests
  (`src/modules/knowledge-base/service.regressions.test.ts`), plus one sentence stating the
  invariant (for example "a page's stored space is authoritative").
- include the failure you want prevented as a test name, not a paragraph; the regression file's
  test names are good examples of that style.
- leave out the UI unless the change is in the UI — the service boundary is where decisions live.
