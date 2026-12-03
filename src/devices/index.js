// -----------------------------------------------------------------------------
// Device registry: the circuits discovered in the user's Hoval account.
//
// Unlike a local integration, the device list is not static: it comes from the
// Hoval cloud. HovalService (src/service.js) keeps it; this module only builds
// the payloads Gladys needs from it.
// -----------------------------------------------------------------------------

import { buildCircuitDevice } from './circuits.js';

/** Discovery payload for Gladys (all circuits). */
export function buildDiscoveredDevices(gladys, circuits) {
  return circuits.map((circuit) => buildCircuitDevice(gladys, circuit));
}

// Every scene trigger key the code fires: each one must be declared in the
// manifest `scene_triggers`, or the core answers 404 (see the tests).
export const SCENE_TRIGGER_KEYS = ['plant_error', 'operation_changed'];
