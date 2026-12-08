import { html } from "hono/html";
import { ENVIRONMENT_MAX_LENGTH } from "../../api-keys/constants/environment";
import { APPLICATION_NAME_MAX_LENGTH } from "../../applications/validators/application-name.validator";
import type { RegisterUserInput } from "../../users/requests/register-user.request";
import {
  BUSINESS_NAME_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  FIRST_NAME_MAX_LENGTH,
  LAST_NAMES_MAX_LENGTH,
} from "../../users/validators/register-user.validator";
import type { RegisterUserFieldErrors } from "../../users/types/validation.types";
import { USERS_PATH } from "../constants/admin-paths";
import { ENVIRONMENT_HINT } from "../constants/environment-hint";
import { EMPTY_REGISTER_USER_FORM } from "../constants/register-user-form";
import type { RegisterUserFormValues } from "../requests/register-user-form.request";
import type { Html } from "../types/html.types";
import { layout } from "./layout.view";
import { textField } from "./text-field.view";
import { tierFieldset } from "./tier-fieldset.view";

type RegisterUserPageProps = {
  values?: RegisterUserFormValues;
  errors?: RegisterUserFieldErrors;
};

/** The registration form, empty or with what was typed and what is wrong with it. */
export function registerUserPage({
  values = EMPTY_REGISTER_USER_FORM,
  errors = {},
}: RegisterUserPageProps = {}): Html {
  const failed = Object.keys(errors).length > 0;
  // Focus goes to the first field with a problem, or to the first field of an empty form.
  const focus = (Object.keys(EMPTY_REGISTER_USER_FORM) as (keyof RegisterUserInput)[]).find(
    (name) => (failed ? errors[name] && name !== "tier" : true),
  );
  return layout({
    title: "Registrar usuario",
    signedIn: true,
    content: html`<p><a href="${USERS_PATH}">Volver a usuarios</a></p>
      <h1>Registrar usuario</h1>
      <p class="lead">
        Al registrar al usuario se crea su primera aplicación y se emite la clave de API de su
        primer entorno. La clave se muestra una sola vez, en la página siguiente.
      </p>
      <form method="post" action="${USERS_PATH}" class="card form">
        ${
          failed &&
          html`<p class="alert" role="alert">
            No fue posible registrar al usuario. Revise los campos señalados e intente de nuevo.
          </p>`
        }
        ${textField({
          name: "firstName",
          label: "Nombre",
          value: values.firstName,
          error: errors.firstName,
          maxlength: FIRST_NAME_MAX_LENGTH,
          required: true,
          autofocus: focus === "firstName",
        })}
        ${textField({
          name: "lastNames",
          label: "Apellidos",
          value: values.lastNames,
          error: errors.lastNames,
          maxlength: LAST_NAMES_MAX_LENGTH,
          required: true,
          autofocus: focus === "lastNames",
        })}
        ${textField({
          name: "businessName",
          label: "Razón social",
          value: values.businessName,
          error: errors.businessName,
          maxlength: BUSINESS_NAME_MAX_LENGTH,
          autofocus: focus === "businessName",
        })}
        ${tierFieldset({ value: values.tier, error: errors.tier })}
        ${textField({
          name: "email",
          label: "Correo electrónico",
          type: "email",
          value: values.email,
          error: errors.email,
          maxlength: EMAIL_MAX_LENGTH,
          required: true,
          autofocus: focus === "email",
        })}
        ${textField({
          name: "applicationName",
          label: "Nombre de la aplicación",
          hint: "El sistema que consultará el servicio; por ejemplo, «Portal de clientes».",
          value: values.applicationName,
          error: errors.applicationName,
          maxlength: APPLICATION_NAME_MAX_LENGTH,
          required: true,
          autofocus: focus === "applicationName",
        })}
        ${textField({
          name: "environment",
          label: "Entorno",
          hint: ENVIRONMENT_HINT,
          value: values.environment,
          error: errors.environment,
          maxlength: ENVIRONMENT_MAX_LENGTH,
          required: true,
          autofocus: focus === "environment",
        })}
        <div class="actions">
          <button type="submit">Registrar y emitir clave</button>
          <a href="${USERS_PATH}">Cancelar</a>
        </div>
      </form>`,
  });
}
