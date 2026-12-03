import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { HOVAL_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { makeService } from './helpers.js';

const widget = WIDGETS[HOVAL_STATUS_WIDGET];

test('the content is rendered exactly as sent', async () => {
  const { service, client } = makeService();
  client.event = { timeOccurred: 'x', code: 'E1', description: 'Low pressure' };
  await service.refresh({ force: true });
  const content = await widget.get(service);
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.ok(
    status.items.some((item) => item.color === 'danger'),
    'the active fault shows',
  );
});

test('the content is valid before any circuit is known', async () => {
  const { service } = makeService();
  assert.deepEqual(validateWidgetContent(await widget.get(service)), []);
});

test('the live tiles reference features the integration publishes', async () => {
  const { gladys, service } = makeService();
  await service.refresh({ force: true });
  const featureIds = new Set(
    buildDiscoveredDevices(gladys, service.circuits).flatMap((d) =>
      d.features.map((f) => f.external_id),
    ),
  );
  const tiles = (await widget.get(service)).components.filter((c) => c.type === 'value');
  assert.equal(tiles.length, 3);
  for (const tile of tiles) {
    assert.ok(featureIds.has(tile.device_feature));
  }
});

test('the refresh button refreshes, an unknown action throws', async () => {
  const { service } = makeService();
  const message = await widget.action(service, { actionKey: 'refresh' });
  assert.ok(message.en && message.fr && message.de && message.es);
  assert.equal(service.circuits.length, 3);
  await assert.rejects(widget.action(service, { actionKey: 'nope' }));
});

test('refreshWidgets nudges the core', () => {
  const { gladys } = makeService();
  refreshWidgets(gladys);
  assert.ok(gladys.fake.widgetRefreshes.length > 0);
});
