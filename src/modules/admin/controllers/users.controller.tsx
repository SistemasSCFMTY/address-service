import { Hono, type Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { createDb } from "../../database/services/database.service";
import type { AdminEnv } from "../../admin-users/types/session.types";
import { issueApiKey, revokeApiKey } from "../../api-keys/services/api-key.service";
import {
  environmentError,
  normalizeEnvironment,
} from "../../api-keys/validators/environment.validator";
import type {
  ApplicationKeyState,
  ApplicationListItem,
} from "../../applications/dtos/application.dto";
import type { UserListItem } from "../../users/dtos/user.dto";
import { DuplicateEmailError, InvalidRegistrationError } from "../../users/http-errors/users.error";
import { listUsers, registerUser } from "../../users/services/user.service";
import {
  APPLICATION_NOT_FOUND,
  ENVIRONMENT_EXISTS,
  ENVIRONMENT_NOT_FOUND,
  KEY_CHANGED,
  NO_ACTIVE_KEY,
} from "../constants/key-action-messages";
import { keyActionErrorResponse } from "../http-errors/key-action.error-response";
import { EMPTY_REGISTER_USER_FORM } from "../constants/register-user-form";
import type { RegisterUserFormValues } from "../requests/register-user-form.request";
import { fullName } from "../utils/format";
import { AddEnvironmentPage } from "../views/add-environment-page.view";
import { ConfirmKeyActionPage } from "../views/confirm-key-action-page.view";
import { KeyIssuedPage } from "../views/key-issued-page.view";
import { RegisterUserPage } from "../views/register-user-page.view";
import { UsersPage } from "../views/users-page.view";

const USERS_PATH = "/admin/users";

/** Messages the list shows after a redirect, by the code in `?aviso=`. Never anything secret. */
const NOTICES: Record<string, string> = {
  "clave-revocada":
    "Se revocó la clave. La aplicación no tendrá acceso al servicio desde ese entorno hasta que usted emita una nueva.",
};

type Found = { user: UserListItem; application: ApplicationListItem };

function findApplication(users: UserListItem[], applicationId: string): Found | null {
  for (const user of users) {
    const application = user.applications.find((item) => item.id === applicationId);
    if (application) return { user, application };
  }
  return null;
}

/** The latest key of one of the application's environments, or null if it has none there. */
function findKey(application: ApplicationListItem, environment: string) {
  return application.keys.find((key) => key.environment === environment) ?? null;
}

/** True when the posted confirmation was made for the key the environment has right now. */
function confirmsCurrentKey(form: Record<string, unknown>, keyState: ApplicationKeyState) {
  return form.version === String(keyState.version);
}

const formText = (value: unknown) => (typeof value === "string" ? value : "");

/** The Usuarios screen and its actions. Mounted under /admin, behind the session guard. */
export function usersRoutes() {
  const routes = new Hono<AdminEnv>();

  /** The list with the reason an action was not carried out. */
  const refuse = (
    c: Context<AdminEnv>,
    users: UserListItem[],
    message: string,
    status: ContentfulStatusCode,
  ) => c.html(<UsersPage users={users} error={message} />, status);

  routes.get("/users", async (c) => {
    const users = await listUsers(createDb(c.env));
    return c.html(<UsersPage users={users} notice={NOTICES[c.req.query("aviso") ?? ""]} />);
  });

  routes.get("/users/new", (c) => c.html(<RegisterUserPage />));

  routes.post("/users", async (c) => {
    const form = await c.req.parseBody();
    const values = { ...EMPTY_REGISTER_USER_FORM };
    for (const name of Object.keys(values) as (keyof RegisterUserFormValues)[]) {
      values[name] = formText(form[name]);
    }

    let registered;
    try {
      registered = await registerUser(createDb(c.env), values, c.get("adminId"));
    } catch (err) {
      if (err instanceof InvalidRegistrationError) {
        return c.html(<RegisterUserPage values={values} errors={err.fieldErrors} />, 400);
      }
      if (err instanceof DuplicateEmailError) {
        return c.html(<RegisterUserPage values={values} errors={{ email: err.message }} />, 409);
      }
      throw err;
    }

    // Rendered here, not after a redirect: the key must not travel in a URL or a cookie.
    // Reloading this page posts the same email again, which is refused as a duplicate.
    const { user, application, apiKey, key } = registered;
    return c.html(
      <KeyIssuedPage
        title="Usuario registrado"
        summary={`Se registró a ${fullName(user)} y se emitió la primera clave de la aplicación «${application.name}», para el entorno «${apiKey.environment}».`}
        apiKey={key}
        applicationHash={application.hash}
        environment={apiKey.environment}
        version={apiKey.version}
      />,
      201,
    );
  });

  routes.get("/applications/:id/environments/new", async (c) => {
    const users = await listUsers(createDb(c.env));
    const found = findApplication(users, c.req.param("id"));
    if (!found) return refuse(c, users, APPLICATION_NOT_FOUND, 404);
    return c.html(<AddEnvironmentPage {...found} />);
  });

  // Issues the first key of an environment the application has no key in yet.
  routes.post("/applications/:id/environments", async (c) => {
    const db = createDb(c.env);
    const applicationId = c.req.param("id");
    const users = await listUsers(db);
    const found = findApplication(users, applicationId);
    if (!found) return refuse(c, users, APPLICATION_NOT_FOUND, 404);

    const typed = formText((await c.req.parseBody()).environment);
    const environment = normalizeEnvironment(typed);
    const invalid = environmentError(environment);
    if (invalid)
      return c.html(<AddEnvironmentPage {...found} value={typed} error={invalid} />, 400);
    // Replacing a key goes through its confirmation page. This is also what makes a reload of
    // the page below harmless: by then the environment has a key, so the repeated post is refused.
    if (findKey(found.application, environment)) {
      return c.html(
        <AddEnvironmentPage {...found} value={typed} error={ENVIRONMENT_EXISTS} />,
        409,
      );
    }

    let issued;
    try {
      issued = await issueApiKey(db, applicationId, environment, c.get("adminId"));
    } catch (err) {
      return keyActionErrorResponse(c, err, db);
    }

    const { user, application } = found;
    // Rendered here, not after a redirect: the key must not travel in a URL or a cookie.
    return c.html(
      <KeyIssuedPage
        title="Clave emitida"
        summary={`Se emitió la primera clave del entorno «${issued.apiKey.environment}» de la aplicación «${application.name}», de ${fullName(user)}.`}
        apiKey={issued.key}
        applicationHash={application.hash}
        environment={issued.apiKey.environment}
        version={issued.apiKey.version}
      />,
      201,
    );
  });

  for (const action of ["revoke", "reissue"] as const) {
    // The confirmation step: reads only.
    routes.get(`/applications/:id/${action}`, async (c) => {
      const users = await listUsers(createDb(c.env));
      const found = findApplication(users, c.req.param("id"));
      if (!found) return refuse(c, users, APPLICATION_NOT_FOUND, 404);
      const keyState = findKey(found.application, normalizeEnvironment(c.req.query("environment")));
      if (!keyState) return refuse(c, users, ENVIRONMENT_NOT_FOUND, 404);
      if (action === "revoke" && keyState.status !== "active") {
        return refuse(c, users, NO_ACTIVE_KEY, 409);
      }
      return c.html(<ConfirmKeyActionPage action={action} {...found} keyState={keyState} />);
    });
  }

  routes.post("/applications/:id/revoke", async (c) => {
    const db = createDb(c.env);
    const applicationId = c.req.param("id");
    const users = await listUsers(db);
    const found = findApplication(users, applicationId);
    if (!found) return refuse(c, users, APPLICATION_NOT_FOUND, 404);
    const keyState = findKey(found.application, normalizeEnvironment(c.req.query("environment")));
    if (!keyState) return refuse(c, users, ENVIRONMENT_NOT_FOUND, 404);
    if (keyState.status !== "active") return refuse(c, users, NO_ACTIVE_KEY, 409);
    if (!confirmsCurrentKey(await c.req.parseBody(), keyState)) {
      return refuse(c, users, KEY_CHANGED, 409);
    }

    try {
      await revokeApiKey(db, applicationId, keyState.environment, c.get("adminId"));
    } catch (err) {
      // Another admin got there between the check above and the call.
      return keyActionErrorResponse(c, err, db);
    }
    return c.redirect(`${USERS_PATH}?aviso=clave-revocada`, 303);
  });

  routes.post("/applications/:id/reissue", async (c) => {
    const db = createDb(c.env);
    const applicationId = c.req.param("id");
    const users = await listUsers(db);
    const found = findApplication(users, applicationId);
    if (!found) return refuse(c, users, APPLICATION_NOT_FOUND, 404);
    const keyState = findKey(found.application, normalizeEnvironment(c.req.query("environment")));
    if (!keyState) return refuse(c, users, ENVIRONMENT_NOT_FOUND, 404);
    // Also what makes a reload of the page below harmless: by then the version has moved on,
    // so the repeated post is refused instead of issuing one more key.
    if (!confirmsCurrentKey(await c.req.parseBody(), keyState)) {
      return refuse(c, users, KEY_CHANGED, 409);
    }

    let issued;
    try {
      issued = await issueApiKey(db, applicationId, keyState.environment, c.get("adminId"));
    } catch (err) {
      return keyActionErrorResponse(c, err, db);
    }

    const { user, application } = found;
    const replaced =
      keyState.status === "active"
        ? ` La versión ${keyState.version} quedó revocada y ya no funciona.`
        : "";
    // Rendered here, not after a redirect: the key must not travel in a URL or a cookie.
    return c.html(
      <KeyIssuedPage
        title="Nueva clave emitida"
        summary={`Se emitió la versión ${issued.apiKey.version} de la clave del entorno «${keyState.environment}» de la aplicación «${application.name}», de ${fullName(user)}.${replaced}`}
        apiKey={issued.key}
        applicationHash={application.hash}
        environment={issued.apiKey.environment}
        version={issued.apiKey.version}
      />,
    );
  });

  return routes;
}
