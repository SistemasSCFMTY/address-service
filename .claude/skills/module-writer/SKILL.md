---
name: module-writer
description: Use when adding or changing code under src/modules in address-service - a new module, a new file in a module (controller, service, repository, model, DTO, request, validator, middleware, type), a new error or error response, or moving code between modules. Covers where each file goes, how it is named, and how a module raises and maps its HTTP errors. Also use when reviewing a change for layout.
---

# Writing a module

`CLAUDE.md` ("Module layout") is the rule; this is how to apply it. If they disagree, `CLAUDE.md` wins: fix this file in the same commit.

## Before writing

1. Decide which module owns the code. A module is named after a domain (`address`, `users`, `api-keys`, `catalogue`) or after one cross-cutting concern (`config`, `database`). Never after a kind of file (`errors`, `middlewares`, `helpers`) and never `shared` or `common`.
2. If two modules need the same thing, it belongs to the one that owns the rule; the other imports it. Only a concern that is generic and owned by no domain becomes its own module.
3. Look at a neighbouring module and copy its shape.

## Where each file goes

Every file sits in a typed folder inside its module; nothing loose at the module's root. Create only the folders the module needs.

| You are writing                                                               | Folder          | File name             |
| ----------------------------------------------------------------------------- | --------------- | --------------------- |
| A Hono router                                                                 | `controllers/`  | `x.controller.ts`     |
| A business rule or orchestration                                              | `services/`     | `x.service.ts`        |
| A database call (`supabase-js`, RPC)                                          | `repositories/` | `x.repository.ts`     |
| The definition of a table (one type per table, nothing else)                  | `models/`       | `x.model.ts`          |
| A function that maps or formats data (row to domain type, domain type to DTO) | `helpers/`      | `x.helpers.ts`        |
| A response shape                                                              | `dtos/`         | `x.dto.ts`            |
| A request shape                                                               | `requests/`     | `x.request.ts`        |
| An input check                                                                | `validators/`   | `x.validator.ts`      |
| An error class                                                                | `http-errors/`  | `x.error.ts`          |
| The mapping from errors to responses                                          | `http-errors/`  | `x.error-response.ts` |
| A Hono middleware                                                             | `middlewares/`  | `x.middleware.ts`     |
| A cron or queue handler                                                       | `handlers/`     | `x.handler.ts`        |
| Any other type: a domain type, an RPC result, a union                         | `types/`        | `x.types.ts`          |
| A contract others implement                                                   | `interfaces/`   | `x.interface.ts`      |
| A fixed value                                                                 | `constants/`    | `x.ts`                |
| A small pure helper                                                           | `utils/`        | `x.ts`                |
| An HTML page or a part of one, as a `hono/html` template (one per file)       | `views/`        | `x.view.ts`           |

Names are kebab-case with the folder's suffix. There is no JSX: pages are `hono/html` templates in `.ts` files.

A folder holds only what its name says. `models/` has the table definitions and no functions. `dtos/` and `requests/` have shapes and no functions. Put a mapper in `helpers/` and any other type in `types/`.

## The flow of a request

```
controller  ->  validator  ->  service  ->  repository  ->  Postgres
(answers)       (throws)       (throws)     (throws)
```

- The controller stays thin: read the input, validate, call one service, answer. No queries and no rules in it.
- The service takes a `Db` (from `database/types/database.types`) as its first argument; the controller creates it with `createDb(c.env)` (from `database/services/database.service`).
- Multi-row writes go in a SQL function called by RPC: `supabase-js` has no transactions.

## HTTP errors

An error belongs to the module that owns the rule. There is no central error module and no base class.

```ts
// src/modules/users/http-errors/users.error.ts

/** The email already belongs to a user. The controller maps it to 409 `correo_duplicado`. */
export class DuplicateEmailError extends Error {
  constructor() {
    super("Ya existe un usuario registrado con ese correo electrónico.");
    this.name = "DuplicateEmailError";
  }
}

/** The input failed validation. The controller maps it to 400 `parametros_invalidos`. */
export class InvalidRegistrationError extends Error {
  constructor(public readonly detalles: string[]) {
    super("Los parámetros de la solicitud no son válidos.");
    this.name = "InvalidRegistrationError";
  }
}
```

The service, validator or repository throws it. The controller maps what it knows and rethrows the rest:

```ts
controller.post("/", async (c) => {
  try {
    const user = await registerUser(createDb(c.env), await c.req.json(), c.get("adminId"));
    return c.json(user, 201);
  } catch (err) {
    if (err instanceof DuplicateEmailError) {
      return c.json({ codigo: "correo_duplicado", mensaje: err.message }, 409);
    }
    throw err; // a fault: app.ts answers 500
  }
});
```

When one controller maps several errors, put the mapping in `http-errors/x.error-response.ts` as a function `(c, err) => Response` that rethrows what it doesn't know, and call it from each `catch`.

Rules:

- Plain `extends Error`, `this.name` set, the Spanish message as `message`, response data as public fields.
- A comment on each class names the status and `codigo` it maps to.
- Don't add a class for something the code already answers directly (a controller re-rendering a form, a guard redirecting).
- Middleware answers with `c.json(...)` or a redirect; it does not throw for an expected outcome.
- Never catch everything and answer 400 or 500 yourself: unknown errors go to `app.ts`.
- Bodies are `{ codigo, mensaje, detalles? }`. A 401 says the same thing whatever failed.

## Wiring

- Mount the router in `src/app.ts` with one `app.route(...)` line, and put any middleware in front of it there.
- A new binding or secret goes in `config/types/config.types.ts` (and `wrangler.jsonc`, then `npm run types`).
- A new SQL function: `set search_path = ''`, schema-qualified names, `revoke execute ... from public, anon, authenticated`, `grant execute ... to service_role`.

## Before you finish

- [ ] No file at a module's root; no `shared/`, `common/` or top-level `utils/`.
- [ ] Each file is in the folder for what it is, with that folder's suffix.
- [ ] `models/` holds only table definitions; no functions in `models/`, `dtos/` or `requests/`.
- [ ] Each error class is in the `http-errors/` of the module that owns the rule; the controller maps it; nothing imports a central error module.
- [ ] Response bodies and messages are in Spanish; code and comments in English.
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm test` pass.
