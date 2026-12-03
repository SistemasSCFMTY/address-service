type TextFieldProps = {
  name: string;
  label: string;
  value: string;
  error?: string;
  hint?: string;
  type?: "text" | "email";
  maxlength: number;
  required?: boolean;
  autofocus?: boolean;
};

/** A labelled text input with its hint and its error, tied together for screen readers. */
export function TextField({
  name,
  label,
  value,
  error,
  hint,
  type = "text",
  ...input
}: TextFieldProps) {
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
