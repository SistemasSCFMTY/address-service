import { APPLICATION_NAME_MAX_LENGTH } from "../../applications/validators/application-name";
import type { RegisterUserInput } from "../../users/dtos/user-dtos";
import { TIERS } from "../../users/models/user";
import {
  BUSINESS_NAME_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  FIRST_NAME_MAX_LENGTH,
  LAST_NAMES_MAX_LENGTH,
  type RegisterUserFieldErrors,
} from "../../users/validators/register-user-validator";
import { TIER_HINTS, TIER_LABELS } from "./format";
import { Layout } from "./layout.view";

/** The form as typed: every field is the raw string, valid or not. */
export type RegisterUserFormValues = Record<keyof RegisterUserInput, string>;

export const EMPTY_REGISTER_USER_FORM: RegisterUserFormValues = {
  firstName: "",
  lastNames: "",
  businessName: "",
  tier: "",
  email: "",
  applicationName: "",
};

type RegisterUserPageProps = {
  values?: RegisterUserFormValues;
  errors?: RegisterUserFieldErrors;
};

type TextFieldProps = {
  name: keyof RegisterUserInput;
  label: string;
  value: string;
  error?: string;
  hint?: string;
  type?: "text" | "email";
  maxlength: number;
  required?: boolean;
  autofocus?: boolean;
};

function TextField({ name, label, value, error, hint, type = "text", ...input }: TextFieldProps) {
  const describedBy = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(" ");
  return (
    <div class="field">
      <label for={name}>
        {label}
        {!input.required && <span class="optional"> (opcional)</span>}
      </label>
      {hint && (
        <p class="hint" id={`${name}-hint`}>
          {hint}
        </p>
      )}
      <input
        id={name}
        name={name}
        type={type}
        value={value}
        autocomplete="off"
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedBy || undefined}
        {...input}
      />
      {error && (
        <p class="field-error" id={`${name}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

/** The registration form, empty or with what was typed and what is wrong with it. */
export function RegisterUserPage({
  values = EMPTY_REGISTER_USER_FORM,
  errors = {},
}: RegisterUserPageProps) {
  const failed = Object.keys(errors).length > 0;
  // Focus goes to the first field with a problem, or to the first field of an empty form.
  const focus = (Object.keys(EMPTY_REGISTER_USER_FORM) as (keyof RegisterUserInput)[]).find(
    (name) => (failed ? errors[name] && name !== "tier" : true),
  );
  return (
    <Layout title="Registrar usuario" signedIn>
      <p>
        <a href="/admin/users">Volver a usuarios</a>
      </p>
      <h1>Registrar usuario</h1>
      <p class="lead">
        Al registrar al usuario se crea su primera aplicación y se emite su clave de API. La clave
        se muestra una sola vez, en la página siguiente.
      </p>
      <form method="post" action="/admin/users" class="card form">
        {failed && (
          <p class="alert" role="alert">
            No fue posible registrar al usuario. Revise los campos señalados e intente de nuevo.
          </p>
        )}
        <TextField
          name="firstName"
          label="Nombre"
          value={values.firstName}
          error={errors.firstName}
          maxlength={FIRST_NAME_MAX_LENGTH}
          required
          autofocus={focus === "firstName"}
        />
        <TextField
          name="lastNames"
          label="Apellidos"
          value={values.lastNames}
          error={errors.lastNames}
          maxlength={LAST_NAMES_MAX_LENGTH}
          required
          autofocus={focus === "lastNames"}
        />
        <TextField
          name="businessName"
          label="Razón social"
          value={values.businessName}
          error={errors.businessName}
          maxlength={BUSINESS_NAME_MAX_LENGTH}
          autofocus={focus === "businessName"}
        />
        <fieldset
          class="field"
          aria-invalid={errors.tier ? "true" : undefined}
          aria-describedby={errors.tier ? "tier-error" : undefined}
        >
          <legend>Nivel</legend>
          {TIERS.map((tier) => (
            <div class="choice">
              <input
                id={`tier-${tier}`}
                name="tier"
                type="radio"
                value={tier}
                checked={values.tier === tier}
                aria-describedby={`tier-${tier}-hint`}
                required
              />
              <label for={`tier-${tier}`}>
                {TIER_LABELS[tier]} ({tier})
              </label>
              <p class="hint" id={`tier-${tier}-hint`}>
                {TIER_HINTS[tier]}
              </p>
            </div>
          ))}
          {errors.tier && (
            <p class="field-error" id="tier-error">
              {errors.tier}
            </p>
          )}
        </fieldset>
        <TextField
          name="email"
          label="Correo electrónico"
          type="email"
          value={values.email}
          error={errors.email}
          maxlength={EMAIL_MAX_LENGTH}
          required
          autofocus={focus === "email"}
        />
        <TextField
          name="applicationName"
          label="Nombre de la aplicación"
          hint="El sistema que consultará el servicio; por ejemplo, «Portal de clientes»."
          value={values.applicationName}
          error={errors.applicationName}
          maxlength={APPLICATION_NAME_MAX_LENGTH}
          required
          autofocus={focus === "applicationName"}
        />
        <div class="actions">
          <button type="submit">Registrar y emitir clave</button>
          <a href="/admin/users">Cancelar</a>
        </div>
      </form>
    </Layout>
  );
}
