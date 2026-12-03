import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { makeService } from './helpers.js';

test('only the supported circuits become devices, with stable ids', async () => {
  const { gladys, service } = makeService();
  const circuits = await service.discover();
  assert.equal(circuits.length, 3);
  const devices = buildDiscoveredDevices(gladys, circuits);
  assert.deepEqual(
    devices.map((d) => d.external_id),
    ['hoval:hk:p1-100', 'hoval:ww:p1-200', 'hoval:bl:p1-300'].map(
      (id) => gladys.externalIds(id.split(':')[1], id.split(':')[2]).device,
    ),
  );
});

test('Gladys accepts the discovery payload', async () => {
  const { gladys, service } = makeService();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, await service.discover()));
  assert.equal(gladys.fake.discoveredDevices.length, 3);
});

test('every feature carries the columns Gladys needs to create it', async () => {
  const { gladys, service } = makeService();
  for (const device of buildDiscoveredDevices(gladys, await service.discover())) {
    for (const feature of device.features) {
      for (const column of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
        assert.notEqual(feature[column], undefined, `${feature.external_id}: ${column}`);
      }
      assert.ok(feature.min <= feature.max);
    }
  }
});

test('heating and hot water circuits expose the operation switch, the boiler does not', async () => {
  const { gladys, service } = makeService();
  const devices = buildDiscoveredDevices(gladys, await service.discover());
  const writable = devices.map((d) => d.features.some((f) => !f.read_only));
  assert.deepEqual(writable, [true, true, false]);
});

test('a refresh publishes numeric states and ignores unreadable values', async () => {
  const { gladys, service } = makeService();
  await service.refresh({ force: true });
  const ids = gladys.externalIds('hk', 'p1-100');
  assert.equal(gladys.fake.lastState(ids.feature('roomTempActual')), 21.5);
  assert.equal(gladys.fake.lastState(ids.feature('roomTempTarget')), 22);
  assert.equal(gladys.fake.lastState(ids.feature('operation')), 1);
  assert.equal(
    gladys.fake.lastState(gladys.externalIds('bl', 'p1-300').feature('returnTemperature')),
    undefined,
  );
  assert.equal(service.connected, true);
});

test('polls inside the refresh interval do not call the cloud again', async () => {
  let clock = 1_000_000;
  const { service, client } = makeService({ now: () => clock });
  let reads = 0;
  const original = client.getPlants.bind(client);
  client.getPlants = async () => {
    reads += 1;
    return original();
  };
  assert.equal(await service.refresh(), true);
  clock += 60_000;
  assert.equal(await service.refresh(), false);
  clock += 900_000;
  assert.equal(await service.refresh(), true);
  assert.equal(reads, 2);
});

test('setting the operation switch calls the cloud and publishes the state', async () => {
  const { gladys, service, client } = makeService();
  await service.refresh({ force: true });
  const circuit = service.circuits[0];
  await service.setOperation(circuit, false);
  assert.deepEqual(client.calls.at(-1), ['setProgram', 'p1', '100', 'standby']);
  assert.equal(gladys.fake.lastState(gladys.externalIds('hk', 'p1-100').feature('operation')), 0);
  // Our own command is not announced as a change by the next refresh.
  client.programs[100] = 'standby';
  await service.refresh({ force: true });
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('a refused login reports the status in four languages', async () => {
  const { gladys, service, client } = makeService();
  const { HovalAuthError } = await import('../src/hoval/client.js');
  client.getPlants = async () => {
    throw new HovalAuthError('no');
  };
  await assert.rejects(service.refresh({ force: true }), HovalAuthError);
  const status = gladys.fake.connectionStatus;
  assert.equal(status.connected, false);
  assert.ok(status.message.de && status.message.es && status.message.fr);
});
