import assert from 'node:assert/strict';

const base = process.env.API_BASE_URL || 'http://127.0.0.1:4000';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(path, options = {}) {
  const response = await fetch(base + path, {
    ...options,
    headers: { 'content-type': 'application/json', ...(options.headers || {}) }
  });
  const raw = await response.text();
  let body;
  try { body = raw ? JSON.parse(raw) : {}; } catch { body = { raw }; }
  return { response, body };
}

let ready = false;
let lastReady = 'API did not respond';
for (let attempt = 0; attempt < 30; attempt += 1) {
  try {
    const { response, body } = await request('/api/_ready');
    lastReady = `HTTP ${response.status}: ${JSON.stringify(body)}`;
    if (response.ok && body.status === 'ready' && body.database === 'connected') {
      ready = true;
      console.log('PASS: GET /api/_ready');
      break;
    }
  } catch (error) {
    lastReady = error instanceof Error ? error.message : String(error);
  }
  await wait(1000);
}
assert.ok(ready, `FAIL: API readiness against an empty PostgreSQL database. Last response: ${lastReady}`);

const suffix = Date.now().toString(36);
const signup = await request('/api/players/register', {
  method: 'POST',
  body: JSON.stringify({
    username: `ci_${suffix}`,
    displayName: 'CI Smoke Player',
    password: 'CI-only-test-password-123'
  })
});
assert.equal(signup.response.status, 201, `Sign-up failed: ${JSON.stringify(signup.body)}`);
assert.ok(signup.body.token, 'Sign-up did not return a player token');
console.log('PASS: player sign-up');

const organizerToken = 'ci-organizer-key-' + suffix;
const created = await request('/api/events', {
  method: 'POST',
  headers: { authorization: `Bearer ${signup.body.token}` },
  body: JSON.stringify({
    name: 'CI Smoke Event',
    organizerToken,
    game: 'Free Fire MAX',
    type: 'Scrim',
    format: 'Solo',
    mode: 'Battle Royale',
    matches: 1,
    teamLimit: 2
  })
});
assert.equal(created.response.status, 201, `Event creation failed: ${JSON.stringify(created.body)}`);
const eventId = created.body.event?.id;
assert.ok(eventId, 'Event creation did not return an event ID');
console.log('PASS: event creation');

const registration = await request(`/api/events/${encodeURIComponent(eventId)}/players/register`, {
  method: 'POST',
  headers: { authorization: `Bearer ${signup.body.token}` },
  body: JSON.stringify({})
});
assert.equal(registration.response.status, 201, `Registration failed: ${JSON.stringify(registration.body)}`);
assert.ok(registration.body.entrant?.id, 'Registration did not return an entrant');
assert.equal(registration.body.entrant?.slot, 1, 'First registration should receive slot 1');
console.log('PASS: solo event registration');
