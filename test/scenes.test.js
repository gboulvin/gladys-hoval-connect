import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { makeService } from './helpers.js';

const hk = (gladys) => gladys.externalIds('hk', 'p1-100').device;

async function ready() {
  const ctx = makeService();
  await ctx.service.refresh({ force: true });
  return ctx;
}

test('operation_changed fires when a circuit changes program, not on the first read', async () => {
  const { gladys, service, client } = await ready();
  assert.equal(gladys.fake.sceneEvents.length, 0);
  client.programs[100] = 'standby';
  await service.refresh({ force: true });
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, 'operation_changed');
  assert.equal(event.data.device, hk(gladys));
  assert.equal(event.data.program, 'standby');
  assert.equal(event.data.previous_program, 'week1');
});

test('plant_error fires for a NEW unresolved event only', async () => {
  const { gladys, service, client } = await ready();
  client.event = { timeOccurred: '2026-01-01T10:00:00Z', code: 'E12', description: 'Low pressure' };
  await service.refresh({ force: true });
  // The first event seen is the baseline (it may be old): no trigger.
  assert.equal(gladys.fake.sceneEvents.length, 0);
  client.event = { timeOccurred: '2026-01-02T10:00:00Z', code: 'E13', description: 'Sensor fault' };
  await service.refresh({ force: true });
  await service.refresh({ force: true });
  assert.equal(gladys.fake.sceneEvents.length, 1);
  assert.equal(gladys.fake.sceneEvents[0].key, 'plant_error');
  assert.equal(gladys.fake.sceneEvents[0].data.code, 'E13');
  client.event = { timeOccurred: '2026-01-03T10:00:00Z', code: 'E14', timeResolved: 'x' };
  await service.refresh({ force: true });
  assert.equal(gladys.fake.sceneEvents.length, 1, 'a resolved event is not announced');
});

test('set_operation runs and standbys a circuit', async () => {
  const { gladys, service, client } = await ready();
  assert.deepEqual(
    await SCENE_ACTIONS.set_operation(service, {
      fields: { device: hk(gladys), operation: 'standby' },
    }),
    { applied: true },
  );
  assert.deepEqual(client.calls.at(-1), ['setProgram', 'p1', '100', 'standby']);
  await SCENE_ACTIONS.set_operation(service, {
    fields: { device: hk(gladys), operation: 'running' },
  });
  assert.deepEqual(client.calls.at(-1), ['setProgram', 'p1', '100', 'week1']);
});

test('set_operation refuses an unknown or non switchable circuit', async () => {
  const { gladys, service } = await ready();
  await assert.rejects(
    SCENE_ACTIONS.set_operation(service, { fields: { device: 'nope', operation: 'standby' } }),
  );
  await assert.rejects(
    SCENE_ACTIONS.set_operation(service, {
      fields: { device: gladys.externalIds('bl', 'p1-300').device, operation: 'standby' },
    }),
  );
});

test('set_temporary_temperature clamps the duration and cancel resumes the program', async () => {
  const { gladys, service, client } = await ready();
  await SCENE_ACTIONS.set_temporary_temperature(service, {
    fields: { device: hk(gladys), temperature: 22.5, hours: 100 },
  });
  assert.deepEqual(client.calls.at(-1), ['setTemporaryChange', 'p1', '100', 22.5, 24]);
  await SCENE_ACTIONS.set_temporary_temperature(service, {
    fields: { device: hk(gladys), temperature: 19 },
  });
  assert.deepEqual(client.calls.at(-1), ['setTemporaryChange', 'p1', '100', 19, 0]);
  await SCENE_ACTIONS.cancel_temporary_change(service, { fields: { device: hk(gladys) } });
  assert.deepEqual(client.calls.at(-1), ['resetTemporaryChange', 'p1', '100']);
});

test('refresh_data returns the number of circuits', async () => {
  const { service } = makeService();
  assert.deepEqual(await SCENE_ACTIONS.refresh_data(service), { circuits: 3 });
});
