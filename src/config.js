// -----------------------------------------------------------------------------
// Integration configuration: the Hatch account the user signs in with. The SDK
// delivers it (`gladys.getConfig()`, `onConfigUpdated`); this module only
// normalizes it so the rest of the code never meets `undefined`.
// Defaults MUST stay consistent with the manifest `config_schema`: there are
// none, the account has no sensible default.
// -----------------------------------------------------------------------------

export const DEFAULT_CONFIG = {};

/**
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    email: typeof raw.email === 'string' ? raw.email.trim() : '',
    password: typeof raw.password === 'string' ? raw.password : '',
  };
}

export const hasCredentials = (config) => Boolean(config.email && config.password);
