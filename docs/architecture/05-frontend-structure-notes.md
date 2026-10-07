# Frontend Structure Notes

Current frontend structure:
- `src/app/*`: route files and route-local data loading only
- `src/components/app/*`: product-level UI such as shell, forms, and access-denied views
- `src/components/ui/*`: reusable presentation primitives
- `src/modules/*`: domain logic, validation, policies, and server-side workflows

State placement decisions:
- URL state: search query and route identity
- server state: page, space, membership, activity, and review data
- form state: page editor validation via `useActionState`
- client state: kept intentionally minimal

Where these show up in code:
- URL state: `src/app/search/page.tsx` reads the query; dynamic segments `[spaceSlug]` and `[pageSlug]` identify the route.
- Form state: `src/components/app/page-editor-form.tsx:24-25` binds `upsertPageAction` with `useActionState`; field errors come back as `PageEditorFormState` (`src/modules/knowledge-base/schemas.ts:31-35`).
- Permission results: `getPageDetail` returns `canEdit`, `canRequestReview`, `canPublish`, `canComment` (`src/modules/knowledge-base/service.ts:207-212`) for the page view to consume.
- Actor switching: `src/components/app/actor-switcher.tsx` posts to `switchActorAction` (`src/app/actions.ts:27-34`), which sets the `kb-actor-id` cookie and redirects to the form's `redirectTo` value without checking that it is a local path.

Guardrails:
- routes should not perform direct business orchestration
- page forms submit to server actions, not client-side fetch wrappers
- UI components do not decide permissions; they consume permission results from services
