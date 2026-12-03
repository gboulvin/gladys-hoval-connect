import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HovalClient, HovalAuthError, IDP_URL, BASE_URL } from '../src/hoval/client.js';

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function makeClient(handler) {
  const requests = [];
  const fetchImpl = async (url, options) => {
    requests.push({ url: String(url), options });
    return handler(String(url), options, requests);
  };
  return { client: new HovalClient({ email: 'a@b.c', password: 'pw', fetchImpl }), requests };
}

const cloud = (url) => {
  if (url === IDP_URL) return json({ id_token: 'ID' });
  if (url.endsWith('/settings')) return json({ token: 'PAT' });
  if (url.includes('/my-plants')) return json({ content: [{ plantExternalId: 'p1' }], last: true });
  if (url.endsWith('/circuits')) return json([{ type: 'HK', path: '1' }]);
  if (url.includes('live-values')) return json([{ key: 'roomTempActual', value: '20' }]);
  return new Response(null, { status: 204 });
};

test('login sends the password grant and caches the token', async () => {
  const { client, requests } = makeClient(cloud);
  await client.login();
  await client.login();
  assert.equal(requests.length, 1);
  assert.match(String(requests[0].options.body), /grant_type=password/);
});

test('refused credentials raise an auth error', async () => {
  const { client } = makeClient(() => json({}, 400));
  await assert.rejects(client.login(), HovalAuthError);
});

test('plant calls carry the plant access token', async () => {
  const { client, requests } = makeClient(cloud);
  assert.deepEqual(await client.getCircuits('p1'), [{ type: 'HK', path: '1' }]);
  const call = requests.at(-1);
  assert.equal(call.url, `${BASE_URL}/v3/plants/p1/circuits`);
  assert.equal(call.options.headers['X-Plant-Access-Token'], 'PAT');
  assert.equal(call.options.headers.Authorization, 'Bearer ID');
});

test('live values come back as a key/value object', async () => {
  const { client } = makeClient(cloud);
  assert.deepEqual(await client.getLiveValues('p1', '1', 'HK'), { roomTempActual: '20' });
});

test('plants are read through the page wrapper', async () => {
  const { client } = makeClient(cloud);
  assert.deepEqual(await client.getPlants(), [{ plantExternalId: 'p1' }]);
});

test('an expired token is refreshed once', async () => {
  let rejected = false;
  const { client, requests } = makeClient((url) => {
    if (url.includes('/my-plants') && !rejected) {
      rejected = true;
      return json({}, 401);
    }
    return cloud(url);
  });
  assert.equal((await client.getPlants()).length, 1);
  assert.equal(requests.filter((r) => r.url === IDP_URL).length, 2);
});

test('commands hit the documented endpoints', async () => {
  const { client, requests } = makeClient(cloud);
  await client.setProgram('p1', '1', 'standby');
  await client.setTemporaryChange('p1', '1', 21.5, 2);
  await client.setTemporaryChange('p1', '1', 20, 0);
  await client.resetTemporaryChange('p1', '1');
  const calls = requests.filter((r) => r.url.startsWith(BASE_URL) && !r.url.endsWith('/settings'));
  assert.equal(calls[0].options.method, 'POST');
  assert.ok(calls[0].url.endsWith('/v3/plants/p1/circuits/1/programs/standby'));
  assert.deepEqual(JSON.parse(calls[1].options.body), {
    type: 'duration',
    value: 21.5,
    duration: 2,
  });
  assert.deepEqual(JSON.parse(calls[2].options.body), { type: 'endOfPhase', value: 20 });
  assert.equal(calls[3].options.method, 'DELETE');
});

test('invalid ids and programs are refused before any request', async () => {
  const { client, requests } = makeClient(cloud);
  await assert.rejects(client.setProgram('p1', '../x', 'standby'));
  await assert.rejects(client.setProgram('p1', '1', 'bogus'));
  await assert.rejects(client.setTemporaryChange('p1', '1', Number.NaN, 1));
  assert.equal(requests.length, 0);
});
