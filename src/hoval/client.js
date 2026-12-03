// -----------------------------------------------------------------------------
// Hoval Connect cloud client.
//
// The cloud is the same one the Hoval Connect mobile app talks to (reverse
// engineered by the community, not an official public API): an OAuth2 password
// grant gives an ID token, then each plant (installation) hands out a short
// lived "plant access token" that must accompany every call on that plant.
//
// `fetch` is injectable so the tests never touch the network. Credentials and
// tokens are never logged.
// -----------------------------------------------------------------------------

export const BASE_URL = 'https://azure-iot-prod.hoval.com/core';
export const IDP_URL = 'https://akwc5scsc.accounts.ondemand.com/oauth2/token';
// Public client id of the Hoval Connect mobile app.
export const CLIENT_ID = '991b54b2-7e67-47ef-81fe-572e21c59899';

const ID_TOKEN_TTL_MS = 25 * 60 * 1000;
const PLANT_TOKEN_TTL_MS = 12 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 30 * 1000;
const MAX_PLANT_PAGES = 50;

// Programs the cloud accepts on a circuit.
export const PROGRAMS = ['constant', 'ecoMode', 'standby', 'week1', 'week2', 'manual'];

export class HovalAuthError extends Error {}
export class HovalApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// A path segment must never smuggle a slash or a query into the URL.
function segment(value, what) {
  const text = String(value ?? '');
  if (!text || text.length > 128 || /[\s/\\?#%]/.test(text)) {
    throw new HovalApiError(`Invalid ${what}`);
  }
  return text;
}

const asList = (result) => (Array.isArray(result) ? result : (result?.content ?? []));

export class HovalClient {
  constructor({ email, password, fetchImpl = globalThis.fetch, now = Date.now }) {
    this.email = email;
    this.password = password;
    this.fetch = fetchImpl;
    this.now = now;
    this.idToken = null;
    this.idTokenExp = 0;
    this.plantTokens = new Map();
  }

  async #send(url, options) {
    try {
      return await this.fetch(url, { ...options, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    } catch (err) {
      throw new HovalApiError(`Connection error: ${err.message}`);
    }
  }

  async getIdToken() {
    if (this.idToken && this.now() < this.idTokenExp) {
      return this.idToken;
    }
    const res = await this.#send(IDP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'password',
        client_id: CLIENT_ID,
        username: this.email,
        password: this.password,
        scope: 'openid',
      }),
    });
    if ([400, 401, 403].includes(res.status)) {
      throw new HovalAuthError(`Invalid credentials (HTTP ${res.status})`);
    }
    if (!res.ok) {
      throw new HovalApiError(`Authentication failed: HTTP ${res.status}`, res.status);
    }
    const data = await res.json();
    if (!data?.id_token) {
      throw new HovalApiError('Authentication answer without id_token');
    }
    this.idToken = data.id_token;
    this.idTokenExp = this.now() + ID_TOKEN_TTL_MS;
    return this.idToken;
  }

  async getPlantToken(plantId) {
    const cached = this.plantTokens.get(plantId);
    if (cached && this.now() < cached.exp) {
      return cached.token;
    }
    const data = await this.#request('GET', `/v1/plants/${segment(plantId, 'plant id')}/settings`);
    if (!data?.token) {
      throw new HovalApiError('Plant settings without access token');
    }
    this.plantTokens.set(plantId, { token: data.token, exp: this.now() + PLANT_TOKEN_TTL_MS });
    return data.token;
  }

  // `plantId` set => the call carries the plant access token. The plant
  // settings call itself only needs the ID token.
  async #request(method, path, { plantId, params, body, retried = false } = {}) {
    const headers = { Authorization: `Bearer ${await this.getIdToken()}` };
    if (plantId) {
      headers['X-Plant-Access-Token'] = await this.getPlantToken(plantId);
    }
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    const query = params ? `?${new URLSearchParams(params)}` : '';
    const res = await this.#send(`${BASE_URL}${path}${query}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.status === 401) {
      // Expired token: drop the caches and retry once.
      this.idToken = null;
      this.plantTokens.clear();
      if (retried) {
        throw new HovalAuthError('Authentication failed');
      }
      return this.#request(method, path, { plantId, params, body, retried: true });
    }
    if (!res.ok) {
      throw new HovalApiError(`${method} ${path} failed: HTTP ${res.status}`, res.status);
    }
    if (res.status === 204) {
      return null;
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  /** Check the credentials (throws HovalAuthError when refused). */
  async login() {
    await this.getIdToken();
  }

  async getPlants() {
    const plants = [];
    for (let page = 0; page < MAX_PLANT_PAGES; page += 1) {
      const result = await this.#request('GET', '/api/my-plants', {
        params: { size: '12', page: String(page) },
      });
      plants.push(...asList(result));
      if (Array.isArray(result) || result?.last !== false) {
        break;
      }
    }
    return plants;
  }

  async getCircuits(plantId) {
    const path = `/v3/plants/${segment(plantId, 'plant id')}/circuits`;
    return asList(await this.#request('GET', path, { plantId }));
  }

  /** Live values of a circuit, as a `{ key: value }` object. */
  async getLiveValues(plantId, circuitPath, circuitType) {
    const result = await this.#request(
      'GET',
      `/v3/api/statistics/live-values/${segment(plantId, 'plant id')}`,
      { plantId, params: { circuitPath, circuitType } },
    );
    const values = {};
    for (const entry of asList(result)) {
      if (entry && typeof entry.key === 'string' && 'value' in entry) {
        values[entry.key] = entry.value;
      }
    }
    return values;
  }

  async getLatestEvent(plantId) {
    const path = `/v1/plant-events/latest/${segment(plantId, 'plant id')}`;
    const result = await this.#request('GET', path);
    const event = Array.isArray(result?.content) ? result.content[0] : result;
    return event && typeof event === 'object' ? event : null;
  }

  async setProgram(plantId, circuitPath, program) {
    if (!PROGRAMS.includes(program)) {
      throw new HovalApiError('Invalid circuit program');
    }
    const path = `/v3/plants/${segment(plantId, 'plant id')}/circuits/${segment(circuitPath, 'circuit path')}/programs/${program}`;
    await this.#request('POST', path, { plantId });
  }

  /** Temporary setpoint (°C on a heating circuit), for `hours` hours. */
  async setTemporaryChange(plantId, circuitPath, value, hours) {
    if (!Number.isFinite(value)) {
      throw new HovalApiError('Temporary change value must be a number');
    }
    const body = hours
      ? { type: 'duration', value, duration: hours }
      : { type: 'endOfPhase', value };
    const path = `/v4/plants/${segment(plantId, 'plant id')}/circuits/${segment(circuitPath, 'circuit path')}/temporary-change`;
    await this.#request('POST', path, { plantId, body });
  }

  async resetTemporaryChange(plantId, circuitPath) {
    const path = `/v3/plants/${segment(plantId, 'plant id')}/circuits/${segment(circuitPath, 'circuit path')}/temporary-change`;
    await this.#request('DELETE', path, { plantId });
  }
}
