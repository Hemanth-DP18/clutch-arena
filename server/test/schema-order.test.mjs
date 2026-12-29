import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('CAID index is created only after ca_players exists', async () => {
  const db = await readFile(new URL('../src/db.ts', import.meta.url), 'utf8');
  const table = db.indexOf('CREATE TABLE IF NOT EXISTS ca_players');
  const index = db.indexOf('CREATE UNIQUE INDEX IF NOT EXISTS ca_players_caid_unique_idx');
  assert.ok(table >= 0, 'ca_players table declaration exists');
  assert.ok(index > table, 'CAID index follows the player table declaration');
});

test('schema SQL declares player session expiry and creates table before CAID index', async () => {
  const schema = await readFile(new URL('../schema.sql', import.meta.url), 'utf8');
  const table = schema.indexOf('CREATE TABLE IF NOT EXISTS ca_players');
  const index = schema.indexOf('ca_players_caid_unique_idx');
  assert.ok(table >= 0 && index > table);
  assert.match(schema, /token_expires_at\s+timestamptz/i);
});

test('runtime schema adds the token expiry column for existing installations', async () => {
  const db = await readFile(new URL('../src/db.ts', import.meta.url), 'utf8');
  assert.match(db, /ALTER TABLE ca_players ADD COLUMN IF NOT EXISTS token_expires_at timestamptz/i);
});
