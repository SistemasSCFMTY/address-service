# address-service

Mexican postal code lookup (SEPOMEX catalogue). Hono + TypeScript on Cloudflare Workers, data in Supabase Postgres, called through `supabase-js`.

Code, comments and commits are in English. Everything a caller or an admin reads is in Spanish: JSON field names in camelCase, messages formal (usted), with correct accents.

## Module layout

`src/` holds only `index.ts` (the Worker's entry), `app.ts` (the composition root) and `modules/`. Everything else lives in a module. The skill `module-writer` (`.claude/skills/module-writer/`) is the step-by-step version of this section; if the two disagree, this file wins and the skill is fixed in the same commit.

1. **No catch-all folders.** No `shared/`, `common/`, `lib/` or `utils/` at the top level, and no module named after a kind of file. A concern that several modules use gets a module named after what it is: `config/`, `database/`.
2. **Every file sits in a typed folder inside its module.** No loose files at a module's root. Create only the folders the module needs:

   | Folder          | Holds                                                                                   | File name                           |
   | --------------- | --------------------------------------------------------------------------------------- | ----------------------------------- |
   | `controllers/`  | Hono routers: validate, call a service, answer                                          | `x.controller.ts`                   |
   | `services/`     | business rules and orchestration                                                        | `x.service.ts`                      |
   | `repositories/` | every database call                                                                     | `x.repository.ts`                   |
   | `models/`       | the definition of the module's tables, one type per table, and nothing else             | `x.model.ts`                        |
   | `dtos/`         | response shapes                                                                         | `x.dto.ts`                          |
   | `requests/`     | request shapes (query, body, form)                                                      | `x.request.ts`                      |
   | `validators/`   | input checks                                                                            | `x.validator.ts`                    |
   | `http-errors/`  | the module's error classes, and their mapping to a response                             | `x.error.ts`, `x.error-response.ts` |
   | `middlewares/`  | Hono middleware the module owns                                                         | `x.middleware.ts`                   |
   | `handlers/`     | handlers that aren't routes (cron, queue)                                               | `x.handler.ts`                      |
   | `types/`        | every other type: domain types, RPC results, unions; not a table, DTO or request        | `x.types.ts`                        |
   | `interfaces/`   | contracts others implement                                                              | `x.interface.ts`                    |
   | `constants/`    | fixed values                                                                            | `x.ts`                              |
   | `helpers/`      | functions that map or format the module's data (row to domain type, domain type to DTO) | `x.helpers.ts`                      |
   | `utils/`        | small pure helpers                                                                      | `x.ts`                              |
   | `views/`        | HTML pages and their parts, as `hono/html` templates (admin); one template per file     | `x.view.ts`                         |

   File names are kebab-case and carry their folder's suffix.

   A folder holds only what its name says. `models/` has the table definitions and no functions; `dtos/` and `requests/` have shapes and no functions; a mapper between them goes in `helpers/`, and a type that is none of them goes in `types/`. A module-level constant (a limit, a default, a pattern, an error code) is declared in the module's `constants/` and imported; no other file declares one. Pages are `hono/html` tagged templates, never JSX: a view is a function that takes its data and returns markup, and it does nothing else (no database call, no request, no validation). A part of a page that has its own conditions or is used twice gets its own view file.

3. **HTTP errors belong to the module that owns the rule.** There is no central error module and no shared base error class.
   - `http-errors/x.error.ts` holds plain classes: `export class XError extends Error`, with `this.name` set, the Spanish message as `message`, and any data the response needs as public fields. A comment says which status and `codigo` it maps to.
   - Services, validators and repositories throw them. The **controller** catches the ones it knows, answers with `c.json(...)`, and rethrows everything else. When a controller maps several, an `x.error-response.ts` function in the same folder does it.
   - Middleware does not throw for an expected outcome: it answers directly.
   - `app.ts` keeps only the 500 and 404 handlers. Whatever reaches them is a fault, not a rule the request broke.
4. **A middleware lives in the module it serves:** the import-token check in `catalogue/`, the API-key check and the rate limit in `api-keys/`.
5. **Error bodies** are `{ codigo, mensaje, detalles? }`.

The layout follows `manttio-whitelabeled/backend` (its `CLAUDE.md`, "Module layout").
