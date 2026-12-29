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


test('all public event registration paths use the serialized event-row lock', async () => {
  const routes = await readFile(new URL('../src/routes.ts', import.meta.url), 'utf8');
  assert.match(routes, /SELECT id,data FROM ca_events WHERE id=\$1 FOR UPDATE/);
  assert.match(routes, /const withLockedEventRegistration = async/);
  for (const path of [
    "router.post('/events/:id/players/register'",
    "router.post('/events/:id/teams'",
    "router.post('/events/:id/teams/register-code'"
  ]) {
    const start = routes.indexOf(path);
    assert.ok(start >= 0, path + ' route exists');
    const next = routes.indexOf("router.", start + path.length);
    const body = routes.slice(start, next < 0 ? undefined : next);
    assert.match(body, /withLockedEventRegistration\(/, path + ' uses the transaction helper');
  }
});

test('registration slots are assigned from the locked team list', async () => {
  const routes = await readFile(new URL('../src/routes.ts', import.meta.url), 'utf8');
  assert.match(routes, /const slot=nextAvailableSlot\(entrants\)/);
  assert.match(routes, /const slot=nextAvailableSlot\(teams\)/);
  assert.match(routes, /await client\.query\('COMMIT'\)/);
  assert.match(routes, /await client\.query\('ROLLBACK'\)/);\n  assert.match(routes, /const nextAvailableSlot = \\(teams:Team\\[\\]\\)/);
});

test('organizer authorization requires a signed-in owner and deletion passes the bearer token', async () => {
  const routes = await readFile(new URL('../src/routes.ts', import.meta.url), 'utf8');
  assert.match(routes, /const requireOrganizer = async/);
  assert.match(routes, /event\.organizerPlayerId===player\.id/);
  const deletion = routes.slice(routes.indexOf("router.delete('/events/:id'"), routes.indexOf("router.put('/events/:id'", routes.indexOf("router.delete('/events/:id'")));
  assert.match(deletion, /await requireOrganizer\(event,req\.body\?\.organizerToken,req\.header\('authorization'\)\)/);
});
