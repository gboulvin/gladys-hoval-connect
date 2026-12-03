// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of `gladys-assistant-integration.json`. This module only
// provides defaults and normalizes the received object, so the rest of the
// code never has to deal with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // Seconds between two reads of the Hoval cloud. Hoval asked the community
  // integrations not to poll more often than every 15 minutes: the minimum of
  // the manifest and of normalizeConfig.
  poll_frequency: 900,
  // Reserved key (NOT in config_schema): the manifest declares 'cloud' only,
  // so Gladys shows no local/cloud toggle; kept for the config shape.
  GLADYS_PREFER_LOCAL: true,
};

export const MIN_POLL_FREQUENCY = 900;

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const frequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    email: String(raw.email ?? '').trim(),
    password: String(raw.password ?? ''),
    // Never below the floor Hoval asked for, even if the form is bypassed.
    poll_frequency: Number.isFinite(frequency)
      ? Math.max(MIN_POLL_FREQUENCY, frequency)
      : DEFAULT_CONFIG.poll_frequency,
    GLADYS_PREFER_LOCAL: raw.GLADYS_PREFER_LOCAL !== false,
  };
}
