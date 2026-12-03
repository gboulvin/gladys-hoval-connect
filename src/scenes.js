// -----------------------------------------------------------------------------
// Scene actions: operations a scene author places in a scene. Declared in the
// manifest `scene_actions`, handled here by the same `key`, registered by
// index.js. Throwing fails THIS action only (the scene logs it and goes on).
//
// Scene TRIGGERS are fired by HovalService (src/service.js) when the cloud
// reports a change: `operation_changed` and `plant_error`.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { isSwitchable } from './devices/circuits.js';

const logger = createLogger({ name: 'scenes' });

function circuitOf(service, externalId) {
  const circuit = service.findCircuit(externalId);
  if (!circuit) {
    throw new Error(`Unknown Hoval circuit: ${externalId}`);
  }
  return circuit;
}

export const SCENE_ACTIONS = {
  async set_operation(service, { fields }) {
    logger.info(`Scene action set_operation <- ${fields.device} = ${fields.operation}`);
    const circuit = circuitOf(service, fields.device);
    if (!isSwitchable(circuit)) {
      throw new Error('This circuit cannot be switched to standby');
    }
    await service.setOperation(circuit, fields.operation !== 'standby');
    return { applied: true };
  },

  async set_temporary_temperature(service, { fields }) {
    logger.info(`Scene action set_temporary_temperature <- ${fields.device}`);
    const circuit = circuitOf(service, fields.device);
    if (circuit.type !== 'HK' && circuit.type !== 'WW') {
      throw new Error('A temporary temperature only applies to heating and hot water circuits');
    }
    const hours = Number(fields.hours ?? 0);
    await service.setTemporaryTemperature(
      circuit,
      Number(fields.temperature),
      hours > 0 ? Math.min(24, Math.max(0.5, hours)) : 0,
    );
    return { applied: true };
  },

  async cancel_temporary_change(service, { fields }) {
    logger.info(`Scene action cancel_temporary_change <- ${fields.device}`);
    await service.resetTemporaryChange(circuitOf(service, fields.device));
    return { applied: true };
  },

  async refresh_data(service) {
    logger.info('Scene action refresh_data');
    await service.refresh({ force: true });
    return { circuits: service.circuits.length };
  },
};
