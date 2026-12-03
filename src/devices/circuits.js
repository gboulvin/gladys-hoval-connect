// -----------------------------------------------------------------------------
// Hoval circuits as Gladys devices.
//
// A Hoval plant (installation) holds circuits: HK heating circuit, WW hot
// water, BL boiler / heat pump, PS buffer tank, HV HomeVent ventilation. Each
// circuit becomes ONE Gladys device. Its external id is built from the plant
// id and the circuit path, both given by the cloud: they never change, a
// label would.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const CIRCUIT_TYPES = ['HK', 'WW', 'BL', 'PS', 'HV'];

// Programs that mean "the circuit runs"; `standby` is the off position.
export const STANDBY_PROGRAM = 'standby';
export const RUNNING_PROGRAM = 'week1';

const temperature = (key, name, min = -40, max = 100) => ({
  key,
  name,
  category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
  type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
  unit: DEVICE_FEATURE_UNITS.CELSIUS,
  min,
  max,
});

// Live value key (as named by the Hoval cloud) -> feature.
const LIVE_FEATURES = {
  HK: [
    temperature('roomTempActual', 'Room temperature'),
    temperature('roomTempTarget', 'Room target temperature'),
    temperature('outgoingTempActual', 'Flow temperature'),
    temperature('outgoingTempTarget', 'Flow target temperature'),
  ],
  WW: [
    temperature('tempActual', 'Hot water temperature'),
    temperature('tempTarget', 'Hot water target temperature'),
  ],
  BL: [
    temperature('tempActual', 'Boiler temperature'),
    temperature('tempTarget', 'Boiler target temperature'),
    temperature('returnTemperature', 'Return temperature'),
  ],
  PS: [temperature('tempActual', 'Buffer tank temperature')],
  HV: [
    temperature('outsideTemperature', 'Outside temperature'),
    temperature('exhaustTemp', 'Exhaust temperature'),
    {
      key: 'humidityActual',
      name: 'Humidity',
      category: DEVICE_FEATURE_CATEGORIES.HUMIDITY_SENSOR,
      type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
      unit: DEVICE_FEATURE_UNITS.PERCENT,
      min: 0,
      max: 100,
    },
  ],
};

// Circuit types that can be put in standby.
const SWITCHABLE = new Set(['HK', 'WW', 'HV']);

export const OPERATION_FEATURE = 'operation';

export function circuitPlatformId(plantId, path) {
  return `${plantId}-${path}`;
}

export function circuitExternalId(gladys, type, plantId, path) {
  return gladys.externalIds(type.toLowerCase(), circuitPlatformId(plantId, path)).device;
}

/** Discovery payload of one circuit ({ plantId, plantName, path, type, name }). */
export function buildCircuitDevice(gladys, circuit) {
  const ids = gladys.externalIds(
    circuit.type.toLowerCase(),
    circuitPlatformId(circuit.plantId, circuit.path),
  );
  const features = LIVE_FEATURES[circuit.type].map(({ key, ...feature }) => ({
    ...feature,
    external_id: ids.feature(key),
    read_only: true,
    has_feedback: false,
    keep_history: true,
  }));
  if (SWITCHABLE.has(circuit.type)) {
    features.push({
      name: 'Operation (on = running, off = standby)',
      external_id: ids.feature(OPERATION_FEATURE),
      category: DEVICE_FEATURE_CATEGORIES.SWITCH,
      type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
      min: 0,
      max: 1,
      read_only: false,
      has_feedback: true,
      keep_history: true,
    });
  }
  return {
    name: `${circuit.plantName} - ${circuit.name}`,
    external_id: ids.device,
    // Gladys polls once a minute at most; the service skips the polls in
    // between to honour the (much slower) refresh interval of the config.
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features,
  };
}

/** Features of a circuit that read a live value: [{ liveKey, externalId }]. */
export function liveFeatureIds(gladys, circuit) {
  const ids = gladys.externalIds(
    circuit.type.toLowerCase(),
    circuitPlatformId(circuit.plantId, circuit.path),
  );
  return LIVE_FEATURES[circuit.type].map(({ key }) => ({
    liveKey: key,
    externalId: ids.feature(key),
  }));
}

export function operationFeatureId(gladys, circuit) {
  return gladys
    .externalIds(circuit.type.toLowerCase(), circuitPlatformId(circuit.plantId, circuit.path))
    .feature(OPERATION_FEATURE);
}

export const isSwitchable = (circuit) => SWITCHABLE.has(circuit.type);
