export const APPLICATION_NAME_MAX_LENGTH = 100;

/** Returns the Spanish error for an application name that is already trimmed, or null. */
export function applicationNameError(name: string): string | null {
  if (name === "") return "El nombre de la aplicación es obligatorio.";
  if (name.length > APPLICATION_NAME_MAX_LENGTH) {
    return `El nombre de la aplicación no debe exceder ${APPLICATION_NAME_MAX_LENGTH} caracteres.`;
  }
  return null;
}
