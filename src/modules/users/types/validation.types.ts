/** What a validator returns: the clean value, or the Spanish messages, one per problem. */
export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };
