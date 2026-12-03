import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG, MIN_POLL_FREQUENCY } from '../src/config.js';

test('normalizeConfig fills the defaults', () => {
  const config = normalizeConfig();
  assert.equal(config.poll_frequency, DEFAULT_CONFIG.poll_frequency);
  assert.equal(config.email, '');
  assert.equal(config.password, '');
});

test('normalizeConfig trims the e-mail and keeps the password as typed', () => {
  const config = normalizeConfig({ email: ' a@b.c ', password: ' pw ' });
  assert.equal(config.email, 'a@b.c');
  assert.equal(config.password, ' pw ');
});

test('the refresh interval never goes below the floor Hoval asked for', () => {
  assert.equal(normalizeConfig({ poll_frequency: 60 }).poll_frequency, MIN_POLL_FREQUENCY);
  assert.equal(normalizeConfig({ poll_frequency: '1800' }).poll_frequency, 1800);
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 900);
});
