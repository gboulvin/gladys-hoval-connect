// -----------------------------------------------------------------------------
// HovalService: the glue between the Hoval cloud and Gladys.
//
// It keeps the discovered circuits, refreshes their live values (single-flight,
// at the pace of the `poll_frequency` config: Gladys polls every minute, the
// cloud must not be), publishes the states and fires the scene triggers.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { HovalClient, HovalAuthError } from './hoval/client.js';
import {
  CIRCUIT_TYPES,
  RUNNING_PROGRAM,
  STANDBY_PROGRAM,
  circuitExternalId,
  isSwitchable,
  liveFeatureIds,
  operationFeatureId,
} from './devices/circuits.js';

const logger = createLogger({ name: 'service' });

const MAX_FRESHNESS_SLACK_MS = 30 * 1000;

const asNumber = (value) => {
  const number = typeof value === 'string' ? Number.parseFloat(value) : value;
  return typeof number === 'number' && Number.isFinite(number) ? number : null;
};

export class HovalService {
  constructor(
    gladys,
    { clientFactory = (credentials) => new HovalClient(credentials), now = Date.now } = {},
  ) {
    this.gladys = gladys;
    this.clientFactory = clientFactory;
    this.now = now;
    this.config = null;
    this.client = null;
    this.circuits = [];
    this.plants = [];
    this.lastRefresh = 0;
    this.inFlight = null;
    // Memory of the previous refresh, to fire triggers on CHANGES only.
    this.lastPrograms = new Map();
    this.lastEvents = new Map();
    this.lastEventByPlant = new Map();
    this.connected = false;
  }

  get hasCredentials() {
    return Boolean(this.config?.email && this.config?.password);
  }

  configure(config) {
    const changed =
      !this.config ||
      this.config.email !== config.email ||
      this.config.password !== config.password;
    this.config = config;
    if (changed) {
      this.client = this.hasCredentials
        ? this.clientFactory({ email: config.email, password: config.password })
        : null;
      this.circuits = [];
      this.plants = [];
      this.lastRefresh = 0;
      this.lastPrograms.clear();
      this.lastEvents.clear();
      this.lastEventByPlant.clear();
    }
  }

  requireClient() {
    if (!this.client) {
      throw new Error('Hoval credentials are not configured');
    }
    return this.client;
  }

  /** Check the credentials; resolves `true` when the cloud accepts them. */
  async testConnection() {
    await this.requireClient().login();
    return true;
  }

  /** Discover plants and circuits. Resolves the list of supported circuits. */
  async discover() {
    const client = this.requireClient();
    const plants = await client.getPlants();
    const circuits = [];
    const known = [];
    for (const plant of plants) {
      const plantId = plant?.plantExternalId;
      if (!plantId) continue;
      const plantName = plant.description || plantId;
      known.push({ plantId, plantName, online: plant.isOnline !== false });
      for (const raw of await client.getCircuits(plantId)) {
        if (!CIRCUIT_TYPES.includes(raw?.type) || !raw.path) continue;
        circuits.push({
          plantId,
          plantName,
          path: String(raw.path),
          type: raw.type,
          name: raw.name || raw.type,
          activeProgram: raw.activeProgram ?? null,
          operationMode: raw.operationMode ?? null,
          hasError: raw.hasError === true,
        });
      }
    }
    this.plants = known;
    this.circuits = circuits;
    return circuits;
  }

  findCircuit(externalId) {
    return this.circuits.find(
      (circuit) =>
        circuitExternalId(this.gladys, circuit.type, circuit.plantId, circuit.path) === externalId,
    );
  }

  /**
   * Read the cloud and publish. Skipped when the last read is recent enough
   * (unless `force`); concurrent calls share one read. Resolves true when it ran.
   */
  async refresh({ force = false } = {}) {
    if (!this.client) return false;
    if (this.inFlight) {
      await this.inFlight;
      return false;
    }
    const interval = (this.config?.poll_frequency ?? 900) * 1000;
    if (
      !force &&
      this.lastRefresh &&
      this.now() - this.lastRefresh < interval - MAX_FRESHNESS_SLACK_MS
    ) {
      return false;
    }
    this.inFlight = this.#refresh().finally(() => {
      this.inFlight = null;
    });
    await this.inFlight;
    return true;
  }

  async #refresh() {
    try {
      const previous = this.circuits.length;
      const circuits = await this.discover();
      const states = [];
      for (const circuit of circuits) {
        const live = await this.client.getLiveValues(circuit.plantId, circuit.path, circuit.type);
        for (const { liveKey, externalId } of liveFeatureIds(this.gladys, circuit)) {
          const value = asNumber(live[liveKey]);
          if (value !== null) {
            states.push({ device_feature_external_id: externalId, state: value });
          }
        }
        if (isSwitchable(circuit) && circuit.activeProgram) {
          states.push({
            device_feature_external_id: operationFeatureId(this.gladys, circuit),
            state: circuit.activeProgram === STANDBY_PROGRAM ? 0 : 1,
          });
        }
      }
      if (states.length > 0) {
        await this.gladys.publishChangedStates(states, { heartbeat: 30 * 60 * 1000 });
      }
      await this.#fireOperationChanges(circuits);
      await this.#fireErrors();
      this.lastRefresh = this.now();
      await this.setStatus(true);
      if (previous !== circuits.length) {
        logger.info(`${circuits.length} Hoval circuit(s) found`);
      }
    } catch (err) {
      await this.reportFailure(err);
      throw err;
    }
  }

  /** Reflect a failed cloud call in the connection status of the screen. */
  async reportFailure(err) {
    if (err instanceof HovalAuthError) {
      await this.setStatus(false, {
        en: 'Hoval refused the e-mail or password.',
        fr: "Hoval a refusé l'e-mail ou le mot de passe.",
        de: 'Hoval hat E-Mail oder Passwort abgelehnt.',
        es: 'Hoval ha rechazado el correo o la contraseña.',
      });
    } else {
      await this.setStatus(false, {
        en: 'Could not reach the Hoval cloud, check the integration logs.',
        fr: "Le cloud Hoval est injoignable, consultez les logs de l'intégration.",
        de: 'Die Hoval-Cloud ist nicht erreichbar, prüfen Sie die Logs der Integration.',
        es: 'No se pudo contactar con la nube de Hoval, consulte los registros de la integración.',
      });
    }
  }

  async setStatus(connected, message) {
    if (this.connected === connected && !message) return;
    this.connected = connected;
    await this.gladys.setConnectionStatus(connected, message).catch(() => {});
  }

  async #fireOperationChanges(circuits) {
    for (const circuit of circuits) {
      const externalId = circuitExternalId(
        this.gladys,
        circuit.type,
        circuit.plantId,
        circuit.path,
      );
      const before = this.lastPrograms.get(externalId);
      const now = circuit.activeProgram;
      this.lastPrograms.set(externalId, now);
      // First read: nothing to compare with, no event.
      if (before !== undefined && now && before !== now) {
        await this.gladys.publishSceneEvent('operation_changed', {
          device: externalId,
          program: now,
          previous_program: before ?? '',
        });
      }
    }
  }

  async #fireErrors() {
    for (const plant of this.plants) {
      let event;
      try {
        event = await this.client.getLatestEvent(plant.plantId);
      } catch (err) {
        // The event feed is a bonus: never fail the whole refresh for it.
        logger.warn(`Latest event unavailable for a plant: ${err.message}`);
        continue;
      }
      if (!event) continue;
      this.lastEventByPlant.set(plant.plantId, event);
      const signature = `${event.timeOccurred ?? ''}|${event.code ?? ''}|${event.sourcePath ?? ''}`;
      const seen = this.lastEvents.get(plant.plantId);
      this.lastEvents.set(plant.plantId, signature);
      if (seen !== undefined && seen !== signature && !event.timeResolved) {
        await this.gladys.publishSceneEvent('plant_error', {
          plant: plant.plantName,
          description: String(event.description ?? ''),
          code: String(event.code ?? ''),
          event_type: String(event.eventType ?? ''),
        });
      }
    }
  }

  /** Switch a circuit between running and standby. */
  async setOperation(circuit, on) {
    await this.requireClient().setProgram(
      circuit.plantId,
      circuit.path,
      on ? RUNNING_PROGRAM : STANDBY_PROGRAM,
    );
    circuit.activeProgram = on ? RUNNING_PROGRAM : STANDBY_PROGRAM;
    // Remember it: the change was ours, not an event to announce.
    this.lastPrograms.set(
      circuitExternalId(this.gladys, circuit.type, circuit.plantId, circuit.path),
      circuit.activeProgram,
    );
    await this.gladys.publishState(operationFeatureId(this.gladys, circuit), on ? 1 : 0);
  }

  async setTemporaryTemperature(circuit, value, hours) {
    await this.requireClient().setTemporaryChange(circuit.plantId, circuit.path, value, hours);
  }

  async resetTemporaryChange(circuit) {
    await this.requireClient().resetTemporaryChange(circuit.plantId, circuit.path);
  }
}
