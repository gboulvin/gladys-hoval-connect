// Shared fixtures: a fake Hoval client (no network) and a service wired to the SDK's fake Gladys.
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { HovalService } from '../src/service.js';
import { normalizeConfig } from '../src/config.js';

export function makeFakeClient(overrides = {}) {
  const calls = [];
  const client = {
    calls,
    event: null,
    programs: { 100: 'week1', 200: 'week1', 300: 'week1' },
    async login() {
      calls.push(['login']);
    },
    async getPlants() {
      return [{ plantExternalId: 'p1', description: 'Maison', isOnline: true }];
    },
    async getCircuits() {
      return [
        { type: 'HK', path: '100', name: 'Heating', activeProgram: this.programs[100] },
        { type: 'WW', path: '200', name: 'Hot water', activeProgram: this.programs[200] },
        { type: 'BL', path: '300', name: 'Heat pump', activeProgram: this.programs[300] },
        { type: 'FRIWA', path: '400', name: 'Unsupported' },
      ];
    },
    async getLiveValues(plantId, path) {
      return {
        100: { roomTempActual: '21.5', roomTempTarget: 22, outgoingTempActual: '35' },
        200: { tempActual: 48.2, tempTarget: 50 },
        300: { tempActual: 40, returnTemperature: 'n/a' },
      }[path];
    },
    async getLatestEvent() {
      return this.event;
    },
    async setProgram(...args) {
      calls.push(['setProgram', ...args]);
    },
    async setTemporaryChange(...args) {
      calls.push(['setTemporaryChange', ...args]);
    },
    async resetTemporaryChange(...args) {
      calls.push(['resetTemporaryChange', ...args]);
    },
    ...overrides,
  };
  return client;
}

export function makeService({ client = makeFakeClient(), now } = {}) {
  const gladys = createFakeGladys();
  const service = new HovalService(gladys, { clientFactory: () => client, now });
  service.configure(normalizeConfig({ email: 'a@b.c', password: 'secret' }));
  return { gladys, service, client };
}
