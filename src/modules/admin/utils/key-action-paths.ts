// The environment is free text, so it travels in the query string, encoded.
const forEnvironment = (environment: string) => `?environment=${encodeURIComponent(environment)}`;

export const reissuePath = (applicationId: string, environment: string) =>
  `/admin/applications/${applicationId}/reissue${forEnvironment(environment)}`;
export const revokePath = (applicationId: string, environment: string) =>
  `/admin/applications/${applicationId}/revoke${forEnvironment(environment)}`;
/** The form that issues the first key of one more environment, and where it posts. */
export const newEnvironmentPath = (applicationId: string) =>
  `/admin/applications/${applicationId}/environments/new`;
export const environmentsPath = (applicationId: string) =>
  `/admin/applications/${applicationId}/environments`;
